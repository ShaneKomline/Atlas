'use client';

/**
 * The confirmation gate — handoff §5.6 step 4.
 *
 * "Every extracted value as a row (field · value · source · confidence · confirm
 * control). Analysis is disabled until all rows are confirmed."
 *
 * This is the most important control in the product, so there is exactly one
 * implementation of it. Both callers — the in-memory demo wizard and the
 * database-backed confirm page — render this and supply their own handlers.
 */
import type { ReactNode } from 'react';
import { CONFIDENCE_BADGE, type Confidence } from '@/lib/screening/fields';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';

export type GateRow = {
  key: string;
  field: string;
  value: string;
  source: string;
  confidence: Confidence;
  confirmed: boolean;
  confirmedBy?: string | null;
};

export function ConfirmationGate({
  rows, note, mayConfirm, actorLabel, busy, onToggle, onConfirmAll, footer,
}: {
  rows: GateRow[];
  note?: string | null;
  mayConfirm: boolean;
  actorLabel: string;
  busy?: boolean;
  onToggle: (row: GateRow) => void;
  onConfirmAll: () => void;
  footer?: ReactNode;
}) {
  const pending = rows.filter((row) => !row.confirmed).length;

  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="flex flex-wrap items-start justify-between gap-[10px] border-b border-line-100 px-[14px] py-[11px]">
        <div className="min-w-0 max-w-[680px]">
          <h2 className="text-panel font-bold text-ink-900">
            Confirm extracted values — AI has no approval authority
          </h2>
          <p className="mt-[4px] text-meta leading-[1.6] text-ink-400">
            Every value below is a draft with its named source and a confidence level. Analysis is
            blocked until a person confirms each one; confirming records you, {actorLabel}, as the
            confirming user.
          </p>
        </div>
        {rows.length > 0 && mayConfirm && pending > 0 ? (
          <Button onClick={onConfirmAll} disabled={busy}>
            {busy ? 'Saving…' : 'Confirm all'}
          </Button>
        ) : null}
      </header>

      {note ? (
        <p className="border-b border-line-100 bg-[#FFF9EC] px-[14px] py-[8px] text-meta text-[#7A4A08]">
          {note}
        </p>
      ) : null}

      {rows.length === 0 ? (
        <p className="px-[14px] py-[13px] text-cell text-ink-400">
          Nothing has been extracted yet. Drop a document, paste a project link, or import from
          ConstructConnect — or enter the intake by hand.
        </p>
      ) : (
        <div className="table-scroll">
          <table className="w-full border-collapse text-cell">
            <thead>
              <tr>
                {['Field', 'Extracted value', 'Source', 'Confidence', 'Confirmation'].map((label) => (
                  <th
                    key={label}
                    scope="col"
                    className="border-b border-line-200 px-[14px] py-[7px] text-left text-thead font-bold tracking-[0.4px] whitespace-nowrap text-ink-300 uppercase"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const [bg, fg] = CONFIDENCE_BADGE[row.confidence];
                return (
                  <tr key={row.key}>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top font-semibold text-ink-900">
                      {row.field}
                    </td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">{row.value}</td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top text-meta text-ink-400">
                      {row.source}
                    </td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                      <Badge bg={bg} fg={fg}>{row.confidence}</Badge>
                    </td>
                    <td className="border-b border-line-050 px-[14px] py-[8px] align-top">
                      <button
                        type="button"
                        onClick={() => onToggle(row)}
                        disabled={!mayConfirm || busy || row.confirmed}
                        aria-pressed={row.confirmed}
                        title={
                          row.confirmed
                            ? `Confirmed${row.confirmedBy ? ` by ${row.confirmedBy}` : ''}`
                            : mayConfirm
                              ? undefined
                              : 'Your role cannot confirm intake values.'
                        }
                        className="rounded-[5px] border px-[9px] py-[4px] text-meta font-bold whitespace-nowrap disabled:cursor-not-allowed"
                        style={{
                          borderColor: row.confirmed ? '#CDE6DA' : '#0E7490',
                          backgroundColor: row.confirmed ? '#F4FAF7' : '#FFFFFF',
                          color: row.confirmed ? '#0F7B4F' : '#0E7490',
                          opacity: !mayConfirm && !row.confirmed ? 0.45 : 1,
                        }}
                      >
                        {row.confirmed ? '✓ Confirmed' : 'Confirm'}
                      </button>
                      {row.confirmed && row.confirmedBy ? (
                        <span className="mt-[3px] block text-[10px] text-ink-400">{row.confirmedBy}</span>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {footer}
    </section>
  );
}

/** The gate's status line — the count is the whole point (§5.6). */
export function gateMessage(rows: GateRow[]): string {
  if (rows.length === 0) {
    return 'Drop a document above to let AI draft the intake — or skip and analyze the form as entered.';
  }
  const pending = rows.filter((r) => !r.confirmed).length;
  return pending === 0
    ? `All ${rows.length} extracted values confirmed. Ready to analyze.`
    : `${pending} value(s) still need human confirmation before analysis.`;
}
