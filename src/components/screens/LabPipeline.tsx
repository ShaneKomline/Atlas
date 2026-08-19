/**
 * R&D Pipeline — handoff §5.11.
 *
 * Two boards: existing products (protect the base) and new development (open
 * markets). Cards carry the stage gate, owner, annual value and risk.
 *
 * Two pieces of real state the handoff calls out explicitly and that must not be
 * smoothed away: AF WADOE O&M field testing is *paused* because Pacific National
 * Labs denied site access while the GULD obligation still stands, and AP O&M is
 * active but paused awaiting a viable AP install. Those live in the cards' own
 * copy, which is carried through verbatim.
 */
import Link from 'next/link';
import { LAB_BOARDS, PANELS } from '@/data';
import { ROUTES } from '@/lib/routes';
import { Action } from '@/components/ui/Action';
import { Badge } from '@/components/ui/Badge';
import { PanelGrid } from '@/components/ui/Panel';

export type LabTrack = 'existing' | 'newdev' | 'delivery';

export function LabPipeline({ track }: { track: Exclude<LabTrack, 'delivery'> }) {
  const board = LAB_BOARDS[track];

  return (
    <>
      <LabTabs track={track} tabs={board.tabs} />

      <ul className="grid gap-[10px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[1200px]:[grid-template-columns:repeat(2,minmax(0,1fr))] max-[800px]:[grid-template-columns:minmax(0,1fr)]">
        {board.cards.map((card) => (
          <li key={card.name} className="contents">
            <Action
              intent={card.onClick}
              className="flex flex-col rounded-panel border border-line-200 bg-surface px-[13px] py-[11px] transition-colors duration-200 hover:border-teal-600"
            >
              <span className="flex items-start justify-between gap-[8px]">
                <span className="min-w-0 text-panel leading-[1.35] font-bold text-ink-900">
                  {card.name}
                </span>
                <Badge bg={card.sbg} fg={card.sfg}>{card.badge}</Badge>
              </span>

              <span className="mt-[7px] block flex-1 text-meta leading-[1.55] text-ink-600">
                {card.pain}
              </span>

              {/* Stage-gate chips: filled up to the gate the program has reached. */}
              <span aria-label={`Stage ${card.stage}`} className="mt-[10px] flex gap-[3px]">
                {card.chips.map((chip, i) => (
                  <span
                    key={i}
                    title={chip.label}
                    className="h-[4px] flex-1 rounded-full"
                    style={{ backgroundColor: chip.bg }}
                  />
                ))}
              </span>

              <span className="mt-[8px] block text-meta font-bold text-ink-900">{card.stage}</span>

              <span className="mt-[9px] flex items-center justify-between gap-[8px] border-t border-line-100 pt-[8px] text-meta text-ink-400">
                <span>{card.owner}</span>
                <span className="font-semibold text-ink-600">{card.value}</span>
              </span>
            </Action>
          </li>
        ))}
      </ul>

      <PanelGrid panels={PANELS.lab ?? []} />
    </>
  );
}

/**
 * The board selector, with the executive delivery dashboard alongside the two
 * portfolio boards. Shared so the dashboard route renders the same nav.
 */
export function LabTabs({
  track, tabs,
}: {
  track: LabTrack;
  tabs?: { label: string; count: string; bd: string; bg: string; fg: string }[];
}) {
  const items: { id: LabTrack; label: string; count: string }[] = [
    { id: 'existing', label: 'Existing products', count: tabs?.[0]?.count ?? '' },
    { id: 'newdev', label: 'New development', count: tabs?.[1]?.count ?? '' },
    { id: 'delivery', label: 'Delivery dashboard', count: '' },
  ];

  return (
    <nav aria-label="Pipeline board">
      <ul className="flex flex-wrap gap-[6px]">
        {items.map((item) => {
          const on = item.id === track;
          return (
            <li key={item.id}>
              <Link
                href={ROUTES.lab(item.id)}
                aria-current={on ? 'true' : undefined}
                className="inline-block rounded-[5px] border px-[11px] py-[6px] text-cell font-semibold transition-colors duration-200"
                style={{
                  borderColor: on ? '#0E7490' : '#D8E0E8',
                  backgroundColor: on ? '#0E7490' : '#FFFFFF',
                  color: on ? '#FFFFFF' : '#334155',
                }}
              >
                {item.label}
                {item.count ? <span className="opacity-75"> {item.count}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
