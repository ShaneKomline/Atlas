'use client';

/**
 * Market Access Map — handoff §5.2.
 *
 * "The national picture in five seconds." Two legend rows: FILL · WHO DECIDES
 * (six chips that filter the map) and DOT · OUR STANDING (four non-interactive
 * swatches). Then the map, then the selected state's detail: the honest posture
 * note, pill links to every official list in that state, Komline's records,
 * competitors, and the linked opportunities.
 *
 * Texas is the default selection deliberately (§5.2): Harris County approved,
 * Houston conditional, TCEQ disputed — it demonstrates that the truth is never a
 * statewide yes or no.
 */
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMemo, useRef } from 'react';
import { ENV_LEGEND, registriesInState, STATE_DB, statusMeta, opportunityById } from '@/data';
import { documentDrawer } from '@/data/drawers';
import { STATE_NAMES } from '@/data/map';
import type { StatePosture } from '@/data/types';
import type { Route } from 'next';
import { representationWarning } from '@/db/guards';
import { ROUTES } from '@/lib/routes';
import { DOT_META } from '@/data/map';
import { STANDING_COLOR, type EnvKey, type StandingKey } from '@/lib/tokens';
import { UsMap } from '@/components/UsMap';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

const DOT_ORDER: StandingKey[] = ['ok', 'cond', 'risk', 'pend'];

const FALLBACK: StatePosture = {
  name: 'No record',
  note: 'No records in the register for this state yet — market scan only.',
  rows: [],
  comp: [],
  opps: [],
};

export function MarketAccess({
  state, envFilter,
}: { state: string; envFilter: EnvKey | '' }) {
  const router = useRouter();
  const { openDrawer } = useUi();
  const detailRef = useRef<HTMLDivElement>(null);

  const code = state.toUpperCase();
  const posture = STATE_DB[code] ?? { ...FALLBACK, name: STATE_NAMES[code] ?? FALLBACK.name };
  const registries = useMemo(() => registriesInState(code), [code]);
  const linked = useMemo(
    () => (posture.opps ?? []).map(opportunityById).filter((o) => o !== undefined),
    [posture.opps],
  );

  /**
   * §6 invariant 3: a disputed record must actively warn against representation
   * on Sales-facing surfaces — TCEQ MC-21 is the case the handoff names (§1).
   */
  const warnings = useMemo(() => {
    const seen = new Set<string>();
    return posture.rows.flatMap((row) => {
      const warning = representationWarning({ standing: row[4] });
      if (!warning || seen.has(row[0])) return [];
      seen.add(row[0]);
      return [{ authority: row[0], product: row[1], warning }];
    });
  }, [posture.rows]);

  /**
   * §8: on state select, "scroll the detail panel into view (do **not** use
   * `scrollIntoView`; set scroll position directly)".
   */
  const selectState = (next: string) => {
    router.push((ROUTES.market(next) + (envFilter ? `?env=${envFilter}` : '')) as Route);
    const node = detailRef.current;
    if (node) window.scrollTo({ top: node.offsetTop - 70 });
  };

  const legendHref = (env: string) =>
    (ROUTES.market(code) + (envFilter === env ? '' : `?env=${env}`)) as Route;

  return (
    <>
      <section className="rounded-panel border border-line-200 bg-surface">
        <header className="border-b border-line-100 px-[14px] py-[11px]">
          <h2 className="text-panel font-bold text-ink-900">
            Where Komline-AquaShield stands — and who decides
          </h2>
          <p className="mt-[4px] max-w-[900px] text-meta leading-[1.6] text-ink-400">
            <strong className="font-bold text-ink-600">Fill</strong> = the approval environment
            (who controls the list). <strong className="font-bold text-ink-600">Dot</strong> = our
            standing; the number is record count. Hover any state for the read; click for records,
            registries and competitors. Legend chips filter the map.
          </p>
        </header>
        <div className="flex flex-col gap-[8px] border-b border-line-100 px-[14px] py-[11px]">
          <div className="flex items-start gap-[10px]">
            <span className="w-[108px] shrink-0 pt-[4px] text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
              Fill · who decides
            </span>
            <ul className="flex min-w-0 flex-wrap gap-[6px]">
              {ENV_LEGEND.map(([key, label, color]) => {
                const on = envFilter === key;
                return (
                  <li key={key}>
                    <Link
                      href={legendHref(key)}
                      aria-pressed={on}
                      className="inline-flex items-center gap-[6px] rounded-pill border px-[9px] py-[4px] text-meta transition-colors duration-200"
                      style={{
                        borderColor: on ? '#0E7490' : '#E2E8F0',
                        backgroundColor: on ? '#F0FAFB' : '#FFFFFF',
                        fontWeight: on ? 800 : 600,
                        color: '#334155',
                      }}
                    >
                      <span
                        aria-hidden
                        className="size-[9px] shrink-0 rounded-[2px] outline outline-black/10"
                        style={{ backgroundColor: color }}
                      />
                      {label}
                    </Link>
                  </li>
                );
              })}
              {envFilter ? (
                <li>
                  <Link
                    href={ROUTES.market(code)}
                    className="inline-block rounded-pill px-[9px] py-[4px] text-meta font-semibold text-teal-600 hover:underline"
                  >
                    Clear filter
                  </Link>
                </li>
              ) : null}
            </ul>
          </div>

          <div className="flex items-start gap-[10px]">
            <span className="w-[108px] shrink-0 pt-[3px] text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
              Dot · our standing
            </span>
            <ul className="flex min-w-0 flex-wrap gap-[12px]">
              {DOT_ORDER.map((key) => (
                <li key={key} className="flex items-center gap-[6px] text-meta text-ink-600">
                  <span
                    aria-hidden
                    className="size-[9px] shrink-0 rounded-full"
                    style={{ backgroundColor: STANDING_COLOR[key] }}
                  />
                  {DOT_META[key].label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <UsMap
          selected={code}
          envFilter={envFilter}
          height={380}
          onSelect={(next) => selectState(next)}
        />

        {/* §8 accessibility: the map must have a non-visual equivalent that is
            reachable without it. */}
        <div className="flex flex-wrap items-center gap-[8px] border-t border-line-100 bg-surface-alt px-[14px] py-[9px]">
          <label htmlFor="state-picker" className="text-meta font-semibold text-ink-600">
            Jump to a state
          </label>
          <select
            id="state-picker"
            value={code}
            onChange={(event) => selectState(event.target.value)}
            className="rounded-[5px] border border-[#D8E0E8] bg-surface px-[8px] py-[5px] text-cell text-ink-900"
          >
            {Object.entries(STATE_NAMES)
              .sort(([, a], [, b]) => a.localeCompare(b))
              .map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
          </select>
          <span className="text-meta text-ink-400">
            The tables below carry the same records as the map.
          </span>
        </div>
      </section>

      <div ref={detailRef} className="flex flex-col gap-[12px]">
        <section className="rounded-panel border border-line-200 bg-surface">
          <header className="border-b border-line-100 px-[14px] py-[11px]">
            <h2 className="text-panel font-bold text-ink-900">{posture.name} — approval posture</h2>
            <p className="mt-[4px] max-w-[900px] text-meta leading-[1.6] text-ink-400">{posture.note}</p>
          </header>

          {warnings.length > 0 ? (
            <div role="alert" className="border-b border-[#F3D3D3] bg-[#FDECEC] px-[14px] py-[10px]">
              <p className="text-kicker font-extrabold tracking-[0.6px] text-status-denied uppercase">
                Do not represent
              </p>
              <ul className="mt-[5px] flex flex-col gap-[4px]">
                {warnings.map((item) => (
                  <li key={item.authority} className="text-meta leading-[1.55] text-[#7F1D1D]">
                    <strong className="font-bold">{item.authority}</strong> ({item.product}) — {item.warning}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {registries.length > 0 ? (
            <div className="flex flex-wrap items-center gap-[6px] border-b border-line-100 px-[14px] py-[10px]">
              <span className="mr-[2px] text-meta font-semibold text-ink-600">
                Official registries here:
              </span>
              {registries.map((registry) => (
                <a
                  key={registry.id}
                  href={registry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block rounded-pill border border-info-bd bg-info-bg px-[9px] py-[4px] text-meta font-semibold text-info-fg hover:border-teal-600"
                >
                  {registry.short} ↗
                </a>
              ))}
              <Link
                href={ROUTES.registries()}
                className="ml-[2px] text-meta font-semibold text-teal-600 hover:underline"
              >
                Full directory →
              </Link>
            </div>
          ) : null}

          {posture.rows.length > 0 ? (
            <div className="table-scroll">
              <table className="w-full border-collapse text-cell">
                <caption className="sr-only">
                  Komline AquaShield records recorded for {posture.name}
                </caption>
                <thead>
                  <tr>
                    {['Authority', 'Product', 'Designation', 'Dates', 'Standing', 'Source document', 'Next action'].map((label) => (
                      <th
                        key={label}
                        scope="col"
                        className="border-b border-line-200 px-[14px] py-[7px] text-left text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {posture.rows.map((row, i) => {
                    const [authority, product, designation, dates, standing, document, url, nextAction] = row;
                    const [label, bg, fg] = statusMeta(standing);
                    // Disputed and expired records get a warm row wash, as in the design.
                    const rowBg = standing === 'research' || standing === 'expired' ? '#FFFDF8' : 'transparent';
                    return (
                      <tr key={i} className="hover:bg-surface-hover" style={{ backgroundColor: rowBg }}>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top font-semibold text-ink-900">{authority}</td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top">{product}</td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top">{designation}</td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top whitespace-nowrap">{dates}</td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top"><Badge bg={bg} fg={fg}>{label}</Badge></td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                          {url ? (
                            <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-teal-600 hover:underline">
                              {document} ↗
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openDrawer(documentDrawer(row))}
                              className="text-left font-semibold text-teal-600 hover:underline"
                            >
                              {document}
                            </button>
                          )}
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top text-ink-600">{nextAction}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="px-[14px] py-[12px] text-cell text-ink-400">
              No Komline records in the register for {posture.name} yet.
            </p>
          )}

          <p className="border-t border-line-100 bg-surface-alt px-[14px] py-[8px] text-meta text-ink-400">
            Standing attaches to an authority × product × designation record — never to a state.
            The agency’s own page remains the controlling source.
          </p>
        </section>

        {posture.comp.length > 0 ? (
          <section className="rounded-panel border border-line-200 bg-surface">
            <header className="border-b border-line-100 px-[14px] py-[11px]">
              <h2 className="text-panel font-bold text-ink-900">Competitors here</h2>
              <p className="mt-[3px] text-meta text-ink-400">
                Read from the same watcher pass — verify against the live page before quoting.
              </p>
            </header>
            <ul>
              {posture.comp.map(([name, note], i) => (
                <li key={`${name}-${i}`} className="flex flex-col gap-[2px] border-b border-line-050 px-[14px] py-[9px] last:border-0">
                  <span className="text-cell font-semibold text-ink-900">{name}</span>
                  <span className="text-meta text-ink-600">{note}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
          <h2 className="text-panel font-bold text-ink-900">Work linked to {posture.name}</h2>
          {linked.length > 0 ? (
            <ul className="mt-[10px] flex flex-wrap gap-[8px]">
              {linked.map((opp) => (
                <li key={opp.id}>
                  <Link
                    href={ROUTES.initiative(opp.id)}
                    className="inline-block rounded-chip border border-line-200 px-[10px] py-[7px] text-cell font-semibold text-ink-900 transition-colors duration-200 hover:border-teal-600"
                  >
                    {opp.title}
                    <span className="ml-[6px] text-meta font-bold text-teal-600">{opp.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-[6px] text-cell text-ink-400">
              No opportunity on the board is linked to this state yet.
            </p>
          )}
          <div className="mt-[12px]">
            <Link href={ROUTES.wizard()} className="inline-block">
              <Button kind="primary">Screen a project here</Button>
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
