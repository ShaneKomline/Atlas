'use client';

/**
 * One R&D workstream in detail — the deck's second slide.
 *
 * The proof chain reads left to right because that is the argument: a design gate
 * is not a bench proof, and a bench proof is not a full-scale test. Each step
 * carries the standing of its date, and the only way an estimate becomes a
 * commitment is a person pressing the button and being named for it.
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  BASIS_META, formatMilestoneDate, MILESTONE_META, STATUS_META,
  type Milestone, type Workstream,
} from '@/lib/delivery';
import { commitMilestoneDate, setMilestoneState } from '@/server/delivery-actions';
import { can, denialReason } from '@/lib/roles';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

export function WorkstreamDetail({ workstream }: { workstream: Workstream }) {
  const status = STATUS_META[workstream.status];
  const decisions = workstream.notes.filter((n) => n.kind === 'decision');
  const dependencies = workstream.notes.filter((n) => n.kind !== 'decision');

  return (
    <>
      <section className="flex flex-wrap items-center gap-[10px] rounded-panel border border-line-200 bg-surface px-[14px] py-[11px]">
        <Badge bg={status.bg} fg={status.fg}>{status.label}</Badge>
        {workstream.priority ? (
          <span className="text-meta font-bold tracking-[0.5px] text-teal-600 uppercase">
            Priority {workstream.priority}
          </span>
        ) : null}
        {workstream.workingTarget ? (
          <span className="text-cell text-ink-600">
            Working target <strong className="font-bold text-ink-900">{workstream.workingTarget}</strong>
          </span>
        ) : null}
        <span className="ml-auto text-meta text-ink-400">{workstream.owner}</span>
      </section>

      <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
        <h2 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
          Proof chain
        </h2>
        <p className="mt-[4px] max-w-[820px] text-meta leading-[1.6] text-ink-400">
          Each step is evidence the one before it produced. A gate earlier in the chain does not
          imply a date for any step after it.
        </p>

        <ol className="mt-[11px] flex flex-col gap-[8px]">
          {workstream.milestones.map((milestone, index) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              index={index + 1}
              workstreamId={workstream.id}
            />
          ))}
        </ol>
      </section>

      <section className="rounded-panel border border-line-200 bg-surface px-[14px] py-[12px]">
        <h2 className="text-kicker font-extrabold tracking-[0.6px] text-ink-300 uppercase">
          Next proof point
        </h2>
        <p className="mt-[5px] text-body leading-[1.6] text-ink-700">{workstream.nextProofPoint}</p>
      </section>

      <div className="grid gap-[12px] [grid-template-columns:repeat(2,minmax(0,1fr))] max-[900px]:[grid-template-columns:minmax(0,1fr)]">
        <NoteList
          title="Decisions now locked"
          sub="Settled — not up for rediscussion in the next huddle."
          notes={decisions.map((n) => n.body)}
          accent="#0F7B4F"
          empty="Nothing recorded as settled yet."
        />
        <NoteList
          title="Dependencies before test ready"
          sub="Open questions that gate the later steps of the chain."
          notes={dependencies.map((n) => n.body)}
          accent="#B45309"
          empty="No open dependencies recorded."
        />
      </div>
    </>
  );
}

function MilestoneRow({
  milestone, index, workstreamId,
}: { milestone: Milestone; index: number; workstreamId: string }) {
  const router = useRouter();
  const { role, session, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const state = MILESTONE_META[milestone.state];
  const basis = BASIS_META[milestone.dateBasis];
  const mayCommit = can(role, 'advanceGate');
  const canOfferCommit = milestone.dateBasis === 'estimate' && milestone.targetDate !== null;

  const run = (action: () => Promise<{ ok: boolean; message: string }>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        say(result.message);
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <li className="rounded-chip border border-line-200 bg-surface-alt px-[11px] py-[10px]">
      <div className="flex flex-wrap items-start gap-x-[10px] gap-y-[6px]">
        <span
          aria-hidden
          className="mt-[1px] grid size-[20px] shrink-0 place-items-center rounded-full text-[10px] font-extrabold text-white"
          style={{ backgroundColor: state.dot }}
        >
          {index}
        </span>

        <div className="min-w-[200px] flex-1">
          <p className="text-cell font-bold text-ink-900">{milestone.label}</p>
          {milestone.evidence ? (
            <p className="mt-[3px] text-meta leading-[1.55] text-ink-500">{milestone.evidence}</p>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-[4px]">
          <span className="flex items-baseline gap-[6px]">
            <span className="text-cell text-ink-700">{formatMilestoneDate(milestone)}</span>
            <span
              className="rounded-[3px] px-[5px] py-[1px] text-[9px] font-bold tracking-[0.3px] uppercase"
              style={{ backgroundColor: basis.bg, color: basis.fg }}
              title={basis.note}
            >
              {basis.label}
            </span>
          </span>
          <span className="text-[10px] text-ink-400">
            {state.label}
            {milestone.committedBy ? ` · committed by ${milestone.committedBy}` : ''}
          </span>
        </div>
      </div>

      {canOfferCommit || milestone.state !== 'done' ? (
        <div className="mt-[9px] flex flex-wrap items-center gap-[8px] border-t border-line-200 pt-[8px]">
          {canOfferCommit ? (
            mayCommit ? (
              <Button
                disabled={pending}
                onClick={() =>
                  run(() =>
                    commitMilestoneDate({ milestoneId: milestone.id, workstreamId }))
                }
                title={`Commit ${formatMilestoneDate(milestone)} in your name (${session.actor})`}
              >
                {pending ? 'Committing…' : 'Commit this date'}
              </Button>
            ) : (
              <p className="text-meta text-ink-400">{denialReason(role, 'advanceGate')}</p>
            )
          ) : null}

          {milestone.state !== 'done' && can(role, 'commit') ? (
            <Button
              disabled={pending}
              onClick={() =>
                run(() =>
                  setMilestoneState({ milestoneId: milestone.id, workstreamId, state: 'done' }))
              }
            >
              Mark proved
            </Button>
          ) : null}

          {error ? (
            <p role="alert" className="text-meta font-semibold text-status-denied">{error}</p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function NoteList({
  title, sub, notes, accent, empty,
}: { title: string; sub: string; notes: string[]; accent: string; empty: string }) {
  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="border-b border-line-100 px-[14px] py-[11px]">
        <h2 className="text-panel font-bold text-ink-900">{title}</h2>
        <p className="mt-[3px] text-meta text-ink-400">{sub}</p>
      </header>
      {notes.length === 0 ? (
        <p className="px-[14px] py-[12px] text-cell text-ink-400">{empty}</p>
      ) : (
        <ul className="px-[14px] py-[6px]">
          {notes.map((note, i) => (
            <li
              key={i}
              className="flex gap-[9px] border-b border-line-050 py-[9px] last:border-0"
            >
              <span
                aria-hidden
                className="mt-[6px] size-[6px] shrink-0 rounded-full"
                style={{ backgroundColor: accent }}
              />
              <span className="text-body leading-[1.6] text-ink-700">{note}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
