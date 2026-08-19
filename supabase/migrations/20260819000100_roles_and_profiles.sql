-- ─────────────────────────────────────────────────────────────────────────────
-- Roles, profiles and the capability model.
--
-- Handoff §4 (role switcher) and §6 invariant 1. The design prototype's role
-- switcher was a dropdown; here a role is a property of an authenticated user,
-- and the capability table lives in the database so that Row Level Security can
-- consult it. `src/lib/roles.ts` mirrors this table for the UI — the two must be
-- changed together, and `capability_matrix()` below is the machine-readable copy
-- the app checks itself against.
-- ─────────────────────────────────────────────────────────────────────────────

create type app_role as enum (
  'director',      -- Director, Stormwater Technology  (the prototype's "Shane Decker")
  'engineering',   -- Engineering Reviewer — technical approval authority
  'rnd',           -- R&D / Laboratory — stage-gate owner
  'sales',         -- Sales / Business Development — commercial view
  'admin',         -- Administrator — configuration & audit
  'executive',     -- Executive Viewer — portfolio oversight, view only
  'readonly'       -- Read Only User
);

create type app_capability as enum (
  'commit',             -- commit any staged value into the record
  'write_standing',     -- move an official approval status (the narrowest gate)
  'confirm_screening',  -- confirm extracted intake values so analysis may run
  'advance_gate',       -- advance an R&D stage gate
  'administer'          -- configuration, roles, connectors
);

/**
 * One row per (role, capability). Executive Viewer and Read Only appear nowhere
 * in this table — §4: they "must not see commit actions", and here they cannot
 * perform them either.
 */
create table role_capability (
  role       app_role       not null,
  capability app_capability not null,
  primary key (role, capability)
);

insert into role_capability (role, capability) values
  ('director',    'commit'),
  ('director',    'write_standing'),
  ('director',    'confirm_screening'),
  ('director',    'advance_gate'),
  ('engineering', 'commit'),
  ('engineering', 'write_standing'),
  ('engineering', 'confirm_screening'),
  ('rnd',         'commit'),
  ('rnd',         'confirm_screening'),
  ('rnd',         'advance_gate'),
  ('sales',       'confirm_screening'),
  ('admin',       'commit'),
  ('admin',       'write_standing'),
  ('admin',       'confirm_screening'),
  ('admin',       'advance_gate'),
  ('admin',       'administer');

/**
 * A person. `id` is the Supabase Auth user; the role is held here rather than in
 * JWT app_metadata so an administrator can change it without minting a new
 * token, and so RLS reads it from one authoritative place.
 */
create table profile (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  role        app_role not null default 'readonly',   -- least privilege by default
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

comment on column profile.role is
  'Least privilege by default: a new sign-up is readonly until an administrator grants a role.';

-- ── Helpers used by every policy ─────────────────────────────────────────────

/**
 * The signed-in user's role, or null when unauthenticated.
 *
 * SECURITY DEFINER so policies on other tables can call it without each caller
 * needing select rights on `profile`; `search_path` is pinned, which is required
 * for any definer function.
 */
create or replace function current_app_role()
returns app_role
language sql
stable
security definer
set search_path = public, auth
as $$
  select p.role from profile p where p.id = auth.uid();
$$;

/** The signed-in user's display name — what lands in `confirmed_by` and `actor`. */
create or replace function current_actor()
returns text
language sql
stable
security definer
set search_path = public, auth
as $$
  select coalesce(p.full_name, 'unknown') from profile p where p.id = auth.uid();
$$;

/** Does the signed-in user hold this capability? */
create or replace function has_capability(cap app_capability)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
      from role_capability rc
     where rc.capability = cap
       and rc.role = current_app_role()
  );
$$;

/** Exposed so the application can assert its own table matches the database's. */
create or replace function capability_matrix()
returns table (role app_role, capability app_capability)
language sql
stable
as $$
  select rc.role, rc.capability from role_capability rc order by rc.role, rc.capability;
$$;

-- ── New sign-ups get a profile automatically, at the lowest privilege ────────

create or replace function handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  insert into public.profile (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    'readonly'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_auth_user();

-- ── RLS ──────────────────────────────────────────────────────────────────────

alter table profile         enable row level security;
alter table role_capability enable row level security;

-- Everyone signed in can see who is who; only an administrator changes a role.
create policy profile_select_authenticated on profile
  for select to authenticated using (true);

create policy profile_update_self_name on profile
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid() and role = (select p.role from profile p where p.id = auth.uid()));

create policy profile_admin_all on profile
  for all to authenticated
  using (has_capability('administer'))
  with check (has_capability('administer'));

create policy role_capability_select on role_capability
  for select to authenticated using (true);
-- No insert/update/delete policy: the capability matrix is migration-managed.
