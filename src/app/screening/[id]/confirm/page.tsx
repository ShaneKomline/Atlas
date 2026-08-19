import { notFound } from 'next/navigation';
import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { ScreeningWizard } from '@/components/screens/ScreeningWizard';
import { getScreening, screeningStatusLabel } from '@/server/screening-repo';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { auditFor } from '@/server/audit-repo';
import { PersistedGate } from './PersistedGate';
import { AuditTrail } from '@/components/screens/AuditTrail';

export const metadata = { title: 'Confirm intake — AquaShield Atlas' };

/**
 * The confirmation gate for a stored screening (§5.6 step 4, §8's
 * `/screening/:id/confirm`). In demo mode there is nothing stored, so this falls
 * back to the in-memory wizard opened at step 4.
 */
export default async function ConfirmPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <>
        <ScreenHeader head={SCREEN_HEADS.wizard!} />
        <ScreenBody>
          <ScreeningWizard initialStep={4} />
        </ScreenBody>
      </>
    );
  }

  const screening = await getScreening(id);
  if (!screening) notFound();

  const history = await auditFor('project_screening', screening.id);

  return (
    <>
      <ScreenHeader
        head={{
          ...SCREEN_HEADS.wizard!,
          title: screening.projectName,
          sub:
            `${screeningStatusLabel(screening.status)} · opened by ${screening.createdByName ?? 'unknown'}` +
            `${screening.externalId ? ` · ${screening.externalId}` : ''}`,
          back: ['Project Decisions', 'decisions'],
        }}
      />
      <ScreenBody>
        <PersistedGate screening={screening} />
        <AuditTrail
          title="History for this screening"
          entries={history}
          empty="No changes recorded yet."
        />
      </ScreenBody>
    </>
  );
}
