'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSession } from '@/lib/session';
import { can, type Capability } from '@/lib/roles';
import type { MilestoneState } from '@/lib/delivery';

/**
 * Write paths for the R&D delivery dashboard.
 *
 * Committing a date is the one that matters. It is deliberately a separate,
 * explicit act rather than a side effect of anything: no import, no transcript
 * and no scheduled job can produce a commitment, only a named person choosing to
 * make one. The database enforces that too — see `enforce_milestone_commitment`.
 */

export type ActionResult = { ok: boolean; message: string };

const DEMO: ActionResult = {
  ok: false,
  message: 'Demo mode — not connected to a database, so nothing was saved.',
};

async function authorize(capability: Capability) {
  if (!isSupabaseConfigured()) return { ok: false as const, result: DEMO };

  const session = await getSession();
  if (!session.connected) {
    return { ok: false as const, result: { ok: false, message: 'Sign in to make this change.' } };
  }
  if (!can(session.role, capability)) {
    return {
      ok: false as const,
      result: { ok: false, message: `Your role (${session.role}) cannot perform this action.` },
    };
  }
  return { ok: true as const, actor: session.actor, supabase: await createClient() };
}

/**
 * Turns a dated estimate into a commitment, in the caller's own name.
 *
 * The database refuses `committed_by` that is not the caller, so the name on the
 * record is always the person who actually made the commitment.
 */
export async function commitMilestoneDate(input: {
  milestoneId: string;
  workstreamId: string;
}): Promise<ActionResult> {
  const auth = await authorize('advanceGate');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('rd_milestone')
    .update({ date_basis: 'committed', committed_by: auth.actor })
    .eq('id', input.milestoneId);

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/lab/workstream/${input.workstreamId}`);
  revalidatePath('/lab');
  return { ok: true, message: `Date committed by ${auth.actor} · audit event written` };
}

/** Steps back from a commitment to an estimate. Always allowed — see the trigger. */
export async function relaxMilestoneDate(input: {
  milestoneId: string;
  workstreamId: string;
}): Promise<ActionResult> {
  const auth = await authorize('advanceGate');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('rd_milestone')
    .update({ date_basis: 'estimate' })
    .eq('id', input.milestoneId);

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/lab/workstream/${input.workstreamId}`);
  revalidatePath('/lab');
  return { ok: true, message: 'Date recorded as an estimate again · audit event written' };
}

export async function setMilestoneState(input: {
  milestoneId: string;
  workstreamId: string;
  state: MilestoneState;
}): Promise<ActionResult> {
  const auth = await authorize('commit');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('rd_milestone')
    .update({ state: input.state })
    .eq('id', input.milestoneId);

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/lab/workstream/${input.workstreamId}`);
  revalidatePath('/lab');
  return { ok: true, message: `Milestone marked ${input.state} by ${auth.actor}` };
}

/** Updates the honest read an executive sees. */
export async function updateOutlook(input: {
  workstreamId: string;
  nextProofPoint?: string;
  deliveryOutlook?: string;
}): Promise<ActionResult> {
  const auth = await authorize('advanceGate');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('rd_workstream')
    .update({
      ...(input.nextProofPoint ? { next_proof_point: input.nextProofPoint } : {}),
      ...(input.deliveryOutlook ? { delivery_outlook: input.deliveryOutlook } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.workstreamId);

  if (error) return { ok: false, message: error.message };

  revalidatePath(`/lab/workstream/${input.workstreamId}`);
  revalidatePath('/lab');
  return { ok: true, message: `Outlook updated by ${auth.actor} · audit event written` };
}
