/**
 * Shared vocabulary for the R&D delivery dashboard.
 *
 * Types and presentation metadata live here rather than in the repository,
 * because client components need them and the repository is server-only. The
 * repository re-exports the types so callers have one import either way.
 */

export type DeliveryStatus = 'at_risk' | 'in_execution' | 'early_stage' | 'complete';
export type MilestoneState = 'done' | 'active' | 'next' | 'planned' | 'blocked';
export type DateBasis = 'committed' | 'estimate' | 'not_baselined';

export type Milestone = {
  id: string;
  label: string;
  detail: string | null;
  state: MilestoneState;
  targetDate: string | null;
  dateBasis: DateBasis;
  evidence: string | null;
  committedBy: string | null;
  sortOrder: number;
};

export type WorkstreamNote = { id: string; kind: 'decision' | 'dependency' | 'risk'; body: string };

export type Workstream = {
  id: string;
  name: string;
  subtitle: string | null;
  status: DeliveryStatus;
  priority: number | null;
  nextProofPoint: string | null;
  deliveryOutlook: string | null;
  workingTarget: string | null;
  headline: string | null;
  owner: string | null;
  programId: string | null;
  updatedAt: string | null;
  milestones: Milestone[];
  notes: WorkstreamNote[];
};

export const STATUS_META: Record<DeliveryStatus, { label: string; bg: string; fg: string }> = {
  at_risk: { label: 'At risk', bg: '#FDECEC', fg: '#B91C1C' },
  in_execution: { label: 'In execution', bg: '#E8F1F9', fg: '#1F6FB2' },
  early_stage: { label: 'Early stage', bg: '#F1F5F9', fg: '#475569' },
  complete: { label: 'Complete', bg: '#E7F3ED', fg: '#0F7B4F' },
};

export const MILESTONE_META: Record<MilestoneState, { label: string; dot: string; fill: string }> = {
  done: { label: 'Proved', dot: '#0F7B4F', fill: '#0F7B4F' },
  active: { label: 'In progress', dot: '#0E7490', fill: '#2FB3C4' },
  next: { label: 'Next', dot: '#6D28D9', fill: '#C4B5E8' },
  planned: { label: 'Planned', dot: '#94A3B8', fill: '#E2E8F0' },
  blocked: { label: 'Blocked', dot: '#B91C1C', fill: '#F5C2C2' },
};

/**
 * How a date should be read. The wording matters: "not baselined" is a finding,
 * not a blank — the deck says so out loud and so does this.
 */
export const BASIS_META: Record<DateBasis, { label: string; bg: string; fg: string; note: string }> = {
  committed: {
    label: 'Committed',
    bg: '#E7F3ED',
    fg: '#0F7B4F',
    note: 'A named person has committed to this date.',
  },
  estimate: {
    label: 'Estimate',
    bg: '#FDF1DF',
    fg: '#B45309',
    note: 'A planning estimate — useful for sequencing, not a commitment.',
  },
  not_baselined: {
    label: 'Not baselined',
    bg: '#F1F5F9',
    fg: '#475569',
    note: 'No date exists yet. Treat any date quoted elsewhere as unsupported.',
  },
};

/** Formats a milestone's date honestly, including when there isn't one. */
export function formatMilestoneDate(milestone: Milestone): string {
  if (!milestone.targetDate) return 'no date';
  return new Date(milestone.targetDate).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

/** The count an executive should see first: how much of this plan is actually dated. */
export function datesSummary(workstream: Workstream): {
  committed: number; estimate: number; notBaselined: number; total: number;
} {
  const m = workstream.milestones;
  return {
    committed: m.filter((x) => x.dateBasis === 'committed').length,
    estimate: m.filter((x) => x.dateBasis === 'estimate').length,
    notBaselined: m.filter((x) => x.dateBasis === 'not_baselined').length,
    total: m.length,
  };
}
