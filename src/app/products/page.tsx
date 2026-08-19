import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';
import { EvidenceChain } from '@/components/screens/EvidenceChain';

export const metadata = { title: 'Products & Evidence — AquaShield Atlas' };

export default function ProductsPage() {
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.products!} />
      <ScreenBody>
        <EvidenceChain />
        <PanelGrid panels={PANELS.products ?? []} />
      </ScreenBody>
    </>
  );
}
