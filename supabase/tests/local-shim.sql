-- ─────────────────────────────────────────────────────────────────────────────
-- Local-only stand-in for the parts of Supabase that a hosted project provides.
--
-- NOT a migration and never applied to Supabase: a real project already has the
-- auth schema, the anon/authenticated/service_role roles, and these grants. This
-- file exists so `npm run db:verify` can exercise the real migrations, policies
-- and triggers against a throwaway local Postgres.
-- ─────────────────────────────────────────────────────────────────────────────

create schema if not exists auth;

create table if not exists auth.users (
  id                 uuid primary key default gen_random_uuid(),
  email              text,
  raw_user_meta_data jsonb
);

/** Supabase reads the subject claim of the request's JWT. */
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin noinherit;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin noinherit bypassrls;
  end if;
end $$;

grant usage on schema auth to anon, authenticated, service_role;
grant select, insert on auth.users to authenticated, service_role;
