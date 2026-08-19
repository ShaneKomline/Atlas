import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { ScreeningWizard } from '@/components/screens/ScreeningWizard';

export const metadata = { title: 'New Project Decision — AquaShield Atlas' };

export default async function ScreeningWizardPage({
  searchParams,
}: { searchParams: Promise<{ step?: string }> }) {
  const { step } = await searchParams;
  const parsed = Number.parseInt(step ?? '1', 10);
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.wizard!} />
      <ScreenBody>
        <ScreeningWizard initialStep={Number.isFinite(parsed) ? parsed : 1} />
      </ScreenBody>
    </>
  );
}
