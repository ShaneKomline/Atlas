import { notFound } from 'next/navigation';
import { RD_DELIVERY } from '@/data/rd-delivery';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { WorkstreamDetail } from '@/components/screens/WorkstreamDetail';
import { AuditTrail } from '@/components/screens/AuditTrail';
import { getWorkstream } from '@/server/delivery-repo';
import { auditFor } from '@/server/audit-repo';

export function generateStaticParams() {
  return RD_DELIVERY.map((w) => ({ id: w.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workstream = await getWorkstream(id);
  return { title: workstream ? `${workstream.name} — AquaShield Atlas` : 'AquaShield Atlas' };
}

/**
 * Workstream detail — the deck's second slide.
 *
 * The proof chain, the gate, what has been decided, and what still stands between
 * here and test-ready. The headline is the deck's own: "Sep 10 is the XP design
 * gate, not the test-ready date" — the confusion the page exists to prevent.
 */
export default async function WorkstreamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const workstream = await getWorkstream(id);
  if (!workstream) notFound();

  const history = await auditFor('rd_workstream', workstream.id);

  return (
    <>
      <ScreenHeader
        head={{
          title: `${workstream.name} · ${workstream.subtitle ?? ''}`.trim(),
          sub: workstream.headline ?? '',
          back: ['R&D delivery dashboard', 'lab'],
          nLabel: 'Delivery outlook',
          notice: workstream.deliveryOutlook ?? undefined,
        }}
      />
      <ScreenBody>
        <WorkstreamDetail workstream={workstream} />
        <AuditTrail
          title="History for this workstream"
          entries={history}
          empty="No changes recorded yet. Confirmed meeting facts and date commitments appear here."
        />
      </ScreenBody>
    </>
  );
}
