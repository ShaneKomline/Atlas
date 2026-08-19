/**
 * The invariants, enforced in code — handoff §6, "Invariants to enforce in code,
 * not just UI."
 *
 * Each guard below is one numbered invariant from the handoff. They are pure
 * functions over the request being attempted, so the same check runs in the UI
 * (to hide or disable an affordance) and at the write boundary (to refuse it).
 * A guard returning a violation is not advice — callers must not proceed.
 */
import { can, type RoleId } from '@/lib/roles';

export type Violation = { invariant: number; message: string };
export type GuardResult = { ok: true } | { ok: false; violation: Violation };

const OK: GuardResult = { ok: true };
const fail = (invariant: number, message: string): GuardResult => ({
  ok: false,
  violation: { invariant, message },
});

/** Where a write came from. Only `ui` carries human authority. */
export type WriteSource = 'ui' | 'watcher' | 'ai_extraction' | 'api';

/**
 * Invariant 1 — `approval_record.standing` may only be written by a request
 * carrying a `confirmed_by` user with a Regulatory/Admin role. The watcher and
 * AI paths may only write staged rows.
 */
export function guardStandingWrite(request: {
  role: RoleId;
  confirmedBy: string | null | undefined;
  source: WriteSource;
}): GuardResult {
  if (request.source !== 'ui') {
    return fail(1, `A ${request.source} write may only stage a change, never move an official status.`);
  }
  if (!request.confirmedBy?.trim()) {
    return fail(1, 'An official status change requires a named confirming user.');
  }
  if (!can(request.role, 'writeStanding')) {
    return fail(1, 'Only a Regulatory reviewer or an Administrator may move an official status.');
  }
  return OK;
}

/**
 * Invariant 2 — a screening cannot advance to `analyzed` while any extracted
 * field is unconfirmed.
 */
export function guardScreeningAnalysis(request: {
  fields: { confirmed: boolean }[];
}): GuardResult {
  const pending = request.fields.filter((f) => !f.confirmed).length;
  if (pending > 0) {
    return fail(2, `${pending} extracted value(s) still need human confirmation before analysis.`);
  }
  return OK;
}

/**
 * Invariant 3 — a disputed record, or one flagged `do_not_represent`, must
 * surface a blocking warning on Sales-facing surfaces.
 */
export function representationWarning(record: {
  standing: string;
  doNotRepresent?: boolean | null;
  statusText?: string | null;
}): string | null {
  if (record.doNotRepresent) {
    return 'Do not represent this record externally — it is flagged in the register pending written confirmation.';
  }
  if (record.standing === 'disputed' || record.standing === 'research') {
    return 'This record is disputed. Do not quote or represent it until written confirmation is on file.';
  }
  if (record.standing === 'expired' || record.standing === 'denied') {
    return 'This listing is expired or rescinded — it cannot be represented as current.';
  }
  return null;
}

/** Invariant 4 — every status mutation writes an audit event with before/after. */
export type AuditEntry = {
  entityType: string;
  entityId: string;
  action: string;
  before: unknown;
  after: unknown;
  actor: string;
  source: WriteSource;
  reason?: string;
};

export function guardAuditEntry(entry: Partial<AuditEntry>): GuardResult {
  if (!entry.actor?.trim()) return fail(4, 'Every mutation must record an actor.');
  if (!entry.entityType || !entry.entityId) {
    return fail(4, 'Every mutation must record the entity it changed.');
  }
  if (entry.before === undefined || entry.after === undefined) {
    return fail(4, 'Every mutation must record both before and after values.');
  }
  return OK;
}

/**
 * Invariant 5 — records expiring within 180 days auto-generate a Tier-1
 * opportunity. This decides *whether* one is owed; creating it is the caller's
 * job (the scheduled job, not a request path).
 */
export const EXPIRY_HORIZON_DAYS = 180;

export function expiringRecordsNeedingOpportunity<T extends { id: string; expiresAt: string | null }>(
  records: T[],
  now: Date,
): T[] {
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + EXPIRY_HORIZON_DAYS);

  return records.filter((record) => {
    if (!record.expiresAt) return false;
    const expiry = new Date(record.expiresAt);
    return !Number.isNaN(expiry.getTime()) && expiry <= horizon;
  });
}

/**
 * Convenience for write paths: throws rather than returning, so an unchecked
 * call site cannot silently proceed past a violation.
 */
export class InvariantError extends Error {
  constructor(public readonly violation: Violation) {
    super(`Invariant ${violation.invariant}: ${violation.message}`);
    this.name = 'InvariantError';
  }
}

export function enforce(result: GuardResult): void {
  if (!result.ok) throw new InvariantError(result.violation);
}
