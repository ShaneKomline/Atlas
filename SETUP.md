# Setting up AquaShield Atlas

Two things to create — a Supabase project (the database and sign-in) and a Vercel
project (the URL). Budget about 20 minutes.

You need no local tooling for this: both steps are done in a browser against the
GitHub repository.

---

## 1. Create the Supabase project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
   - **Name:** `aquashield-atlas`
   - **Region:** pick the one closest to your users (`East US` for New Jersey).
   - **Database password:** generate one and put it in your password manager. You
     will not need it for the app — only for direct database access.
2. Wait for provisioning (~2 minutes).

### Apply the schema

In the dashboard, open **SQL Editor** → **New query**, then run these files from
this repository **in order**, pasting the contents of each and clicking *Run*:

| Order | File | What it does |
|---|---|---|
| 1 | `supabase/migrations/20260819000100_roles_and_profiles.sql` | Roles, the capability matrix, profiles bound to Supabase Auth |
| 2 | `supabase/migrations/20260819000200_core_schema.sql` | The register, opportunities, R&D programs, screenings, audit |
| 3 | `supabase/migrations/20260819000300_invariants.sql` | The triggers that enforce §6's five invariants |
| 4 | `supabase/migrations/20260819000400_rls_policies.sql` | Row Level Security on every table |
| 5 | `supabase/migrations/20260819000500_grants.sql` | Table privileges |
| 6 | `supabase/seed.sql` | The design dataset — 39 registries, 20 opportunities, 12 programs |

If you have the Supabase CLI, `supabase db push` does the same thing from the
migrations folder.

> **On the seed:** every approval record loads **unconfirmed**. The handoff (§6,
> §12.1) is explicit that these standings are demo-grade and need re-verification
> against the agency pages, and an unconfirmed standing is not official. Nobody
> can quote a seeded record until a Regulatory reviewer confirms it in the app.

### Collect the two keys

**Project Settings → API**:

- **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
- **anon / public key** → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The anon key belongs in the browser — that is what it is for. Row Level Security
is what restricts access, and every query runs as the signed-in user.

> **Never put the `service_role` key in this app.** It bypasses RLS, which would
> make every policy decorative. Only a future watcher job should hold it, in its
> own worker.

### Create the first accounts

**Authentication → Users → Add user** (email + password, "Auto Confirm User"
ticked). Create one for yourself to start.

Everyone begins as **Read Only** — that is deliberate, so a new account cannot
change a regulatory record before someone decides it should. Grant yourself the
director role once, in **SQL Editor**:

```sql
update profile
   set role = 'director', full_name = 'Shane Decker'
 where id = (select id from auth.users where email = 'you@komline.com');
```

After that you can manage roles from the app. The roles are `director`,
`engineering`, `rnd`, `sales`, `admin`, `executive`, `readonly` — the capability
each one holds is in `role_capability`, and mirrored in `src/lib/roles.ts`.

### Optional: Microsoft sign-in

Komline runs on Microsoft 365, so staff can sign in with their work accounts
instead of a separate password:

1. **Authentication → Providers → Azure** in Supabase; enable it and paste the
   Application (client) ID and secret from an Entra ID app registration.
2. Add `https://YOUR-PROJECT.supabase.co/auth/v1/callback` as a redirect URI in
   Entra.
3. Set `NEXT_PUBLIC_SUPABASE_AZURE_SSO=true` in Vercel to show the button.

### Optional: the nightly expiry sweep

Invariant 5 — listings expiring within 180 days generate Tier-1 renewal work.
Enable **Database → Extensions → pg_cron**, then:

```sql
select cron.schedule(
  'atlas-expiry-sweep', '0 6 * * *',
  $$select generate_expiry_opportunities()$$
);
```

---

## 2. Deploy to Vercel — this is where the URL comes from

1. Go to [vercel.com/new](https://vercel.com/new) and **Import** the
   `ShaneKomline/Atlas` repository. (Authorise Vercel for the repo if prompted.)
2. Vercel detects Next.js; leave the build settings alone.
3. Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | your Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | your anon key |
   | `ANTHROPIC_API_KEY` | *(optional)* enables reading uploaded documents |
   | `NEXT_PUBLIC_SUPABASE_AZURE_SSO` | *(optional)* `true` if you enabled Azure |

4. **Deploy.** You get a URL like `https://atlas-xxxx.vercel.app` in about two
   minutes.

5. Back in Supabase → **Authentication → URL Configuration**, set:
   - **Site URL:** your Vercel URL
   - **Redirect URLs:** add `https://YOUR-URL.vercel.app/auth/callback`

   Sign-in redirects fail without this, and the failure looks like a generic
   error, so it is worth doing straight away.

To deploy the branch before it is merged, pick
`claude/aquashield-atlas-handoff-gwr5co` as the production branch in
**Settings → Git**; otherwise merge the pull request first. Every future pull
request also gets its own preview URL automatically.

---

## Running it locally

```bash
npm install
cp .env.example .env.local     # fill in the two Supabase values
npm run dev                    # http://localhost:3000
```

With `.env.local` left empty the app runs in **demo mode**: the design dataset,
read-only, with a banner saying nothing is saved. That mode exists so a fresh
clone runs and so a misconfigured deployment fails loudly rather than appearing
to save work it discards.

### Verifying the database rules

```bash
npm run db:verify
```

Spins up a throwaway PostgreSQL, applies the migrations and the seed, and asserts
that the policies and triggers actually refuse what they claim to — that Sales
cannot confirm an official standing, that analysis is blocked while a value is
unconfirmed, that an audit row cannot be rewritten, and so on. It does not touch
your Supabase project.

---

## What is enforced where

The permission model exists in two places on purpose, and they are tested against
each other (`npm test`):

- **`src/lib/roles.ts`** — so the interface can disable a control and explain why.
- **`role_capability` + RLS policies + triggers** — the actual boundary. Because
  Supabase exposes the database directly, a check that lived only in the app
  would be a suggestion; anything holding a connection could ignore it.

If you change one, change the other — the parity test fails otherwise.
