/**
 * Shared detail-page pieces used by the initiative (§5.5) and program (§5.12)
 * screens: the stage tracker, the key/value meta grid and the audit history
 * timeline.
 */
import type { MetaRow, StageStep, TimelineEvent } from '@/data/types';

/** Stage tracker — the numbered path a big approval or a gate walks. */
export function StageTracker({ title, stages }: { title: string; stages: StageStep[] }) {
  return (
    <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
      <h2 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">{title}</h2>
      <ol className="mt-[10px] flex flex-wrap gap-[8px]">
        {stages.map((stage) => (
          <li
            key={stage.label}
            className="flex min-w-0 flex-1 items-center gap-[8px] rounded-chip border-t-[3px] bg-surface-alt px-[10px] py-[8px]"
            style={{ borderTopColor: stage.bd }}
          >
            <span className="text-[15px] font-extrabold" style={{ color: stage.numFg }}>
              {stage.num}
            </span>
            <span
              className="min-w-0 flex-1 text-meta leading-[1.4]"
              style={{ color: stage.fg, fontWeight: stage.weight }}
            >
              {stage.label}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Key/value record header — the controlled facts behind a detail page. */
export function MetaGrid({ rows }: { rows: MetaRow[] }) {
  return (
    <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
      <dl className="grid gap-x-[18px] gap-y-[9px] [grid-template-columns:repeat(2,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
        {rows.map((row, i) => (
          <div key={`${row.k}-${i}`} className="min-w-0">
            <dt className="text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">{row.k}</dt>
            <dd
              className="mt-[3px] text-cell leading-[1.55] text-ink-700"
              style={{ fontWeight: row.w, color: row.fg }}
            >
              {row.v}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Audit history — every value carries when, what and who (§1, §6). */
export function Timeline({ title, events }: { title: string; events: TimelineEvent[] }) {
  if (events.length === 0) return null;
  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="border-b border-line-100 px-[14px] py-[11px]">
        <h2 className="text-panel font-bold text-ink-900">{title}</h2>
      </header>
      <ol className="px-[14px] py-[6px]">
        {events.map((event, i) => (
          <li key={i} className="flex gap-[11px] border-b border-line-050 py-[10px] last:border-0">
            <span className="flex shrink-0 flex-col items-center pt-[4px]">
              <span
                aria-hidden
                className="size-[8px] rounded-full"
                style={{ backgroundColor: event.dot ?? '#94A3B8' }}
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-cell font-semibold text-ink-900">{event.title}</span>
              {event.sub ? (
                <span className="mt-[2px] block text-meta leading-[1.55] text-ink-500">{event.sub}</span>
              ) : null}
            </span>
            <time className="shrink-0 text-meta whitespace-nowrap text-ink-400">{event.when}</time>
          </li>
        ))}
      </ol>
    </section>
  );
}
