'use client';

/**
 * Toast — bottom-center, navy, auto-dismiss 3600ms (§4).
 *
 * Every demo-only write ends in "(demo)" (§8). `aria-live` is one of the gaps the
 * handoff asks the implementation to close, so the region is always mounted and
 * announces politely when its content changes.
 */
import { useUi } from './UiProvider';

export function ToastHost() {
  const { toast } = useUi();
  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[18px] z-70 flex justify-center px-[16px]"
    >
      {toast ? (
        <p className="max-w-[560px] rounded-chip bg-navy-900 px-[14px] py-[9px] text-cell text-white shadow-[var(--shadow-tooltip)]">
          {toast}
        </p>
      ) : null}
    </div>
  );
}
