/**
 * The R&D delivery dashboard content — the executive deck of 19 Aug 2026.
 *
 * This module is the single source of truth for it: `scripts/generate-rd-delivery-sql.mjs`
 * renders it into `supabase/seed-rd-delivery.sql`, and demo mode imports it
 * directly. One definition, so the seeded dashboard and the demo dashboard cannot
 * drift apart.
 *
 * The copy is carried verbatim from the deck, hedges included. "~Sep 2 remains a
 * planning estimate" and "prototype date is not baselined" are the sentences an
 * executive most needs, so `dateBasis` records them as data rather than leaving
 * them as prose that a later edit would tidy away.
 *
 * Nothing here is `committed`. The deck states the Sep 10 design gate as a
 * commitment, but Atlas has no record of who made it — and the database refuses
 * any date committed by an automated path, including this seed. It loads as a
 * dated estimate, and the dashboard offers a person the action to commit it.
 */

export type DeliveryStatus = 'at_risk' | 'in_execution' | 'early_stage' | 'complete';
export type MilestoneState = 'done' | 'active' | 'next' | 'planned' | 'blocked';
export type DateBasis = 'committed' | 'estimate' | 'not_baselined';

export type SeedMilestone = {
  label: string;
  state: MilestoneState;
  targetDate: string | null;
  dateBasis: DateBasis;
  evidence: string;
};

export type SeedNote = { kind: 'decision' | 'dependency' | 'risk'; body: string };

export type SeedWorkstream = {
  id: string;
  name: string;
  subtitle: string;
  /** Links to the stage-gate portfolio in §5.11. */
  programId: string | null;
  status: DeliveryStatus;
  priority: number;
  nextProofPoint: string;
  deliveryOutlook: string;
  workingTarget: string | null;
  headline: string;
  owner: string;
  milestones: SeedMilestone[];
  notes: SeedNote[];
};

export const RD_DELIVERY: SeedWorkstream[] = [
  {
    id: 'xp',
    name: 'AquaSwirl',
    subtitle: 'HDS / XP',
    programId: 'hds',
    status: 'at_risk',
    priority: 1,
    nextProofPoint: 'Deliver a competitive concept and printer-ready model/path by Sep 10.',
    deliveryOutlook:
      'September 10th design gate committed. Prototype, bench proof and full-scale test remain undated.',
    workingTarget: '~70 gpm/ft²',
    headline: 'Sep 10 is the XP design gate, not the test-ready date',
    owner: 'Shane, Eric and Stuart',
    milestones: [
      {
        label: 'Need defined',
        state: 'done',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Working target ~70 gpm/ft² agreed',
      },
      {
        label: 'Competitive design sprint',
        state: 'active',
        targetDate: '2026-09-10',
        dateBasis: 'estimate',
        evidence:
          'A competitive concept, a 3D-printable model and a dated printer/bench plan. '
          + 'Stated as a committed gate in the 19 Aug executive deck — awaiting confirmation in Atlas.',
      },
      {
        label: 'Printer-ready CAD model',
        state: 'next',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'CAD released to a named printer with price and lead time',
      },
      {
        label: 'Printed bench prototype',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Physical prototype in hand',
      },
      {
        label: 'Chattanooga hydraulic proof',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Bench hydraulic results against the working target',
      },
      {
        label: 'Full-scale external test',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Third-party full-scale test report',
      },
    ],
    notes: [
      { kind: 'decision', body: 'Shared Enterprise AI project for Shane, Eric and Stuart' },
      { kind: 'decision', body: 'Two 30-minute XP huddles each week' },
      { kind: 'decision', body: 'Sep 10 target for a tangible design package' },
      {
        kind: 'dependency',
        body: 'Internals must drive design; current correlations are not validated',
      },
      { kind: 'dependency', body: 'IP review, printer, price and lead time remain open' },
    ],
  },
  {
    id: 'ap',
    name: 'AquaPonic',
    subtitle: 'AP / biofilter',
    programId: 'nextap',
    status: 'in_execution',
    priority: 2,
    nextProofPoint:
      'Complete rig setup; run the no-media hydraulic shakedown before loading media.',
    deliveryOutlook:
      'Lab setup active; ~Sep 2 remains a planning estimate. XP sprint shares capacity.',
    workingTarget: null,
    headline: 'Rig shakedown comes before media — the hydraulic check is the gate',
    owner: 'Stuart (lab)',
    milestones: [
      { label: 'Redesign', state: 'done', targetDate: null, dateBasis: 'not_baselined', evidence: 'Redesign agreed' },
      { label: 'Materials', state: 'done', targetDate: null, dateBasis: 'not_baselined', evidence: 'Materials sourced' },
      {
        label: 'Rig setup',
        state: 'active',
        targetDate: '2026-09-02',
        dateBasis: 'estimate',
        evidence: 'Rig assembled and instrumented — ~Sep 2 is a planning estimate, not a commitment',
      },
      {
        label: 'Hydraulic check',
        state: 'next',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'No-media hydraulic shakedown completed before media is loaded',
      },
      {
        label: 'Media / certification',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Media loaded and certification testing underway',
      },
    ],
    notes: [
      {
        kind: 'dependency',
        body: 'XP sprint shares lab capacity — the two compete for the same people',
      },
    ],
  },
  {
    id: 'af',
    name: 'AquaFilter',
    subtitle: 'AF',
    programId: 'afre',
    status: 'early_stage',
    priority: 3,
    nextProofPoint:
      'Complete Filtra review of Kraken; resolve the AF vs. AP role and select one concept.',
    deliveryOutlook: 'Review not scheduled; prototype date is not baselined.',
    workingTarget: null,
    headline: 'One concept has to win before a prototype date means anything',
    owner: 'Shane Decker',
    milestones: [
      { label: 'Need defined', state: 'done', targetDate: null, dateBasis: 'not_baselined', evidence: 'Need articulated' },
      {
        label: 'Filtra review',
        state: 'active',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Filtra review of Kraken complete — not scheduled',
      },
      {
        label: 'Concept select',
        state: 'next',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'AF vs. AP role resolved and one concept selected',
      },
      {
        label: 'Prototype',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Prototype built — date not baselined',
      },
      {
        label: 'Test / O&M',
        state: 'planned',
        targetDate: null,
        dateBasis: 'not_baselined',
        evidence: 'Test results and an O&M basis',
      },
    ],
    notes: [
      { kind: 'dependency', body: 'The AF vs. AP role question blocks concept selection' },
    ],
  },
];

/** The date the deck was published, shown as the dashboard's "as of". */
export const RD_DELIVERY_AS_OF = '2026-08-19';
