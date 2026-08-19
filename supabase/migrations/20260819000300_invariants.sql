-- ─────────────────────────────────────────────────────────────────────────────
-- The invariants, in the database — handoff §6, "Invariants to enforce in code,
-- not just UI."
--
-- The application also checks these (src/db/guards.ts) so it can disable a
-- control and explain why. But a check that lives only in the application is a
-- suggestion: anything holding a connection could bypass it. These triggers are
-- the actual boundary, and they hold for the app, a psql session, a future
-- worker, or the Supabase table editor alike.
-- ─────────────────────────────────────────────────────────────────────────────

-- ── Invariant 1 ──────────────────────────────────────────────────────────────
-- approval_record.standing may only be written by a request carrying a
-- confirmed_by user with a Regulatory/Admin role. Watcher and AI paths may only
-- write staged rows.

create or replace function enforce_standing_confirmation()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  changing_standing boolean;
begin
  changing_standing := (tg_op = 'INSERT')
    or (new.standing is distinct from old.standing)
    or (new.do_not_represent is distinct from old.do_not_represent);

  if not changing_standing then
    return new;
  end if;

  -- A row may be *staged* with no confirmation (that is what seeding and any
  -- automated path do), but it is then not official.
  if new.confirmed_by is null then
    if tg_op = 'UPDATE' and old.confirmed_by is not null then
      raise exception
        'Invariant 1: an official status cannot be un-confirmed in place. Supersede the record instead.';
    end if;
    return new;
  end if;

  -- Claiming confirmation requires a signed-in user who holds the capability,
  -- and the name recorded must be their own — you cannot confirm as someone else.
  if auth.uid() is null then
    raise exception
      'Invariant 1: confirming an official status requires an authenticated user.';
  end if;

  if not has_capability('write_standing') then
    raise exception
      'Invariant 1: role % may not move an official status; this requires a Regulatory reviewer or an Administrator.',
      coalesce(current_app_role()::text, 'anonymous');
  end if;

  if new.confirmed_by is distinct from current_actor() then
    raise exception
      'Invariant 1: confirmed_by must be the confirming user (%), not %.',
      current_actor(), new.confirmed_by;
  end if;

  new.confirmed_at := coalesce(new.confirmed_at, now());
  new.version      := coalesce(old.version, 0) + 1;
  new.updated_at   := now();
  return new;
end;
$$;

create trigger approval_record_confirmation
  before insert or update on approval_record
  for each row execute function enforce_standing_confirmation();

-- ── Invariant 2 ──────────────────────────────────────────────────────────────
-- A screening cannot advance to 'analyzed' while any extracted field is
-- unconfirmed.

create or replace function enforce_screening_confirmation()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  pending integer;
begin
  if new.status not in ('analyzed', 'memo_issued') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = new.status then
    return new;
  end if;

  select count(*) into pending
    from screening_field f
   where f.screening_id = new.id
     and f.confirmed = false;

  if pending > 0 then
    raise exception
      'Invariant 2: % extracted value(s) still need human confirmation before analysis.', pending;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

create trigger project_screening_confirmation
  before insert or update on project_screening
  for each row execute function enforce_screening_confirmation();

/**
 * An automated path cannot mint a confirmed value: every field arrives
 * unconfirmed, and confirming one records the signed-in user's own name.
 */
create or replace function enforce_field_staging()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'INSERT' then
    -- Drafts are always drafts on arrival, whatever the caller asked for.
    new.confirmed    := false;
    new.confirmed_by := null;
    new.confirmed_at := null;
    return new;
  end if;

  if new.confirmed and not old.confirmed then
    if not has_capability('confirm_screening') then
      raise exception
        'Invariant 2: role % may not confirm intake values.',
        coalesce(current_app_role()::text, 'anonymous');
    end if;
    new.confirmed_by := current_actor();
    new.confirmed_at := now();
  end if;

  return new;
end;
$$;

create trigger screening_field_staging
  before insert or update on screening_field
  for each row execute function enforce_field_staging();

-- ── Invariant 3 ──────────────────────────────────────────────────────────────
-- A disputed record, or one flagged do_not_represent, must warn against
-- representation. The database's job is to make the flag impossible to lose.

create or replace function enforce_representation_flag()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  -- A disputed record is never representable, regardless of what the caller sent.
  if new.standing in ('disputed', 'research') then
    new.do_not_represent := true;
  end if;
  return new;
end;
$$;

create trigger approval_record_representation
  before insert or update on approval_record
  for each row execute function enforce_representation_flag();

/** The Sales-facing read: every record with a reason not to quote it. */
create or replace view representation_guardrail as
  select
    r.id            as approval_record_id,
    reg.id          as registry_id,
    reg.short_name,
    reg.agency_name,
    j.state_code,
    r.product_id,
    r.standing,
    r.do_not_represent,
    case
      when r.do_not_represent and r.standing not in ('disputed','research')
        then 'Do not represent this record externally — it is flagged in the register pending written confirmation.'
      when r.standing in ('disputed','research')
        then 'This record is disputed. Do not quote or represent it until written confirmation is on file.'
      when r.standing in ('expired','denied')
        then 'This listing is expired or rescinded — it cannot be represented as current.'
    end as warning
  from approval_record r
  join registry reg on reg.id = r.registry_id
  left join jurisdiction j on j.id = reg.jurisdiction_id
  where r.do_not_represent
     or r.standing in ('disputed','research','expired','denied');

-- ── Invariant 4 ──────────────────────────────────────────────────────────────
-- Every status mutation writes an audit_event with before/after and actor.
-- A trigger rather than a convention, so no write path can forget.

create or replace function write_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  actor_name text;
  entity_key text;
begin
  actor_name := coalesce(current_actor(), current_user);
  entity_key := coalesce(
    case tg_op when 'DELETE' then (to_jsonb(old) ->> 'id') else (to_jsonb(new) ->> 'id') end,
    'unknown'
  );

  insert into audit_event (entity_type, entity_id, action, before, after, actor, source, reason)
  values (
    tg_table_name,
    entity_key,
    lower(tg_op),
    case when tg_op = 'INSERT' then null else to_jsonb(old) end,
    case when tg_op = 'DELETE' then null else to_jsonb(new) end,
    actor_name,
    case when auth.uid() is null then 'api' else 'ui' end,
    tg_argv[0]
  );

  return null;   -- AFTER trigger
end;
$$;

create trigger approval_record_audit
  after insert or update or delete on approval_record
  for each row execute function write_audit_event('Approval record change');

create trigger watch_diff_audit
  after insert or update or delete on watch_diff
  for each row execute function write_audit_event('Watcher diff review');

create trigger screening_field_audit
  after insert or update or delete on screening_field
  for each row execute function write_audit_event('Screening intake value');

create trigger project_screening_audit
  after insert or update or delete on project_screening
  for each row execute function write_audit_event('Project screening');

create trigger meeting_fact_audit
  after insert or update or delete on meeting_fact
  for each row execute function write_audit_event('Meeting fact review');

create trigger opportunity_task_audit
  after insert or update or delete on opportunity_task
  for each row execute function write_audit_event('Initiative task');

create trigger profile_audit
  after insert or update or delete on profile
  for each row execute function write_audit_event('User role change');

-- ── Staged-only guarantees for the automated paths ───────────────────────────

/** A watcher diff arrives staged and can only leave that state by review. */
create or replace function enforce_diff_staging()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'INSERT' then
    new.state       := 'staged';   -- never auto-applied, whatever the caller sent
    new.reviewed_by := null;
    new.reviewed_at := null;
    return new;
  end if;

  if new.state is distinct from old.state then
    if not has_capability('commit') then
      raise exception
        'A watcher diff may only be reviewed by a role that can commit; % cannot.',
        coalesce(current_app_role()::text, 'anonymous');
    end if;
    if new.state = 'dismissed' and coalesce(btrim(new.review_reason), '') = '' then
      raise exception 'Dismissing a diff requires a written reason.';
    end if;
    new.reviewed_by := current_actor();
    new.reviewed_at := now();
  end if;

  return new;
end;
$$;

create trigger watch_diff_staging
  before insert or update on watch_diff
  for each row execute function enforce_diff_staging();

/** A meeting fact is staged; a verbal claim never moves a status by itself. */
create or replace function enforce_meeting_fact_staging()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'INSERT' then
    new.state        := 'staged';
    new.confirmed_by := null;
    new.confirmed_at := null;
    return new;
  end if;

  if new.state is distinct from old.state and new.state = 'confirmed' then
    if not has_capability('commit') then
      raise exception 'Confirming a meeting fact requires a role that can commit.';
    end if;
    new.confirmed_by := current_actor();
    new.confirmed_at := now();
  end if;

  return new;
end;
$$;

create trigger meeting_fact_staging
  before insert or update on meeting_fact
  for each row execute function enforce_meeting_fact_staging();

-- ── Invariant 5 ──────────────────────────────────────────────────────────────
-- Records with expires_at within 180 days auto-generate a Tier-1 opportunity.
-- Idempotent, so it can run on a schedule (Supabase Cron) without duplicating.

create or replace function generate_expiry_opportunities(horizon_days integer default 180)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  created integer := 0;
begin
  with due as (
    select
      r.id            as record_id,
      reg.id          as registry_id,
      reg.short_name,
      reg.jurisdiction_id,
      r.product_id,
      r.expires_at,
      'expiry-' || r.id::text as opportunity_id
    from approval_record r
    join registry reg on reg.id = r.registry_id
    where r.expires_at is not null
      and r.expires_at <= (current_date + make_interval(days => horizon_days))
  ),
  inserted as (
    insert into opportunity (
      id, title, subtitle, tier, registry_id, product_id, standing,
      next_action, due_date, owner, why, status, auto_generated
    )
    select
      d.opportunity_id,
      d.short_name || ' — renewal before expiry',
      coalesce(d.short_name, '') || coalesce(' · ' || d.product_id, ''),
      1,
      d.registry_id,
      d.product_id,
      'expired',
      'Renew before ' || to_char(d.expires_at, 'DD Mon YYYY'),
      d.expires_at,
      'unassigned',
      'Generated automatically: this listing expires within '
        || horizon_days || ' days, so the renewal is paperwork-only work that protects existing revenue.',
      'open',
      true
    from due d
    on conflict (id) do nothing
    returning 1
  )
  select count(*) into created from inserted;

  return created;
end;
$$;

comment on function generate_expiry_opportunities is
  'Invariant 5 (§6). Idempotent — schedule it daily with Supabase Cron: select cron.schedule(''atlas-expiry-sweep'', ''0 6 * * *'', $$select generate_expiry_opportunities()$$);';
