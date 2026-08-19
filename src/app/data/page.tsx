import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';

export const metadata = { title: 'Data & Documents — AquaShield Atlas' };

export default function Page() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.data!} />
      <ScreenBody>
        <PanelGrid panels={PANELS.data ?? []} />
      </ScreenBody>
    </>
  );
}
