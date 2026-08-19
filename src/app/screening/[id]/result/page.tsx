import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { ScreeningResult } from '@/components/screens/ScreeningResult';

export const metadata = { title: 'Screening decision — AquaShield Atlas' };

export default function ResultPage() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.result!} />
      <ScreenBody>
        <ScreeningResult />
      </ScreenBody>
    </>
  );
}
