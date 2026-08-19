import 'server-only';

import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';

/**
 * The audit trail — handoff §6 invariant 4, §5.16.
 *
 * This is the surface where "builds off everything" becomes visible: the history
 * is written by database triggers, so it accrues from every path that touches a
 * record, including ones added later.
 */
export type AuditEntry = {
  id: number;
  entityType: string;
  entityId: string;
  action: string;
  actor: string;
  source: string;
  occurredAt: string;
  reason: string | null;
  /** A short human summary of what actually changed, where we can derive one. */
  summary: string | null;
};

export const listAuditEvents = cache(async (limit = 40): Promise<AuditEntry[]> => {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('audit_event')
    .select('id, entity_type, entity_id, action, before, after, actor, source, occurred_at, reason')
    .order('occurred_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  return data.map((e) => ({
    id: e.id,
    entityType: e.entity_type,
    entityId: e.entity_id,
    action: e.action,
    actor: e.actor,
    source: e.source,
    occurredAt: e.occurred_at,
    reason: e.reason,
    summary: describeChange(e.before, e.after),
  }));
});

/** History for one record, newest first. */
export const auditFor = cache(async (
  entityType: string, entityId: string, limit = 20,
): Promise<AuditEntry[]> => {
  const all = await listAuditEvents(200);
  return all.filter((e) => e.entityType === entityType && e.entityId === entityId).slice(0, limit);
});

const INTERESTING = ['standing', 'status', 'state', 'confirmed', 'do_not_represent', 'role', 'done'];

/** "standing: approved → conditions" rather than two blobs of JSON. */
function describeChange(before: unknown, after: unknown): string | null {
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return null;

  const b = before as Record<string, unknown>;
  const a = after as Record<string, unknown>;

  const changed = INTERESTING
    .filter((key) => key in a && JSON.stringify(b[key]) !== JSON.stringify(a[key]))
    .map((key) => `${key}: ${format(b[key])} → ${format(a[key])}`);

  return changed.length > 0 ? changed.join(' · ') : null;
}

function format(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  return String(value);
}
