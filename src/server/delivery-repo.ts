import 'server-only';

import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import { RD_DELIVERY } from '@/data/rd-delivery';
import type {
  DateBasis, DeliveryStatus, Milestone, MilestoneState, Workstream, WorkstreamNote,
} from '@/lib/delivery';

export type {
  DateBasis, DeliveryStatus, Milestone, MilestoneState, Workstream, WorkstreamNote,
};

/**
 * The R&D delivery dashboard — the executive deck of 19 Aug 2026, as data.
 *
 * The deck's discipline about dates is the thing worth preserving: a date is
 * either committed by a named person, a planning estimate, or absent. Those are
 * three different facts and the dashboard shows them as three different things.
 */

const SEED: Workstream[] = RD_DELIVERY.map((w) => ({
  id: w.id,
  name: w.name,
  subtitle: w.subtitle,
  status: w.status,
  priority: w.priority,
  nextProofPoint: w.nextProofPoint,
  deliveryOutlook: w.deliveryOutlook,
  workingTarget: w.workingTarget,
  headline: w.headline,
  owner: w.owner,
  programId: w.programId,
  updatedAt: null,
  milestones: w.milestones.map((m, index) => ({
    id: `${w.id}-m${index}`,
    label: m.label,
    detail: null,
    state: m.state,
    targetDate: m.targetDate,
    dateBasis: m.dateBasis,
    evidence: m.evidence,
    committedBy: null,
    sortOrder: index,
  })),
  notes: w.notes.map((n, index) => ({ id: `${w.id}-n${index}`, kind: n.kind, body: n.body })),
}));

export const getWorkstreams = cache(async (): Promise<{
  rows: Workstream[];
  source: 'database' | 'design-deck';
}> => {
  if (!isSupabaseConfigured()) return { rows: SEED, source: 'design-deck' };


  const supabase = await createClient();
  const { data, error } = await supabase
    .from('rd_workstream')
    .select(`
      id, name, subtitle, status, priority, next_proof_point, delivery_outlook,
      working_target, headline, owner, program_id, updated_at,
      rd_milestone ( id, label, detail, state, target_date, date_basis, evidence, committed_by, sort_order ),
      rd_note ( id, kind, body, sort_order )
    `)
    .order('sort_order');

  if (error || !data) {
    throw new Error(`Could not read the delivery dashboard: ${error?.message ?? 'no data'}`);
  }

  const rows: Workstream[] = data.map((w) => ({
    id: w.id,
    name: w.name,
    subtitle: w.subtitle,
    status: w.status as DeliveryStatus,
    priority: w.priority,
    nextProofPoint: w.next_proof_point,
    deliveryOutlook: w.delivery_outlook,
    workingTarget: w.working_target,
    headline: w.headline,
    owner: w.owner,
    programId: w.program_id,
    updatedAt: w.updated_at,
    milestones: (w.rd_milestone ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((m) => ({
        id: m.id,
        label: m.label,
        detail: m.detail,
        state: m.state as MilestoneState,
        targetDate: m.target_date,
        dateBasis: m.date_basis as DateBasis,
        evidence: m.evidence,
        committedBy: m.committed_by,
        sortOrder: m.sort_order,
      })),
    notes: (w.rd_note ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((n) => ({ id: n.id, kind: n.kind as WorkstreamNote['kind'], body: n.body })),
  }));

  return { rows, source: 'database' };
});

export const getWorkstream = cache(async (id: string): Promise<Workstream | null> => {
  const { rows } = await getWorkstreams();
  return rows.find((w) => w.id === id) ?? null;
});


