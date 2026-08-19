'use client';

/**
 * Five conclusions — handoff §5.7.
 *
 * "Screening never collapses to 'approved'" (§1). The five conclusions —
 * regulatory eligibility, treatment suitability, sizing, commercial
 * practicality and required human review — are rendered as five separately
 * badged cards, deliberately never summed into one verdict.
 */
import { CONCLUSIONS, MEMO, PANELS, RESULT_TIMELINE } from '@/data';
import { isViewOnly } from '@/lib/roles';
import { ROUTES } from '@/lib/routes';
import { Badge, Kicker } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Timeline } from '@/components/ui/Detail';
import { PanelGrid } from '@/components/ui/Panel';
import { useUi } from '@/components/ui/UiProvider';
import Link from 'next/link';

export function ScreeningResult() {
  const { role, say, openModal } = useUi();
  const viewOnly = isViewOnly(role);

  /** Commit-shaped actions are refused for view-only roles (§4). */
  const guard = (message: string) => () => {
    if (viewOnly) {
      say('Your role has view-only access to this action.');
      return;
    }
    say(message);
  };

  return (
    <>
      <ul className="grid gap-[10px] [grid-template-columns:repeat(2,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
        {CONCLUSIONS.map((conclusion) => (
          <li
            key={conclusion.kicker}
            className="flex flex-col overflow-hidden rounded-panel border border-line-200 bg-surface"
          >
            <span aria-hidden className="block h-[3px]" style={{ backgroundColor: conclusion.accent }} />
            <div className="flex flex-1 flex-col px-[14px] pt-[11px] pb-[12px]">
              <div className="flex items-start justify-between gap-[10px]">
                <Kicker color={conclusion.accent}>{conclusion.kicker}</Kicker>
                <Badge bg={conclusion.bg} fg={conclusion.fg}>{conclusion.status}</Badge>
              </div>
              <p className="mt-[8px] flex-1 text-body leading-[1.6] text-ink-600">{conclusion.body}</p>
              <p className="mt-[10px] border-t border-line-100 pt-[7px] text-meta text-ink-400">
                {conclusion.foot}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <section className="flex flex-wrap gap-[8px] rounded-panel border border-line-200 bg-surface px-[14px] py-[11px]">
        <Button onClick={guard('Routed to Regulatory · S. Decker reviewer of record (demo)')}>
          Route to Regulatory
        </Button>
        <Button kind="primary" onClick={guard('Routed to Engineering · decision locked pending review (demo)')}>
          Route to Engineering
        </Button>
        <Button onClick={() => openModal(MEMO)}>Generate Qualification Memo</Button>
        <Link href={ROUTES.opps}>
          <Button>Create Approval Initiative</Button>
        </Link>
        <Button onClick={guard('Request sent to the BDM · open questions attached (demo)')}>
          Request Missing Info
        </Button>
        <Button onClick={() => say('Would open the Salesforce opportunity · not connected in this prototype')}>
          Link Salesforce Opportunity
        </Button>
      </section>

      <PanelGrid panels={PANELS.result ?? []} cols={2} />
      <Timeline title={RESULT_TIMELINE.title} events={RESULT_TIMELINE.timeline} />
    </>
  );
}
