'use client';

/** Center modal, 560–800px — handoff §4. Used for the memo and the CC feed. */
import { IntentButton } from './Button';
import { useDismissable } from './useDismissable';
import { useUi } from './UiProvider';

export function ModalHost() {
  const { modal, closeModal } = useUi();
  const ref = useDismissable<HTMLDivElement>(Boolean(modal), closeModal);

  if (!modal) return null;

  return (
    <div className="fixed inset-0 z-60 grid place-items-center p-[24px]">
      <button
        type="button"
        aria-label="Close dialog"
        onClick={closeModal}
        className="absolute inset-0 cursor-default bg-navy-900/35"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={modal.title}
        className="relative flex max-h-full w-full flex-col overflow-hidden rounded-card bg-surface shadow-[var(--shadow-modal)]"
        style={{ maxWidth: modal.width ?? '760px' }}
      >
        <header className="flex items-start justify-between gap-[12px] border-b border-line-100 px-[18px] py-[13px]">
          <div className="min-w-0">
            <h2 className="text-drawer font-extrabold text-ink-900">{modal.title}</h2>
            {modal.sub ? <p className="mt-[3px] text-meta text-ink-400">{modal.sub}</p> : null}
          </div>
          <button
            type="button"
            onClick={closeModal}
            aria-label="Close"
            className="shrink-0 rounded-[5px] px-[7px] py-[3px] text-[15px] text-ink-400 hover:bg-surface-hover hover:text-ink-900"
          >
            ✕
          </button>
        </header>

        <div className="flex flex-col gap-[13px] overflow-y-auto px-[18px] py-[14px]">
          {modal.blocks.map((block, i) => (
            <div key={i}>
              {block.h ? (
                <h3 className="text-meta font-extrabold tracking-[0.4px] text-ink-900 uppercase">{block.h}</h3>
              ) : null}
              {block.p ? (
                <p className="mt-[5px] whitespace-pre-line text-body text-ink-600">{block.p}</p>
              ) : null}
            </div>
          ))}
        </div>

        {modal.actions.length > 0 ? (
          <footer className="flex flex-wrap justify-end gap-[8px] border-t border-line-100 bg-surface-alt px-[18px] py-[11px]">
            {modal.actions.map((action, i) => (
              <IntentButton
                key={`${action.label}-${i}`}
                intent={action.onClick ?? { handler: 'noop' }}
                kind={action.kind ?? 'default'}
                label={action.label}
              />
            ))}
          </footer>
        ) : null}
      </div>
    </div>
  );
}
