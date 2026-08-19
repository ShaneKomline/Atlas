import 'server-only';

import { cache } from 'react';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createClient } from '@/lib/supabase/server';
import type { StagedFact } from '@/lib/meetings/extraction';

export type { StagedFact };

/** Meetings and the facts they proposed — handoff §5.14. */

export const listStagedFacts = cache(async (): Promise<StagedFact[]> => {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting_fact')
    .select(`
      id, claim, kind, state, proposed_change, confidence, quote, confirmed_by,
      affects_workstream_id, affects_milestone_id,
      meeting:meeting_id ( title, source, occurred_at ),
      workstream:affects_workstream_id ( name ),
      milestone:affects_milestone_id ( label )
    `)
    .order('id', { ascending: false })
    .limit(80);

  if (error || !data) {
    throw new Error(`Could not read staged meeting facts: ${error?.message ?? 'no data'}`);
  }

  return data.map((f) => {
    const meeting = one(f.meeting);
    return {
      id: f.id,
      claim: f.claim,
      kind: f.kind ?? 'status_claim',
      state: (f.state ?? 'staged') as StagedFact['state'],
      workstreamId: f.affects_workstream_id,
      workstreamName: one(f.workstream)?.name ?? null,
      milestoneId: f.affects_milestone_id,
      milestoneLabel: one(f.milestone)?.label ?? null,
      proposedChange: (f.proposed_change as Record<string, string> | null) ?? null,
      confidence: capitalize(f.confidence) as StagedFact['confidence'],
      quote: f.quote,
      confirmedBy: f.confirmed_by,
      meetingTitle: meeting?.title ?? 'Untitled meeting',
      meetingSource: meeting?.source ?? null,
      occurredAt: meeting?.occurred_at ?? null,
    };
  });
});

export type MeetingSummary = {
  id: string;
  title: string;
  source: string | null;
  occurredAt: string | null;
  summary: string | null;
  factCount: number;
  stagedCount: number;
};

export const listMeetings = cache(async (): Promise<MeetingSummary[]> => {
  if (!isSupabaseConfigured()) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from('meeting')
    .select('id, title, source, occurred_at, summary, meeting_fact ( id, state )')
    .order('occurred_at', { ascending: false })
    .limit(30);

  if (error || !data) return [];

  return data.map((m) => ({
    id: m.id,
    title: m.title ?? 'Untitled meeting',
    source: m.source,
    occurredAt: m.occurred_at,
    summary: m.summary,
    factCount: m.meeting_fact?.length ?? 0,
    stagedCount: m.meeting_fact?.filter((f) => f.state === 'staged').length ?? 0,
  }));
});

/* eslint-disable @typescript-eslint/no-explicit-any -- embedded relations arrive as object or array */
function one<T>(value: T | T[] | null | undefined): any {
  return Array.isArray(value) ? value[0] : value;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function capitalize(value: string | null): string {
  if (!value) return 'Low';
  return value.charAt(0).toUpperCase() + value.slice(1);
}
