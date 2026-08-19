import { PANELS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { PanelGrid } from '@/components/ui/Panel';
import { StagedFactList, TranscriptIngest } from '@/components/screens/MeetingIntelligence';
import { listStagedFacts } from '@/server/meeting-repo';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export const metadata = { title: 'Meeting Intelligence — AquaShield Atlas' };

/**
 * Meeting Intelligence — handoff §5.14.
 *
 * Connected, this is where recordings turn into proposals and a person turns
 * proposals into record. The design's illustrative panels stay below, since they
 * carry the worked examples from the deck.
 */
export default async function MeetingsPage() {
  const connected = isSupabaseConfigured();
  const facts = connected ? await listStagedFacts() : [];

  return (
    <>
      <ScreenHeader head={SCREEN_HEADS.meetings!} />
      <ScreenBody>
        <TranscriptIngest connected={connected} />
        {connected ? <StagedFactList facts={facts} /> : null}
        <PanelGrid panels={PANELS.meetings ?? []} />
      </ScreenBody>
    </>
  );
}
