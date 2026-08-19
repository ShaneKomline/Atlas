/**
 * The audit trail — handoff §6 invariant 4, "Everything is versioned and
 * attributed" (§1).
 *
 * Written by database triggers rather than by any particular screen, so this
 * accrues from every path that touches a record.
 */
import type { AuditEntry } from '@/server/audit-repo';

const SOURCE_LABEL: Record<string, string> = {
  ui: 'a person',
  watcher: 'the registry watcher',
  ai_extraction: 'AI extraction',
  api: 'an API client',
};

export function AuditTrail({
  title, entries, empty = 'Nothing recorded yet.',
}: { title: string; entries: AuditEntry[]; empty?: string }) {
  return (
    <section className="rounded-panel border border-line-200 bg-surface">
      <header className="border-b border-line-100 px-[14px] py-[11px]">
        <h2 className="text-panel font-bold text-ink-900">{title}</h2>
        <p className="mt-[3px] text-meta text-ink-400">
          Written automatically on every change, with the value before and after and who made it.
        </p>
      </header>

      {entries.length === 0 ? (
        <p className="px-[14px] py-[12px] text-cell text-ink-400">{empty}</p>
      ) : (
        <ol>
          {entries.map((entry) => (
            <li
              key={entry.id}
              className="flex flex-wrap items-baseline gap-x-[8px] gap-y-[2px] border-b border-line-050 px-[14px] py-[9px] last:border-0"
            >
              <span className="text-cell font-semibold text-ink-900">
                {entry.reason ?? entry.entityType.replace(/_/g, ' ')}
              </span>
              {entry.summary ? (
                <span className="text-meta text-ink-600">{entry.summary}</span>
              ) : (
                <span className="text-meta text-ink-400">{entry.action}</span>
              )}
              <span className="ml-auto text-meta whitespace-nowrap text-ink-400">
                {entry.actor}
                <span className="text-ink-300">
                  {' '}· via {SOURCE_LABEL[entry.source] ?? entry.source} ·{' '}
                  {new Date(entry.occurredAt).toLocaleString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                    hour: '2-digit', minute: '2-digit',
                  })}
                </span>
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
