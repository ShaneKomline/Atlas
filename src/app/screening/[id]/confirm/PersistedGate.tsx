'use client';

/**
 * The confirmation gate, backed by the database.
 *
 * Each confirmation is a write that the database stamps with the confirming
 * user, and "Analyze" is deliberately not pre-checked here: it calls the action
 * and lets invariant 2's own refusal surface, so what the user sees is the real
 * boundary rather than a second copy of the rule.
 */
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  analyzeScreening, confirmAllScreeningFields, confirmScreeningField,
} from '@/server/actions';
import type { Screening } from '@/server/screening-repo';
import { ROUTES } from '@/lib/routes';
import { Button } from '@/components/ui/Button';
import { ConfirmationGate, gateMessage, type GateRow } from '@/components/screens/ConfirmationGate';
import { useUi } from '@/components/ui/UiProvider';
import { can } from '@/lib/roles';

export function PersistedGate({ screening }: { screening: Screening }) {
  const router = useRouter();
  const { role, session, say } = useUi();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const mayConfirm = can(role, 'confirmScreening');
  const rows: GateRow[] = screening.fields.map((field) => ({
    key: field.id,
    field: field.field,
    value: field.value,
    source: field.source,
    confidence: field.confidence,
    confirmed: field.confirmed,
    confirmedBy: field.confirmedBy,
  }));

  const outstanding = rows.filter((r) => !r.confirmed).length;
  const analyzed = screening.status === 'analyzed' || screening.status === 'memo_issued';

  const run = (action: () => Promise<{ ok: boolean; message: string }>, onOk?: () => void) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        say(result.message);
        router.refresh();
        onOk?.();
      } else {
        setError(result.message);
      }
    });
  };

  return (
    <ConfirmationGate
      rows={rows}
      mayConfirm={mayConfirm && !analyzed}
      actorLabel={session.actor}
      busy={pending}
      onToggle={(row) => run(() => confirmScreeningField(screening.id, row.key))}
      onConfirmAll={() => run(() => confirmAllScreeningFields(screening.id))}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-[10px] border-t border-line-100 bg-surface-alt px-[14px] py-[11px]">
          <div className="min-w-0">
            <p
              className="text-meta"
              style={{ color: outstanding > 0 ? '#B45309' : '#64748B' }}
            >
              {analyzed ? 'This screening has been analyzed.' : gateMessage(rows)}
            </p>
            {error ? (
              <p role="alert" className="mt-[4px] text-meta font-semibold text-status-denied">
                {error}
              </p>
            ) : null}
          </div>

          <Button
            kind={outstanding > 0 ? 'danger' : 'primary'}
            disabled={pending || !mayConfirm}
            title={!mayConfirm ? 'Your role has view-only access to this action.' : undefined}
            onClick={() =>
              analyzed
                ? router.push(ROUTES.result(screening.id))
                : run(() => analyzeScreening(screening.id), () =>
                    router.push(ROUTES.result(screening.id)))
            }
          >
            {analyzed ? 'View the five conclusions' : pending ? 'Working…' : 'Analyze Project'}
          </Button>
        </div>
      }
    />
  );
}
