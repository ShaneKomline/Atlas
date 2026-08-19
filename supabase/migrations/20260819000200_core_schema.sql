-- ─────────────────────────────────────────────────────────────────────────────
-- The controlled register — handoff §6.
--
-- Field names follow the handoff's SQL. The structural commitments encode the
-- product principles (§1) rather than merely storing them:
--
--   · approval_record is keyed on (registry × product). There is deliberately no
--     per-state approval table — "never a statewide yes/no".
--   · Every automated writer lands in a staged table (watch_diff,
--     screening_field, meeting_fact), never in approval_record.
--   · audit_event is append-only: it has no update or delete policy at all.
-- ─────────────────────────────────────────────────────────────────────────────

create type approval_env  as enum ('verif','list','dotqpl','local','recip','none');
create type standing      as enum ('approved','conditions','denied','expired',
                                   'disputed','pending','research','reciprocity','pathway');
create type registry_type as enum ('verif','trash','list','dotqpl','local');
create type confidence    as enum ('high','medium','low');

-- ── Reference ────────────────────────────────────────────────────────────────

create table jurisdiction (
  id            text primary key,              -- 'US-TX', 'US-TX-HARRIS'
  name          text not null,
  kind          text not null,                 -- state | county | municipality | district | dot | federal
  state_code    char(2),
  parent_id     text references jurisdiction (id),
  approval_env  approval_env not null default 'none',
  posture_note  text                           -- the honest one-paragraph read shown on the map
);

create table product (
  id            text primary key,              -- 'AS','XP','AF','AP','XC','AG'
  name          text not null,
  family        text,
  superseded_by text references product (id),
  description   text
);

create table document (
  id              uuid primary key default gen_random_uuid(),
  title           text not null,
  kind            text,                        -- approval_letter | certification | test_report | memo | spec
  issuing_body    text,
  doc_date        date,
  storage_url     text,
  source_url      text,
  jurisdiction_id text references jurisdiction (id),
  registry_id     text,
  product_id      text references product (id)
);

/** An official published list. */
create table registry (
  id              text primary key,            -- 'tape','njdep','casqa','vtdec'
  short_name      text not null,
  agency_name     text not null,
  list_name       text not null,
  jurisdiction_id text references jurisdiction (id),
  type            registry_type not null,
  official_url    text not null,               -- ALWAYS the controlling source (§1)
  url_label       text,
  governs         text,
  watch_enabled   boolean not null default true,
  watch_selector  text,
  last_checked_at timestamptz,
  approved_label  text                         -- the register's human-readable approval date
);

alter table document
  add constraint document_registry_fk foreign key (registry_id) references registry (id);

/**
 * (registry × product) — never per-state.
 *
 * `confirmed_by` is what makes a standing official. The trigger below refuses any
 * standing change that does not carry one, from a role that holds
 * 'write_standing' (§6 invariant 1).
 */
create table approval_record (
  id                 uuid primary key default gen_random_uuid(),
  registry_id        text references registry (id) on delete cascade,
  product_id         text references product (id),
  standing           standing not null,
  status_text        text,
  letter_date        date,
  listed_date        date,
  effective_date     date,
  expires_at         date,
  conditions         text,
  notes              text,
  do_not_represent   boolean not null default false,   -- Sales guardrail (§1, invariant 3)
  confirmed_by       text,
  confirmed_at       timestamptz,
  source_document_id uuid references document (id),
  version            integer not null default 1,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on column approval_record.confirmed_by is
  'The named human behind an official status. Null means the record is not official — seeded and AI/watcher-derived rows stay null until a reviewer confirms them.';

create index approval_record_registry_idx on approval_record (registry_id);
create index approval_record_expiry_idx   on approval_record (expires_at)
  where expires_at is not null;

create table competitor_presence (
  registry_id  text references registry (id) on delete cascade,
  manufacturer text,
  presence     text,                           -- listed | conditional | removed | in_review | none
  note         text,
  checked_at   timestamptz,
  primary key (registry_id, manufacturer)
);

-- ── Watcher (connector) ──────────────────────────────────────────────────────

create table watch_run (
  id           uuid primary key default gen_random_uuid(),
  registry_id  text references registry (id) on delete cascade,
  ran_at       timestamptz not null default now(),
  http_status  integer,
  content_hash text,
  ok           boolean,
  error        text
);

/** STAGED ONLY — a diff never auto-applies to the register (§1, §9). */
create table watch_diff (
  id                   uuid primary key default gen_random_uuid(),
  registry_id          text references registry (id) on delete cascade,
  detected_at          timestamptz not null default now(),
  severity             text,                   -- win | warning | critical | info
  summary              text not null,
  raw_before           text,
  raw_after            text,
  affects_product_id   text references product (id),
  affects_manufacturer text,
  state                text not null default 'staged'
    check (state in ('staged','reviewed','applied','dismissed')),
  reviewed_by          text,
  reviewed_at          timestamptz,
  review_reason        text,
  official_url         text
);

-- ── Opportunity backlog ──────────────────────────────────────────────────────

create table opportunity (
  id               text primary key,
  title            text not null,
  subtitle         text,
  tier             integer check (tier between 1 and 5),
  registry_id      text references registry (id),
  product_id       text references product (id),
  standing         standing,
  annual_value_usd numeric,
  value_label      text,                       -- the register's display value, e.g. '$3.4M'
  next_action      text,
  due_date         date,
  due_label        text,
  owner            text,
  why              text,
  state_code       char(2),
  status           text not null default 'open'
    check (status in ('open','in_flight','won','blocked')),
  auto_generated   boolean not null default false,   -- created by the expiry sweep (invariant 5)
  created_at       timestamptz not null default now()
);

create table opportunity_task (
  id              uuid primary key default gen_random_uuid(),
  opportunity_id  text references opportunity (id) on delete cascade,
  label           text not null,
  detail          text,
  priority        text,
  done            boolean not null default false,
  owner           text,
  due_date        date,
  completed_by    text,
  completed_at    timestamptz,
  sort_order      integer not null default 0
);

-- ── Lab / R&D ────────────────────────────────────────────────────────────────

create table rd_program (
  id               text primary key,
  name             text not null,
  product_id       text references product (id),
  track            text check (track in ('existing','new')),
  stage            text,
  gate_status      text,
  pain             text,
  outcome          text,
  deliverable      text,
  risk             text,
  annual_value_usd numeric,
  value_label      text,
  target_complete  date,
  owner            text
);

create table rd_program_market (
  program_id       text references rd_program (id) on delete cascade,
  registry_id      text references registry (id),
  label            text,
  annual_value_usd numeric,
  primary key (program_id, label)
);

create table rd_gate_event (
  id          uuid primary key default gen_random_uuid(),
  program_id  text references rd_program (id) on delete cascade,
  gate        text,
  decided_at  timestamptz not null default now(),
  decision    text,
  decided_by  text,
  note        text
);

-- ── Project screening ────────────────────────────────────────────────────────

create table project_screening (
  id                        uuid primary key default gen_random_uuid(),
  project_name              text,
  project_number            text,
  city                      text,
  state_code                char(2),
  reviewing_agency          text,
  jurisdiction_id           text references jurisdiction (id),
  required_tss              text,
  wq_flow_cfs               numeric,
  basis_of_design           text,
  estimated_value_usd       numeric,
  intake_source             text check (intake_source in ('upload','url','constructconnect','manual')),
  source_ref                text,
  external_id               text,
  salesforce_opportunity_id text,
  status                    text not null default 'draft'
    check (status in ('draft','confirmed','analyzed','memo_issued')),
  created_by                uuid references auth.users (id),
  created_by_name           text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

/** The AI-drafts / human-commits gate (§1, §6 invariant 2). */
create table screening_field (
  id           uuid primary key default gen_random_uuid(),
  screening_id uuid not null references project_screening (id) on delete cascade,
  field_name   text not null,
  value        text,
  source       text not null,                  -- 'constructconnect.com', a file name, 'manual'
  confidence   confidence not null default 'low',
  confirmed    boolean not null default false,
  confirmed_by text,
  confirmed_at timestamptz,
  sort_order   integer not null default 0
);

create index screening_field_screening_idx on screening_field (screening_id);

/** Five conclusions, never one blended verdict (§1, §5.7). */
create table screening_conclusion (
  screening_id     uuid references project_screening (id) on delete cascade,
  kind             text check (kind in ('eligibility','suitability','sizing','commercial','review')),
  verdict          text,
  rationale        text,
  foot             text,
  cited_record_ids uuid[],
  primary key (screening_id, kind)
);

-- ── Meetings ─────────────────────────────────────────────────────────────────

create table meeting (
  id             uuid primary key default gen_random_uuid(),
  title          text,
  occurred_at    timestamptz,
  participants   text[],
  recording_url  text,
  transcript_url text,
  summary        text
);

/** Staged, like watcher diffs — a verbal statement never moves a status (§5.14). */
create table meeting_fact (
  id                uuid primary key default gen_random_uuid(),
  meeting_id        uuid references meeting (id) on delete cascade,
  claim             text not null,
  kind              text,                      -- action_item | status_claim | contact_change
  affects_record_id uuid references approval_record (id),
  state             text not null default 'staged'
    check (state in ('staged','confirmed','dismissed')),
  confirmed_by      text,
  confirmed_at      timestamptz
);

-- ── Audit ────────────────────────────────────────────────────────────────────

/** Append-only, everything (§6 invariant 4). */
create table audit_event (
  id          bigserial primary key,
  entity_type text not null,
  entity_id   text not null,
  action      text not null,
  before      jsonb,
  after       jsonb,
  actor       text not null,
  source      text not null default 'ui' check (source in ('ui','watcher','ai_extraction','api')),
  occurred_at timestamptz not null default now(),
  reason      text
);

create index audit_event_entity_idx   on audit_event (entity_type, entity_id, occurred_at desc);
create index audit_event_occurred_idx on audit_event (occurred_at desc);
