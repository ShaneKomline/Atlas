/**
 * Ingest a meeting transcript — handoff §5.14, §9 "Meeting capture".
 *
 * Accepts a transcript (a Plaud export, a Teams transcript, or pasted text),
 * asks Claude what it proposes changing, and writes the meeting plus one *staged*
 * fact per proposal. Nothing here can change the dashboard: the database forces
 * every fact to `state = 'staged'` on insert, and a person confirming one is what
 * moves the record.
 *
 * Designed to be callable two ways:
 *  · from the Meeting Intelligence screen, by a signed-in person
 *  · as a webhook, so a recorder or a scheduled job can post transcripts
 *    unattended — which is as automatic as this pipeline is allowed to get
 */
import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSession } from '@/lib/session';
import { can } from '@/lib/roles';
import { getWorkstreams } from '@/server/delivery-repo';
import {
  buildTargetContext, EXTRACTION_SYSTEM_PROMPT, ExtractionSchema, type Extraction,
} from '@/lib/meetings/extraction';

const MODEL = 'claude-opus-5';
const MAX_TRANSCRIPT = 400_000;

const RequestSchema = z.object({
  title: z.string().min(1).max(300),
  occurredAt: z.string().optional(),
  participants: z.array(z.string()).max(50).optional(),
  source: z.enum(['plaud', 'teams', 'upload', 'manual']).default('upload'),
  /** The recorder's own id, so re-posting the same recording does not duplicate. */
  externalId: z.string().max(200).optional(),
  transcript: z.string().min(20).max(MAX_TRANSCRIPT),
});

export type IngestResult = {
  meetingId: string;
  summary: string;
  staged: number;
  aiUsed: boolean;
  note?: string;
};

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: 'Not connected to a database — transcripts cannot be stored in demo mode.' },
      { status: 503 },
    );
  }

  const session = await getSession();
  if (!session.connected) {
    return NextResponse.json({ error: 'Sign in to ingest a transcript.' }, { status: 401 });
  }
  // Uploading is not a commit — anything produced lands staged — but it should
  // still be someone who works on the record, not any signed-in reader.
  if (!can(session.role, 'confirmScreening') && !can(session.role, 'commit')) {
    return NextResponse.json(
      { error: `Your role (${session.role}) cannot ingest meeting transcripts.` },
      { status: 403 },
    );
  }

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch (error) {
    const message = error instanceof z.ZodError
      ? error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
      : 'Invalid request.';
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const supabase = await createClient();
  const { rows: workstreams } = await getWorkstreams();

  // ── Ask for proposals ──────────────────────────────────────────────────────
  let extraction: Extraction | null = null;
  let note: string | undefined;

  if (hasModelCredentials()) {
    try {
      extraction = await extract(body.transcript, workstreams);
    } catch (error) {
      note = error instanceof Anthropic.APIError
        ? `The transcript reader was unavailable (${error.status}); the recording was stored without proposals.`
        : 'The transcript reader was unavailable; the recording was stored without proposals.';
    }
  } else {
    note = 'No model credentials are configured, so the transcript was stored but not read. '
      + 'Set ANTHROPIC_API_KEY to have proposals drafted.';
  }

  // ── Store the meeting ──────────────────────────────────────────────────────
  const { data: meeting, error: meetingError } = await supabase
    .from('meeting')
    .upsert(
      {
        title: body.title,
        occurred_at: body.occurredAt ?? new Date().toISOString(),
        participants: body.participants ?? null,
        summary: extraction?.summary ?? null,
        source: body.source,
        external_id: body.externalId ?? null,
        raw_transcript: body.transcript,
      },
      { onConflict: 'source,external_id', ignoreDuplicates: false },
    )
    .select('id')
    .single();

  if (meetingError || !meeting) {
    return NextResponse.json(
      { error: `Could not store the meeting: ${meetingError?.message ?? 'unknown error'}` },
      { status: 500 },
    );
  }

  // ── Stage the proposals ────────────────────────────────────────────────────
  const validIds = new Set(workstreams.map((w) => w.id));
  const validMilestones = new Set(workstreams.flatMap((w) => w.milestones.map((m) => m.id)));

  const facts = (extraction?.facts ?? [])
    // Drop anything targeting an id the model invented.
    .filter((f) => !f.workstreamId || validIds.has(f.workstreamId))
    .filter((f) => !f.milestoneId || validMilestones.has(f.milestoneId))
    .map((f) => ({
      meeting_id: meeting.id,
      claim: f.claim,
      kind: f.kind,
      affects_workstream_id: f.workstreamId,
      affects_milestone_id: f.milestoneId,
      proposed_change: f.change
        ? Object.fromEntries(
            Object.entries({
              state: f.change.state,
              target_date: f.change.targetDate,
              evidence: f.change.evidence,
              next_proof_point: f.change.nextProofPoint,
              delivery_outlook: f.change.deliveryOutlook,
            }).filter(([, v]) => v !== null && v !== undefined),
          )
        : null,
      confidence: f.confidence.toLowerCase(),
      quote: f.quote,
      source_label: `${body.source} · ${body.title}`,
    }));

  const dropped = (extraction?.facts?.length ?? 0) - facts.length;

  if (facts.length > 0) {
    const { error: factError } = await supabase.from('meeting_fact').insert(facts);
    if (factError) {
      return NextResponse.json(
        { error: `Meeting stored but proposals failed to stage: ${factError.message}` },
        { status: 500 },
      );
    }
  }

  const result: IngestResult = {
    meetingId: meeting.id,
    summary: extraction?.summary ?? '',
    staged: facts.length,
    aiUsed: Boolean(extraction),
    ...(note ? { note } : {}),
    ...(dropped > 0
      ? { note: `${note ? `${note} ` : ''}${dropped} proposal(s) were discarded for naming an unknown workstream or milestone.` }
      : {}),
  };

  return NextResponse.json(result);
}

async function extract(
  transcript: string,
  workstreams: Awaited<ReturnType<typeof getWorkstreams>>['rows'],
): Promise<Extraction | null> {
  const client = new Anthropic();

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 16_000,
    system: EXTRACTION_SYSTEM_PROMPT,
    output_config: { format: zodOutputFormat(ExtractionSchema), effort: 'medium' },
    messages: [
      {
        role: 'user',
        content:
          'Current delivery dashboard — use only these ids:\n\n'
          + `${buildTargetContext(workstreams)}\n\n`
          + `Transcript:\n\n${transcript}`,
      },
    ],
  });

  // parsed_output is null when the model's reply did not satisfy the schema;
  // treat that as "no proposals" rather than guessing at partial output.
  return response.parsed_output ?? null;
}

function hasModelCredentials(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}
