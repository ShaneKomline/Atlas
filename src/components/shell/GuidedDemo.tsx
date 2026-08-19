'use client';

/**
 * Guided demo — bottom-left card, 320px, on #0B2239 (handoff §4).
 *
 * Each step carries a title, plain-language text and a WHY IT MATTERS sub-card,
 * and drives the real UI rather than playing a slideshow. The script doubles as
 * onboarding copy.
 */
import { DEMO_STEPS } from '@/data';
import { useUi } from '@/components/ui/UiProvider';

export function GuidedDemo() {
  const { demo, goDemo, endDemo } = useUi();
  if (demo < 0) return null;

  const step = DEMO_STEPS[demo];
  if (!step) return null;

  const [, , title, text, why] = step;
  const last = demo === DEMO_STEPS.length - 1;

  return (
    <aside
      aria-label="Guided demo"
      className="fixed bottom-[18px] left-[calc(var(--spacing-sidebar)+18px)] z-40 w-[320px] rounded-card bg-navy-900 p-[14px] shadow-[var(--shadow-modal)]"
    >
      <p className="text-[10px] font-bold tracking-[0.6px] text-cyan-400 uppercase">
        Step {demo + 1} / {DEMO_STEPS.length}
      </p>
      <h2 className="mt-[6px] text-[14px] leading-[1.35] font-extrabold text-white">{title}</h2>
      <p className="mt-[7px] text-[11.5px] leading-[1.6] text-[#C7D5E2]">{text}</p>

      <div className="mt-[10px] rounded-chip border border-navy-600 bg-navy-800 p-[10px]">
        <p className="text-[9px] font-bold tracking-[0.6px] text-cyan-400 uppercase">
          Why it matters
        </p>
        <p className="mt-[4px] text-cell leading-[1.55] text-[#DCE6EF]">{why}</p>
      </div>

      <div className="mt-[12px] flex items-center gap-[7px]">
        <button
          type="button"
          onClick={() => goDemo(demo - 1)}
          disabled={demo === 0}
          className="rounded-[5px] border border-navy-600 px-[9px] py-[5px] text-meta font-semibold text-[#C7D5E2] transition-colors duration-200 hover:bg-navy-700 disabled:opacity-40"
        >
          Back
        </button>
        <button
          type="button"
          onClick={() => goDemo(demo + 1)}
          className="rounded-[5px] bg-teal-600 px-[11px] py-[5px] text-meta font-bold text-white transition-colors duration-200 hover:bg-teal-700"
        >
          {last ? 'Finish' : 'Next →'}
        </button>
        <button
          type="button"
          onClick={endDemo}
          className="ml-auto text-meta font-semibold text-[#8FA9BE] hover:text-white"
        >
          Skip tour
        </button>
      </div>
    </aside>
  );
}
