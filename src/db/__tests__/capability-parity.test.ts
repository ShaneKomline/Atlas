/**
 * The capability model exists twice: once in `src/lib/roles.ts` so the UI can
 * disable a control and explain why, and once in the `role_capability` table so
 * Row Level Security can refuse the write.
 *
 * Two copies drift. This test reads the grants straight out of the migration and
 * asserts they are the same set, so a change to one without the other fails here
 * rather than in production as a button that is enabled but a write that is
 * refused.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { capabilityMatrix, type Capability, type RoleId } from '@/lib/roles';

const MIGRATION = join(
  process.cwd(),
  'supabase/migrations/20260819000100_roles_and_profiles.sql',
);

/** DB capability names are snake_case; the app's are camelCase. */
const DB_TO_APP: Record<string, Capability> = {
  commit: 'commit',
  write_standing: 'writeStanding',
  confirm_screening: 'confirmScreening',
  advance_gate: 'advanceGate',
  administer: 'administer',
};

function grantsFromMigration(): Set<string> {
  const sql = readFileSync(MIGRATION, 'utf8');
  const block = sql.slice(
    sql.indexOf('insert into role_capability'),
    sql.indexOf(';', sql.indexOf('insert into role_capability')),
  );

  const grants = new Set<string>();
  for (const [, role, capability] of block.matchAll(/\('(\w+)',\s*'(\w+)'\)/g)) {
    const mapped = DB_TO_APP[capability!];
    assert.ok(mapped, `migration grants unknown capability "${capability}"`);
    grants.add(`${role}:${mapped}`);
  }
  return grants;
}

test('the app capability table matches role_capability in the migration', () => {
  const fromDb = grantsFromMigration();
  const fromApp = new Set(
    capabilityMatrix().map(({ role, capability }) => `${role}:${capability}`),
  );

  const missingInApp = [...fromDb].filter((g) => !fromApp.has(g));
  const missingInDb = [...fromApp].filter((g) => !fromDb.has(g));

  assert.deepEqual(missingInApp, [], 'granted in the database but not in src/lib/roles.ts');
  assert.deepEqual(missingInDb, [], 'granted in src/lib/roles.ts but not in the database');
  assert.ok(fromDb.size > 0, 'no grants parsed from the migration');
});

test('view-only roles hold no capability in either copy', () => {
  const fromDb = grantsFromMigration();
  for (const role of ['executive', 'readonly'] as RoleId[]) {
    assert.equal(
      [...fromDb].filter((g) => g.startsWith(`${role}:`)).length,
      0,
      `${role} must hold no capability in the database`,
    );
    assert.equal(
      capabilityMatrix().filter((g) => g.role === role).length,
      0,
      `${role} must hold no capability in the app`,
    );
  }
});
