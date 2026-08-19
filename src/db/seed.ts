/**
 * Seed the register from the design dataset — handoff §6, "Seed data".
 *
 * The handoff is emphatic that these values are demo-grade: they "were modeled
 * from Komline's approvals workbook and letters and must be re-verified against
 * agency pages before production use" (§6), and §12.1 lists that verification
 * pass as an open item. So every approval record is seeded **unconfirmed** —
 * `confirmedBy` is null, which under invariant 1 means no seeded standing is
 * official until a Regulatory reviewer confirms it. Seeding cannot launder demo
 * data into the record.
 *
 * Usage:  DATABASE_URL=postgres://… npm run db:seed
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import {
  ENV, STATE_NAMES,
} from '@/data/map';
import { OPPORTUNITIES, PROGRAMS, REGISTRIES, WATCHER } from '@/data';
import * as schema from './schema';

const PRODUCTS: [string, string, string][] = [
  ['AS', 'Aqua-Swirl', 'Hydrodynamic separator'],
  ['XP', 'Aqua-Swirl XCelerator (XP)', 'Hydrodynamic separator'],
  ['XC', 'Aqua-Swirl XCelerator', 'Hydrodynamic separator'],
  ['AF', 'Aqua-Filter', 'Swirl concentrator + media filter'],
  ['AP', 'Aqua-Ponic', 'Biofiltration'],
  ['AG', 'Aqua-Guardian', 'Screening / trash capture'],
];

/** Maps a registry's demo standing string onto the `standing` enum (§6). */
function toStanding(value: string): typeof schema.standing.enumValues[number] {
  const allowed = schema.standing.enumValues as readonly string[];
  if (allowed.includes(value)) return value as typeof schema.standing.enumValues[number];
  // The prototype used a few presentation-only keys; map them onto the enum.
  if (value === 'listed') return 'approved';
  if (value === 'offercond' || value === 'equal') return 'conditions';
  if (value === 'nosupport') return 'denied';
  if (value === 'techrev' || value === 'insuff') return 'pending';
  return 'research';
}

/** Tier keys are 't1'…'t5' in the design data. */
function toTier(value: string): number | null {
  const match = /^t([1-5])$/.exec(value);
  return match?.[1] ? Number(match[1]) : null;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set. Run the migration first:  npm run db:migrate');
    process.exit(1);
  }

  const client = postgres(url, { max: 1 });
  const db = drizzle(client, { schema });

  console.log('Seeding jurisdictions…');
  await db.insert(schema.jurisdiction).values(
    Object.entries(STATE_NAMES).map(([code, name]) => ({
      id: `US-${code}`,
      name,
      kind: 'state',
      stateCode: code,
      approvalEnv: ENV[code] ?? ('none' as const),
    })),
  ).onConflictDoNothing();

  console.log('Seeding products…');
  await db.insert(schema.product).values(
    PRODUCTS.map(([id, name, family]) => ({ id, name, family })),
  ).onConflictDoNothing();

  console.log(`Seeding ${REGISTRIES.length} registries…`);
  await db.insert(schema.registry).values(
    REGISTRIES.map((r) => ({
      id: r.id,
      shortName: r.short,
      agencyName: r.name,
      listName: r.list,
      jurisdictionId: `US-${r.st}`,
      type: r.type,
      officialUrl: r.url,
      urlLabel: r.urlLabel,
      governs: r.governs,
      watchEnabled: true,
    })),
  ).onConflictDoNothing();

  // One unconfirmed record per registry, carrying the register's own note.
  // `confirmedBy` stays null on purpose — see the module comment.
  console.log('Seeding approval records (unconfirmed — pending Regulatory verification)…');
  await db.insert(schema.approvalRecord).values(
    REGISTRIES.map((r) => ({
      registryId: r.id,
      productId: null,
      standing: toStanding(r.kom),
      statusText: r.komNote,
      notes: 'Seeded from the design dataset — unverified against the agency page.',
      doNotRepresent: r.kom === 'research' || r.kom === 'disputed',
      confirmedBy: null,
      confirmedAt: null,
    })),
  );

  console.log('Seeding competitor presence…');
  await db.insert(schema.competitorPresence).values(
    REGISTRIES.flatMap((r) =>
      r.also
        .split('·')
        .map((name) => name.trim())
        .filter(Boolean)
        .map((manufacturer) => ({
          registryId: r.id,
          manufacturer,
          presence: 'listed',
          note: 'Read from the watcher pass — verify against the live page before quoting.',
        })),
    ),
  ).onConflictDoNothing();

  console.log(`Seeding ${OPPORTUNITIES.length} opportunities…`);
  await db.insert(schema.opportunity).values(
    OPPORTUNITIES.map((o) => ({
      id: o.id,
      title: o.title,
      subtitle: o.sub,
      tier: toTier(o.tier),
      standing: toStanding(o.status),
      nextAction: o.next,
      owner: o.owner,
      why: o.why,
      status: 'open',
    })),
  ).onConflictDoNothing();

  const programs = Object.values(PROGRAMS);
  console.log(`Seeding ${programs.length} R&D programs…`);
  await db.insert(schema.rdProgram).values(
    programs.map((p) => ({
      id: p.key,
      name: p.name,
      track: p.kind === 'newdev' ? 'new' : 'existing',
      stage: p.badge,
      gateStatus: p.badge.toLowerCase(),
      pain: p.pain,
      outcome: p.outcome,
      deliverable: p.deliver,
      risk: p.risk,
      owner: p.owner,
    })),
  ).onConflictDoNothing();

  console.log(`Seeding ${WATCHER.length} staged watcher diffs…`);
  await db.insert(schema.watchDiff).values(
    WATCHER.map((w) => ({
      registryId: null,
      summary: w.change,
      severity: 'info',
      state: 'staged',      // staged, never applied (§1)
    })),
  );

  await db.insert(schema.auditEvent).values({
    entityType: 'database',
    entityId: 'seed',
    action: 'seed',
    before: null,
    after: { registries: REGISTRIES.length, opportunities: OPPORTUNITIES.length },
    actor: 'seed-script',
    source: 'api',
    reason: 'Initial load from the design dataset — all approval records unconfirmed.',
  });

  await client.end();
  console.log('\nDone. Every seeded approval record is unconfirmed: no standing is official');
  console.log('until a Regulatory reviewer confirms it against the agency page (§6 invariant 1).');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
