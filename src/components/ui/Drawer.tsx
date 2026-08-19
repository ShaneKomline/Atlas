'use client';

/**
 * Right drawer, 420px overlay — handoff §4 "Drawer".
 *
 * kicker · title · meta key/value rows · body blocks (a `quote` block renders on
 * #F8FAFC with a 3px cyan left rule; `links[]` render as pill link chips) ·
 * actions, primary teal filled.
 */
import { IntentButton } from './Button';
import { Kicker } from './Badge';
import { useDismissable } from './useDismissable';
import { useUi } from './UiProvider';

export function DrawerHost() {
  const { drawer, closeDrawer } = useUi();
  const ref = useDismissable<HTMLDivElement>(Boolean(drawer), closeDrawer);

  if (!drawer) return null;

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close panel"
        onClick={closeDrawer}
        className="absolute inset-0 cursor-default bg-navy-900/20"
      />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={drawer.title}
        className="absolute inset-y-0 right-0 flex w-[420px] max-w-full flex-col bg-surface shadow-[var(--shadow-drawer)]"
      >
        <header className="border-b border-line-100 px-[16px] py-[13px]">
          <div className="flex items-start justify-between gap-[10px]">
            <div className="min-w-0">
              <Kicker>{drawer.kicker}</Kicker>
              <h2 className="mt-[4px] text-drawer leading-[1.3] font-extrabold text-ink-900">
                {drawer.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={closeDrawer}
              aria-label="Close"
              className="-mt-[2px] shrink-0 rounded-[5px] px-[7px] py-[3px] text-[15px] text-ink-400 hover:bg-surface-hover hover:text-ink-900"
            >
              ✕
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-[16px] py-[13px]">
          {drawer.meta.length > 0 ? (
            <dl className="mb-[14px] grid grid-cols-[minmax(0,96px)_minmax(0,1fr)] gap-x-[10px] gap-y-[6px] border-b border-line-100 pb-[13px]">
              {drawer.meta.map((row, i) => (
                <div key={`${row.k}-${i}`} className="col-span-2 grid grid-cols-subgrid">
                  <dt className="text-meta font-bold tracking-[0.3px] text-ink-300 uppercase">{row.k}</dt>
                  <dd className="text-cell text-ink-700" style={row.fg ? { color: row.fg } : undefined}>
                    {row.v}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="flex flex-col gap-[13px]">
            {drawer.body.map((block, i) => (
              <div
                key={`${block.h}-${i}`}
                className={block.quote ? 'rounded-r-[4px] border-l-[3px] border-cyan-400 bg-[#F8FAFC] px-[11px] py-[9px]' : ''}
              >
                <h3 className="text-meta font-extrabold tracking-[0.4px] text-ink-900 uppercase">
                  {block.h}
                </h3>
                {block.p ? (
                  <p className="mt-[5px] whitespace-pre-line text-body text-ink-600">{block.p}</p>
                ) : null}
                {block.links ? (
                  <ul className="mt-[8px] flex flex-wrap gap-[6px]">
                    {block.links.map(([label, url], li) => (
                      <li key={`${label}-${li}`}>
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block rounded-pill border border-info-bd bg-info-bg px-[9px] py-[4px] text-meta font-semibold text-info-fg hover:border-teal-600"
                        >
                          {label} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        {drawer.actions.length > 0 ? (
          <footer className="flex flex-wrap gap-[8px] border-t border-line-100 bg-surface-alt px-[16px] py-[11px]">
            {drawer.actions.map((action, i) => (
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
