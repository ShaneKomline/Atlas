-- ─────────────────────────────────────────────────────────────────────────────
-- Table privileges.
--
-- A hosted Supabase project grants these to anon/authenticated as part of its
-- bootstrap and leans on RLS to do the restricting. Granting them explicitly
-- here means (a) the migrations also apply to a plain Postgres, and (b) the
-- verification suite proves that a refused write was refused by a *policy*,
-- not by a missing grant — which would be a false pass.
-- ─────────────────────────────────────────────────────────────────────────────

grant usage on schema public to anon, authenticated, service_role;

-- RLS decides what is actually visible or writable; these grants only make the
-- tables reachable so the policies are what does the work.
grant select, insert, update, delete on all tables in schema public
  to authenticated;
grant select on all tables in schema public to anon;
grant usage, select on all sequences in schema public to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

grant execute on all functions in schema public to anon, authenticated, service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant select on tables to anon;
alter default privileges in schema public
  grant all on tables to service_role;
alter default privileges in schema public
  grant usage, select on sequences to anon, authenticated, service_role;

-- `role_capability` is migration-managed reference data: readable, never writable
-- from the API. RLS already denies writes; revoking makes that explicit.
revoke insert, update, delete on role_capability from anon, authenticated;

-- The audit trail is append-only. RLS has no update/delete policy, and revoking
-- the privilege as well means neither layer alone is load-bearing.
revoke update, delete on audit_event from anon, authenticated;
