# Handoff: AquaShield Atlas — Regulatory & Lab Market-Access Platform

**Prepared for:** implementation by a developer using Claude Code
**Source prototype:** `design/AquaShield Atlas.dc.html` (interactive), rev 3 · 30 Jul 2026
**Fidelity:** **High-fidelity.** Colors, type, spacing, copy and interaction behavior are final-intent. Recreate pixel-faithfully unless the target codebase has a design system that should govern.

---

## 1. Overview

Komline's AquaShield stormwater treatment products may only be sold where a government reviewer has approved them. Approval authority is fragmented across ~38 published lists: state verification programs (Washington TAPE, NJDEP), statewide design manuals, DOT qualified-product lists, county and municipal desks, and trash-capture certification tables. Today this knowledge lives in spreadsheets, PDFs and individuals' heads.

**Atlas is the system of record for market access.** It answers three questions with an audit trail:

1. **Where may we sell, and who decides?** — a national map plus a directory of every official list, with Komline's standing, competitor presence, approval dates, source documents and a link to the agency's own page.
2. **What should we work on next?** — a graded backlog of approvals to win or fix, with dollars, owners and due dates; plus initiative pages for the big ones.
3. **Can we win this specific project?** — a screening flow that ingests a spec PDF, a project URL or a ConstructConnect record, drafts the intake with AI, requires human confirmation, then returns five separate conclusions and a qualification memo.

A second pillar covers **Lab & R&D** — the testing programs that earn and defend approvals — staged like a product pipeline with the market value each gate unlocks.

### Non-negotiable product principles

These are not styling choices; they are the reason the tool exists. Preserve them.

| Principle | Implementation requirement |
|---|---|
| **Never a statewide yes/no** | Approval status attaches to a (jurisdiction × product) record, never to a state. The map shows *who decides* separately from *our standing*. |
| **AI drafts, humans commit** | Any AI/automated extraction lands as a draft with `source` + `confidence`. Downstream analysis is **blocked** until a named user confirms each field. No automated process may change an official status. |
| **The agency page is the controlling source** | Every registry record links out to the live agency page. Atlas mirrors, never replaces. |
| **Disputed records guardrail Sales** | A record in `disputed` state must actively warn against representation (e.g. TCEQ MC-21). |
| **Five conclusions, not one** | Screening never collapses to "approved". |
| **Everything is versioned and attributed** | Every value carries source document, effective date, and who confirmed it. |

---

## 2. About the design files

The files in `design/` are **design references written in HTML** — prototypes of intended look and behavior, not production code to lift. The `.dc.html` files use a bespoke streaming-template runtime (`support.js`) that exists only in the design tool; **do not port it.**

Your task: **recreate these designs in the target codebase's environment** using its established patterns. If no codebase exists yet, see §11 for a recommended stack.

Useful references:
- `design/AquaShield Atlas.dc.html` — the full interactive prototype. The `<script data-dc-script>` block at the bottom holds all the demo data (registries, states, opportunities, programs) and is the best spec for content and data shape.
- `design/AquaShield Atlas - standalone.html` — self-contained build; open in a browser to click through everything.
- `design/us-map.js` — the map component. **This one is portable** (plain custom element, d3-geo + us-atlas TopoJSON) and can be adapted nearly as-is.
- `design/Briefing (print).dc.html` — the executive briefing document (print/PDF).
- `screens/*.png` — screenshots of every screen.

---

## 3. Design tokens

### Color

| Token | Hex | Use |
|---|---|---|
| `navy-900` | `#0B2239` | Sidebar, dark panels, headings |
| `navy-800` | `#0F2C47` | Nested dark cards |
| `navy-700` | `#16344F` | Dark dividers |
| `navy-600` | `#1D446A` | Dark card borders |
| `teal-600` | `#0E7490` | **Primary action**, links |
| `teal-700` | `#0C6076` | Primary hover |
| `cyan-400` | `#2FB3C4` | Dark-surface accent, kickers, top rule |
| `blue-600` | `#1F6FB2` | Secondary accent, gradient end |
| `blue-400` | `#4E9AD6` | Sidebar section dots |
| `ink-900` | `#0F172A` | Body headings |
| `ink-700` | `#1E293B` | Body text |
| `ink-600` | `#334155` | Secondary text |
| `ink-500` | `#475569` | Tertiary text |
| `ink-400` | `#64748B` | Meta text |
| `ink-300` | `#7C8B9C` | Table headers, labels |
| `line-200` | `#E2E8F0` | Card borders |
| `line-100` | `#EDF1F5` | Section dividers |
| `line-050` | `#F1F5F9` | Table row rules |
| `surface` | `#FFFFFF` | Cards |
| `surface-alt` | `#F7FAFC` | Page background, hover |
| `surface-hover` | `#F4F8FB` | Table row hover |
| `info-bg` / `info-bd` / `info-fg` | `#F1F7FB` / `#CFE0EE` / `#134E70` | Info chips, connector chips |

Status colors (used for both badges and map dots):

| Status | Text/dot | Badge bg | Badge fg |
|---|---|---|---|
| `approved` | `#0F7B4F` | `#E7F3ED` | `#0F7B4F` |
| `conditions` | `#B45309` | `#FDF1DF` | `#B45309` |
| `denied` / `expired` / `disputed` | `#B91C1C` | `#FDECEC` | `#B91C1C` |
| `pending` / in review | `#6D28D9` | `#EFEAFB` | `#6D28D9` |
| `research` / none | `#475569` | `#F1F5F9` | `#475569` |

Map choropleth — **approval environment** (who decides):

| Env | Hex | Label |
|---|---|---|
| `verif` | `#21526E` | Verification program governs (TAPE / NJDEP) |
| `list` | `#6E9EBD` | Statewide list / manual credit |
| `dotqpl` | `#8B81B8` | DOT approved-list gate |
| `local` | `#CBA96B` | County / municipal reviews govern |
| `recip` | `#74AC94` | Accepts out-of-state certifications |
| `none` | `#EBEFF3` | Case-by-case · no formal program |

Map dots — **Komline standing**: `ok` `#0F7B4F`, `cond` `#B45309`, `risk` `#B91C1C`, `pend` `#6D28D9`.

### Typography

System UI stack: `system-ui, -apple-system, "Segoe UI", sans-serif`. No web fonts.

| Role | Size | Weight | Notes |
|---|---|---|---|
| Screen title | 20px | 800 | `letter-spacing:-0.3px` |
| Screen subtitle | 12.5px | 400 | `#64748B`, `line-height:1.55` |
| Panel title | 13.5px | 700 | |
| Panel sub | 11.5px | 400 | `#64748B` |
| Body | 12.5px | 400 | `line-height:1.6`, `text-wrap:pretty` |
| Table cell | 12px | 400 | 11.5px for dense secondary cells |
| Table header | 10.5px | 700 | uppercase, `letter-spacing:0.4px`, `#7C8B9C` |
| Kicker / eyebrow | 10px | 800 | uppercase, `letter-spacing:0.6px` |
| Badge | 10–10.5px | 700 | |
| Big metric | 26px | 800 | `letter-spacing:-0.5px` |
| Sidebar nav item | 12.5px | 600 | |

### Spacing, radius, elevation

- Spacing scale: `4 / 6 / 8 / 10 / 12 / 14 / 16 / 22px`. Grid/flex `gap` everywhere — never margin-based inline flow.
- Radius: `4px` badges · `5px` buttons · `6px` small cards, chips · `7–8px` panels/cards · `12px` pill chips · `50%` dots.
- Shadows: cards are **border-only** (`1px solid #E2E8F0`). Overlays only: drawer `-8px 0 32px rgba(11,34,57,.18)`, modal `0 24px 64px rgba(11,34,57,.28)`, tooltip `0 8px 24px rgba(11,34,57,.35)`.
- Panel top rule accent: `3px` bar, `linear-gradient(90deg,#2FB3C4,#1F6FB2)`.
- Transitions: `0.2s` on fill-opacity/color; no decorative animation.

---

## 4. App shell

```
┌────────────┬──────────────────────────────────────────────┐
│ sidebar    │ topbar (52px)                                │
│ 232px      ├──────────────────────────────────────────────┤
│ #0B2239    │ screen header (title, sub, notice, actions)  │
│ fixed      │ ─────────────────────────────────────────────│
│            │ screen body — panels grid, scrollable        │
└────────────┴──────────────────────────────────────────────┘
                         + right drawer (420px, overlay)
                         + center modal (560–800px)
                         + toast (bottom-center, 3.6s)
                         + guided-demo card (bottom-left)
```

### Sidebar (232px, `#0B2239`)
- Brand block: "AquaShield Atlas" 15px/800 white; kicker "MARKET ACCESS & DESIGN NAVIGATOR" 9px/700 `#5E7A93`.
- **Pillar toggle** — segmented `All | Regulatory | Lab & R&D`. Filters both nav and Command Center metrics.
- Nav sections: `OPERATE` · `REGULATORY APPROVALS` · `LAB & R&D` · `SYSTEM`. Items: 12.5px/600, optional numeric count badge right-aligned. Active = `#123A5A` background + left `3px` `#2FB3C4` bar.
- Footer: "Prototype v3 · rev 30 Jul 2026 · demo data" + "Reads document + meeting evidence · no live writes", 10px `#6E869B`.

### Topbar (52px, white, `1px solid #EDF1F5`)
Search affordance · `DEMO DATA` chip (`#FDF1DF`/`#F0D8AE`/`#B45309`) · `▶ Guided demo` · `Alerts 5` (count `#C2410C`, opens notifications drawer) · role switcher (avatar `SD` + name + role select).

**Role switcher** drives permissions: Sales/BD · Engineering Reviewer · R&D/Laboratory · Executive Viewer · Administrator · Read Only. Read Only and Executive must not see commit actions.

### Screen header
Title 20px/800 · subtitle 12.5px `#64748B` · optional **notice strip** (colored label + text, e.g. the Registry Directory guardrail) · right-aligned action buttons.

### Panels
Card: white, `1px solid #E2E8F0`, radius 7px. Header row (title + sub, optional right action). Body = table or content. Optional `foot` = 11px `#64748B` legend/caveat. Grid: `panelCols` per screen (1 or 2 columns, `gap:12px`).

### Drawer (420px, right)
`kicker` (10px/800 `#0E7490` uppercase) · `title` 16px/800 · `meta` key/value rows · `body` blocks (`h` 11px/800 uppercase + `p` 12.5px; `quote:true` renders `#F8FAFC` bg with `3px solid #2FB3C4` left rule; `links[]` renders pill link chips) · `actions` (primary teal filled, others outlined).

### Toast
Bottom-center, `#0B2239`, white 12px, radius 6px, auto-dismiss 3600ms. Used for every demo-only write ("… (demo)").

### Guided demo
Bottom-left card on `#0B2239`, 320px. Per step: step counter, `title`, `text`, and a **WHY IT MATTERS** sub-card (`#0F2C47` + `1px solid #1D446A`, cyan label, 12px body). Buttons: Back / Next / Skip tour. Each step sets `screen` + `pillar` (and sometimes sub-state like wizard step 4) so the tour drives the real UI, not a slideshow. **17 steps** — full script is in `DEMO_STEPS()` in the prototype; it doubles as onboarding copy.

---

## 5. Screens

Screenshots in `screens/`. Route ids match the prototype's `screen` state.

### 5.1 `command` — Command Center
*Purpose:* one operating picture; every number clicks through.
- Three **start-here cards** (icon, title, sub, `→`): Screen a project · Open the opportunity board · See the R&D pipeline.
- Six **metric tiles** (uppercase 10px label, 26px/800 value, 11.5px colored sub, whole tile clickable): Opportunities on the board (20) · Project decisions awaiting review (5) · Disputed/informal records (3) · R&D programs active (11) · Official registries watched (38 · "4 diffs · 1 win (VT)") · Expired/removed listings (3 · OH · WI · FL).
- Below: attention panels (next actions, recent changes).
- Metric set changes with the pillar toggle.

### 5.2 `market` — Market Access Map
*Purpose:* the national picture in five seconds.
- **Header + dual legend.** Row 1 `FILL · WHO DECIDES` — 6 clickable chips that filter the map (active chip: `1px solid #0E7490`, bg `#F0FAFB`, weight 800). Row 2 `DOT · OUR STANDING` — 4 non-interactive swatches. Label column width 108px.
- **Map** — `us-map.js`, height 380px. See §7.
- **State detail** (below map): state name + honest `note`, then:
  - `Official registries here:` pill links to each agency page + "Full directory →".
  - **Komline AquaShield records** table: Authority · Product · Status text · Dates · badge · Source document link · Notes.
  - **Competitors here** table.
  - Linked opportunity cards + `Screen a project here` button.
- Default selected state: `TX` — deliberately, because it demonstrates the honesty principle (Harris County ✅, Houston conditional, TCEQ disputed).

### 5.3 `registries` — Registry Directory (38 lists)
*Purpose:* every official list, linked and watched.
- **Registry Watcher panel** (dark `#0B2239`, gradient top rule): headline "38 official lists monitored — every diff is staged, never auto-applied", sub explaining the fetch→diff→stage loop, `Run checks now` button, then 3-up diff cards (status dot, list name, timestamp, change text, `Review & stage →`, `Open list ↗`).
- **Type filters:** All lists · Verification · State list / manual · DOT QPL · County / municipal · Trash capture (each with count).
- **Directory table** — columns: Registry & official list (name + list name) · Jurisdiction · Type badge · Komline standing badge · **Approved** (date) · Also on the list (competitors) · Checked · Official page (outbound link). Row click opens the registry drawer; the link cell stops propagation.
- **Competitor coverage matrix** panel: 7 manufacturers × 8 flagship registries, glyphs `●` listed · `◐` conditional/partial · `✕` removed/decertified · `◌` in review · `—` not listed. Footnote requires verification against the agency page before quoting.
- Screen notice: *"The agency's live page is always the controlling source — Atlas links to it, never replaces it. Watcher diffs stage changes; only a named reviewer moves an official status."*

### 5.4 `opps` — Opportunity Board (20)
*Purpose:* approvals as a ranked revenue backlog.
- Grouped by **Tier 1–5** (1 = paperwork only, 5 = multi-year field program). Cards carry title, sub (registry · product), status badge, value, next action, due date, owner. Click → initiative page or drawer.
- Canonical examples: WI DSPS renewal (Tier 1, $380K, a $125 fee) · DC Appendix S filing (Tier 1) · **ODOT reinstatement (Tier 2, $3.4M)** · Oregon DOT QPL chase · Vermont Alt-STP (now won) · NC NEST cohort (Tier 4).

### 5.5 `initiative` — Initiative detail
*Purpose:* a big problem as a tracked project. Stage tracker · why-it-matters · checklist tasks (owner, due, priority) · stakeholder table · value at stake · audit history · linked documents. ODOT is the reference instance.

### 5.6 `wizard` — Project screening (4 steps)
*Purpose:* can we play, with what, at what size.
- **Step 1 — three ways in:**
  1. **Dropzone** (dashed border; real drag/drop + file picker; `.pdf,.txt,.md,.csv`).
  2. **URL bar** — `LINK` label + input + `Fetch & draft`. Paste a ConstructConnect or agency letting page; AI reads it. Detects ConstructConnect hosts and routes to the API path.
  3. **ConstructConnect connector chip** — green live dot, "connected", "Browse the live opportunity feed" → modal with a live feed table (project, location, agency, bid date, value, id) and per-row `Import`.
- Steps 2–3: manual/assisted intake fields.
- **Step 4 — confirmation gate:** every extracted value as a row (field · value · source · confidence High/Medium/Low badge · confirm control). **Analysis is disabled until all rows are confirmed.** Header states AI has no approval authority.

### 5.7 `result` — Five conclusions
Five separately-badged conclusion cards: **regulatory eligibility · treatment suitability · sizing (cfs from certified tables) · commercial practicality · required human review.** Plus assumptions, sources, and `Generate qualification memo`.

### 5.8 `memo` — Qualification memo
Draft document: recommended path, alternatives considered, sources cited, named reviewers (Regulatory + Engineering) who must sign. Watermarked draft until signed.

### 5.9 `decisions` — Project Decisions (5)
Queue of screenings awaiting review: project, value, stage, reviewer, age.

### 5.10 `answers` — Sales Quick Answers
Short Q&A cards for the field ("can I quote this in Ohio?") tied to register records and guardrails.

### 5.11 `lab` / `labnew` — R&D Pipeline (11)
Two boards: **Existing products** (protect the base) and **New development** (open markets). Cards: program, product, stage gate, owner, annual value, risk. Real state to preserve: AF WADOE O&M field testing **paused** (Pacific National Labs denied site access; GULD obligation stands) and AP O&M **active but paused, awaiting a viable AP install**.

### 5.12 `prog` — Program detail
One program with money attached: outcome, gate history, field sites, markets unlocked, deliverables, risks. Next Gen AP (Certify · $0.8–1.2M/yr) is the reference instance.

### 5.13 `products` — Products & Evidence
Product family ↔ evidence matrix: certifications, verification reports, test data, sizing tables.

### 5.14 `meetings` — Meeting Intelligence (6)
Recorded calls → transcript → AI-drafted summary and action items → **human confirmation into the record**. Rule surfaced in UI: a verbal statement from an official never changes an official status.

### 5.15 `data` — Data & Documents
The controlled register vs the legacy spreadsheets: 23 corrections with before/after and source; connector status table (Registry Watcher · ConstructConnect · Power BI (planned) · Salesforce mirror · public registries · document archive); document archive with deep links.

### 5.16 `reports` — Reports & Admin
90-day scorecard: leading measures we control (corrections closed, filings submitted, confirmations obtained) above lagging outcomes (approvals won, markets opened, revenue released). Built for monthly leadership review.

---

## 6. Data model

Suggested relational schema (Postgres flavor). Field names follow the prototype's data.

```sql
-- ─── Reference ────────────────────────────────────────────────────────────
create type approval_env  as enum ('verif','list','dotqpl','local','recip','none');
create type standing      as enum ('approved','conditions','denied','expired',
                                   'disputed','pending','research','reciprocity','pathway');
create type registry_type as enum ('verif','trash','list','dotqpl','local');
create type confidence    as enum ('high','medium','low');

create table jurisdiction (
  id            text primary key,           -- 'US-TX', 'US-TX-HARRIS'
  name          text not null,
  kind          text not null,              -- state | county | municipality | district | dot | federal
  state_code    char(2),
  parent_id     text references jurisdiction(id),
  approval_env  approval_env not null default 'none',
  posture_note  text                        -- the honest one-paragraph read shown on the map
);

create table product (
  id text primary key,                      -- 'AS','XP','AF','AP','XC','AG'
  name text not null,                       -- 'Aqua-Swirl XCelerator'
  family text, superseded_by text references product(id),
  description text
);

-- ─── The controlled register (the heart of the system) ────────────────────
create table registry (                     -- an official published list
  id             text primary key,          -- 'tape','njdep','casqa','vtdec'
  short_name     text not null,             -- 'VT DEC Alt-STP'
  agency_name    text not null,
  list_name      text not null,             -- 'Alternative Stormwater Treatment Practices'
  jurisdiction_id text references jurisdiction(id),
  type           registry_type not null,
  official_url   text not null,             -- ALWAYS the controlling source
  url_label      text,
  governs        text,                      -- plain-language "what this list controls"
  watch_enabled  boolean default true,
  watch_selector text,                      -- how the watcher locates the list
  last_checked_at timestamptz
);

create table approval_record (              -- (registry × product) — never per-state
  id              uuid primary key,
  registry_id     text references registry(id),
  product_id      text references product(id),
  standing        standing not null,
  status_text     text,                     -- 'Alt-STP — stand-alone Tier 2 practice (TP + TSS)'
  letter_date     date,
  listed_date     date,
  effective_date  date,
  expires_at      date,
  conditions      text,                     -- 'Perlite-only media · offline · no bypass'
  notes           text,
  do_not_represent boolean default false,   -- Sales guardrail (disputed records)
  confirmed_by     text,                    -- named human — REQUIRED for official status
  confirmed_at     timestamptz,
  source_document_id uuid references document(id),
  version          int default 1
);

create table competitor_presence (
  registry_id  text references registry(id),
  manufacturer text,                        -- 'Contech','Hydro International',…
  presence     text,                        -- listed | conditional | removed | in_review | none
  note         text,
  checked_at   timestamptz,
  primary key (registry_id, manufacturer)
);

create table document (
  id uuid primary key,
  title text not null,
  kind text,                                -- approval_letter | certification | test_report | memo | spec
  issuing_body text, doc_date date,
  storage_url text, source_url text,
  jurisdiction_id text, registry_id text, product_id text
);

-- ─── Watcher (connector) ──────────────────────────────────────────────────
create table watch_run (
  id uuid primary key, registry_id text references registry(id),
  ran_at timestamptz, http_status int, content_hash text, ok boolean, error text
);

create table watch_diff (                   -- STAGED ONLY — never auto-applies
  id uuid primary key,
  registry_id text references registry(id),
  detected_at timestamptz,
  severity text,                            -- win | warning | critical | info
  summary text not null,
  raw_before text, raw_after text,
  affects_product_id text,
  affects_manufacturer text,
  state text default 'staged',              -- staged | reviewed | applied | dismissed
  reviewed_by text, reviewed_at timestamptz, review_reason text
);

-- ─── Opportunity backlog ──────────────────────────────────────────────────
create table opportunity (
  id text primary key,
  title text not null, subtitle text,
  tier int check (tier between 1 and 5),
  registry_id text, product_id text,
  standing standing,
  annual_value_usd numeric,
  next_action text, due_date date, owner text,
  why text,                                 -- plain-language rationale
  status text                               -- open | in_flight | won | blocked
);

create table opportunity_task (
  id uuid primary key, opportunity_id text references opportunity(id),
  label text, detail text, priority text, done boolean default false,
  owner text, due_date date
);

-- ─── Lab / R&D ────────────────────────────────────────────────────────────
create table rd_program (
  id text primary key, name text, product_id text,
  track text,                               -- existing | new
  stage text,                               -- Concept | Develop | Verify | Certify | Launch
  gate_status text,                         -- active | paused | blocked | complete
  pain text, outcome text, deliverable text, risk text,
  annual_value_usd numeric, target_complete date, owner text
);
create table rd_program_market (            -- what passing this gate unlocks
  program_id text references rd_program(id),
  registry_id text references registry(id),
  annual_value_usd numeric
);
create table rd_gate_event (
  id uuid primary key, program_id text, gate text,
  decided_at timestamptz, decision text, decided_by text, note text
);

-- ─── Project screening ────────────────────────────────────────────────────
create table project_screening (
  id uuid primary key,
  project_name text, city text, state_code char(2),
  reviewing_agency text, jurisdiction_id text,
  required_tss text, wq_flow_cfs numeric, basis_of_design text,
  estimated_value_usd numeric,
  intake_source text,                       -- upload | url | constructconnect | manual
  source_ref text,                          -- URL or CC id
  external_id text,                         -- e.g. 'CC-2214807'
  salesforce_opportunity_id text,
  status text,                              -- draft | confirmed | analyzed | memo_issued
  created_by text, created_at timestamptz
);

create table screening_field (               -- the AI-drafts / human-commits gate
  id uuid primary key,
  screening_id uuid references project_screening(id),
  field_name text, value text,
  source text,                              -- 'constructconnect.com', file name, 'manual'
  confidence confidence,
  confirmed boolean default false,
  confirmed_by text, confirmed_at timestamptz
);

create table screening_conclusion (
  screening_id uuid references project_screening(id),
  kind text,                                -- eligibility | suitability | sizing | commercial | review
  verdict text, rationale text,
  cited_record_ids uuid[],
  primary key (screening_id, kind)
);

-- ─── Meetings & audit ─────────────────────────────────────────────────────
create table meeting (
  id uuid primary key, title text, occurred_at timestamptz,
  participants text[], recording_url text, transcript_url text, summary text
);
create table meeting_fact (                  -- staged, like watcher diffs
  id uuid primary key, meeting_id uuid references meeting(id),
  claim text, kind text,                     -- action_item | status_claim | contact_change
  affects_record_id uuid,
  state text default 'staged',
  confirmed_by text, confirmed_at timestamptz
);

create table audit_event (                   -- append-only, everything
  id bigserial primary key,
  entity_type text, entity_id text,
  action text, before jsonb, after jsonb,
  actor text not null, source text,           -- ui | watcher | ai_extraction | api
  occurred_at timestamptz default now(),
  reason text
);
```

### Invariants to enforce in code, not just UI

1. `approval_record.standing` may only be written by a request carrying a `confirmed_by` user with Regulatory/Admin role. Watcher and AI paths may only write `watch_diff` / `screening_field` / `meeting_fact` with `state='staged'`.
2. `project_screening` cannot advance to `analyzed` while any `screening_field.confirmed = false`.
3. Any `approval_record` with `standing='disputed'` or `do_not_represent=true` must surface a blocking warning in Sales-facing surfaces.
4. Every status mutation writes an `audit_event` with before/after and actor.
5. Records with `expires_at` within 180 days auto-generate a Tier-1 opportunity.

### Seed data
The prototype's `REGISTRIES()`, `ST` (state posture), `OPPS()`, `PROGRAMS()`, `WATCHER()` and `CCFEED()` functions contain the full demo dataset — ~38 registries with real agency URLs, Komline standings, competitor presence and dates. **Treat values as demo/unverified**: they were modeled from Komline's approvals workbook and letters and must be re-verified against agency pages before production use.

---

## 7. The map component (`design/us-map.js`)

Portable custom element `<aq-us-map>`. Adapt rather than rewrite.

- **Libraries:** d3 v7.9.0 + topojson-client v3.1.0 (loaded via pinned CDN `<script>` with SRI in the prototype — in a real app, install as npm deps). Geometry: `us-atlas@3.0.1/states-10m.json` (~500KB) — **bundle or self-host it**; the standalone build's dependence on a network fetch is a known weakness.
- **Projection:** `d3.geoAlbersUsa().fitSize([w, h-4], states)`; `d3.geoPath`.
- **Rendering:** one `<path>` per state, `fill` from the env color, `fill-opacity` 1 (or `0.13` when an env filter excludes it), `stroke #FFFFFF` `0.8`. Selected state gets an over-path `stroke #0B2239` `2.2`, no fill. Standing dot at `d3.geoCentroid`, r 5 (6.5 selected), `stroke #FFFFFF 1.6`; record count rendered as 6.5px/800 white text inside the dot when > 1.
- **Attributes:** `selected` (2-letter code), `env-filter` (env key; dims others).
- **Events:** bubbling `state-select` `CustomEvent` with `{code, name}`.
- **Tooltip:** absolutely-positioned `#0B2239` card following the cursor; shows state name, env swatch + label, standing dot + label + record count (or "No Komline records in the register yet"), and the hint "Click for records, registries & competitors". Flips near right/bottom edges.
- **Responsive:** `ResizeObserver` re-draws.
- In production, drive `ENV` / `STANDING` from the API rather than the module's inline constants.

---

## 8. Interactions & behavior

- **Navigation** — sidebar nav sets `screen`; pillar toggle sets `pillar` and filters nav + metrics. Deep-linkable routes recommended: `/`, `/map/:state?`, `/registries?type=`, `/opportunities`, `/initiative/:id`, `/screening/new`, `/screening/:id/confirm`, `/screening/:id/result`, `/lab`, `/program/:id`, `/meetings`, `/data`, `/reports`.
- **Map** — legend chip click toggles `env-filter`; state click sets `selState` and scrolls the detail panel into view (do **not** use `scrollIntoView`; set scroll position directly).
- **Registry table** — row click opens drawer; the outbound link cell calls `stopPropagation`. Type filter chips are single-select including "All".
- **Watcher** — `Review & stage →` opens a drawer with the diff, a guardrail block, and actions Stage to register / (contextual: open related initiative) / Dismiss with reason.
- **Screening dropzone** — `dragover` highlights (border `#0E7490`, bg `#F4FAFB`); `drop` and file-picker both feed the same handler. URL bar: Enter or button; validate with `new URL()`, show an inline error for garbage; detect ConstructConnect hostnames → API path with a distinct busy message ("ConstructConnect API — pulling project record…") vs the generic AI path ("AI reading <host>…").
- **Busy states** — the prototype fakes latency (1100–1500ms). Replace with real request states; keep the source-specific copy, it's part of the trust story.
- **Confirmation gate** — per-row confirm; the analyze button stays disabled with an explanatory label until complete.
- **Every demo-only write** shows a toast ending in "(demo)". In production these become real writes plus audit events; keep the confirmation toast pattern.
- **Hover** — table rows `#F4F8FB`; cards raise border to `#0E7490`; primary buttons darken to `#0C6076`.
- **Accessibility gaps to close** (prototype does not handle these): keyboard focus rings, ESC to close drawer/modal, focus trap in overlays, `aria-live` for toasts, and a non-visual equivalent for the map (the state detail table serves as the accessible view — make it reachable without the map).
- **Responsive** — the prototype targets desktop ≥1280px. Below that: collapse the sidebar to icons, stack panel grids to one column, make wide tables horizontally scrollable with a sticky first column. Phone is out of scope for v1 except Sales Quick Answers, which should be mobile-first if it ships.

---

## 9. Connectors

| Connector | Direction | Purpose | Status in prototype |
|---|---|---|---|
| **Registry Watcher** | in | Scheduled fetch of 38 agency pages → hash/diff vs register → `watch_diff` staged for review. Detects our approvals, removals, expiries **and competitor moves.** | Live (simulated) |
| **ConstructConnect** | in | Project Intelligence API: opportunity feed + project record pull → pre-fills screening intake. Also arbitrary project-URL page reads via AI. | Live (simulated) |
| **Salesforce** | in/out | Opportunity mirror; match imported CC projects by name/number and write the screening conclusion back as a note. D365 migration in progress. | Mirror |
| **Power BI** | out | Jason Bailey's report already pulls live Salesforce + ConstructConnect; Atlas approvals data should feed the same model. **Integration session planned** — align on the shared CC/SF connection before building a second pipeline. | Planned |
| **Document archive** | in | Deep links to approval letters, certifications, test reports. | Deep links |
| **Meeting capture** | in | Recording → transcript → AI summary + action items → staged facts. (Plaud/Teams-style source.) | Live (simulated) |

Implementation notes: the watcher needs per-registry extraction strategy (many agency pages are unstructured HTML or PDF); store `content_hash` and raw before/after so a human can adjudicate. Rate-limit politely and cache. Never auto-apply.

---

## 10. Assets

No image assets, no icon library, no web fonts — all glyphs are Unicode characters (`▶ ▤ ◎ ⚗ ⌕ ● ◐ ✕ ◌ ↗ →`). If the target codebase has an icon set, substitute equivalents. Only external data dependency: the us-atlas TopoJSON (§7).

Two real approval-letter PDFs referenced from the Vermont record live in the project's `uploads/` folder (`VT DEC Preliminary Approval Letter - AquaShield Aqua-Filter.pdf`, `… Aqua-Swirl XCelerator.pdf`) — examples of the `document` records the register links to.

---

## 11. If there is no codebase yet

Recommended: **Next.js (App Router) + TypeScript + Tailwind + Postgres (Prisma or Drizzle)**, with the tokens in §3 mapped into `tailwind.config` and the schema in §6 as the initial migration. Server-side auth with role claims matching §4's role switcher. The watcher runs as a scheduled job (cron/queue worker), never in-request. Keep the map as an isolated client component.

Build order that keeps value early: register + registry directory (read-only, with real links) → map → opportunity board → watcher staging → screening flow → lab pipeline → reports.

---

## 12. Known gaps / decisions for the team

1. **Data verification** — all standings, dates and competitor presence are demo-grade and need a pass by Regulatory before go-live.
2. **Vermont nuance** — both products are listed on the DEC Alt-STP page (29 Jul 2026) but final approval remains project-specific via operational permits until VSMM rulemaking. The UI must keep saying so; don't simplify it to "approved".
3. **Power BI overlap** — settle whether Atlas or the existing Power BI model owns the ConstructConnect/Salesforce connection before duplicating pipelines.
4. **Watcher extraction** — per-agency scraping is the largest hidden cost; consider starting with change-detection only (hash + human read) rather than structured parsing.
5. **Document storage** — approval letters currently live in scattered folders; the archive needs a canonical store before deep links are dependable.
6. **Notification design** — who gets told when a diff stages, and how (email/Teams), is unspecified.

---

## 13. Files in this bundle

```
design_handoff_aquashield_atlas/
├── README.md                              ← this document
├── design/
│   ├── AquaShield Atlas.dc.html           ← interactive prototype (data model + copy live here)
│   ├── AquaShield Atlas - standalone.html ← self-contained; open in a browser to click through
│   ├── us-map.js                          ← portable map component
│   ├── support.js                         ← design-tool runtime — DO NOT PORT
│   ├── Briefing (print).dc.html           ← executive briefing / PDF
│   └── doc-page.js                        ← print shell for the briefing — DO NOT PORT
└── screens/
    ├── command-center.png
    ├── market-access-map.png
    ├── registry-directory.png
    ├── registry-directory-competitor-matrix.png
    ├── opportunity-board.png
    ├── project-decisions.png
    ├── sales-quick-answers.png
    ├── rd-pipeline.png
    ├── products-and-evidence.png
    ├── meeting-intelligence.png
    ├── data-and-documents.png
    └── reports-and-admin.png
```
