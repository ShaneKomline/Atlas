'use client';

/**
 * The register's write actions.
 *
 * "Mark verified today" is a confirmation of an official standing — the
 * narrowest gate in the system (§6 invariant 1). The button is hidden for roles
 * that cannot hold it, and the database refuses the write regardless, so the two
 * layers agree and neither is load-bearing on its own.
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { confirmRegistryStanding, reviewWatcherDiff } from '@/server/actions';
import { can, denialReason } from '@/lib/roles';
import { Button } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

export function VerifyRegistryButton({
  registryId, standing, shortName,
}: { registryId: string; standing: string; shortName: string }) {
  const router = useRouter();
  const { role, session, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const allowed = can(role, 'writeStanding');
  if (!allowed) {
    return (
      <p className="text-meta text-ink-400">
        {denialReason(role, 'writeStanding')}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-[6px]">
      <Button
        kind="primary"
        disabled={pending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await confirmRegistryStanding({
              registryId,
              standing,
              reason: `Verified against the agency page by ${session.actor}`,
            });
            if (result.ok) {
              say(`${result.message} · ${shortName}`);
              router.refresh();
            } else {
              setError(result.message);
            }
          });
        }}
      >
        {pending ? 'Recording…' : 'Mark verified today'}
      </Button>
      {error ? (
        <p role="alert" className="text-meta font-semibold text-status-denied">{error}</p>
      ) : null}
    </div>
  );
}

export function ReviewDiffButtons({ diffId }: { diffId: string }) {
  const router = useRouter();
  const { role, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!can(role, 'commit')) {
    return <p className="text-meta text-ink-400">{denialReason(role, 'commit')}</p>;
  }

  const run = (decision: 'applied' | 'dismissed') => {
    setError(null);
    startTransition(async () => {
      const result = await reviewWatcherDiff({ diffId, decision, reason });
      if (result.ok) {
        say(result.message);
        router.refresh();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <div className="flex flex-col gap-[8px]">
      <label className="block">
        <span className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
          Reason (required to dismiss)
        </span>
        <input
          type="text"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Why this diff is being staged or dismissed"
          className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[7px] text-cell text-ink-900 placeholder:text-ink-400"
        />
      </label>
      <div className="flex flex-wrap gap-[8px]">
        <Button kind="primary" disabled={pending} onClick={() => run('applied')}>
          Stage to register
        </Button>
        <Button disabled={pending} onClick={() => run('dismissed')}>
          Dismiss diff
        </Button>
      </div>
      {error ? (
        <p role="alert" className="text-meta font-semibold text-status-denied">{error}</p>
      ) : null}
    </div>
  );
}
