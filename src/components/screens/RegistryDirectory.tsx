'use client';

/**
 * Registry Directory — handoff §5.3. "Every official list, linked and watched."
 *
 * The Registry Watcher panel leads, because the loop it describes — fetch, diff,
 * stage, never auto-apply — is the guarantee the rest of the screen rests on.
 * Then type filters, the directory table (row opens the record drawer; the
 * outbound link cell stops propagation), and the competitor coverage matrix.
 */
import Link from 'next/link';
import { useMemo } from 'react';
import {
  PANELS, REGISTRIES, REGISTRY_COUNT, REGISTRY_DATES, REGISTRY_TYPE_META,
  statusMeta, WATCHER,
} from '@/data';
import { registryDrawer, watcherDrawer } from '@/data/drawers';
import { ROUTES } from '@/lib/routes';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { PanelGrid } from '@/components/ui/Panel';
import { useUi } from '@/components/ui/UiProvider';

const TYPE_FILTERS: [string, string][] = [
  ['all', 'All lists'],
  ['verif', 'Verification'],
  ['list', 'State list / manual'],
  ['dotqpl', 'DOT QPL'],
  ['local', 'County / municipal'],
  ['trash', 'Trash capture'],
];

export function RegistryDirectory({ type }: { type: string }) {
  const { openDrawer, say } = useUi();

  const rows = useMemo(
    () => (type === 'all' ? REGISTRIES : REGISTRIES.filter((r) => r.type === type)),
    [type],
  );

  return (
    <>
      <section className="overflow-hidden rounded-panel border border-navy-600 bg-navy-900">
        <span aria-hidden className="block h-[3px] panel-rule" />
        <div className="flex flex-wrap items-start justify-between gap-[12px] px-[16px] pt-[13px] pb-[12px]">
          <div className="min-w-0 max-w-[720px]">
            <h2 className="text-panel font-bold text-white">
              {REGISTRY_COUNT} official lists monitored — every diff is staged, never auto-applied
            </h2>
            <p className="mt-[5px] text-meta leading-[1.6] text-[#A9BECF]">
              The connector fetches each agency page on a schedule, diffs the list against the
              register, and stages changes for a named reviewer: our approvals, removals, expiries
              — and competitor moves.
            </p>
          </div>
          <Button
            onClick={() =>
              say(`Watcher pass started · ${REGISTRY_COUNT} lists queued — new diffs will stage for review (demo)`)
            }
          >
            Run checks now
          </Button>
        </div>

        <ul className="grid gap-[10px] px-[16px] pb-[14px] [grid-template-columns:repeat(3,minmax(0,1fr))] max-[1000px]:[grid-template-columns:minmax(0,1fr)]">
          {WATCHER.map((diff) => (
            <li
              key={diff.id}
              className="flex flex-col rounded-chip border border-navy-600 bg-navy-800 px-[11px] py-[10px]"
            >
              <div className="flex items-center gap-[7px]">
                <span
                  aria-hidden
                  className="size-[8px] shrink-0 rounded-full"
                  style={{ backgroundColor: diff.dot }}
                />
                <span className="min-w-0 flex-1 truncate text-cell font-bold text-white">
                  {diff.list}
                </span>
                <span className="shrink-0 text-[10px] text-[#8FA9BE]">{diff.when}</span>
              </div>
              <p className="mt-[6px] flex-1 text-meta leading-[1.55] text-[#C7D5E2]">{diff.change}</p>
              <div className="mt-[9px] flex items-center gap-[10px]">
                <button
                  type="button"
                  onClick={() => openDrawer(watcherDrawer(diff))}
                  className="text-meta font-bold text-cyan-400 hover:underline"
                >
                  Review &amp; stage →
                </button>
                <a
                  href={diff.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-meta font-semibold text-[#8FA9BE] hover:text-white"
                >
                  Open list ↗
                </a>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <nav aria-label="Filter by list type">
        <ul className="flex flex-wrap gap-[6px]">
          {TYPE_FILTERS.map(([key, label]) => {
            const count = key === 'all'
              ? REGISTRIES.length
              : REGISTRIES.filter((r) => r.type === key).length;
            const on = type === key;
            return (
              <li key={key}>
                <Link
                  href={ROUTES.registries(key)}
                  aria-current={on ? 'true' : undefined}
                  className="inline-block rounded-[5px] border px-[10px] py-[5px] text-meta font-semibold transition-colors duration-200"
                  style={{
                    borderColor: on ? '#0E7490' : '#D8E0E8',
                    backgroundColor: on ? '#0E7490' : '#FFFFFF',
                    color: on ? '#FFFFFF' : '#334155',
                  }}
                >
                  {label} <span className="opacity-70">· {count}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <section className="overflow-hidden rounded-panel border border-line-200 bg-surface">
        <header className="border-b border-line-100 px-[14px] py-[11px]">
          <h2 className="text-panel font-bold text-ink-900">
            Registry directory
            <span className="ml-[6px] font-normal text-ink-400">· {rows.length} shown</span>
          </h2>
          <p className="mt-[3px] text-meta text-ink-400">
            Select a row for the full record, its documents and the competitor read.
          </p>
        </header>

        <div className="table-scroll">
          <table className="w-full border-collapse text-cell">
            <thead>
              <tr>
                {['Registry & official list', 'Jurisdiction', 'Type', 'Komline standing', 'Approved', 'Also on the list', 'Checked', 'Official page'].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="border-b border-line-200 px-[12px] py-[7px] text-left text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((registry) => {
                const meta = REGISTRY_TYPE_META[registry.type];
                const [standing, sbg, sfg] = statusMeta(registry.kom);
                return (
                  <tr key={registry.id} className="transition-colors duration-200 hover:bg-surface-hover">
                    <td className="border-b border-line-050 p-0 align-top">
                      {/* The row's control is a real button so it is keyboard-reachable. */}
                      <button
                        type="button"
                        onClick={() => openDrawer(registryDrawer(registry))}
                        className="block w-full px-[12px] py-[8px] text-left"
                      >
                        <span className="block font-semibold text-ink-900">{registry.name}</span>
                        <span className="mt-[2px] block text-meta text-ink-400">{registry.list}</span>
                      </button>
                    </td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top text-ink-600">{registry.juris}</td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top">
                      {meta ? <Badge bg={meta[1]} fg={meta[2]}>{meta[0]}</Badge> : null}
                    </td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top">
                      <Badge bg={sbg} fg={sfg}>{standing}</Badge>
                    </td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top whitespace-nowrap text-ink-600">
                      {REGISTRY_DATES[registry.id] ?? '—'}
                    </td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top text-[11.5px] text-ink-600">{registry.also}</td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top whitespace-nowrap text-ink-400">{registry.checked}</td>
                    <td className="border-b border-line-050 px-[12px] py-[8px] align-top">
                      {/* §8: the outbound link must not open the drawer. */}
                      <a
                        href={registry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => event.stopPropagation()}
                        className="font-semibold whitespace-nowrap text-teal-600 hover:underline"
                      >
                        {registry.urlLabel} ↗
                      </a>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="border-t border-line-100 bg-surface-alt px-[14px] py-[8px] text-meta text-ink-400">
          Approval dates and competitor presence are demo-grade and must be re-verified against the
          agency’s own page before being quoted.
        </p>
      </section>

      <PanelGrid panels={PANELS.registries ?? []} />
    </>
  );
}
