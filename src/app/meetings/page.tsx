import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';

export const metadata = { title: 'Meeting Intelligence — AquaShield Atlas' };

export default function Page() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.meetings!} />
      <ScreenBody>
        <PanelGrid panels={PANELS.meetings ?? []} />
      </ScreenBody>
    </>
  );
}
