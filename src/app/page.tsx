import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { CommandCenter } from '@/components/screens/CommandCenter';

export const metadata = { title: 'Command Center — AquaShield Atlas' };

export default function CommandPage() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.command!} />
      <ScreenBody>
        <CommandCenter />
      </ScreenBody>
    </>
  );
}
