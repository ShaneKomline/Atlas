# Keeping the R&D dashboard current

The delivery dashboard is only worth having if it reflects this week rather than
the week it was built. This is how data gets in, what is automatic, and what
deliberately is not.

---

## The short version

| | Automatic? |
|---|---|
| A transcript arriving and being read | **Yes** — post it and Atlas drafts proposals |
| Those proposals appearing for review | **Yes** — immediately |
| A proposal changing the dashboard | **No** — a person confirms it |
| A date becoming a commitment | **No** — a separate, deliberate act |

Ingestion is automatic. Confirmation is not, and that is the design rather than
an unfinished edge.

### Why confirmation stays manual

The system's first principle (§1 of the handoff) is that AI drafts and humans
commit, and §5.14 states the specific case: *a verbal statement never changes an
official status.* An executive dashboard that rewrote itself from Thursday's call
would break exactly the guarantee that makes it citable — and the failure mode is
quiet. Somebody says "we should be able to hit the 2nd", it becomes a date on a
slide, the slide gets forwarded, and three weeks later a commitment exists that
nobody made.

So the pipeline runs by itself right up to the point where judgement is required,
and stops there. In practice that is a two-minute review, not a bottleneck: the
proposals arrive pre-written with the quote they rest on.

This is enforced in the database, not just the interface. The commitment trigger
rejected the seed script for this very dashboard on the first run:

```
ERROR: Committing a milestone date requires an authenticated user
       — no automated path may commit a date.
```

---

## Committed, estimate, not baselined

The deck was careful to distinguish "September 10th design gate committed" from
"~Sep 2 remains a planning estimate" and "prototype date is not baselined". That
distinction is the page's whole value to an executive, and it is the first thing
that erodes as a plan gets repeated.

So it is a column, not a note:

| Basis | Means | Who can set it |
|---|---|---|
| **Committed** | A named person committed to this date and is recorded against it | R&D or Director role, in the app |
| **Estimate** | A planning number — useful for sequencing, not a promise | Anyone who can commit; also what a confirmed transcript produces |
| **Not baselined** | No date exists. A finding, not a blank | The default |

A confirmed transcript fact can move a date, but only ever *as an estimate*.
Promoting it is a separate button on the workstream page, and the person who
presses it is named on the record.

The dashboard leads with the totals — currently **0 committed, 2 estimates, 14
not baselined** — because that is the honest headline the deck implied but never
added up.

---

## 1. Meeting recordings (Plaud, Teams)

Plaud records and transcribes; Atlas reads the transcript.

**By hand, today:** export the transcript from the Plaud app, then on **Meeting
Intelligence** paste it or choose the file, and press *Read & stage proposals*.
Accepts plain text, Markdown, `.vtt` and `.srt`.

**Unattended:** post to the ingest endpoint. Anything that can make an HTTP
request can feed it — a Plaud/Zapier automation, a Power Automate flow watching a
OneDrive folder, or a scheduled job.

```
POST /api/meetings/ingest
Content-Type: application/json

{
  "title": "XP huddle — 19 Aug",
  "occurredAt": "2026-08-19T14:00:00Z",
  "participants": ["Shane Decker", "Eric Rominger", "Stuart"],
  "source": "plaud",
  "externalId": "plaud-abc123",
  "transcript": "..."
}
```

`externalId` makes it idempotent — re-posting the same recording updates that
meeting instead of duplicating it. Requires a signed-in session; needs
`ANTHROPIC_API_KEY` set to draft proposals, and without it the transcript is
still stored and the response says plainly that it was not read.

What comes back is one staged proposal per claim, each carrying:

- the claim, and which workstream and milestone it affects
- **the words from the transcript it rests on** — so review is real rather than
  performative
- a confidence level
- the specific change proposed (`state`, `target_date`, `evidence`, …)

Proposals naming a workstream or milestone that does not exist are discarded
rather than guessed at, and the response says how many.

---

## 2. Data you hand over directly

Send me a file — a spreadsheet, a lab report, a deck, meeting notes — and I will
map it into the register or the dashboard and regenerate the seed. The content
lives in one place per surface:

| Surface | Source of truth |
|---|---|
| R&D delivery dashboard | `src/data/rd-delivery.ts` → `npm run db:seed:rd` |
| The register (39 registries) | `src/data/generated/` → `npm run db:seed:sql` |

Both regenerate the SQL, so demo mode and the database never drift.

---

## 3. Your Komline files on SharePoint / OneDrive

Two different things, worth not confusing:

**What works now.** In a Claude Code session I can read your Komline SharePoint
and OneDrive through the Microsoft 365 connector — it already found this dashboard
deck in your Teams chat files. Point me at a folder or a document and I will pull
it in and update the dashboard. That is a person-in-the-loop refresh, done on
request.

**What the deployed app would need.** For Atlas itself to read SharePoint on a
schedule, it needs its own identity in Microsoft Graph — not my session's. That is
an IT task:

1. Register an application in Entra ID (Azure AD).
2. Grant **application** permissions `Sites.Read.All` and `Files.Read.All`, and
   have an admin consent to them.
3. Put the client id and secret in the worker's environment — **not** in this app.
4. Point it at the specific document library and folder to watch.

Worth deciding before that gets built: whether a sync is actually wanted, or
whether the transcript ingest plus occasional direct updates covers it. A
scheduled reader over a shared drive is a real maintenance commitment — folders
get reorganised, files get renamed, and a silent sync failure looks exactly like
"nothing changed this week".

If it is wanted, the same worker should own the Registry Watcher (§12.4), since
both are scheduled readers of documents nobody controls, and both must only ever
stage.

---

## 4. The nightly sweep

One thing genuinely runs on a timer: listings expiring within 180 days generate
Tier-1 renewal work. Enable `pg_cron` in Supabase and schedule it:

```sql
select cron.schedule(
  'atlas-expiry-sweep', '0 6 * * *',
  $$select generate_expiry_opportunities()$$
);
```

It is idempotent, so a double run creates nothing twice.

---

## Where a change shows up

Confirming a proposal writes to the milestone or workstream **and** an
`audit_event` carrying the before, the after, and who did it. That history appears
on the workstream page and in Reports & Admin. It is written by database triggers
rather than by any particular screen, so it accrues from every path that touches
a record — including ones added later.
