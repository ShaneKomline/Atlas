import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { RegistryDirectory } from '@/components/screens/RegistryDirectory';

const TYPES = new Set(['all', 'verif', 'list', 'dotqpl', 'local', 'trash']);

export const metadata = { title: 'Registry Directory — AquaShield Atlas' };

export default async function RegistriesPage({
  searchParams,
}: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.registries!} />
      <ScreenBody>
        <RegistryDirectory type={type && TYPES.has(type) ? type : 'all'} />
      </ScreenBody>
    </>
  );
}
