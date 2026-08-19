'use client';

/**
 * Screen header — handoff §4.
 *
 * Title 20px/800 · subtitle 12.5px · optional notice strip (a colored label plus
 * text — this is where each screen's guardrail is stated) · right-aligned actions.
 */
import Link from 'next/link';
import type { ScreenHead } from '@/data/types';
import { screenHref } from '@/lib/routes';
import { can, denialReason, type Capability } from '@/lib/roles';
import { IntentButton } from '@/components/ui/Button';
import { useUi } from '@/components/ui/UiProvider';

/**
 * Header actions that commit something. §4: Read Only and Executive must not see
 * commit actions, so these are gated rather than rendered inert.
 */
const COMMIT_ACTIONS: Record<string, Capability> = {
  'Edit official status': 'writeStanding',
  'Advance stage': 'advanceGate',
  'Save Decision': 'commit',
  'New Project Decision': 'confirmScreening',
};

export function ScreenHeader({ head }: { head: ScreenHead }) {
  const { role } = useUi();

  return (
    <div className="border-b border-line-100 bg-surface px-[22px] pt-[14px] pb-[13px]">
      {head.back ? (
        <Link
          href={screenHref(head.back[1])}
          className="mb-[7px] inline-block text-meta font-semibold text-teal-600 hover:text-teal-700"
        >
          ← {head.back[0]}
        </Link>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-x-[16px] gap-y-[10px]">
        <div className="min-w-0 max-w-[720px] flex-1">
          <h1 className="text-title leading-tight font-extrabold tracking-[-0.3px] text-ink-900">
            {head.title}
          </h1>
          <p className="mt-[5px] text-body leading-[1.55] text-ink-400">{head.sub}</p>
        </div>

        {head.actions && head.actions.length > 0 ? (
          <div className="flex shrink-0 flex-wrap gap-[8px]">
            {head.actions.map((action, i) => {
              const capability = COMMIT_ACTIONS[action.label];
              const blocked = capability ? !can(role, capability) : false;
              if (blocked && capability !== 'confirmScreening') return null;
              return (
                <IntentButton
                  key={`${action.label}-${i}`}
                  intent={action.onClick}
                  kind={action.kind ?? 'default'}
                  label={action.label}
                  disabled={blocked}
                  title={capability ? (denialReason(role, capability) ?? undefined) : undefined}
                />
              );
            })}
          </div>
        ) : null}
      </div>

      {head.notice ? (
        <div
          className="mt-[12px] flex flex-wrap items-baseline gap-x-[8px] gap-y-[3px] rounded-chip border px-[11px] py-[8px]"
          style={{
            backgroundColor: head.nBg ?? '#FFF9EC',
            borderColor: head.nBd ?? '#F0D8AE',
            color: head.nFg ?? '#7A4A08',
          }}
        >
          <span className="text-kicker font-extrabold tracking-[0.6px] uppercase">
            {head.nLabel ?? 'Note'}
          </span>
          <span className="min-w-0 flex-1 text-meta leading-[1.55]">{head.notice}</span>
        </div>
      ) : null}
    </div>
  );
}
