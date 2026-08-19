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

No database or API key is needed to run it — see **Data sources** below.

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server / production build / production server |
| `npm test` | Invariant tests (§6) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm run db:generate` / `db:migrate` / `db:seed` | Drizzle migration and seed (needs `DATABASE_URL`) |

---

## The product principles, and where they live in the code

§1 lists six non-negotiable principles. They are the reason the tool exists, so
each one has a specific home rather than being spread through the UI:

| Principle | Where it is enforced |
|---|---|
| Never a statewide yes/no | `src/db/schema.ts` — `approval_record` is keyed on (registry × product); there is deliberately no per-state approval table. The map separates *who decides* (fill) from *our standing* (dot). |
| AI drafts, humans commit | `src/app/api/screening/extract/route.ts` can only emit staged values with a source and confidence. `guardScreeningAnalysis` blocks analysis while any field is unconfirmed, and the Analyze button is disabled *and* the action refuses. |
| The agency page is the controlling source | Every registry row and drawer links out to `registry.official_url`; the drawers say so in copy. |
| Disputed records guardrail Sales | `representationWarning()` in `src/db/guards.ts`, surfaced as a blocking `role="alert"` banner on the state detail (Texas / TCEQ MC-21 is the worked case). |
| Five conclusions, not one | `src/components/screens/ScreeningResult.tsx` renders five separately badged cards and never sums them. |
| Everything is versioned and attributed | `audit_event` is append-only with before/after and actor; `guardAuditEntry` refuses an entry missing any of them. |

`src/db/guards.ts` implements §6's five numbered invariants as pure functions, so
the same check runs in the UI (to hide or disable an affordance) and at the write
boundary (to refuse it). `npm test` covers all five.

---

## Layout

```
scripts/extract-design-data.mjs   Ports the design dataset out of the prototype
src/
├── app/                          Routes (§8's deep-link scheme)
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
├── db/                           Drizzle schema (§6) · seed · invariant guards
└── lib/                          Design tokens · roles/permissions · routes
```

### Routes

`/` · `/map/:state?env=` · `/registries?type=` · `/opportunities` ·
`/initiative/:id` · `/screening/new?step=` · `/screening/:id/confirm` ·
`/screening/:id/result` · `/screening/:id/memo` · `/decisions` · `/answers` ·
`/lab?track=` · `/program/:id` · `/products` · `/meetings` · `/data` · `/reports`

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

The screens currently render from the extracted design dataset, which is
imported directly — that is why the app runs with no database.

**This data is demo-grade.** §6 and §12.1 are unambiguous: standings, dates and
competitor presence were modeled from Komline's approvals workbook and must be
re-verified against the agency pages before production use. The UI labels it
throughout, and the seed script writes every approval record **unconfirmed**
(`confirmed_by` null), so under invariant 1 no seeded standing is official until
a Regulatory reviewer confirms it. Seeding cannot launder demo data into the
record.

`src/db/` is the production path: `npm run db:generate && npm run db:migrate &&
npm run db:seed` against a `DATABASE_URL` creates the §6 schema and loads it.
Swapping the screens from the static dataset to queries is the next step, and the
accessors in `src/data/index.ts` plus `jurisdictionPosture()` in `src/data/map.ts`
are the seams to do it behind.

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

- **Authentication.** The role switcher is the design's demo switcher. §11 calls
  for server-side auth with role claims; `can()` in `src/lib/roles.ts` is written
  to be driven by real claims, but nothing verifies identity yet. **The
  permission model is not a security boundary until that lands.**
- **The Registry Watcher connector.** The staged-diff UI and data model are
  built; the scheduled fetch/diff job is not. §12.4 suggests starting with
  change-detection (hash plus a human read) rather than per-agency parsing.
- **Salesforce and Power BI connectors.** §12.3 asks the team to settle whether
  Atlas or the existing Power BI model owns the ConstructConnect/Salesforce
  connection before a second pipeline gets built.
- **Mobile.** Desktop-first per §8; below 1100px the sidebar drops out of the
  flow and tables scroll, but Sales Quick Answers is not yet the mobile-first
  surface §8 describes.
