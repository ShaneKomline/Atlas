import { notFound } from 'next/navigation';
import { INITIATIVES, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { MetaGrid, StageTracker, Timeline } from '@/components/ui/Detail';
import { PanelGrid } from '@/components/ui/Panel';

export function generateStaticParams() {
  return Object.keys(INITIATIVES).map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initiative = INITIATIVES[id];
  return { title: initiative ? `${initiative.data.title} — AquaShield Atlas` : 'AquaShield Atlas' };
}

/**
 * Initiative detail — handoff §5.5. "A big problem as a tracked project."
 * ODOT is the reference instance.
 */
export default async function InitiativePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initiative = INITIATIVES[id];
  if (!initiative) notFound();

  const head = {
    ...SCREEN_HEADS.initiative!,
    title: initiative.data.title,
    sub: initiative.data.subtitle,
  };

  return (
    <>
      <ScreenHeader head={head} />
      <ScreenBody>
        <StageTracker title={initiative.stageTitle} stages={initiative.stages} />
        <MetaGrid rows={initiative.meta} />
        <PanelGrid panels={initiative.panels} cols={2} />
        <Timeline title={initiative.timelineTitle} events={initiative.timeline} />
      </ScreenBody>
    </>
  );
}
