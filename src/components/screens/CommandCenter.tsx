'use client';

/**
 * Command Center — handoff §5.1.
 *
 * "One operating picture; every number clicks through." Three start-here cards,
 * six metric tiles whose whole surface is the target, then the attention panels.
 * The metric set changes with the pillar toggle.
 */
import { COMMAND_BY_PILLAR, START_CARDS } from '@/data';
import { Action } from '@/components/ui/Action';
import { PanelGrid } from '@/components/ui/Panel';
import { useUi } from '@/components/ui/UiProvider';

export function CommandCenter() {
  const { pillar } = useUi();
  const { kpis, panels } = COMMAND_BY_PILLAR[pillar];

  return (
    <>
      <ul className="grid gap-[12px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
        {START_CARDS.map((card) => (
          <li key={card.title} className="contents">
            <Action
              intent={card.onClick}
              className="group flex items-center gap-[12px] rounded-panel border border-navy-600 bg-navy-900 px-[14px] py-[13px] transition-colors duration-200 hover:border-cyan-400"
            >
              <span
                aria-hidden
                className="grid size-[34px] shrink-0 place-items-center rounded-chip bg-navy-800 text-[15px] text-cyan-400"
              >
                {card.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-panel leading-[1.3] font-bold text-white">{card.title}</span>
                <span className="mt-[3px] block text-meta text-[#A9BECF]">{card.sub}</span>
              </span>
              <span aria-hidden className="shrink-0 text-[15px] text-[#8FA9BE] group-hover:text-cyan-400">→</span>
            </Action>
          </li>
        ))}
      </ul>

      <ul className="grid gap-[12px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[1200px]:[grid-template-columns:repeat(2,minmax(0,1fr))] max-[700px]:[grid-template-columns:minmax(0,1fr)]">
        {kpis.map((kpi) => (
          <li key={kpi.label} className="contents">
            <Action
              intent={kpi.onClick}
              className="flex flex-col rounded-panel border border-line-200 border-l-[3px] bg-surface px-[14px] pt-[11px] pb-[11px] transition-colors duration-200 hover:border-teal-600"
              style={{ borderLeftColor: kpi.accent }}
            >
              <span className="text-kicker leading-[1.4] font-extrabold tracking-[0.6px] text-ink-300 uppercase">
                {kpi.label}
              </span>
              <span className="mt-[6px] flex items-baseline gap-[8px]">
                <span className="text-metric leading-none font-extrabold tracking-[-0.5px] text-ink-900">
                  {kpi.value}
                </span>
                <span className="min-w-0 text-meta font-semibold" style={{ color: kpi.accent }}>
                  {kpi.tag}
                </span>
              </span>
            </Action>
          </li>
        ))}
      </ul>

      <PanelGrid panels={panels} cols={2} />
    </>
  );
}
