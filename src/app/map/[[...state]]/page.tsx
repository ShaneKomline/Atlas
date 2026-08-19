import { SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { MarketAccess } from '@/components/screens/MarketAccess';
import { ENV_COLOR, type EnvKey } from '@/lib/tokens';

/** Default selection is Texas — deliberately, per handoff §5.2. */
const DEFAULT_STATE = 'TX';

export const metadata = { title: 'Market Access Map — AquaShield Atlas' };

export default async function MarketPage({
  params, searchParams,
}: {
  params: Promise<{ state?: string[] }>;
  searchParams: Promise<{ env?: string }>;
}) {
  const { state } = await params;
  const { env } = await searchParams;

  const code = (state?.[0] ?? DEFAULT_STATE).toUpperCase();
  const envFilter: EnvKey | '' = env && env in ENV_COLOR ? (env as EnvKey) : '';

  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.market!} />
      <ScreenBody>
        <MarketAccess state={code} envFilter={envFilter} />
      </ScreenBody>
    </>
  );
}
