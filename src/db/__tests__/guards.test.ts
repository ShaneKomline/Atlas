/**
 * The invariants from handoff §6 are the product's load-bearing rules, so they
 * get tests rather than only a code comment. Run with:  npm test
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  enforce, expiringRecordsNeedingOpportunity, guardAuditEntry, guardScreeningAnalysis,
  guardStandingWrite, InvariantError, representationWarning,
} from '../guards';

test('invariant 1: the watcher may never move an official status', () => {
  const result = guardStandingWrite({ role: 'admin', confirmedBy: 'S. Decker', source: 'watcher' });
  assert.equal(result.ok, false);
  assert.equal(result.ok === false && result.violation.invariant, 1);
});

test('invariant 1: AI extraction may never move an official status', () => {
  const result = guardStandingWrite({ role: 'admin', confirmedBy: 'S. Decker', source: 'ai_extraction' });
  assert.equal(result.ok, false);
});

test('invariant 1: a UI write still needs a named confirming user', () => {
  assert.equal(guardStandingWrite({ role: 'engineering', confirmedBy: '', source: 'ui' }).ok, false);
  assert.equal(guardStandingWrite({ role: 'engineering', confirmedBy: null, source: 'ui' }).ok, false);
});

test('invariant 1: Sales and view-only roles cannot move a status; Regulatory and Admin can', () => {
  for (const role of ['sales', 'executive', 'readonly', 'rnd'] as const) {
    assert.equal(
      guardStandingWrite({ role, confirmedBy: 'A. Person', source: 'ui' }).ok,
      false,
      `${role} must not be able to move an official status`,
    );
  }
  for (const role of ['engineering', 'admin', 'director'] as const) {
    assert.equal(
      guardStandingWrite({ role, confirmedBy: 'A. Person', source: 'ui' }).ok,
      true,
      `${role} should be able to move an official status`,
    );
  }
});

test('invariant 2: analysis is blocked while any extracted field is unconfirmed', () => {
  const partial = guardScreeningAnalysis({
    fields: [{ confirmed: true }, { confirmed: false }, { confirmed: false }],
  });
  assert.equal(partial.ok, false);
  assert.match(partial.ok === false ? partial.violation.message : '', /2 extracted value/);

  assert.equal(
    guardScreeningAnalysis({ fields: [{ confirmed: true }, { confirmed: true }] }).ok,
    true,
  );
});

test('invariant 3: disputed and do-not-represent records warn against representation', () => {
  assert.match(
    representationWarning({ standing: 'disputed' }) ?? '',
    /Do not quote or represent/,
  );
  assert.match(
    representationWarning({ standing: 'approved', doNotRepresent: true }) ?? '',
    /Do not represent/,
  );
  assert.match(representationWarning({ standing: 'expired' }) ?? '', /expired or rescinded/);
  assert.equal(representationWarning({ standing: 'approved' }), null);
});

test('invariant 4: an audit entry without actor, entity or before/after is refused', () => {
  const complete = {
    entityType: 'approval_record', entityId: 'abc', action: 'update',
    before: { standing: 'pending' }, after: { standing: 'approved' },
    actor: 'S. Decker', source: 'ui' as const,
  };
  assert.equal(guardAuditEntry(complete).ok, true);
  assert.equal(guardAuditEntry({ ...complete, actor: '' }).ok, false);
  assert.equal(guardAuditEntry({ ...complete, before: undefined }).ok, false);
  assert.equal(guardAuditEntry({ ...complete, entityId: undefined }).ok, false);
});

test('invariant 5: records expiring within 180 days are flagged, later ones are not', () => {
  const now = new Date('2026-08-19T00:00:00Z');
  const flagged = expiringRecordsNeedingOpportunity(
    [
      { id: 'soon', expiresAt: '2026-10-01' },     // inside the horizon
      { id: 'edge', expiresAt: '2027-02-15' },     // exactly 180 days out
      { id: 'later', expiresAt: '2027-06-01' },    // beyond
      { id: 'past', expiresAt: '2025-01-01' },     // already expired — still owed work
      { id: 'none', expiresAt: null },
    ],
    now,
  );
  assert.deepEqual(flagged.map((r) => r.id), ['soon', 'edge', 'past']);
});

test('enforce() throws rather than letting a violation pass silently', () => {
  assert.throws(
    () => enforce(guardStandingWrite({ role: 'readonly', confirmedBy: 'x', source: 'ui' })),
    InvariantError,
  );
  assert.doesNotThrow(() =>
    enforce(guardStandingWrite({ role: 'admin', confirmedBy: 'x', source: 'ui' })));
});
