import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { LabPipeline, type LabTrack } from '@/components/screens/LabPipeline';

export const metadata = { title: 'R&D Pipeline — AquaShield Atlas' };

export default async function LabPage({
  searchParams,
}: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  const board: LabTrack = track === 'newdev' ? 'newdev' : 'existing';
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.lab!} />
      <ScreenBody>
        <LabPipeline track={board} />
      </ScreenBody>
    </>
  );
}
