import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { OpportunityBoard } from '@/components/screens/OpportunityBoard';

export const metadata = { title: 'Opportunity Board — AquaShield Atlas' };

export default function OpportunitiesPage() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.opps!} />
      <ScreenBody>
        <OpportunityBoard />
      </ScreenBody>
    </>
  );
}
