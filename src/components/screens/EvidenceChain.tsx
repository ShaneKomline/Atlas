/**
 * Products & Evidence — the evidence chain strip (handoff §5.13).
 *
 * Configuration → protocols → certifications → claims in force → approvals →
 * commercial. The point of the strip is that every claim traces back to a
 * document, so the guardrails ride along with the data.
 */
import { EVIDENCE_CHAIN } from '@/data';

export function EvidenceChain() {
  return (
    <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
      <h2 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
        Evidence chain — Aqua-Filter
      </h2>
      <ol className="mt-[10px] flex flex-wrap items-stretch gap-[6px]">
        {EVIDENCE_CHAIN.map((link, i) => (
          <li key={link.kicker} className="flex min-w-[150px] flex-1 items-stretch gap-[6px]">
            <div
              className="flex min-w-0 flex-1 flex-col rounded-chip border px-[10px] py-[9px]"
              style={{ backgroundColor: link.bg, borderColor: link.bd }}
            >
              <span
                className="text-[9px] font-extrabold tracking-[0.6px] uppercase"
                style={{ color: link.kickerFg }}
              >
                {link.kicker}
              </span>
              <span className="mt-[4px] text-cell leading-[1.35] font-bold text-ink-900">
                {link.title}
              </span>
              <span className="mt-[3px] text-meta text-ink-400">{link.sub}</span>
            </div>
            {i < EVIDENCE_CHAIN.length - 1 ? (
              <span aria-hidden className="self-center text-[13px] text-ink-300">→</span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
