import Link from 'next/link';
import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';
import { Badge } from '@/components/ui/Badge';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { listScreenings, pendingConfirmations, screeningStatusLabel } from '@/server/screening-repo';
import { ROUTES } from '@/lib/routes';

export const metadata = { title: 'Project Decisions — AquaShield Atlas' };

const STATUS_BADGE: Record<string, [string, string]> = {
  draft: ['#EEF1F5', '#475569'],
  confirmed: ['#EFEAFB', '#6D28D9'],
  analyzed: ['#E8F1F9', '#1F6FB2'],
  memo_issued: ['#E7F3ED', '#0F7B4F'],
};

/**
 * Project Decisions — handoff §5.9. "Every project screening in flight with its
 * preliminary conclusion and named reviewer."
 *
 * Connected, this is the queue that accumulates: one row per screening anyone
 * has opened. In demo mode it shows the design's illustrative panel instead,
 * because no screening has ever been stored.
 */
export default async function DecisionsPage() {
  if (!isSupabaseConfigured()) {
    return (
      <>
        <ScreenHeader head={SCREEN_HEADS.decisions!} />
        <ScreenBody>
          <PanelGrid panels={PANELS.decisions ?? []} />
        </ScreenBody>
      </>
    );
  }

  const screenings = await listScreenings();

  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.decisions!} />
      <ScreenBody>
        <section className="overflow-hidden rounded-panel border border-line-200 bg-surface">
          <header className="border-b border-line-100 px-[14px] py-[11px]">
            <h2 className="text-panel font-bold text-ink-900">
              Screenings in flight
              <span className="ml-[6px] font-normal text-ink-400">· {screenings.length}</span>
            </h2>
            <p className="mt-[3px] text-meta text-ink-400">
              Nothing here is quotable until its reviewer signs.
            </p>
          </header>

          {screenings.length === 0 ? (
            <div className="px-[14px] py-[16px]">
              <p className="text-cell text-ink-600">No screenings have been opened yet.</p>
              <p className="mt-[4px] text-meta text-ink-400">
                Start one from the Command Center, the map, or the button above — it will appear
                here and stay, with its full history.
              </p>
              <Link href={ROUTES.wizard()} className="mt-[10px] inline-block text-meta font-bold text-teal-600 hover:underline">
                Screen a project →
              </Link>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="w-full border-collapse text-cell">
                <thead>
                  <tr>
                    {['Project', 'Location & agency', 'Stage', 'Outstanding confirmations', 'Opened by', 'Opened'].map((label) => (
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
                  {screenings.map((screening) => {
                    const outstanding = pendingConfirmations(screening);
                    const [bg, fg] = STATUS_BADGE[screening.status] ?? STATUS_BADGE.draft!;
                    return (
                      <tr key={screening.id} className="transition-colors duration-200 hover:bg-surface-hover">
                        <td className="border-b border-line-050 p-0 align-top">
                          <Link
                            href={
                              outstanding > 0
                                ? ROUTES.confirm(screening.id)
                                : ROUTES.result(screening.id)
                            }
                            className="block px-[14px] py-[8px]"
                          >
                            <span className="block font-semibold text-ink-900">{screening.projectName}</span>
                            {screening.externalId ? (
                              <span className="mt-[2px] block text-meta text-ink-400">{screening.externalId}</span>
                            ) : null}
                          </Link>
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top text-ink-600">
                          {[screening.city, screening.stateCode].filter(Boolean).join(', ') || '—'}
                          {screening.reviewingAgency ? (
                            <span className="mt-[2px] block text-meta text-ink-400">{screening.reviewingAgency}</span>
                          ) : null}
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                          <Badge bg={bg} fg={fg}>{screeningStatusLabel(screening.status)}</Badge>
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                          {outstanding > 0 ? (
                            <span className="font-semibold text-status-conditions">
                              {outstanding} awaiting a person
                            </span>
                          ) : (
                            <span className="text-ink-400">All confirmed</span>
                          )}
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top text-ink-600">
                          {screening.createdByName ?? '—'}
                        </td>
                        <td className="border-b border-line-050 px-[14px] py-[8px] align-top whitespace-nowrap text-ink-400">
                          {new Date(screening.createdAt).toLocaleDateString('en-GB', {
                            day: '2-digit', month: 'short', year: 'numeric',
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </ScreenBody>
    </>
  );
}
