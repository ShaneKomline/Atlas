import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';

export const metadata = { title: 'Sales Quick Answers — AquaShield Atlas' };

export default function Page() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.answers!} />
      <ScreenBody>
        <PanelGrid panels={PANELS.answers ?? []} />
      </ScreenBody>
    </>
  );
}
