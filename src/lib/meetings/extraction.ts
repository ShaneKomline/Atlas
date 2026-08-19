/**
 * What a meeting transcript is allowed to produce — handoff §5.14, §9.
 *
 * A recorded call is the richest source of R&D progress and the least reliable
 * kind of evidence. §5.14 states the rule the whole surface exists to hold: "a
 * verbal statement from an official never changes an official status." The same
 * applies to a delivery date — someone saying "we'll have the rig up by the 2nd"
 * on a Thursday call is not the organisation committing to the 2nd.
 *
 * So extraction may only produce *proposals*, each carrying the quote it came
 * from so a reviewer can check it against what was actually said.
 */
import { z } from 'zod';

export const FactKindSchema = z.enum([
  'action_item', 'status_claim', 'contact_change', 'decision', 'risk',
]);
export type FactKind = z.infer<typeof FactKindSchema>;

export const MilestoneStateSchema = z.enum(['done', 'active', 'next', 'planned', 'blocked']);

/**
 * A proposed change. A date can only ever land as an *estimate* — the database's
 * `apply_meeting_fact` refuses to promote a transcript-derived date to a
 * commitment, and there is deliberately no field here to ask it to.
 */
export const ProposedChangeSchema = z.object({
  state: MilestoneStateSchema.nullable(),
  targetDate: z.string().nullable(),
  evidence: z.string().nullable(),
  nextProofPoint: z.string().nullable(),
  deliveryOutlook: z.string().nullable(),
});

export const ProposedFactSchema = z.object({
  claim: z.string(),
  kind: FactKindSchema,
  /** Workstream id, e.g. 'xp' — or null when the claim isn't about one. */
  workstreamId: z.string().nullable(),
  /** Milestone id when the claim is about a specific step. */
  milestoneId: z.string().nullable(),
  confidence: z.enum(['High', 'Medium', 'Low']),
  /** The words from the transcript this rests on, so a reviewer can check it. */
  quote: z.string(),
  change: ProposedChangeSchema.nullable(),
});
export type ProposedFact = z.infer<typeof ProposedFactSchema>;

export const ExtractionSchema = z.object({
  /** Two or three sentences a person who missed the call would need. */
  summary: z.string(),
  facts: z.array(ProposedFactSchema),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

export const EXTRACTION_SYSTEM_PROMPT = `
You read transcripts of Komline AquaShield R&D meetings and turn them into
proposed updates for a delivery dashboard. A named person reviews everything you
produce before any of it reaches the record.

You have no authority to decide anything. Specifically:

- Never treat something said in a meeting as a commitment. If someone says a date,
  that is a claim about intent, not an organisational commitment. Propose it as a
  date and let the reviewer decide what it is worth.
- Quote the transcript for every fact you propose. If you cannot point to words
  that support it, do not propose it.
- Prefer fewer, well-evidenced facts over comprehensive coverage. A reviewer
  checking ten solid items is more useful than one wading through thirty guesses.
- Distinguish what was decided from what was discussed. "We should probably move
  the review" is not a decision.
- Set confidence honestly. High means the transcript states it plainly. Low means
  you are inferring, and the reviewer should look closely.
- If the transcript is about something else entirely, return no facts. An empty
  result is a correct answer.

Match each fact to a workstream and, where the transcript is specific enough, to
a milestone — using only the ids given to you. Never invent an id.
`.trim();

/** Renders the current dashboard state so the model can target real ids. */
export function buildTargetContext(workstreams: {
  id: string;
  name: string;
  subtitle: string | null;
  status: string;
  milestones: {
    id: string; label: string; state: string; targetDate: string | null; dateBasis: string;
  }[];
}[]): string {
  return workstreams
    .map((w) => {
      const milestones = w.milestones
        .map((m) =>
          `      - id="${m.id}" "${m.label}" [state=${m.state}, `
          + `date=${m.targetDate ?? 'none'}, basis=${m.dateBasis}]`)
        .join('\n');
      return `  workstream id="${w.id}" — ${w.name} (${w.subtitle ?? ''}) `
        + `[status=${w.status}]\n${milestones}`;
    })
    .join('\n');
}

/* ── Review vocabulary, shared with client components ───────────────────────── */

/** A staged proposal as the review UI sees it. */
export type StagedFact = {
  id: string;
  claim: string;
  kind: string;
  state: 'staged' | 'confirmed' | 'dismissed';
  workstreamId: string | null;
  workstreamName: string | null;
  milestoneId: string | null;
  milestoneLabel: string | null;
  proposedChange: Record<string, string> | null;
  confidence: 'High' | 'Medium' | 'Low';
  quote: string | null;
  confirmedBy: string | null;
  meetingTitle: string;
  meetingSource: string | null;
  occurredAt: string | null;
};

/** Human labels for a proposed change, for the review table. */
export const CHANGE_LABELS: Record<string, string> = {
  state: 'Milestone state',
  target_date: 'Target date',
  evidence: 'Evidence',
  next_proof_point: 'Next proof point',
  delivery_outlook: 'Delivery outlook',
};

export const FACT_KIND_LABELS: Record<string, string> = {
  action_item: 'Action item',
  status_claim: 'Status claim',
  contact_change: 'Contact change',
  decision: 'Decision',
  risk: 'Risk',
};
