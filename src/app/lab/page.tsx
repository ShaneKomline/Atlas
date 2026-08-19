import { LAB_BOARDS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { LabPipeline, LabTabs, type LabTrack } from '@/components/screens/LabPipeline';
import { DeliveryDashboard } from '@/components/screens/DeliveryDashboard';
import { getWorkstreams } from '@/server/delivery-repo';

export const metadata = { title: 'R&D Pipeline — AquaShield Atlas' };

const DELIVERY_HEAD = {
  title: 'R&D delivery dashboard',
  sub:
    'What has actually been proved, and which dates are genuinely committed. A date counts as a '
    + 'commitment only when a named person has made it one; estimates and undated milestones are '
    + 'labelled as such rather than smoothed into a plan.',
  nLabel: 'Reading this page',
  nBg: '#F1F7FB',
  nBd: '#CFE0EE',
  nFg: '#134E70',
  notice:
    'Committed means a person confirmed the date in Atlas and is named against it. Estimate means a '
    + 'planning number. Not baselined means no date exists — treat any schedule quoted elsewhere as '
    + 'unsupported. Meeting transcripts can propose changes but never commit a date.',
};

export default async function LabPage({
  searchParams,
}: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  const board: LabTrack =
    track === 'newdev' ? 'newdev' : track === 'delivery' ? 'delivery' : 'existing';

  if (board === 'delivery') {
    const { rows, source } = await getWorkstreams();
    return (
      <>
        <ScreenHeader head={DELIVERY_HEAD} />
        <ScreenBody>
          <LabTabs track="delivery" tabs={LAB_BOARDS.existing.tabs} />
          <DeliveryDashboard workstreams={rows} source={source} />
        </ScreenBody>
      </>
    );
  }

  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.lab!} />
      <ScreenBody>
        <LabPipeline track={board} />
      </ScreenBody>
    </>
  );
}
