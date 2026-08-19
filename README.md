# AquaShield Atlas

The system of record for market access: where Komline's AquaShield stormwater
products may be sold, who decides, what to work on next, and whether a specific
project can be won.

Built from `AquaShield Atlas/design_handoff_aquashield_atlas/` — the
high-fidelity design handoff. Section references below (§1, §5.2, …) point at
`design_handoff_aquashield_atlas/README.md`.

```bash
npm install
npm run dev        # http://localhost:3000
```

Runs with no configuration in **demo mode**. To stand up the real thing — a
Supabase project for storage and sign-in, and a Vercel URL — follow
**[SETUP.md](SETUP.md)**. For how the R&D dashboard stays current from meeting
recordings and your own data, see
**[docs/KEEPING-IT-CURRENT.md](docs/KEEPING-IT-CURRENT.md)**.

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server / production build / production server |
| `npm test` | Invariant and capability-parity tests |
| `npm run db:verify` | Apply the migrations to a throwaway Postgres and assert the policies refuse what they claim to |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm run extract` | Re-read the design dataset out of the prototype |
| `npm run db:seed:sql` | Regenerate `supabase/seed.sql` from that dataset |
| `npm run db:seed:rd` | Regenerate the R&D delivery seed from `src/data/rd-delivery.ts` |

## Two modes

| | Demo mode | Connected |
|---|---|---|
| Trigger | no Supabase env vars | `NEXT_PUBLIC_SUPABASE_*` set |
| Data | the design dataset, read-only | Supabase Postgres |
| Identity | the prototype's role switcher | Supabase Auth sign-in |
| Writes | nothing is saved; a banner says so | persisted, with an audit trail |

The split exists so a fresh clone runs, and so a half-configured deployment fails
loudly into demo mode rather than quietly discarding work someone believed was
saved.

---

## The product principles, and where they live in the code

§1 lists six non-negotiable principles. They are the reason the tool exists, so
each one has a specific home rather than being spread through the UI:

| Principle | Where it is enforced |
|---|---|
| Never a statewide yes/no | `approval_record` is keyed on (registry × product); there is deliberately no per-state approval table. The map separates *who decides* (fill) from *our standing* (dot). |
| AI drafts, humans commit | The extraction route can only emit staged values with a source and confidence, and the `screening_field` trigger forces `confirmed = false` on insert — an automated path cannot mint a confirmed value even if it asks to. Advancing to `analyzed` raises unless every value is confirmed. |
| The agency page is the controlling source | Every registry row and drawer links out to `registry.official_url`; the drawers say so in copy. |
| Disputed records guardrail Sales | A trigger forces `do_not_represent` on any disputed record, and the `representation_guardrail` view is what the UI reads for the blocking banner (Texas / TCEQ MC-21 is the worked case). |
| Five conclusions, not one | `ScreeningResult` renders five separately badged cards and never sums them; `screening_conclusion` is keyed on `(screening, kind)`. |
| Everything is versioned and attributed | `audit_event` is written by triggers on every mutating table, and has no update or delete policy — that is what makes it append-only. |

### Enforced in two places, deliberately

§6 says the invariants must live "in code, not just UI". Because Supabase exposes
the database directly, an app-only check would be a suggestion — anything holding
a connection could ignore it. So the model exists twice:

- **`src/lib/roles.ts` and `src/db/guards.ts`** — so the interface can disable a
  control and say why.
- **`supabase/migrations/…_invariants.sql` and `…_rls_policies.sql`** — the real
  boundary, holding for the app, a psql session, a future worker, or the Supabase
  table editor alike.

`npm test` asserts the two capability tables match, so they cannot drift into a
button that is enabled but a write that is refused. `npm run db:verify` applies
the migrations to a throwaway Postgres and asserts the database itself refuses
what it claims to — 24 checks, including that Sales cannot confirm a standing,
that an audit row cannot be rewritten or deleted, and that a watcher diff cannot
be inserted as already applied.

---

## Layout

```
scripts/
├── extract-design-data.mjs       Ports the design dataset out of the prototype
├── generate-seed-sql.mjs         Renders that dataset into supabase/seed.sql
└── verify-db.sh                  Applies migrations to a temp Postgres and tests them
supabase/
├── migrations/                   Schema · invariant triggers · RLS · grants
├── seed.sql                      Generated — the design dataset, all unconfirmed
└── tests/invariants.sql          Proves the policies refuse what they claim to
src/
├── app/                          Routes (§8's deep-link scheme)
│   ├── login/ · auth/            Supabase Auth sign-in and callback
│   └── api/screening/extract/    The AI-drafts boundary
├── components/
│   ├── shell/                    Sidebar · topbar · screen header · guided demo
│   ├── ui/                       Panel · drawer · modal · toast · badges · buttons
│   ├── screens/                  One component per screen (§5)
│   └── UsMap.tsx                 Port of design/us-map.js (§7)
├── data/
│   ├── generated/                Extracted design dataset (regenerate, don't edit)
│   ├── index.ts                  Typed accessors
│   ├── drawers.ts                Drawer content builders
│   └── map.ts                    Jurisdiction posture — the API seam §7 asks for
├── server/                       Repositories (reads) and server actions (writes)
├── db/guards.ts                  The invariants, mirrored for the UI
└── lib/                          Tokens · roles · routes · session · supabase clients
```

### Routes

`/` · `/map/:state?env=` · `/registries?type=` · `/opportunities` ·
`/initiative/:id` · `/screening/new?step=` · `/screening/:id/confirm` ·
`/screening/:id/result` · `/screening/:id/memo` · `/decisions` · `/answers` ·
`/lab?track=existing|newdev|delivery` · `/lab/workstream/:id` · `/program/:id` ·
`/products` · `/meetings` · `/data` · `/reports`

## The R&D delivery dashboard

`/lab?track=delivery` implements the executive delivery deck: three workstreams
with their evidence-milestone chains, next proof point and honest delivery
outlook, and `/lab/workstream/:id` for the detail.

Its one structural idea is that a date's *standing* is data. The deck was careful
to separate "September 10th design gate committed" from "~Sep 2 remains a planning
estimate" and "prototype date is not baselined" — the distinction that makes the
page worth an executive's trust, and the first thing to erode once a plan starts
being repeated. So `date_basis` is a column, and a trigger requires a named person
holding the R&D or Director role to promote a date to `committed`. No import, no
transcript and no scheduled job can do it; the trigger rejected this dashboard's
own seed script on the first run.

Meeting transcripts (Plaud, Teams) can be posted to `/api/meetings/ingest`, where
Claude drafts proposed milestone changes that land **staged**, each carrying the
words from the transcript it rests on. Confirming one applies it and names the
confirmer — and a confirmed transcript fact can still only move a date as an
*estimate*. See [docs/KEEPING-IT-CURRENT.md](docs/KEEPING-IT-CURRENT.md).

---

## How the design was ported

§2 is explicit that the `.dc.html` prototypes are design references and that
their streaming-template runtime (`support.js`) must not be ported — but it also
says the prototype's script block "is the best spec for content and data shape",
and §6 points at its `REGISTRIES()` / `OPPS()` / `PROGRAMS()` / `WATCHER()` /
`CCFEED()` functions as the seed data.

So rather than retyping ~800 lines of registry records, agency URLs and approval
dates by hand — where a transcription slip would silently become a wrong
regulatory fact — `scripts/extract-design-data.mjs` evaluates the prototype's
data class in a minimal shim and serializes it to `src/data/generated/*.json`.
Click handlers are not dropped: each is invoked against an instrumented harness,
so `() => this.go('initiative', { ini: o.id })` becomes the declarative intent
`{ nav: 'initiative', ini: 'odot' }`, which `src/lib/routes.ts` maps to a real
URL. Nothing from the design runtime reaches the app — only plain data.

Re-run it any time the design changes:

```bash
node scripts/extract-design-data.mjs
```

### What changed from the prototype, deliberately

- **d3 and topojson are npm dependencies**, and the us-atlas geometry is served
  from `/geo/` rather than a CDN — §7 and §10 both flag the prototype's network
  fetch as a known weakness.
- **Accessibility gaps §8 asked to close are closed**: focus rings, ESC to close
  overlays, a focus trap in drawer and modal, `aria-live` on the toast, a skip
  link, and a non-visual equivalent for the map (a state picker plus the detail
  tables, reachable without touching the SVG).
- **Clickable table rows are real controls** (a link or button inside the row)
  rather than a `<tr onClick>` no keyboard can reach.
- **Faked latency is gone.** §8 asked for real request states keeping the
  source-specific copy; the extraction route reports which path actually ran.

---

## Data sources

**The seeded data is demo-grade.** §6 and §12.1 are unambiguous: standings, dates
and competitor presence were modeled from Komline's approvals workbook and must
be re-verified against the agency pages before production use.

`supabase/seed.sql` therefore loads every approval record **unconfirmed**
(`confirmed_by` null). Under invariant 1 an unconfirmed standing is not official,
so seeding cannot launder demo data into the record — a Regulatory reviewer has
to confirm each one in the app, which writes an audit event naming them.

### Optional: real document reading

The screening intake calls Claude when `ANTHROPIC_API_KEY` is set, using
structured outputs to draft the intake fields. Without a key — or when a file has
no machine-readable text, as with a scanned PDF — the route returns the design's
demo intake and **says so** in the UI rather than implying a document was read.
Either way the values are staged and must be confirmed by a person.

---

## Follow-ups for the team

Beyond §12's open items, two discrepancies inside the design bundle itself
surfaced during the port. Neither is a blocker; both need a decision:

1. **38 vs 39 registries.** The prototype's sidebar badge and the Registry
   Watcher headline both say "38 official lists", but `REGISTRIES()` returns 39
   distinct entries with no duplicate ids. The app derives the count from the
   data instead of hard-coding it, so it currently shows 39. If 38 is the
   correct number, one entry needs removing from the register.
2. **17 vs 16 guided-demo steps.** §4 says the tour is 17 steps; `DEMO_STEPS()`
   contains 16. The app plays the 16 that exist.

Not built, and out of scope for this pass:

- **The Registry Watcher connector.** The staged-diff data model, review flow and
  guardrails are built and enforced; the scheduled job that fetches the 39 agency
  pages and files the diffs is not. §12.4 suggests starting with change detection
  (hash plus a human read) rather than per-agency parsing. It should run as a
  separate worker holding the service-role key — never in this app.
- **Salesforce and Power BI connectors.** §12.3 asks the team to settle whether
  Atlas or the existing Power BI model owns the ConstructConnect/Salesforce
  connection before a second pipeline gets built.
- **Reads still served from the design dataset.** The register, screenings, audit
  trail and Project Decisions queue read from Supabase when connected. The map,
  opportunity board, R&D pipeline and the remaining panel screens still render
  the extracted dataset; the repositories in `src/server/` are the pattern to
  follow for each.
- **Mobile.** Desktop-first per §8; below 1100px the sidebar drops out of the
  flow and tables scroll, but Sales Quick Answers is not yet the mobile-first
  surface §8 describes.
