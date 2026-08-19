/**
 * R&D delivery dashboard — the executive deck of 19 Aug 2026.
 *
 * Answers a different question from the stage-gate pipeline in §5.11: not what
 * the portfolio is worth, but what has actually been proved and what is genuinely
 * committed. The deck's whole value is that it refuses to blur those, so the
 * dashboard leads with the date audit — how much of each plan is committed, an
 * estimate, or not dated at all — rather than burying it in the outlook prose.
 */
import Link from 'next/link';
import {
  BASIS_META, datesSummary, formatMilestoneDate, MILESTONE_META, STATUS_META,
  type Workstream,
} from '@/lib/delivery';
import { RD_DELIVERY_AS_OF } from '@/data/rd-delivery';
import { ROUTES } from '@/lib/routes';
import { Badge } from '@/components/ui/Badge';

export function DeliveryDashboard({
  workstreams, source,
}: { workstreams: Workstream[]; source: 'database' | 'design-deck' }) {
  const totals = workstreams.reduce(
    (acc, w) => {
      const d = datesSummary(w);
      return {
        committed: acc.committed + d.committed,
        estimate: acc.estimate + d.estimate,
        notBaselined: acc.notBaselined + d.notBaselined,
        total: acc.total + d.total,
      };
    },
    { committed: 0, estimate: 0, notBaselined: 0, total: 0 },
  );

  return (
    <>
      {/* The date audit, first — it is the finding an executive needs. */}
      <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
        <div className="flex flex-wrap items-baseline justify-between gap-[8px]">
          <h2 className="text-panel font-bold text-ink-900">How much of this plan is actually dated</h2>
          <p className="text-meta text-ink-400">
            {source === 'database' ? 'Live from the register' : `Deck of ${formatAsOf()}`}
          </p>
        </div>
        <p className="mt-[4px] max-w-[860px] text-meta leading-[1.6] text-ink-400">
          A date is a commitment only when a named person has made it one. Estimates are useful for
          sequencing and are not promises; an undated milestone is a finding, not a blank.
        </p>

        <ul className="mt-[11px] grid gap-[10px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[800px]:[grid-template-columns:minmax(0,1fr)]">
          {([
            ['committed', totals.committed, 'dates a person has committed to'],
            ['estimate', totals.estimate, 'planning estimates, not promises'],
            ['not_baselined', totals.notBaselined, 'milestones with no date at all'],
          ] as const).map(([basis, count, caption]) => {
            const meta = BASIS_META[basis];
            return (
              <li
                key={basis}
                className="rounded-chip border border-l-[3px] border-line-200 px-[11px] py-[9px]"
                style={{ borderLeftColor: meta.fg }}
              >
                <span className="flex items-baseline gap-[7px]">
                  <span className="text-[22px] leading-none font-extrabold tracking-[-0.4px] text-ink-900">
                    {count}
                  </span>
                  <span className="text-meta font-bold uppercase tracking-[0.4px]" style={{ color: meta.fg }}>
                    {meta.label}
                  </span>
                </span>
                <span className="mt-[5px] block text-meta text-ink-400">{caption}</span>
              </li>
            );
          })}
        </ul>

        {totals.notBaselined > 0 ? (
          <p className="mt-[10px] border-t border-line-100 pt-[8px] text-meta leading-[1.55] text-status-conditions">
            {totals.notBaselined} of {totals.total} milestones carry no date. Any schedule quoted
            outside Atlas that implies otherwise is unsupported by this record.
          </p>
        ) : null}
      </section>

      {workstreams.map((workstream) => {
        const status = STATUS_META[workstream.status];
        const dates = datesSummary(workstream);

        return (
          <section
            key={workstream.id}
            className="overflow-hidden rounded-panel border border-line-200 bg-surface"
          >
            <header className="flex flex-wrap items-start justify-between gap-[10px] border-b border-line-100 px-[14px] py-[11px]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-[8px]">
                  {workstream.priority ? (
                    <span className="text-kicker font-extrabold tracking-[0.6px] text-teal-600 uppercase">
                      Priority {workstream.priority}
                    </span>
                  ) : null}
                  <h2 className="text-panel font-bold text-ink-900">
                    <Link href={ROUTES.workstream(workstream.id)} className="hover:text-teal-600">
                      {workstream.name}
                    </Link>
                    {workstream.subtitle ? (
                      <span className="ml-[6px] font-normal text-ink-400">{workstream.subtitle}</span>
                    ) : null}
                  </h2>
                  <Badge bg={status.bg} fg={status.fg}>{status.label}</Badge>
                </div>
                {workstream.headline ? (
                  <p className="mt-[4px] text-meta font-semibold text-ink-600">{workstream.headline}</p>
                ) : null}
              </div>
              <div className="shrink-0 text-right">
                {workstream.workingTarget ? (
                  <p className="text-cell font-bold text-ink-900">{workstream.workingTarget}</p>
                ) : null}
                <p className="text-meta text-ink-400">{workstream.owner}</p>
              </div>
            </header>

            {/* Evidence milestones — the chain, with each date's standing on it. */}
            <div className="border-b border-line-100 px-[14px] py-[12px]">
              <h3 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
                Evidence milestones
              </h3>
              <ol className="mt-[9px] flex flex-wrap gap-[6px]">
                {workstream.milestones.map((milestone) => {
                  const state = MILESTONE_META[milestone.state];
                  const basis = BASIS_META[milestone.dateBasis];
                  return (
                    <li
                      key={milestone.id}
                      className="flex min-w-[150px] flex-1 flex-col rounded-chip border border-line-200 bg-surface-alt px-[10px] py-[8px]"
                      title={milestone.evidence ?? undefined}
                    >
                      <span className="flex items-center gap-[6px]">
                        <span
                          aria-hidden
                          className="size-[7px] shrink-0 rounded-full"
                          style={{ backgroundColor: state.dot }}
                        />
                        <span className="min-w-0 text-meta font-bold text-ink-900">{milestone.label}</span>
                      </span>
                      <span className="mt-[6px] flex flex-wrap items-baseline gap-[5px]">
                        <span className="text-meta text-ink-600">{formatMilestoneDate(milestone)}</span>
                        <span
                          className="rounded-[3px] px-[4px] py-[1px] text-[9px] font-bold uppercase tracking-[0.3px]"
                          style={{ backgroundColor: basis.bg, color: basis.fg }}
                          title={basis.note}
                        >
                          {basis.label}
                        </span>
                      </span>
                      <span className="mt-[4px] text-[10px] text-ink-400">{state.label}</span>
                    </li>
                  );
                })}
              </ol>
            </div>

            <div className="grid gap-[1px] bg-line-100 [grid-template-columns:repeat(2,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
              <div className="bg-surface px-[14px] py-[11px]">
                <h3 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
                  Next proof point
                </h3>
                <p className="mt-[5px] text-body leading-[1.6] text-ink-700">
                  {workstream.nextProofPoint}
                </p>
              </div>
              <div className="bg-surface px-[14px] py-[11px]">
                <h3 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
                  Delivery outlook
                </h3>
                <p className="mt-[5px] text-body leading-[1.6] text-ink-700">
                  {workstream.deliveryOutlook}
                </p>
              </div>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-[8px] border-t border-line-100 bg-surface-alt px-[14px] py-[8px]">
              <p className="text-meta text-ink-400">
                {dates.committed} committed · {dates.estimate} estimated · {dates.notBaselined} not
                baselined
              </p>
              <Link
                href={ROUTES.workstream(workstream.id)}
                className="text-meta font-bold text-teal-600 hover:underline"
              >
                Open the workstream →
              </Link>
            </footer>
          </section>
        );
      })}
    </>
  );
}

function formatAsOf(): string {
  return new Date(RD_DELIVERY_AS_OF).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}
