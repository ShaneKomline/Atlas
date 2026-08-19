/**
 * Database schema — a Drizzle translation of handoff §6.
 *
 * Field names follow the handoff's SQL, which in turn follows the prototype's
 * data. The structural commitments worth calling out, because they encode the
 * product principles rather than merely storing them (§1):
 *
 *  · `approval_record` is keyed on (registry × product). There is deliberately
 *    no per-state approval table — "never a statewide yes/no".
 *  · Every automated writer lands in a *staged* table (`watch_diff`,
 *    `screening_field`, `meeting_fact`), never in `approval_record`.
 *  · `approval_record.confirmed_by` / `confirmed_at` record the named human
 *    behind an official status.
 *  · `audit_event` is append-only and carries before/after plus the actor.
 */
import {
  bigserial, boolean, char, date, integer, jsonb, numeric, pgEnum, pgTable,
  primaryKey, text, timestamp, uuid,
} from 'drizzle-orm/pg-core';

export const approvalEnv = pgEnum('approval_env', [
  'verif', 'list', 'dotqpl', 'local', 'recip', 'none',
]);

export const standing = pgEnum('standing', [
  'approved', 'conditions', 'denied', 'expired', 'disputed',
  'pending', 'research', 'reciprocity', 'pathway',
]);

export const registryType = pgEnum('registry_type', ['verif', 'trash', 'list', 'dotqpl', 'local']);
export const confidence = pgEnum('confidence', ['high', 'medium', 'low']);

/* ── Reference ─────────────────────────────────────────────────────────────── */

export const jurisdiction = pgTable('jurisdiction', {
  id: text('id').primaryKey(),                      // 'US-TX', 'US-TX-HARRIS'
  name: text('name').notNull(),
  kind: text('kind').notNull(),                     // state | county | municipality | district | dot | federal
  stateCode: char('state_code', { length: 2 }),
  parentId: text('parent_id'),
  approvalEnv: approvalEnv('approval_env').notNull().default('none'),
  /** The honest one-paragraph read shown on the map. */
  postureNote: text('posture_note'),
});

export const product = pgTable('product', {
  id: text('id').primaryKey(),                      // 'AS','XP','AF','AP','XC','AG'
  name: text('name').notNull(),                     // 'Aqua-Swirl XCelerator'
  family: text('family'),
  supersededBy: text('superseded_by'),
  description: text('description'),
});

export const document = pgTable('document', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  kind: text('kind'),                               // approval_letter | certification | test_report | memo | spec
  issuingBody: text('issuing_body'),
  docDate: date('doc_date'),
  storageUrl: text('storage_url'),
  sourceUrl: text('source_url'),
  jurisdictionId: text('jurisdiction_id'),
  registryId: text('registry_id'),
  productId: text('product_id'),
});

/* ── The controlled register ───────────────────────────────────────────────── */

/** An official published list. */
export const registry = pgTable('registry', {
  id: text('id').primaryKey(),                      // 'tape','njdep','casqa','vtdec'
  shortName: text('short_name').notNull(),
  agencyName: text('agency_name').notNull(),
  listName: text('list_name').notNull(),
  jurisdictionId: text('jurisdiction_id').references(() => jurisdiction.id),
  type: registryType('type').notNull(),
  /** ALWAYS the controlling source — Atlas mirrors, never replaces (§1). */
  officialUrl: text('official_url').notNull(),
  urlLabel: text('url_label'),
  governs: text('governs'),
  watchEnabled: boolean('watch_enabled').default(true),
  watchSelector: text('watch_selector'),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
});

/**
 * (registry × product) — never per-state.
 *
 * `confirmedBy` is what makes a standing official. Nothing but a request from a
 * named human with the right role may set it; see `src/db/guards.ts`.
 */
export const approvalRecord = pgTable('approval_record', {
  id: uuid('id').primaryKey().defaultRandom(),
  registryId: text('registry_id').references(() => registry.id),
  productId: text('product_id').references(() => product.id),
  standing: standing('standing').notNull(),
  statusText: text('status_text'),
  letterDate: date('letter_date'),
  listedDate: date('listed_date'),
  effectiveDate: date('effective_date'),
  expiresAt: date('expires_at'),
  conditions: text('conditions'),
  notes: text('notes'),
  /** Sales guardrail for disputed records (§1, §6 invariant 3). */
  doNotRepresent: boolean('do_not_represent').default(false),
  confirmedBy: text('confirmed_by'),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  sourceDocumentId: uuid('source_document_id').references(() => document.id),
  version: integer('version').default(1),
});

export const competitorPresence = pgTable('competitor_presence', {
  registryId: text('registry_id').references(() => registry.id),
  manufacturer: text('manufacturer'),
  presence: text('presence'),                       // listed | conditional | removed | in_review | none
  note: text('note'),
  checkedAt: timestamp('checked_at', { withTimezone: true }),
}, (t) => [primaryKey({ columns: [t.registryId, t.manufacturer] })]);

/* ── Watcher (connector) ───────────────────────────────────────────────────── */

export const watchRun = pgTable('watch_run', {
  id: uuid('id').primaryKey().defaultRandom(),
  registryId: text('registry_id').references(() => registry.id),
  ranAt: timestamp('ran_at', { withTimezone: true }),
  httpStatus: integer('http_status'),
  contentHash: text('content_hash'),
  ok: boolean('ok'),
  error: text('error'),
});

/** STAGED ONLY — a diff never auto-applies to the register (§1, §9). */
export const watchDiff = pgTable('watch_diff', {
  id: uuid('id').primaryKey().defaultRandom(),
  registryId: text('registry_id').references(() => registry.id),
  detectedAt: timestamp('detected_at', { withTimezone: true }),
  severity: text('severity'),                       // win | warning | critical | info
  summary: text('summary').notNull(),
  rawBefore: text('raw_before'),
  rawAfter: text('raw_after'),
  affectsProductId: text('affects_product_id'),
  affectsManufacturer: text('affects_manufacturer'),
  state: text('state').default('staged'),           // staged | reviewed | applied | dismissed
  reviewedBy: text('reviewed_by'),
  reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
  reviewReason: text('review_reason'),
});

/* ── Opportunity backlog ───────────────────────────────────────────────────── */

export const opportunity = pgTable('opportunity', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  tier: integer('tier'),                            // 1–5; checked in guards
  registryId: text('registry_id'),
  productId: text('product_id'),
  standing: standing('standing'),
  annualValueUsd: numeric('annual_value_usd'),
  nextAction: text('next_action'),
  dueDate: date('due_date'),
  owner: text('owner'),
  why: text('why'),
  status: text('status'),                           // open | in_flight | won | blocked
});

export const opportunityTask = pgTable('opportunity_task', {
  id: uuid('id').primaryKey().defaultRandom(),
  opportunityId: text('opportunity_id').references(() => opportunity.id),
  label: text('label'),
  detail: text('detail'),
  priority: text('priority'),
  done: boolean('done').default(false),
  owner: text('owner'),
  dueDate: date('due_date'),
});

/* ── Lab / R&D ─────────────────────────────────────────────────────────────── */

export const rdProgram = pgTable('rd_program', {
  id: text('id').primaryKey(),
  name: text('name'),
  productId: text('product_id'),
  track: text('track'),                             // existing | new
  stage: text('stage'),                             // Concept | Develop | Verify | Certify | Launch
  gateStatus: text('gate_status'),                  // active | paused | blocked | complete
  pain: text('pain'),
  outcome: text('outcome'),
  deliverable: text('deliverable'),
  risk: text('risk'),
  annualValueUsd: numeric('annual_value_usd'),
  targetComplete: date('target_complete'),
  owner: text('owner'),
});

/** What passing this gate unlocks. */
export const rdProgramMarket = pgTable('rd_program_market', {
  programId: text('program_id').references(() => rdProgram.id),
  registryId: text('registry_id').references(() => registry.id),
  annualValueUsd: numeric('annual_value_usd'),
}, (t) => [primaryKey({ columns: [t.programId, t.registryId] })]);

export const rdGateEvent = pgTable('rd_gate_event', {
  id: uuid('id').primaryKey().defaultRandom(),
  programId: text('program_id'),
  gate: text('gate'),
  decidedAt: timestamp('decided_at', { withTimezone: true }),
  decision: text('decision'),
  decidedBy: text('decided_by'),
  note: text('note'),
});

/* ── Project screening ─────────────────────────────────────────────────────── */

export const projectScreening = pgTable('project_screening', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectName: text('project_name'),
  city: text('city'),
  stateCode: char('state_code', { length: 2 }),
  reviewingAgency: text('reviewing_agency'),
  jurisdictionId: text('jurisdiction_id'),
  requiredTss: text('required_tss'),
  wqFlowCfs: numeric('wq_flow_cfs'),
  basisOfDesign: text('basis_of_design'),
  estimatedValueUsd: numeric('estimated_value_usd'),
  intakeSource: text('intake_source'),              // upload | url | constructconnect | manual
  sourceRef: text('source_ref'),
  externalId: text('external_id'),                  // e.g. 'CC-2214807'
  salesforceOpportunityId: text('salesforce_opportunity_id'),
  status: text('status'),                           // draft | confirmed | analyzed | memo_issued
  createdBy: text('created_by'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
});

/** The AI-drafts / human-commits gate (§6 invariant 2). */
export const screeningField = pgTable('screening_field', {
  id: uuid('id').primaryKey().defaultRandom(),
  screeningId: uuid('screening_id').references(() => projectScreening.id),
  fieldName: text('field_name'),
  value: text('value'),
  source: text('source'),                           // 'constructconnect.com', file name, 'manual'
  confidence: confidence('confidence'),
  confirmed: boolean('confirmed').default(false),
  confirmedBy: text('confirmed_by'),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
});

/** Five conclusions, never one blended verdict (§1, §5.7). */
export const screeningConclusion = pgTable('screening_conclusion', {
  screeningId: uuid('screening_id').references(() => projectScreening.id),
  kind: text('kind'),                               // eligibility | suitability | sizing | commercial | review
  verdict: text('verdict'),
  rationale: text('rationale'),
  citedRecordIds: uuid('cited_record_ids').array(),
}, (t) => [primaryKey({ columns: [t.screeningId, t.kind] })]);

/* ── Meetings & audit ──────────────────────────────────────────────────────── */

export const meeting = pgTable('meeting', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title'),
  occurredAt: timestamp('occurred_at', { withTimezone: true }),
  participants: text('participants').array(),
  recordingUrl: text('recording_url'),
  transcriptUrl: text('transcript_url'),
  summary: text('summary'),
});

/** Staged, like watcher diffs — a verbal statement never moves a status (§5.14). */
export const meetingFact = pgTable('meeting_fact', {
  id: uuid('id').primaryKey().defaultRandom(),
  meetingId: uuid('meeting_id').references(() => meeting.id),
  claim: text('claim'),
  kind: text('kind'),                               // action_item | status_claim | contact_change
  affectsRecordId: uuid('affects_record_id'),
  state: text('state').default('staged'),
  confirmedBy: text('confirmed_by'),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
});

/** Append-only, everything (§6 invariant 4). */
export const auditEvent = pgTable('audit_event', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  action: text('action'),
  before: jsonb('before'),
  after: jsonb('after'),
  actor: text('actor').notNull(),
  source: text('source'),                           // ui | watcher | ai_extraction | api
  occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow(),
  reason: text('reason'),
});
