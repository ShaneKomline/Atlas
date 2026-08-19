-- ─────────────────────────────────────────────────────────────────────────────
-- The R&D delivery dashboard.
--
-- Models the executive dashboard deck (AquaShield R&D delivery dashboard,
-- 19 Aug 2026). It answers a different question from the stage-gate pipeline in
-- §5.11: not "what is the portfolio worth" but "what have we actually proved,
-- and what is genuinely committed".
--
-- The deck's best quality is that it refuses to blur those. It says "September
-- 10th design gate committed" in one breath and "~Sep 2 remains a planning
-- estimate" and "prototype date is not baselined" in the next. That distinction
-- is the whole value of the page to an executive, and in a live system it is
-- exactly the thing that erodes — an estimate quietly hardens into a commitment
-- as it gets repeated.
--
-- So `date_basis` is a column, not a note, and promoting a date to 'committed'
-- requires a named person who holds `advance_gate`. Nothing automated can do it:
-- the dashboard cannot show a commitment that nobody made.
-- ─────────────────────────────────────────────────────────────────────────────

create type delivery_status as enum ('at_risk', 'in_execution', 'early_stage', 'complete');

create type milestone_state as enum ('done', 'active', 'next', 'planned', 'blocked');

/**
 * How much weight a date carries.
 *
 *   committed     — someone has committed to it; requires a named confirmer
 *   estimate      — a planning number, useful but not a promise
 *   not_baselined — no date exists yet, and the dashboard says so out loud
 */
create type date_basis as enum ('committed', 'estimate', 'not_baselined');

create table rd_workstream (
  id              text primary key,                    -- 'xp', 'ap', 'af'
  name            text not null,                       -- 'AquaSwirl'
  subtitle        text,                                -- 'HDS / XP'
  program_id      text references rd_program (id),     -- link to the stage-gate portfolio
  status          delivery_status not null default 'early_stage',
  priority        integer,                             -- 1 = the deck's PRIORITY 1
  next_proof_point text,                               -- the single next thing that proves progress
  delivery_outlook text,                               -- the honest read, including what is undated
  working_target  text,                                -- e.g. '~70 gpm/ft²'
  headline        text,                                -- the detail page's one-line truth
  summary         text,
  owner           text,
  sort_order      integer not null default 0,
  updated_at      timestamptz not null default now()
);

comment on column rd_workstream.delivery_outlook is
  'The honest read for an executive — it must keep saying which dates are not baselined rather than smoothing them into a plan.';

create table rd_milestone (
  id             uuid primary key default gen_random_uuid(),
  workstream_id  text not null references rd_workstream (id) on delete cascade,
  label          text not null,                        -- 'Printer-ready CAD model'
  detail         text,
  state          milestone_state not null default 'planned',
  target_date    date,
  date_basis     date_basis not null default 'not_baselined',
  evidence       text,                                 -- what would prove this is done
  owner          text,
  sort_order     integer not null default 0,
  /** Required before `date_basis` may be 'committed' — see the trigger below. */
  committed_by   text,
  committed_at   timestamptz,
  updated_at     timestamptz not null default now()
);

create index rd_milestone_workstream_idx on rd_milestone (workstream_id, sort_order);

/** "Decisions now locked" and "Dependencies before test ready" from the deck. */
create table rd_note (
  id            uuid primary key default gen_random_uuid(),
  workstream_id text not null references rd_workstream (id) on delete cascade,
  kind          text not null check (kind in ('decision', 'dependency', 'risk')),
  body          text not null,
  sort_order    integer not null default 0
);

-- ── Meeting-derived proposals ────────────────────────────────────────────────
-- A recorded meeting is where most of these updates actually originate. Extend
-- the staged-fact table so a transcript can *propose* a change to a specific
-- milestone, rather than only producing prose nobody can act on.

alter table meeting_fact
  add column affects_workstream_id text references rd_workstream (id),
  add column affects_milestone_id  uuid references rd_milestone (id),
  /** The change being proposed, e.g. {"state":"done"} or {"target_date":"2026-09-10"}. */
  add column proposed_change       jsonb,
  add column confidence            confidence,
  /** Where in the transcript this came from, so a reviewer can check it. */
  add column quote                 text,
  add column source_label          text,
  /** Why a proposal was dismissed. Never overwrite the original claim. */
  add column review_reason          text;

alter table meeting
  add column source        text,        -- 'plaud' | 'teams' | 'upload' | 'manual'
  add column external_id   text,
  add column ingested_at   timestamptz not null default now(),
  add column raw_transcript text;

create unique index meeting_external_id_idx on meeting (source, external_id)
  where external_id is not null;

-- ── The date-basis guardrail ─────────────────────────────────────────────────

/**
 * A date becomes a commitment only when a person makes it one.
 *
 * This is the same shape as invariant 1 for approval standings: an automated
 * path may propose and stage, but only a named human holding the capability can
 * promote. Without it, the honest distinction the deck draws would survive
 * exactly as long as the first person who forgot it.
 */
create or replace function enforce_milestone_commitment()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if tg_op = 'UPDATE' and new.date_basis is not distinct from old.date_basis then
    new.updated_at := now();
    return new;
  end if;

  if new.date_basis <> 'committed' then
    -- Downgrading to an estimate is always allowed: admitting a date is soft is
    -- never the dangerous direction.
    new.committed_by := null;
    new.committed_at := null;
    new.updated_at   := now();
    return new;
  end if;

  if new.target_date is null then
    raise exception
      'A milestone cannot be committed without a date. Set a target date, or use basis ''estimate''.';
  end if;

  if auth.uid() is null then
    raise exception
      'Committing a milestone date requires an authenticated user — no automated path may commit a date.';
  end if;

  if not has_capability('advance_gate') then
    raise exception
      'Role % may not commit a milestone date; this requires an R&D or Director role.',
      coalesce(current_app_role()::text, 'anonymous');
  end if;

  if new.committed_by is distinct from current_actor() then
    raise exception
      'committed_by must be the committing user (%), not %.',
      current_actor(), new.committed_by;
  end if;

  new.committed_at := coalesce(new.committed_at, now());
  new.updated_at   := now();
  return new;
end;
$$;

create trigger rd_milestone_commitment
  before insert or update on rd_milestone
  for each row execute function enforce_milestone_commitment();

create trigger rd_milestone_audit
  after insert or update or delete on rd_milestone
  for each row execute function write_audit_event('R&D milestone change');

create trigger rd_workstream_audit
  after insert or update or delete on rd_workstream
  for each row execute function write_audit_event('R&D workstream change');

/**
 * Applies a confirmed meeting fact to the milestone it proposes changing.
 *
 * Called only from the confirm path, and it deliberately refuses to promote a
 * date to 'committed': a transcript is evidence that someone *said* a date, not
 * that the organisation committed to it. Promotion stays a separate, deliberate
 * act by a named person.
 */
create or replace function apply_meeting_fact(fact_id uuid)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  f meeting_fact;
  change jsonb;
begin
  select * into f from meeting_fact where id = fact_id;
  if f is null then
    raise exception 'No such meeting fact.';
  end if;
  if f.state <> 'confirmed' then
    raise exception 'Only a confirmed fact may be applied.';
  end if;
  if not has_capability('commit') then
    raise exception 'Applying a meeting fact requires a role that can commit.';
  end if;

  change := coalesce(f.proposed_change, '{}'::jsonb);

  if f.affects_milestone_id is not null then
    update rd_milestone m
       set state = coalesce((change ->> 'state')::milestone_state, m.state),
           target_date = coalesce((change ->> 'target_date')::date, m.target_date),
           -- A meeting can move a date, but only ever as an estimate.
           date_basis = case
             when change ? 'target_date' and m.date_basis = 'not_baselined' then 'estimate'::date_basis
             else m.date_basis
           end,
           evidence = coalesce(change ->> 'evidence', m.evidence),
           updated_at = now()
     where m.id = f.affects_milestone_id;
  end if;

  if f.affects_workstream_id is not null then
    update rd_workstream w
       set next_proof_point = coalesce(change ->> 'next_proof_point', w.next_proof_point),
           delivery_outlook = coalesce(change ->> 'delivery_outlook', w.delivery_outlook),
           status = coalesce((change ->> 'status')::delivery_status, w.status),
           updated_at = now()
     where w.id = f.affects_workstream_id;
  end if;
end;
$$;

-- ── RLS ──────────────────────────────────────────────────────────────────────

alter table rd_workstream enable row level security;
alter table rd_milestone  enable row level security;
alter table rd_note       enable row level security;

create policy rd_workstream_select on rd_workstream
  for select to authenticated using (true);
create policy rd_workstream_write on rd_workstream
  for all to authenticated
  using (has_capability('advance_gate')) with check (has_capability('advance_gate'));

create policy rd_milestone_select on rd_milestone
  for select to authenticated using (true);
create policy rd_milestone_write on rd_milestone
  for all to authenticated
  using (has_capability('commit')) with check (has_capability('commit'));

create policy rd_note_select on rd_note
  for select to authenticated using (true);
create policy rd_note_write on rd_note
  for all to authenticated
  using (has_capability('advance_gate')) with check (has_capability('advance_gate'));

grant select, insert, update, delete on rd_workstream, rd_milestone, rd_note to authenticated;
grant select on rd_workstream, rd_milestone, rd_note to anon;
grant all on rd_workstream, rd_milestone, rd_note to service_role;

/**
 * Uploading a transcript is not itself a commit — anything it produces lands
 * staged — so any signed-in user may file one. The earlier migration granted only
 * select and admin-all on `meeting`, which blocked the ingest path.
 */
create policy meeting_insert_authenticated on meeting
  for insert to authenticated with check (true);

create policy meeting_update_committers on meeting
  for update to authenticated
  using (has_capability('commit')) with check (has_capability('commit'));

/** The executive read: one row per workstream with its milestone chain rolled up. */
create or replace view rd_delivery_view as
  select
    w.id, w.name, w.subtitle, w.status, w.priority, w.next_proof_point,
    w.delivery_outlook, w.working_target, w.headline, w.owner, w.sort_order,
    w.updated_at,
    (select count(*) from rd_milestone m where m.workstream_id = w.id) as milestone_count,
    (select count(*) from rd_milestone m where m.workstream_id = w.id and m.state = 'done')
      as milestones_done,
    (select count(*) from rd_milestone m
      where m.workstream_id = w.id and m.date_basis = 'committed') as dates_committed,
    (select count(*) from rd_milestone m
      where m.workstream_id = w.id and m.date_basis = 'not_baselined') as dates_not_baselined
  from rd_workstream w;

grant select on rd_delivery_view to authenticated, anon;
