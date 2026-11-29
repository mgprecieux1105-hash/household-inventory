-- =============================================================================
-- Household Inventory — migration 0001 : identité, foyers, rôles, permissions
-- =============================================================================
-- Principes :
--   * Toute table du schéma public a la RLS activée.
--   * Aucune écriture directe sur les tables sensibles : les changements passent
--     par des fonctions SECURITY DEFINER qui vérifient les droits de l'appelant.
--   * Les fonctions d'aide à l'autorisation vivent dans le schéma "private",
--     non exposé par l'API.
-- =============================================================================

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- -----------------------------------------------------------------------------
-- Utilitaire : mise à jour automatique de updated_at
-- -----------------------------------------------------------------------------
create or replace function private.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Profils (1 ligne par utilisateur authentifié, données minimales)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 80),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function private.touch_updated_at();

-- Création automatique du profil à l'inscription.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  v_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if v_name is null then
    v_name := split_part(coalesce(new.email, 'Utilisateur'), '@', 1);
  end if;
  insert into public.profiles (id, display_name)
  values (new.id, left(v_name, 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- -----------------------------------------------------------------------------
-- Rôles et permissions (référentiel fixe, géré uniquement par migration)
-- -----------------------------------------------------------------------------
create table public.roles (
  key   text primary key check (key ~ '^[a-z_]+$'),
  rank  smallint not null unique check (rank > 0),
  label text not null
);

create table public.permissions (
  key         text primary key check (key ~ '^[a-z_]+\.[a-z_]+$'),
  description text not null
);

create table public.role_permissions (
  role_key       text not null references public.roles (key) on delete cascade,
  permission_key text not null references public.permissions (key) on delete cascade,
  primary key (role_key, permission_key)
);

insert into public.roles (key, rank, label) values
  ('owner',  100, 'Propriétaire'),
  ('admin',   50, 'Administrateur'),
  ('member',  20, 'Membre'),
  ('viewer',  10, 'Lecteur');

insert into public.permissions (key, description) values
  ('household.read',    'Voir le foyer et ses données'),
  ('household.settings','Modifier les réglages du foyer'),
  ('household.delete',  'Supprimer le foyer'),
  ('members.read',      'Voir les membres'),
  ('members.manage',    'Inviter, modifier ou retirer des membres de rang inférieur'),
  ('inventory.read',    'Voir le stock'),
  ('inventory.write',   'Ajouter, modifier, consommer des produits'),
  ('inventory.delete',  'Supprimer des produits'),
  ('shopping.read',     'Voir les listes de courses'),
  ('shopping.write',    'Modifier les listes de courses'),
  ('sessions.manage',   'Lancer et valider un inventaire périodique'),
  ('audit.read',        'Consulter le journal d''audit du foyer');

insert into public.role_permissions (role_key, permission_key)
select 'owner', key from public.permissions
union all
select 'admin', key from public.permissions where key not in ('household.delete')
union all
select 'member', key from public.permissions
  where key in ('household.read','members.read','inventory.read','inventory.write',
                'shopping.read','shopping.write')
union all
select 'viewer', key from public.permissions
  where key in ('household.read','members.read','inventory.read','shopping.read');

-- -----------------------------------------------------------------------------
-- Foyers
-- -----------------------------------------------------------------------------
create table public.households (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  owner_id   uuid not null references auth.users (id) on delete restrict,
  timezone   text not null default 'Europe/Paris',
  settings   jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index households_owner_idx on public.households (owner_id);

create trigger households_touch before update on public.households
  for each row execute function private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Appartenance aux foyers
-- -----------------------------------------------------------------------------
create table public.household_members (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id      uuid not null references auth.users (id) on delete cascade,
  role_key     text not null references public.roles (key),
  status       text not null default 'active' check (status in ('active', 'removed')),
  joined_at    timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (household_id, user_id)
);

-- Un seul propriétaire actif par foyer.
create unique index household_members_one_owner
  on public.household_members (household_id)
  where role_key = 'owner' and status = 'active';

create index household_members_user_idx
  on public.household_members (user_id) where status = 'active';

create trigger household_members_touch before update on public.household_members
  for each row execute function private.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Invitations (le jeton n'est jamais stocké en clair)
-- -----------------------------------------------------------------------------
create table public.household_invitations (
  id           uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  email        text not null check (email = lower(btrim(email)) and email like '%_@_%'),
  role_key     text not null references public.roles (key) check (role_key <> 'owner'),
  token_hash   text not null unique,
  invited_by   uuid not null references auth.users (id) on delete cascade,
  expires_at   timestamptz not null,
  accepted_at  timestamptz,
  accepted_by  uuid references auth.users (id) on delete set null,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now()
);

create index household_invitations_household_idx
  on public.household_invitations (household_id);

-- -----------------------------------------------------------------------------
-- Journal d'audit (ajout seul)
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id           bigint generated always as identity primary key,
  household_id uuid references public.households (id) on delete cascade,
  actor_id     uuid references auth.users (id) on delete set null,
  action       text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  target_table text,
  target_id    text,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);

create index audit_logs_household_idx on public.audit_logs (household_id, created_at desc);

create or replace function private.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'audit_logs est en ajout seul' using errcode = '42501';
end;
$$;

create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function private.forbid_mutation();

create or replace function private.audit(
  p_household uuid, p_action text, p_table text, p_target text, p_meta jsonb default '{}'::jsonb
) returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (household_id, actor_id, action, target_table, target_id, metadata)
  values (p_household, auth.uid(), p_action, p_table, p_target, coalesce(p_meta, '{}'::jsonb));
$$;

-- -----------------------------------------------------------------------------
-- Fonctions d'autorisation (SECURITY DEFINER pour éviter la récursion RLS)
-- -----------------------------------------------------------------------------
create or replace function private.member_rank(p_household uuid)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select r.rank
  from public.household_members m
  join public.roles r on r.key = m.role_key
  where m.household_id = p_household
    and m.user_id = auth.uid()
    and m.status = 'active';
$$;

create or replace function private.is_member(p_household uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.household_members m
    where m.household_id = p_household
      and m.user_id = auth.uid()
      and m.status = 'active'
  );
$$;

create or replace function private.has_permission(p_household uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members m
    join public.role_permissions rp on rp.role_key = m.role_key
    where m.household_id = p_household
      and m.user_id = auth.uid()
      and m.status = 'active'
      and rp.permission_key = p_permission
  );
$$;

-- Partage d'au moins un foyer actif avec un autre utilisateur.
create or replace function private.shares_household_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members me
    join public.household_members other
      on other.household_id = me.household_id and other.status = 'active'
    where me.user_id = auth.uid() and me.status = 'active'
      and other.user_id = p_user
  );
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.has_permission(uuid, text) to authenticated;
grant execute on function private.shares_household_with(uuid) to authenticated;
grant execute on function private.member_rank(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.profiles              enable row level security;
alter table public.roles                 enable row level security;
alter table public.permissions           enable row level security;
alter table public.role_permissions      enable row level security;
alter table public.households            enable row level security;
alter table public.household_members     enable row level security;
alter table public.household_invitations enable row level security;
alter table public.audit_logs            enable row level security;

-- Par défaut, aucun privilège : on n'accorde que le strict nécessaire.
revoke all on public.profiles, public.roles, public.permissions, public.role_permissions,
  public.households, public.household_members, public.household_invitations,
  public.audit_logs from anon, authenticated;

grant select on public.roles, public.permissions, public.role_permissions to authenticated;
grant select on public.profiles, public.households, public.household_members,
  public.household_invitations, public.audit_logs to authenticated;
grant update (display_name) on public.profiles to authenticated;
grant update (name, timezone, settings) on public.households to authenticated;

create policy roles_read on public.roles for select to authenticated using (true);
create policy permissions_read on public.permissions for select to authenticated using (true);
create policy role_permissions_read on public.role_permissions for select to authenticated using (true);

create policy profiles_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_household_with(id));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy households_read on public.households for select to authenticated
  using (private.is_member(id));
create policy households_update on public.households for update to authenticated
  using (private.has_permission(id, 'household.settings'))
  with check (private.has_permission(id, 'household.settings'));

create policy members_read on public.household_members for select to authenticated
  using (private.has_permission(household_id, 'members.read'));

create policy invitations_read on public.household_invitations for select to authenticated
  using (private.has_permission(household_id, 'members.manage'));

create policy audit_read on public.audit_logs for select to authenticated
  using (household_id is not null and private.has_permission(household_id, 'audit.read'));

-- -----------------------------------------------------------------------------
-- RPC : opérations métier (toutes vérifient l'appelant côté serveur)
-- -----------------------------------------------------------------------------
create or replace function public.create_household(p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if p_name is null or char_length(btrim(p_name)) not between 1 and 80 then
    raise exception 'Nom de foyer invalide' using errcode = '22023';
  end if;

  insert into public.households (name, owner_id)
  values (btrim(p_name), v_uid)
  returning id into v_id;

  insert into public.household_members (household_id, user_id, role_key)
  values (v_id, v_uid, 'owner');

  perform private.audit(v_id, 'household.created', 'households', v_id::text,
                        jsonb_build_object('name', btrim(p_name)));
  return v_id;
end;
$$;

create or replace function public.create_invitation(p_household uuid, p_email text, p_role text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rank      smallint := private.member_rank(p_household);
  v_role_rank smallint;
  v_token     text;
  v_email     text := lower(btrim(p_email));
begin
  if not private.has_permission(p_household, 'members.manage') then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  select rank into v_role_rank from public.roles where key = p_role;
  if v_role_rank is null or p_role = 'owner' then
    raise exception 'Rôle invalide' using errcode = '22023';
  end if;
  if v_role_rank >= v_rank then
    raise exception 'Impossible d''attribuer un rôle égal ou supérieur au sien' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse e-mail invalide' using errcode = '22023';
  end if;

  v_token := encode(extensions.gen_random_bytes(24), 'hex');

  insert into public.household_invitations
    (household_id, email, role_key, token_hash, invited_by, expires_at)
  values
    (p_household, v_email, p_role, encode(extensions.digest(v_token, 'sha256'), 'hex'),
     auth.uid(), now() + interval '7 days');

  perform private.audit(p_household, 'invitation.created', 'household_invitations', null,
                        jsonb_build_object('role', p_role));
  return v_token;
end;
$$;

create or replace function public.accept_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid   uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_inv   public.household_invitations;
begin
  if v_uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select * into v_inv
  from public.household_invitations
  where token_hash = encode(extensions.digest(coalesce(p_token, ''), 'sha256'), 'hex')
  for update;

  if not found
     or v_inv.accepted_at is not null
     or v_inv.revoked_at is not null
     or v_inv.expires_at < now()
     or v_inv.email <> v_email then
    -- Message volontairement générique : ne révèle pas pourquoi.
    raise exception 'Invitation invalide ou expirée' using errcode = '42501';
  end if;

  insert into public.household_members (household_id, user_id, role_key, status)
  values (v_inv.household_id, v_uid, v_inv.role_key, 'active')
  on conflict (household_id, user_id) do update
    set role_key = excluded.role_key, status = 'active', joined_at = now()
    where public.household_members.status = 'removed';

  if not found then
    raise exception 'Déjà membre de ce foyer' using errcode = '23505';
  end if;

  update public.household_invitations
  set accepted_at = now(), accepted_by = v_uid
  where id = v_inv.id;

  perform private.audit(v_inv.household_id, 'member.joined', 'household_members', v_uid::text,
                        jsonb_build_object('role', v_inv.role_key));
  return v_inv.household_id;
end;
$$;

create or replace function public.change_member_role(p_household uuid, p_user uuid, p_role text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rank        smallint := private.member_rank(p_household);
  v_target_rank smallint;
  v_new_rank    smallint;
begin
  if not private.has_permission(p_household, 'members.manage') then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  if p_user = auth.uid() then
    raise exception 'Impossible de modifier son propre rôle' using errcode = '42501';
  end if;

  select r.rank into v_target_rank
  from public.household_members m join public.roles r on r.key = m.role_key
  where m.household_id = p_household and m.user_id = p_user and m.status = 'active'
  for update of m;
  if v_target_rank is null then
    raise exception 'Membre introuvable' using errcode = 'P0002';
  end if;

  select rank into v_new_rank from public.roles where key = p_role;
  if v_new_rank is null or p_role = 'owner' then
    raise exception 'Rôle invalide (utiliser transfer_ownership pour le propriétaire)' using errcode = '22023';
  end if;
  if v_target_rank >= v_rank or v_new_rank >= v_rank then
    raise exception 'Action non autorisée sur un rang égal ou supérieur' using errcode = '42501';
  end if;

  update public.household_members set role_key = p_role
  where household_id = p_household and user_id = p_user;

  perform private.audit(p_household, 'member.role_changed', 'household_members', p_user::text,
                        jsonb_build_object('role', p_role));
end;
$$;

create or replace function public.remove_member(p_household uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := auth.uid();
  v_rank        smallint := private.member_rank(p_household);
  v_target_role text;
  v_target_rank smallint;
begin
  select m.role_key, r.rank into v_target_role, v_target_rank
  from public.household_members m join public.roles r on r.key = m.role_key
  where m.household_id = p_household and m.user_id = p_user and m.status = 'active'
  for update of m;

  if v_target_rank is null or v_rank is null then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;
  if v_target_role = 'owner' then
    raise exception 'Le propriétaire doit d''abord transférer la propriété' using errcode = '42501';
  end if;
  -- Un membre peut quitter le foyer ; sinon il faut members.manage et un rang supérieur.
  if p_user <> v_uid and not (private.has_permission(p_household, 'members.manage')
                              and v_target_rank < v_rank) then
    raise exception 'Action non autorisée' using errcode = '42501';
  end if;

  update public.household_members set status = 'removed'
  where household_id = p_household and user_id = p_user;

  perform private.audit(p_household,
                        case when p_user = v_uid then 'member.left' else 'member.removed' end,
                        'household_members', p_user::text);
end;
$$;

create or replace function public.transfer_ownership(p_household uuid, p_new_owner uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not exists (select 1 from public.household_members
                 where household_id = p_household and user_id = v_uid
                   and role_key = 'owner' and status = 'active'
                 for update) then
    raise exception 'Seul le propriétaire peut transférer la propriété' using errcode = '42501';
  end if;
  if p_new_owner = v_uid or not exists (
       select 1 from public.household_members
       where household_id = p_household and user_id = p_new_owner and status = 'active'
       for update) then
    raise exception 'Le nouveau propriétaire doit être un membre actif' using errcode = '22023';
  end if;

  update public.household_members set role_key = 'admin'
  where household_id = p_household and user_id = v_uid;
  update public.household_members set role_key = 'owner'
  where household_id = p_household and user_id = p_new_owner;
  update public.households set owner_id = p_new_owner where id = p_household;

  perform private.audit(p_household, 'household.ownership_transferred', 'households',
                        p_household::text, jsonb_build_object('new_owner', p_new_owner));
end;
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.create_invitation(uuid, text, text) from public, anon;
revoke all on function public.accept_invitation(text) from public, anon;
revoke all on function public.change_member_role(uuid, uuid, text) from public, anon;
revoke all on function public.remove_member(uuid, uuid) from public, anon;
revoke all on function public.transfer_ownership(uuid, uuid) from public, anon;

grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_invitation(uuid, text, text) to authenticated;
grant execute on function public.accept_invitation(text) to authenticated;
grant execute on function public.change_member_role(uuid, uuid, text) to authenticated;
grant execute on function public.remove_member(uuid, uuid) to authenticated;
grant execute on function public.transfer_ownership(uuid, uuid) to authenticated;
