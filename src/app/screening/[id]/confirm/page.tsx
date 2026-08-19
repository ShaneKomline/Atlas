import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { ScreeningWizard } from '@/components/screens/ScreeningWizard';

export const metadata = { title: 'Confirm intake — AquaShield Atlas' };

/** The confirmation gate is step 4 of the screening flow (§5.6). */
export default function ConfirmPage() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.wizard!} />
      <ScreenBody>
        <ScreeningWizard initialStep={4} />
      </ScreenBody>
    </>
  );
}
