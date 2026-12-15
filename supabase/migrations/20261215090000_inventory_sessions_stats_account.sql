-- =============================================================================
-- Household Inventory — migration 0003 : inventaire périodique, statistiques,
-- suppression de compte
-- =============================================================================
-- Mêmes principes que 0001/0002 : RLS partout, écritures via des fonctions qui
-- vérifient l'appelant, chaque variation de stock tracée dans stock_movements.
-- =============================================================================

-- Journal d'audit : toujours en ajout seul pour les requêtes, mais les
-- actions des clés étrangères (suppression d'un foyer, effacement d'un compte
-- qui anonymise actor_id) doivent pouvoir s'appliquer. Elles s'exécutent dans
-- un déclencheur interne, donc à une profondeur > 1.
create or replace function private.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if pg_trigger_depth() > 1 then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;
  raise exception 'audit_logs est en ajout seul' using errcode = '42501';
end;
$$;

-- Nouveau motif de mouvement : correction issue d'un inventaire validé.
alter table public.stock_movements drop constraint if exists stock_movements_reason_check;
alter table public.stock_movements add constraint stock_movements_reason_check check (reason in (
  'creation', 'ajout', 'consommation', 'correction', 'perte', 'courses', 'inventaire'));

-- -----------------------------------------------------------------------------
-- Inventaire périodique : une session ouverte par foyer, une ligne par produit
-- -----------------------------------------------------------------------------
create table public.inventory_sessions (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  status       text not null default 'open' check (status in ('open', 'validated', 'cancelled')),
  started_by   uuid references auth.users (id) on delete set null,
  started_at   timestamptz not null default now(),
  closed_by    uuid references auth.users (id) on delete set null,
  closed_at    timestamptz,
  corrections  integer
);

create unique index inventory_sessions_one_open
  on public.inventory_sessions (household_id) where status = 'open';
create index inventory_sessions_household_idx
  on public.inventory_sessions (household_id, started_at desc);

create table public.inventory_counts (
  session_id   uuid not null references public.inventory_sessions (id) on delete cascade,
  item_id      uuid not null references public.items (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  expected     numeric(12, 3) not null,
  counted      numeric(12, 3) check (counted is null or counted >= 0),
  counted_by   uuid references auth.users (id) on delete set null,
  counted_at   timestamptz,
  primary key (session_id, item_id)
);

create index inventory_counts_household_idx on public.inventory_counts (household_id);

alter table public.inventory_sessions enable row level security;
alter table public.inventory_counts   enable row level security;
revoke all on public.inventory_sessions, public.inventory_counts from anon, authenticated;
grant select on public.inventory_sessions, public.inventory_counts to authenticated;

create policy inventory_sessions_read on public.inventory_sessions for select to authenticated
  using (private.has_permission(household_id, 'inventory.read'));
create policy inventory_counts_read on public.inventory_counts for select to authenticated
  using (private.has_permission(household_id, 'inventory.read'));

-- Lance un inventaire : photographie les quantités actuelles de chaque produit.
create or replace function public.start_inventory(p_household uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  perform private.require(p_household, 'sessions.manage');
  insert into public.inventory_sessions (household_id, started_by)
  values (p_household, auth.uid())
  returning id into v_id;

  insert into public.inventory_counts (session_id, item_id, household_id, expected)
  select v_id, i.id, i.household_id, i.quantity
  from public.items i where i.household_id = p_household;

  perform private.audit(p_household, 'inventory.started', 'inventory_sessions', v_id::text);
  return v_id;
exception
  when unique_violation then
    raise exception 'Un inventaire est déjà en cours' using errcode = '23505';
end;
$$;

-- Enregistre (ou efface, p_counted null) la quantité comptée d'un produit.
-- Ouvert aux membres qui peuvent modifier le stock : on compte à plusieurs.
create or replace function public.set_inventory_count(p_session uuid, p_item uuid, p_counted numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.inventory_sessions;
  v_item    public.items;
begin
  select * into v_session from public.inventory_sessions where id = p_session;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_session.household_id, 'inventory.write');
  if v_session.status <> 'open' then
    raise exception 'Cet inventaire est terminé' using errcode = '22023';
  end if;
  if p_counted is not null and (p_counted < 0 or p_counted > 1000000) then
    raise exception 'Quantité invalide' using errcode = '22023';
  end if;

  update public.inventory_counts
  set counted = p_counted,
      counted_by = case when p_counted is null then null else auth.uid() end,
      counted_at = case when p_counted is null then null else now() end
  where session_id = p_session and item_id = p_item;

  if not found then
    -- Produit créé après le début de l'inventaire : on l'ajoute à la session.
    select * into v_item from public.items
    where id = p_item and household_id = v_session.household_id;
    if not found then
      raise exception 'Produit introuvable' using errcode = 'P0002';
    end if;
    insert into public.inventory_counts (session_id, item_id, household_id, expected, counted, counted_by, counted_at)
    values (p_session, p_item, v_session.household_id, v_item.quantity, p_counted,
            case when p_counted is null then null else auth.uid() end,
            case when p_counted is null then null else now() end);
  end if;
end;
$$;

-- Valide : chaque produit compté prend la quantité comptée (mouvement
-- « inventaire »). Les produits non comptés ne changent pas.
create or replace function public.validate_inventory(p_session uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.inventory_sessions;
  v_line    record;
  v_count   integer := 0;
begin
  select * into v_session from public.inventory_sessions where id = p_session for update;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_session.household_id, 'sessions.manage');
  if v_session.status <> 'open' then
    raise exception 'Cet inventaire est terminé' using errcode = '22023';
  end if;

  for v_line in
    select c.counted, i.id, i.name, i.quantity
    from public.inventory_counts c
    join public.items i on i.id = c.item_id
    where c.session_id = p_session and c.counted is not null and c.counted <> i.quantity
    for update of i
  loop
    update public.items set quantity = v_line.counted where id = v_line.id;
    insert into public.stock_movements
      (household_id, item_id, item_name, delta, quantity_after, reason, actor_id)
    values
      (v_session.household_id, v_line.id, v_line.name, v_line.counted - v_line.quantity,
       v_line.counted, 'inventaire', auth.uid());
    v_count := v_count + 1;
  end loop;

  update public.inventory_sessions
  set status = 'validated', closed_by = auth.uid(), closed_at = now(), corrections = v_count
  where id = p_session;

  perform private.audit(v_session.household_id, 'inventory.validated', 'inventory_sessions',
                        p_session::text, jsonb_build_object('corrections', v_count));
  return v_count;
end;
$$;

create or replace function public.cancel_inventory(p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.inventory_sessions;
begin
  select * into v_session from public.inventory_sessions where id = p_session for update;
  if not found then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  perform private.require(v_session.household_id, 'sessions.manage');
  if v_session.status <> 'open' then
    raise exception 'Cet inventaire est terminé' using errcode = '22023';
  end if;
  update public.inventory_sessions
  set status = 'cancelled', closed_by = auth.uid(), closed_at = now()
  where id = p_session;
end;
$$;

-- Fréquence souhaitée de l'inventaire (en jours, null = pas de rappel).
create or replace function public.set_inventory_frequency(p_household uuid, p_days integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require(p_household, 'sessions.manage');
  if p_days is not null and p_days not between 1 and 365 then
    raise exception 'Fréquence invalide (1 à 365 jours)' using errcode = '22023';
  end if;
  update public.households
  set settings = case when p_days is null then settings - 'inventory_every_days'
                      else settings || jsonb_build_object('inventory_every_days', p_days) end
  where id = p_household;
end;
$$;

-- -----------------------------------------------------------------------------
-- Statistiques (lecture seule, à travers la RLS de l'appelant)
-- -----------------------------------------------------------------------------
create or replace function public.household_stats(p_household uuid, p_days integer default 30)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_since timestamptz;
  v_result jsonb;
begin
  if not private.has_permission(p_household, 'inventory.read') then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 366 then
    raise exception 'Période invalide' using errcode = '22023';
  end if;
  v_since := now() - make_interval(days => p_days);

  with m as (
    select sm.*, i.category, i.unit
    from public.stock_movements sm
    left join public.items i on i.id = sm.item_id
    where sm.household_id = p_household and sm.created_at >= v_since
  )
  select jsonb_build_object(
    'days', p_days,
    'by_reason', coalesce((
      select jsonb_object_agg(reason, n) from (
        select reason, count(*) as n from m group by reason) r), '{}'::jsonb),
    'top_consumed', coalesce((
      select jsonb_agg(t order by t.gestures desc, t.name) from (
        select coalesce(m.item_id::text, m.item_name) as key, max(m.item_name) as name,
               max(m.unit) as unit, count(*) as gestures, sum(-m.delta) as quantity
        from m where m.reason = 'consommation'
        group by coalesce(m.item_id::text, m.item_name)
        order by count(*) desc, max(m.item_name) limit 5) t), '[]'::jsonb),
    'losses', coalesce((
      select jsonb_agg(t order by t.quantity desc) from (
        select max(m.item_name) as name, max(m.unit) as unit, sum(-m.delta) as quantity
        from m where m.reason = 'perte'
        group by coalesce(m.item_id::text, m.item_name)
        order by sum(-m.delta) desc limit 5) t), '[]'::jsonb),
    'by_category', coalesce((
      select jsonb_object_agg(category, n) from (
        select coalesce(m.category, 'autre') as category, count(*) as n
        from m where m.reason = 'consommation'
        group by coalesce(m.category, 'autre')) c), '{}'::jsonb),
    'weekly', coalesce((
      select jsonb_agg(w order by w.week) from (
        select to_char(date_trunc('week', m.created_at at time zone 'Europe/Paris'), 'YYYY-MM-DD') as week,
               count(*) filter (where m.reason = 'consommation') as consumed,
               count(*) filter (where m.reason in ('ajout', 'courses', 'creation')) as added
        from m group by 1) w), '[]'::jsonb),
    'shopping_bought', (
      select count(*) from public.shopping_items s
      where s.household_id = p_household and s.checked and s.checked_at >= v_since),
    'stock', (
      select jsonb_build_object(
        'items', count(*),
        'low', count(*) filter (where i.min_quantity is not null and i.quantity <= i.min_quantity),
        'empty', count(*) filter (where i.quantity = 0),
        'expired', count(*) filter (where i.expires_on < (now() at time zone 'Europe/Paris')::date and i.quantity > 0))
      from public.items i where i.household_id = p_household)
  ) into v_result;
  return v_result;
end;
$$;

-- -----------------------------------------------------------------------------
-- Suppression de compte (droit à l'effacement, RGPD art. 17)
-- -----------------------------------------------------------------------------
-- Pour chaque foyer dont l'utilisateur est propriétaire : la propriété passe au
-- membre de plus haut rang (le plus ancien à rang égal) ; s'il est seul, le
-- foyer et toutes ses données sont supprimés. Puis le compte est supprimé :
-- profil et appartenances partent en cascade, les traces d'historique
-- (mouvements, journal) restent mais ne pointent plus vers lui.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_household uuid;
  v_successor uuid;
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  for v_household in
    select household_id from public.household_members
    where user_id = v_uid and status = 'active' and role_key = 'owner'
  loop
    select m.user_id into v_successor
    from public.household_members m
    join public.roles r on r.key = m.role_key
    where m.household_id = v_household and m.status = 'active' and m.user_id <> v_uid
    order by r.rank desc, m.joined_at
    limit 1;

    if v_successor is null then
      delete from public.households where id = v_household;
    else
      update public.household_members set status = 'removed'
      where household_id = v_household and user_id = v_uid;
      update public.household_members set role_key = 'owner'
      where household_id = v_household and user_id = v_successor;
      update public.households set owner_id = v_successor where id = v_household;
      perform private.audit(v_household, 'household.ownership_transferred', 'households',
                            v_household::text,
                            jsonb_build_object('new_owner', v_successor, 'reason', 'account_deleted'));
    end if;
  end loop;

  delete from auth.users where id = v_uid;
end;
$$;

-- -----------------------------------------------------------------------------
-- Droits d'exécution
-- -----------------------------------------------------------------------------
revoke all on function public.start_inventory(uuid) from public, anon;
revoke all on function public.set_inventory_count(uuid, uuid, numeric) from public, anon;
revoke all on function public.validate_inventory(uuid) from public, anon;
revoke all on function public.cancel_inventory(uuid) from public, anon;
revoke all on function public.set_inventory_frequency(uuid, integer) from public, anon;
revoke all on function public.household_stats(uuid, integer) from public, anon;
revoke all on function public.delete_my_account() from public, anon;

grant execute on function public.start_inventory(uuid) to authenticated;
grant execute on function public.set_inventory_count(uuid, uuid, numeric) to authenticated;
grant execute on function public.validate_inventory(uuid) to authenticated;
grant execute on function public.cancel_inventory(uuid) to authenticated;
grant execute on function public.set_inventory_frequency(uuid, integer) to authenticated;
grant execute on function public.household_stats(uuid, integer) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
