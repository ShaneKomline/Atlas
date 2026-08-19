'use client';

/**
 * Meeting Intelligence — handoff §5.14.
 *
 * "Recorded calls → transcript → AI-drafted summary and action items → human
 * confirmation into the record." The rule the screen exists to enforce is stated
 * on it: a verbal statement never changes an official status by itself.
 *
 * Each proposal shows the words from the transcript it rests on, because that is
 * what makes review possible rather than performative — a reviewer can see
 * whether the claim is actually supported before it enters the record.
 */
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import {
  CHANGE_LABELS, FACT_KIND_LABELS, type StagedFact,
} from '@/lib/meetings/extraction';
import { confirmMeetingFact, dismissMeetingFact } from '@/server/meeting-actions';
import { can, denialReason } from '@/lib/roles';
import { CONFIDENCE_BADGE } from '@/lib/screening/fields';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

export function TranscriptIngest({ connected }: { connected: boolean }) {
  const router = useRouter();
  const { role, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const mayIngest = can(role, 'commit') || can(role, 'confirmScreening');

  const submit = (title: string, transcript: string, source: 'plaud' | 'upload') => {
    if (!transcript.trim()) {
      setError('Paste a transcript, or choose a file.');
      return;
    }
    setError(null);
    setResult(null);
    startTransition(async () => {
      const response = await fetch('/api/meetings/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim() || 'Untitled meeting',
          transcript,
          source,
        }),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error ?? 'The transcript could not be ingested.');
        return;
      }
      setResult(
        `${body.staged} proposal(s) staged for review${body.note ? ` — ${body.note}` : ''}`,
      );
      say(`Transcript read · ${body.staged} proposal(s) staged — confirm each before it counts`);
      router.refresh();
    });
  };

  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="border-b border-line-100 px-[14px] py-[11px]">
        <h2 className="text-panel font-bold text-ink-900">Add a recording or transcript</h2>
        <p className="mt-[4px] max-w-[820px] text-meta leading-[1.6] text-ink-400">
          Export the transcript from Plaud (or Teams) and drop it here. Atlas reads it and stages
          what it thinks changed — nothing reaches the dashboard until a person confirms it.
        </p>
      </header>

      <div className="flex flex-col gap-[10px] px-[14px] py-[12px]">
        {!connected ? (
          <p className="rounded-chip border border-[#F0D8AE] bg-[#FDF1DF] px-[11px] py-[8px] text-meta text-[#7A4A08]">
            Demo mode — transcripts cannot be stored. Connect Supabase to use this.
          </p>
        ) : !mayIngest ? (
          <p className="text-meta text-ink-400">{denialReason(role, 'commit')}</p>
        ) : null}

        <div>
          <label htmlFor="meeting-title" className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
            Meeting
          </label>
          <input
            id="meeting-title"
            ref={titleRef}
            type="text"
            placeholder="XP huddle — 19 Aug"
            disabled={!connected || !mayIngest}
            className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[7px] text-cell text-ink-900 placeholder:text-ink-400 disabled:bg-surface-alt"
          />
        </div>

        <div>
          <label htmlFor="meeting-transcript" className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
            Transcript
          </label>
          <textarea
            id="meeting-transcript"
            ref={textRef}
            rows={6}
            placeholder="Paste the transcript text…"
            disabled={!connected || !mayIngest}
            className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[7px] font-mono text-[11.5px] leading-[1.55] text-ink-900 placeholder:text-ink-400 disabled:bg-surface-alt"
          />
        </div>

        <div className="flex flex-wrap items-center gap-[8px]">
          <Button
            kind="primary"
            disabled={pending || !connected || !mayIngest}
            onClick={() => submit(titleRef.current?.value ?? '', textRef.current?.value ?? '', 'plaud')}
          >
            {pending ? 'Reading…' : 'Read & stage proposals'}
          </Button>
          <Button
            disabled={pending || !connected || !mayIngest}
            onClick={() => fileRef.current?.click()}
          >
            Choose a file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.vtt,.srt,.json"
            className="sr-only"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              const text = await file.text();
              if (titleRef.current && !titleRef.current.value) {
                titleRef.current.value = file.name.replace(/\.[^.]+$/, '');
              }
              submit(titleRef.current?.value ?? file.name, text, 'plaud');
            }}
          />
          <p className="text-meta text-ink-400">Plaud, Teams, .vtt, .srt or plain text</p>
        </div>

        {error ? (
          <p role="alert" className="text-meta font-semibold text-status-denied">{error}</p>
        ) : null}
        {result ? (
          <p role="status" className="text-meta font-semibold text-status-approved">{result}</p>
        ) : null}
      </div>
    </section>
  );
}

export function StagedFactList({ facts }: { facts: StagedFact[] }) {
  const staged = facts.filter((f) => f.state === 'staged');
  const settled = facts.filter((f) => f.state !== 'staged');

  return (
    <>
      <section className="rounded-panel border border-line-200 bg-surface">
        <header className="border-b border-line-100 px-[14px] py-[11px]">
          <h2 className="text-panel font-bold text-ink-900">
            Awaiting confirmation
            <span className="ml-[6px] font-normal text-ink-400">· {staged.length}</span>
          </h2>
          <p className="mt-[3px] text-meta text-ink-400">
            Each proposal shows the words it rests on. Confirming applies it and names you against it.
          </p>
        </header>

        {staged.length === 0 ? (
          <p className="px-[14px] py-[12px] text-cell text-ink-400">
            Nothing is waiting. Add a transcript above and its proposals will appear here.
          </p>
        ) : (
          <ul>
            {staged.map((fact) => <FactRow key={fact.id} fact={fact} />)}
          </ul>
        )}
      </section>

      {settled.length > 0 ? (
        <section className="rounded-panel border border-line-200 bg-surface">
          <header className="border-b border-line-100 px-[14px] py-[11px]">
            <h2 className="text-panel font-bold text-ink-900">Already reviewed</h2>
          </header>
          <ul>
            {settled.map((fact) => (
              <li
                key={fact.id}
                className="flex flex-wrap items-baseline gap-x-[8px] gap-y-[2px] border-b border-line-050 px-[14px] py-[9px] last:border-0"
              >
                <Badge
                  bg={fact.state === 'confirmed' ? '#E7F3ED' : '#F1F5F9'}
                  fg={fact.state === 'confirmed' ? '#0F7B4F' : '#475569'}
                >
                  {fact.state === 'confirmed' ? 'Confirmed' : 'Dismissed'}
                </Badge>
                <span className="min-w-0 flex-1 text-cell text-ink-700">{fact.claim}</span>
                <span className="text-meta whitespace-nowrap text-ink-400">
                  {fact.confirmedBy ?? '—'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function FactRow({ fact }: { fact: StagedFact }) {
  const router = useRouter();
  const { role, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [showDismiss, setShowDismiss] = useState(false);

  const mayReview = can(role, 'commit');
  const [bg, fg] = CONFIDENCE_BADGE[fact.confidence];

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
    <li className="border-b border-line-050 px-[14px] py-[11px] last:border-0">
      <div className="flex flex-wrap items-start gap-x-[10px] gap-y-[5px]">
        <span className="rounded-[4px] bg-info-bg px-[6px] py-[2px] text-[10px] font-bold text-info-fg">
          {FACT_KIND_LABELS[fact.kind] ?? fact.kind}
        </span>
        <p className="min-w-[240px] flex-1 text-body font-semibold text-ink-900">{fact.claim}</p>
        <Badge bg={bg} fg={fg}>{fact.confidence}</Badge>
      </div>

      <p className="mt-[5px] text-meta text-ink-400">
        {fact.meetingTitle}
        {fact.meetingSource ? ` · ${fact.meetingSource}` : ''}
        {fact.workstreamName ? ` · ${fact.workstreamName}` : ''}
        {fact.milestoneLabel ? ` › ${fact.milestoneLabel}` : ''}
      </p>

      {fact.quote ? (
        <blockquote className="mt-[8px] rounded-r-[4px] border-l-[3px] border-cyan-400 bg-[#F8FAFC] px-[11px] py-[7px] text-meta leading-[1.6] text-ink-600">
          “{fact.quote}”
        </blockquote>
      ) : (
        <p className="mt-[8px] text-meta text-status-conditions">
          No supporting quote was captured — check this against the recording before confirming.
        </p>
      )}

      {fact.proposedChange && Object.keys(fact.proposedChange).length > 0 ? (
        <dl className="mt-[8px] flex flex-wrap gap-x-[16px] gap-y-[3px]">
          {Object.entries(fact.proposedChange).map(([key, value]) => (
            <div key={key} className="flex items-baseline gap-[5px]">
              <dt className="text-[10px] font-bold tracking-[0.3px] text-ink-300 uppercase">
                {CHANGE_LABELS[key] ?? key}
              </dt>
              <dd className="text-meta font-semibold text-ink-700">{value}</dd>
            </div>
          ))}
        </dl>
      ) : null}

      {/* A transcript can never harden a date — say so where someone is about to act. */}
      {fact.proposedChange?.target_date ? (
        <p className="mt-[7px] text-meta text-ink-400">
          Confirming records this date as an <strong className="font-bold">estimate</strong>.
          Committing to it is a separate, deliberate step on the workstream page.
        </p>
      ) : null}

      <div className="mt-[10px] flex flex-wrap items-center gap-[8px]">
        {mayReview ? (
          <>
            <Button kind="primary" disabled={pending} onClick={() => run(() => confirmMeetingFact(fact.id))}>
              {pending ? 'Working…' : 'Confirm into the record'}
            </Button>
            {showDismiss ? (
              <>
                <input
                  type="text"
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Why this is being dismissed"
                  className="min-w-[220px] flex-1 rounded-[5px] border border-[#DCE3EA] px-[9px] py-[6px] text-cell text-ink-900 placeholder:text-ink-400"
                />
                <Button disabled={pending} onClick={() => run(() => dismissMeetingFact(fact.id, reason))}>
                  Dismiss
                </Button>
              </>
            ) : (
              <Button disabled={pending} onClick={() => setShowDismiss(true)}>Dismiss…</Button>
            )}
          </>
        ) : (
          <p className="text-meta text-ink-400">{denialReason(role, 'commit')}</p>
        )}
        {error ? (
          <p role="alert" className="text-meta font-semibold text-status-denied">{error}</p>
        ) : null}
      </div>
    </li>
  );
}
