-- =============================================================================
-- Household Inventory — migration 0002 : inventaire, mouvements de stock,
-- liste de courses
-- =============================================================================
-- Mêmes principes que 0001 : RLS partout, lecture filtrée par permission,
-- écritures uniquement via des fonctions qui vérifient l'appelant.
-- Chaque variation de stock laisse une trace dans stock_movements (historique).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Produits en stock
-- -----------------------------------------------------------------------------
create table public.items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  category     text not null default 'autre' check (category in (
                 'fruits_legumes', 'viandes_poissons', 'produits_laitiers', 'epicerie',
                 'boulangerie', 'surgeles', 'boissons', 'hygiene', 'entretien', 'autre')),
  location     text not null default 'placard' check (location in (
                 'frigo', 'congelateur', 'placard', 'cave', 'autre')),
  quantity     numeric(12, 3) not null default 0 check (quantity >= 0),
  unit         text not null default 'piece' check (unit in (
                 'piece', 'g', 'kg', 'ml', 'l', 'paquet', 'boite', 'bouteille')),
  min_quantity numeric(12, 3) check (min_quantity is null or min_quantity >= 0),
  expires_on   date,
  notes        text check (notes is null or char_length(notes) <= 500),
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index items_household_idx on public.items (household_id, name);
create index items_expiry_idx on public.items (household_id, expires_on) where expires_on is not null;

create trigger items_touch before update on public.items
  for each row execute function private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Mouvements de stock (historique, jamais modifié)
-- -----------------------------------------------------------------------------
create table public.stock_movements (
  id             bigint generated always as identity primary key,
  household_id   uuid not null references public.households (id) on delete cascade,
  item_id        uuid references public.items (id) on delete set null,
  item_name      text not null,
  delta          numeric(12, 3) not null,
  quantity_after numeric(12, 3) not null check (quantity_after >= 0),
  reason         text not null check (reason in (
                   'creation', 'ajout', 'consommation', 'correction', 'perte', 'courses')),
  actor_id       uuid references auth.users (id) on delete set null,
  -- Clé d'idempotence fournie par l'app : un même geste rejoué ne compte qu'une fois.
  client_id      uuid unique,
  created_at     timestamptz not null default now()
);

create index stock_movements_household_idx on public.stock_movements (household_id, created_at desc);
create index stock_movements_item_idx on public.stock_movements (item_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Liste de courses (une par foyer)
-- -----------------------------------------------------------------------------
create table public.shopping_items (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  quantity     numeric(12, 3) check (quantity is null or quantity > 0),
  unit         text check (unit is null or unit in (
                 'piece', 'g', 'kg', 'ml', 'l', 'paquet', 'boite', 'bouteille')),
  item_id      uuid references public.items (id) on delete set null,
  checked      boolean not null default false,
  checked_at   timestamptz,
  checked_by   uuid references auth.users (id) on delete set null,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index shopping_items_household_idx on public.shopping_items (household_id, checked, created_at);
-- Un produit du stock n'apparaît qu'une fois dans les courses non cochées.
create unique index shopping_items_open_item_uidx
  on public.shopping_items (item_id) where item_id is not null and not checked;

create trigger shopping_items_touch before update on public.shopping_items
  for each row execute function private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- RLS et privilèges
-- -----------------------------------------------------------------------------
alter table public.items           enable row level security;
alter table public.stock_movements enable row level security;
alter table public.shopping_items  enable row level security;

revoke all on public.items, public.stock_movements, public.shopping_items from anon, authenticated;
grant select on public.items, public.stock_movements, public.shopping_items to authenticated;

create policy items_read on public.items for select to authenticated
  using (private.has_permission(household_id, 'inventory.read'));
create policy stock_movements_read on public.stock_movements for select to authenticated
  using (private.has_permission(household_id, 'inventory.read'));
create policy shopping_items_read on public.shopping_items for select to authenticated
  using (private.has_permission(household_id, 'shopping.read'));

-- -----------------------------------------------------------------------------
-- Fonctions internes
-- -----------------------------------------------------------------------------
create or replace function private.require(p_household uuid, p_permission text)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_household is null or not private.has_permission(p_household, p_permission) then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.clean_name(p_name text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(v) not between 1 and 120 then
    raise exception 'Nom invalide (1 à 120 caractères)' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC inventaire
-- -----------------------------------------------------------------------------

-- Crée (p_id null) ou modifie un produit. La quantité n'est fixée qu'à la
-- création ; ensuite elle ne change que par adjust_stock (historique complet).
create or replace function public.save_item(
  p_household    uuid,
  p_id           uuid,
  p_name         text,
  p_category     text,
  p_location     text,
  p_unit         text,
  p_quantity     numeric,
  p_min_quantity numeric,
  p_expires_on   date,
  p_notes        text
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id   uuid;
  v_name text := private.clean_name(p_name);
  v_qty  numeric := coalesce(p_quantity, 0);
begin
  perform private.require(p_household, 'inventory.write');
  if v_qty < 0 or (p_min_quantity is not null and p_min_quantity < 0) then
    raise exception 'Quantité invalide' using errcode = '22023';
  end if;

  if p_id is null then
    insert into public.items (household_id, name, category, location, unit, quantity,
                              min_quantity, expires_on, notes, created_by)
    values (p_household, v_name, coalesce(p_category, 'autre'), coalesce(p_location, 'placard'),
            coalesce(p_unit, 'piece'), v_qty, p_min_quantity, p_expires_on,
            nullif(btrim(p_notes), ''), auth.uid())
    returning id into v_id;

    if v_qty > 0 then
      insert into public.stock_movements (household_id, item_id, item_name, delta, quantity_after, reason, actor_id)
      values (p_household, v_id, v_name, v_qty, v_qty, 'creation', auth.uid());
    end if;
  else
    update public.items
    set name = v_name,
        category = coalesce(p_category, category),
        location = coalesce(p_location, location),
        unit = coalesce(p_unit, unit),
        min_quantity = p_min_quantity,
        expires_on = p_expires_on,
        notes = nullif(btrim(p_notes), '')
    where id = p_id and household_id = p_household
    returning id into v_id;
    if v_id is null then
      raise exception 'Produit introuvable' using errcode = 'P0002';
    end if;
  end if;
  return v_id;
exception
  when check_violation then
    raise exception 'Valeur invalide (catégorie, emplacement ou unité)' using errcode = '22023';
end;
$$;

-- Ajoute ou retire du stock. Jamais en dessous de zéro : le retrait est
-- plafonné à ce qui reste. Idempotent grâce à p_client_id.
create or replace function public.adjust_stock(
  p_item uuid, p_delta numeric, p_reason text, p_client_id uuid default null
) returns numeric
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item  public.items;
  v_new   numeric;
  v_delta numeric;
begin
  select * into v_item from public.items where id = p_item for update;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_item.household_id, 'inventory.write');

  -- Geste déjà enregistré (requête rejouée) : on renvoie l'état actuel.
  if p_client_id is not null and exists (
       select 1 from public.stock_movements m where m.client_id = p_client_id) then
    return v_item.quantity;
  end if;

  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000000 then
    raise exception 'Quantité invalide' using errcode = '22023';
  end if;
  if p_reason not in ('ajout', 'consommation', 'correction', 'perte', 'courses') then
    raise exception 'Motif invalide' using errcode = '22023';
  end if;

  v_new := greatest(v_item.quantity + p_delta, 0);
  v_delta := v_new - v_item.quantity;
  if v_delta = 0 then
    return v_new;
  end if;

  update public.items set quantity = v_new where id = p_item;
  insert into public.stock_movements
    (household_id, item_id, item_name, delta, quantity_after, reason, actor_id, client_id)
  values
    (v_item.household_id, p_item, v_item.name, v_delta, v_new, p_reason, auth.uid(), p_client_id);
  return v_new;
end;
$$;

create or replace function public.delete_item(p_item uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.items;
begin
  select * into v_item from public.items where id = p_item for update;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_item.household_id, 'inventory.delete');
  delete from public.items where id = p_item;
  perform private.audit(v_item.household_id, 'item.deleted', 'items', p_item::text,
                        jsonb_build_object('name', v_item.name));
end;
$$;

-- -----------------------------------------------------------------------------
-- RPC liste de courses
-- -----------------------------------------------------------------------------
create or replace function public.add_shopping_item(
  p_household uuid, p_name text, p_quantity numeric default null, p_unit text default null,
  p_item uuid default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require(p_household, 'shopping.write');
  if p_item is not null and not exists (
       select 1 from public.items where id = p_item and household_id = p_household) then
    raise exception 'Produit introuvable' using errcode = 'P0002';
  end if;
  if p_quantity is not null and p_quantity <= 0 then
    raise exception 'Quantité invalide' using errcode = '22023';
  end if;

  insert into public.shopping_items (household_id, name, quantity, unit, item_id, created_by)
  values (p_household, private.clean_name(p_name), p_quantity, p_unit, p_item, auth.uid())
  returning id into v_id;
  return v_id;
exception
  when unique_violation then
    raise exception 'Ce produit est déjà dans la liste de courses' using errcode = '23505';
  when check_violation then
    raise exception 'Unité invalide' using errcode = '22023';
end;
$$;

-- Coche ou décoche. Si p_add_to_stock est fourni et que l'article est lié à
-- un produit, la quantité achetée est ajoutée au stock (motif « courses »).
create or replace function public.set_shopping_checked(
  p_id uuid, p_checked boolean, p_add_to_stock numeric default null, p_client_id uuid default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.shopping_items;
begin
  select * into v_row from public.shopping_items where id = p_id for update;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_row.household_id, 'shopping.write');

  update public.shopping_items
  set checked = p_checked,
      checked_at = case when p_checked then now() end,
      checked_by = case when p_checked then auth.uid() end
  where id = p_id;

  if p_checked and p_add_to_stock is not null and p_add_to_stock > 0 and v_row.item_id is not null then
    perform public.adjust_stock(v_row.item_id, p_add_to_stock, 'courses', p_client_id);
  end if;
exception
  when unique_violation then
    raise exception 'Ce produit est déjà dans la liste de courses' using errcode = '23505';
end;
$$;

create or replace function public.delete_shopping_item(p_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid;
begin
  select household_id into v_household from public.shopping_items where id = p_id for update;
  perform private.require(v_household, 'shopping.write');
  delete from public.shopping_items where id = p_id;
end;
$$;

create or replace function public.clear_checked_shopping(p_household uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform private.require(p_household, 'shopping.write');
  delete from public.shopping_items where household_id = p_household and checked;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Ajoute aux courses chaque produit dont le stock est au seuil minimal ou en
-- dessous (et absent de la liste). Renvoie le nombre d'articles ajoutés.
create or replace function public.add_low_stock_to_shopping(p_household uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  perform private.require(p_household, 'shopping.write');
  perform private.require(p_household, 'inventory.read');
  insert into public.shopping_items (household_id, name, quantity, unit, item_id, created_by)
  select i.household_id, i.name,
         nullif(greatest(i.min_quantity - i.quantity, 0), 0),
         case when i.min_quantity - i.quantity > 0 then i.unit end,
         i.id, auth.uid()
  from public.items i
  where i.household_id = p_household
    and i.min_quantity is not null
    and i.quantity <= i.min_quantity
    and not exists (select 1 from public.shopping_items s
                    where s.item_id = i.id and not s.checked)
  on conflict do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution
-- -----------------------------------------------------------------------------
revoke all on function private.require(uuid, text) from public;
grant execute on function private.require(uuid, text) to authenticated;

revoke all on function public.save_item(uuid, uuid, text, text, text, text, numeric, numeric, date, text) from public, anon;
revoke all on function public.adjust_stock(uuid, numeric, text, uuid) from public, anon;
revoke all on function public.delete_item(uuid) from public, anon;
revoke all on function public.add_shopping_item(uuid, text, numeric, text, uuid) from public, anon;
revoke all on function public.set_shopping_checked(uuid, boolean, numeric, uuid) from public, anon;
revoke all on function public.delete_shopping_item(uuid) from public, anon;
revoke all on function public.clear_checked_shopping(uuid) from public, anon;
revoke all on function public.add_low_stock_to_shopping(uuid) from public, anon;

grant execute on function public.save_item(uuid, uuid, text, text, text, text, numeric, numeric, date, text) to authenticated;
grant execute on function public.adjust_stock(uuid, numeric, text, uuid) to authenticated;
grant execute on function public.delete_item(uuid) to authenticated;
grant execute on function public.add_shopping_item(uuid, text, numeric, text, uuid) to authenticated;
grant execute on function public.set_shopping_checked(uuid, boolean, numeric, uuid) to authenticated;
grant execute on function public.delete_shopping_item(uuid) to authenticated;
grant execute on function public.clear_checked_shopping(uuid) to authenticated;
grant execute on function public.add_low_stock_to_shopping(uuid) to authenticated;
