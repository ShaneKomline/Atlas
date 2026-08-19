'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSession } from '@/lib/session';
import { can } from '@/lib/roles';

/**
 * Confirming or dismissing a meeting-derived proposal.
 *
 * Confirming is the moment a thing someone said becomes part of the record, so it
 * is a deliberate act by a named person — and even then the database will only
 * ever let it move a date as an *estimate*, never a commitment (§5.14).
 */

export type ActionResult = { ok: boolean; message: string };

export async function confirmMeetingFact(factId: string): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: 'Demo mode — not connected to a database, so nothing was saved.' };
  }

  const session = await getSession();
  if (!session.connected) return { ok: false, message: 'Sign in to confirm this.' };
  if (!can(session.role, 'commit')) {
    return { ok: false, message: `Your role (${session.role}) cannot confirm meeting facts.` };
  }

  const supabase = await createClient();

  const { error: confirmError } = await supabase
    .from('meeting_fact')
    .update({ state: 'confirmed' })
    .eq('id', factId);

  if (confirmError) return { ok: false, message: confirmError.message };

  // Applying is a separate database function so the confirmation and the effect
  // are distinguishable in the audit trail.
  const { error: applyError } = await supabase.rpc('apply_meeting_fact', { fact_id: factId });
  if (applyError) {
    return {
      ok: false,
      message: `Confirmed, but the change could not be applied: ${applyError.message}`,
    };
  }

  revalidatePath('/meetings');
  revalidatePath('/lab');
  return {
    ok: true,
    message: `Confirmed by ${session.actor} · applied to the dashboard · audit event written`,
  };
}

export async function dismissMeetingFact(
  factId: string, reason: string,
): Promise<ActionResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, message: 'Demo mode — not connected to a database, so nothing was saved.' };
  }
  if (!reason.trim()) return { ok: false, message: 'Dismissing a proposal requires a reason.' };

  const session = await getSession();
  if (!session.connected) return { ok: false, message: 'Sign in to dismiss this.' };
  if (!can(session.role, 'commit')) {
    return { ok: false, message: `Your role (${session.role}) cannot dismiss meeting facts.` };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('meeting_fact')
    .update({ state: 'dismissed', review_reason: reason.trim() })
    .eq('id', factId);

  if (error) return { ok: false, message: error.message };

  revalidatePath('/meetings');
  return { ok: true, message: `Dismissed by ${session.actor} with a reason · audit event written` };
}
