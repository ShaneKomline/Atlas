/**
 * Opportunity Board — handoff §5.4. "Approvals as a ranked revenue backlog."
 *
 * Grouped Tier 1–5, where 1 is paperwork only and 5 is a multi-year field
 * program. Each card carries the value, the next action, the due date and an
 * owner, and opens its initiative workspace.
 */
import { TIER_GROUPS } from '@/data';
import { Action } from '@/components/ui/Action';
import { Badge } from '@/components/ui/Badge';

export function OpportunityBoard() {
  return (
    <>
      {TIER_GROUPS.map((group) => (
        <section key={group.label}>
          <header className="flex flex-wrap items-baseline gap-x-[10px] gap-y-[4px] pb-[9px]">
            <h2
              className="shrink-0 rounded-[4px] px-[8px] py-[3px] text-cell font-extrabold"
              style={{ backgroundColor: group.bg, color: group.fg }}
            >
              {group.label}
            </h2>
            <p className="min-w-0 flex-1 text-meta text-ink-400">{group.desc}</p>
            <span className="shrink-0 text-meta font-semibold text-ink-400">{group.count}</span>
          </header>

          <ul className="grid gap-[10px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[1200px]:[grid-template-columns:repeat(2,minmax(0,1fr))] max-[800px]:[grid-template-columns:minmax(0,1fr)]">
            {group.cards.map((card) => (
              <li key={card.title} className="contents">
                <Action
                  intent={card.onClick}
                  className="flex flex-col rounded-panel border border-line-200 bg-surface px-[13px] py-[11px] transition-colors duration-200 hover:border-teal-600"
                >
                  <span className="flex items-start justify-between gap-[8px]">
                    <span className="min-w-0 text-panel leading-[1.35] font-bold text-ink-900">
                      {card.title}
                    </span>
                    <Badge bg={card.sbg} fg={card.sfg}>{card.status}</Badge>
                  </span>
                  <span className="mt-[4px] block text-meta text-ink-400">{card.sub}</span>

                  <span className="mt-[9px] block flex-1 text-meta leading-[1.55] text-ink-600">
                    <span className="font-bold text-ink-900">Next: </span>
                    {card.next}
                  </span>

                  <span className="mt-[11px] flex items-end justify-between gap-[10px] border-t border-line-100 pt-[8px]">
                    <span className="min-w-0 text-meta text-ink-400">
                      <span className="block">{card.owner}</span>
                      <span className="mt-[1px] block">{card.due}</span>
                    </span>
                    <span
                      className="shrink-0 text-[16px] leading-none font-extrabold tracking-[-0.3px] text-ink-900"
                      title="Annual value at stake (demonstration data)"
                    >
                      {card.value}
                    </span>
                  </span>
                </Action>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
