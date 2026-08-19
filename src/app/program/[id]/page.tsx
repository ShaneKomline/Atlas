import { notFound } from 'next/navigation';
import { PROGRAM_DETAIL, PROGRAMS, SCREEN_HEADS } from '@/data';
import { ScreenBody } from '@/components/shell/AppShell';
import { ScreenHeader } from '@/components/shell/ScreenHeader';
import { MetaGrid, StageTracker } from '@/components/ui/Detail';
import { PanelGrid } from '@/components/ui/Panel';

export function generateStaticParams() {
  return Object.keys(PROGRAM_DETAIL).map((id) => ({ id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const program = PROGRAMS[id];
  return { title: program ? `${program.name} — AquaShield Atlas` : 'AquaShield Atlas' };
}

/**
 * Program detail — handoff §5.12. "One program with money attached."
 * Next Gen AP (Certify · $0.8–1.2M/yr) is the reference instance.
 */
export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const detail = PROGRAM_DETAIL[id];
  const program = PROGRAMS[id];
  if (!detail || !program) notFound();

  const head = { ...SCREEN_HEADS.prog!, title: program.name, sub: program.pain };

  return (
    <>
      <ScreenHeader head={head} />
      <ScreenBody>
        <StageTracker title={detail.stageTitle} stages={detail.stages} />
        <MetaGrid rows={detail.meta} />
        <PanelGrid panels={detail.panels} cols={2} />
      </ScreenBody>
    </>
  );
}
