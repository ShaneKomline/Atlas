'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSession } from '@/lib/session';
import { can, type Capability } from '@/lib/roles';
import { DEMO_SCREENING_ID } from '@/lib/routes';
import type { ExtractedField } from '@/lib/screening/fields';

/**
 * The write paths.
 *
 * Each one checks the capability in the application so it can return a useful
 * message, and then lets the database check it again — the policies and triggers
 * in `supabase/migrations` are the real boundary. When the two disagree, the
 * database wins, and the error surfaces rather than being swallowed.
 *
 * In demo mode nothing is written and every action says so, rather than
 * returning a success the user would reasonably believe.
 */

export type ActionResult =
  | { ok: true; message: string; id?: string }
  | { ok: false; message: string };

const DEMO: ActionResult = {
  ok: false,
  message: 'Demo mode — not connected to a database, so nothing was saved.',
};

/** Shared preamble: are we connected, signed in, and allowed to do this? */
async function authorize(capability: Capability): Promise<
  | { ok: true; actor: string; userId: string; supabase: Awaited<ReturnType<typeof createClient>> }
  | { ok: false; result: ActionResult }
> {
  if (!isSupabaseConfigured()) return { ok: false, result: DEMO };

  const session = await getSession();
  if (!session.connected || !session.userId) {
    return { ok: false, result: { ok: false, message: 'Sign in to make this change.' } };
  }
  if (!can(session.role, capability)) {
    return {
      ok: false,
      result: { ok: false, message: `Your role (${session.role}) cannot perform this action.` },
    };
  }

  return {
    ok: true,
    actor: session.actor,
    userId: session.userId,
    supabase: await createClient(),
  };
}

/* ── Project screening ─────────────────────────────────────────────────────── */

/**
 * Opens a screening and stages its extracted values.
 *
 * The fields arrive unconfirmed — the database trigger forces that regardless of
 * what is sent, so an automated intake path cannot mint a confirmed value.
 */
export async function createScreening(input: {
  projectName: string;
  projectNumber?: string;
  city?: string;
  stateCode?: string;
  reviewingAgency?: string;
  intakeSource: 'upload' | 'url' | 'constructconnect' | 'manual';
  sourceRef?: string;
  externalId?: string;
  fields: ExtractedField[];
}): Promise<ActionResult> {
  const auth = await authorize('confirmScreening');
  if (!auth.ok) return auth.result;

  const { data: screening, error } = await auth.supabase
    .from('project_screening')
    .insert({
      project_name: input.projectName,
      project_number: input.projectNumber ?? null,
      city: input.city ?? null,
      state_code: input.stateCode?.slice(0, 2).toUpperCase() ?? null,
      reviewing_agency: input.reviewingAgency ?? null,
      intake_source: input.intakeSource,
      source_ref: input.sourceRef ?? null,
      external_id: input.externalId ?? null,
      status: 'draft',
      created_by: auth.userId,
      created_by_name: auth.actor,
    })
    .select('id')
    .single();

  if (error || !screening) {
    return { ok: false, message: `Could not open the screening: ${error?.message ?? 'unknown error'}` };
  }

  if (input.fields.length > 0) {
    const { error: fieldError } = await auth.supabase.from('screening_field').insert(
      input.fields.map((field, index) => ({
        screening_id: screening.id,
        field_name: field.field,
        value: field.value,
        source: field.source ?? input.sourceRef ?? input.intakeSource,
        confidence: field.confidence.toLowerCase(),
        sort_order: index,
      })),
    );
    if (fieldError) {
      return { ok: false, message: `Intake saved but values failed to stage: ${fieldError.message}` };
    }
  }

  revalidatePath('/decisions');
  return {
    ok: true,
    id: screening.id,
    message: `Screening saved · ${input.fields.length} value(s) staged for confirmation`,
  };
}

/** Confirms one staged intake value. The database records who did it. */
export async function confirmScreeningField(
  screeningId: string, fieldId: string,
): Promise<ActionResult> {
  const auth = await authorize('confirmScreening');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('screening_field')
    .update({ confirmed: true })
    .eq('id', fieldId)
    .eq('screening_id', screeningId);

  if (error) return { ok: false, message: `Could not confirm the value: ${error.message}` };

  revalidatePath(`/screening/${screeningId}/confirm`);
  revalidatePath('/decisions');
  return { ok: true, message: `Value confirmed by ${auth.actor} · audit event written` };
}

export async function confirmAllScreeningFields(screeningId: string): Promise<ActionResult> {
  const auth = await authorize('confirmScreening');
  if (!auth.ok) return auth.result;

  const { data, error } = await auth.supabase
    .from('screening_field')
    .update({ confirmed: true })
    .eq('screening_id', screeningId)
    .eq('confirmed', false)
    .select('id');

  if (error) return { ok: false, message: `Could not confirm the values: ${error.message}` };

  revalidatePath(`/screening/${screeningId}/confirm`);
  revalidatePath('/decisions');
  return {
    ok: true,
    message: `${data?.length ?? 0} value(s) confirmed by ${auth.actor} · audit events written`,
  };
}

/**
 * Advances a screening to `analyzed`.
 *
 * The application does not pre-check the gate here on purpose: the database
 * trigger is what enforces invariant 2, and letting its refusal surface proves
 * the boundary is real rather than duplicating the count in two places.
 */
export async function analyzeScreening(screeningId: string): Promise<ActionResult> {
  const auth = await authorize('confirmScreening');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('project_screening')
    .update({ status: 'analyzed' })
    .eq('id', screeningId);

  if (error) {
    // Invariant 2 raises a message written for a person; pass it straight through.
    return { ok: false, message: error.message.replace(/^.*Invariant 2:\s*/, '') };
  }

  revalidatePath(`/screening/${screeningId}/result`);
  revalidatePath('/decisions');
  return { ok: true, message: 'Screening analyzed · five conclusions recorded' };
}

export async function issueMemo(screeningId: string): Promise<ActionResult> {
  const auth = await authorize('commit');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('project_screening')
    .update({ status: 'memo_issued' })
    .eq('id', screeningId);

  if (error) return { ok: false, message: `Could not issue the memo: ${error.message}` };

  revalidatePath(`/screening/${screeningId}/memo`);
  revalidatePath('/decisions');
  return { ok: true, message: `Memo issued by ${auth.actor} · routed for signature` };
}

/* ── The register ──────────────────────────────────────────────────────────── */

/**
 * Confirms an official standing — the narrowest gate in the system (§6
 * invariant 1). `confirmed_by` must be the caller's own name; the trigger
 * refuses anything else.
 */
export async function confirmRegistryStanding(input: {
  registryId: string;
  productId?: string | null;
  standing: string;
  statusText?: string;
  reason?: string;
}): Promise<ActionResult> {
  const auth = await authorize('writeStanding');
  if (!auth.ok) return auth.result;

  const { data: existing } = await auth.supabase
    .from('approval_record')
    .select('id')
    .eq('registry_id', input.registryId)
    .limit(1)
    .maybeSingle();

  const payload = {
    registry_id: input.registryId,
    product_id: input.productId ?? null,
    standing: input.standing,
    status_text: input.statusText ?? null,
    confirmed_by: auth.actor,        // must be the caller — enforced by the database
    notes: input.reason ?? null,
  };

  const { error } = existing
    ? await auth.supabase.from('approval_record').update(payload).eq('id', existing.id)
    : await auth.supabase.from('approval_record').insert(payload);

  if (error) {
    return { ok: false, message: error.message.replace(/^.*Invariant 1:\s*/, '') };
  }

  revalidatePath('/registries');
  revalidatePath('/map');
  return { ok: true, message: `Verification recorded by ${auth.actor} · audit event written` };
}

/* ── Watcher diffs ─────────────────────────────────────────────────────────── */

export async function reviewWatcherDiff(input: {
  diffId: string;
  decision: 'reviewed' | 'applied' | 'dismissed';
  reason?: string;
}): Promise<ActionResult> {
  const auth = await authorize('commit');
  if (!auth.ok) return auth.result;

  if (input.decision === 'dismissed' && !input.reason?.trim()) {
    return { ok: false, message: 'Dismissing a diff requires a written reason.' };
  }

  const { error } = await auth.supabase
    .from('watch_diff')
    .update({ state: input.decision, review_reason: input.reason ?? null })
    .eq('id', input.diffId);

  if (error) return { ok: false, message: `Could not review the diff: ${error.message}` };

  revalidatePath('/registries');
  const verb = input.decision === 'dismissed' ? 'dismissed' : 'staged to the register';
  return { ok: true, message: `Diff ${verb} by ${auth.actor} · audit event written` };
}

/* ── Initiative tasks ──────────────────────────────────────────────────────── */

export async function toggleInitiativeTask(input: {
  taskId: string;
  opportunityId: string;
  done: boolean;
}): Promise<ActionResult> {
  const auth = await authorize('commit');
  if (!auth.ok) return auth.result;

  const { error } = await auth.supabase
    .from('opportunity_task')
    .update({
      done: input.done,
      completed_by: input.done ? auth.actor : null,
      completed_at: input.done ? new Date().toISOString() : null,
    })
    .eq('id', input.taskId);

  if (error) return { ok: false, message: `Could not update the task: ${error.message}` };

  revalidatePath(`/initiative/${input.opportunityId}`);
  return {
    ok: true,
    message: input.done ? 'Task completed · audit event written' : 'Task reopened · audit event written',
  };
}

/* ── Screening result helpers ──────────────────────────────────────────────── */

/** The demo screening id, for links from screens that predate stored screenings. */
export async function demoScreeningId(): Promise<string> {
  return DEMO_SCREENING_ID;
}
