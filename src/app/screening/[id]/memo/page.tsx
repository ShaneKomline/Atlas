import Link from 'next/link';
import { MEMO } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { MemoActions } from '@/components/screens/MemoActions';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Qualification Memo — AquaShield Atlas' };

/**
 * Qualification memo — handoff §5.8.
 *
 * The screening's work product: recommended path, alternatives considered,
 * sources cited, and the named reviewers who must sign. It stays visibly a draft
 * until both signatures land — the watermark and the status line are the point,
 * not decoration.
 */
export default function MemoPage() {
  return (
    <>
      <ScreenHeader
        head={{
          title: 'Qualification Memo — P-2416',
          sub: MEMO.sub ?? '',
          back: ['Screening decision', 'result'],
          nLabel: 'Draft',
          notice:
            'Preliminary internal recommendation produced with AI-assisted extraction. Not an approval, certification or engineering determination; not for external release until both reviewers sign.',
        }}
      />
      <ScreenBody>
        <article className="relative overflow-hidden rounded-panel border border-line-200 bg-surface px-[26px] py-[24px]">
          {/* Watermarked until signed (§5.8). */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 grid place-items-center text-[86px] font-extrabold tracking-[8px] text-ink-900/[0.04] select-none"
          >
            DRAFT
          </span>

          <div className="relative mx-auto flex max-w-[760px] flex-col gap-[16px]">
            {MEMO.blocks.map((block, i) => (
              <section key={i}>
                {block.h ? (
                  <h2
                    className={
                      i === 0
                        ? 'text-[13px] font-extrabold tracking-[0.8px] text-ink-900 uppercase'
                        : 'text-meta font-extrabold tracking-[0.4px] text-ink-900 uppercase'
                    }
                  >
                    {block.h}
                  </h2>
                ) : null}
                {block.p ? (
                  <p className="mt-[6px] whitespace-pre-line text-body leading-[1.7] text-ink-600">
                    {block.p}
                  </p>
                ) : null}
              </section>
            ))}

            <footer className="mt-[6px] border-t border-line-100 pt-[13px]">
              <p className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
                Signatures required before release
              </p>
              <ul className="mt-[8px] grid gap-[10px] [grid-template-columns:repeat(2,minmax(0,1fr))] max-[700px]:[grid-template-columns:minmax(0,1fr)]">
                {[
                  ['Engineering', 'Sizing basis and configuration'],
                  ['Regulatory — S. Decker', 'Concurrence strategy and claim scope'],
                ].map(([who, what]) => (
                  <li key={who} className="rounded-chip border border-line-200 px-[11px] py-[10px]">
                    <p className="text-cell font-bold text-ink-900">{who}</p>
                    <p className="mt-[2px] text-meta text-ink-400">{what}</p>
                    <p className="mt-[10px] border-t border-dashed border-line-200 pt-[6px] text-meta text-ink-300">
                      Unsigned
                    </p>
                  </li>
                ))}
              </ul>
            </footer>
          </div>
        </article>

        <div className="flex flex-wrap gap-[8px]">
          <MemoActions />
          <Link href={ROUTES.result()} className="contents">
            <span className="inline-flex items-center rounded-[5px] border border-[#D8E0E8] bg-surface px-[11px] py-[7px] text-cell font-semibold text-ink-900 hover:bg-surface-hover">
              Back to the five conclusions
            </span>
          </Link>
        </div>
      </ScreenBody>
    </>
  );
}
