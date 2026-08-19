/**
 * Drawer content builders — ports of the prototype's `notesDrawer`, `docDrawer`,
 * `regDrawer` and `watchDrawer` (handoff §4 "Drawer", §5.3, §8).
 *
 * The guardrail copy in these drawers is load-bearing, not decoration: it is
 * where the "AI drafts, humans commit" and "the agency page is the controlling
 * source" principles (§1) are stated to the person about to act.
 */
import { statusMeta } from '.';
import type { Drawer, Registry, StateRecordRow, WatcherDiff } from './types';

/** Topbar alerts (§4). */
export function notificationsDrawer(): Drawer {
  return {
    kicker: 'Alerts',
    title: '5 unread',
    meta: [],
    body: [
      {
        h: 'Vermont DEC — 29 Jul · WIN',
        p: 'Confirmed by Terry Purcell: Aqua-Swirl XCelerator added to Pre-Treatment Practices; Aqua-Filter listed under Stormwater Treatment Practices. Register updated; both letters filed.',
      },
      {
        h: 'TCEQ — this morning',
        p: 'Out-of-office auto-reply on the MC-21 confirmation request. Don Vandertulip has retired — redirect to Neri Valdez; record stays disputed.',
      },
      {
        h: 'Jensen — yesterday',
        p: 'Manufacturer-of-record letter with Chris Loding for signature (ODOT reinstatement). Awaiting signed return.',
      },
      {
        h: 'Oregon DOT — 24 Jul',
        p: 'July QPL published without the May 2026 submission. Chase task due 31 Jul.',
      },
      {
        h: 'Bellingham site — 22 Jul',
        p: 'Next Gen AP second field site: grab samples collected for TP/TSS concentrations. Herrera bi-weekly call Thursday.',
      },
    ],
    actions: [{ label: 'Mark all read', onClick: { toast: 'Alerts marked read (demo)' } }],
  };
}

/** One registry record — opened from a Registry Directory row (§5.3). */
export function registryDrawer(registry: Registry): Drawer {
  const [standing] = statusMeta(registry.kom);
  const links: [string, string][] = [
    ...registry.docs,
    [`Official page — ${registry.urlLabel}`, registry.url],
  ];

  return {
    kicker: 'Registry record',
    title: registry.name,
    meta: [
      { k: 'Official list', v: registry.list },
      { k: 'Jurisdiction', v: registry.juris },
      { k: 'Komline standing', v: standing },
      { k: 'Last checked', v: `${registry.checked} · watcher` },
    ],
    body: [
      { h: 'What this list governs', p: registry.governs },
      { h: 'Komline records', p: registry.komNote },
      {
        h: 'Also on this list — public check',
        p: `${registry.also}\nCompetitor presence is read from the same watcher pass; verify against the live page before quoting.`,
      },
      {
        h: 'Documents & official pages',
        p: 'The agency’s page is always the controlling source. Approval letters live in the document archive with their register records.',
        links,
      },
    ],
    actions: [
      {
        label: 'Mark verified today',
        kind: 'primary',
        onClick: { toast: `Verification recorded for ${registry.short} · audit event written (demo)` },
      },
      {
        label: 'Flag a change',
        onClick: { toast: 'Change flagged — staged for reviewer confirmation (demo)' },
      },
    ],
  };
}

/**
 * A staged watcher diff (§5.3, §8). A diff never changes an official status; the
 * guardrail block says so on the surface where someone could act on it.
 */
export function watcherDrawer(diff: WatcherDiff): Drawer {
  const actions: Drawer['actions'] = [
    {
      label: 'Stage to register',
      kind: 'primary',
      onClick: { toast: 'Diff staged · reviewer sign-off required before any status changes (demo)' },
    },
    { label: 'Dismiss diff', onClick: { toast: 'Diff dismissed with reason logged (demo)' } },
  ];
  if (diff.act) actions.splice(1, 0, { label: diff.act[0], onClick: diff.act[1] });

  return {
    kicker: 'Watcher diff — staged',
    title: diff.list,
    meta: [
      { k: 'Detected', v: `${diff.when} 2026 · scheduled pass` },
      { k: 'Method', v: 'Page fetch → list diff vs register' },
      { k: 'Authority', v: 'None — staging only' },
    ],
    body: [
      { h: 'What changed', p: diff.change },
      {
        h: 'Guardrail',
        p: 'A watcher diff never changes an official status. Staging writes a proposed change; a named reviewer confirms it against the controlling document before the register updates.',
        quote: true,
      },
      {
        h: 'Official page',
        p: 'Always verify on the agency’s own page:',
        links: [['Open the live list', diff.url]],
      },
    ],
    actions,
  };
}

/** A source document behind a Komline approval record on the map (§5.2). */
export function documentDrawer(row: StateRecordRow): Drawer {
  const [authority, product, designation, dates, standing, document, , nextAction] = row;
  const [standingLabel] = statusMeta(standing);

  return {
    kicker: 'Source document',
    title: document,
    meta: [
      { k: 'Authority', v: authority },
      { k: 'Product', v: product },
      { k: 'Designation', v: designation },
      { k: 'Dates', v: dates },
      { k: 'Status', v: standingLabel },
      { k: 'Location', v: 'Internal archive (this prototype shows a summary)' },
    ],
    body: [
      {
        h: 'What this record establishes',
        p: `${designation} for ${product} with ${authority}. Recorded in the controlled register with issue/expiry dates as shown.`,
      },
      {
        h: 'Register rule',
        p: 'Every record keeps its controlling document, effective date, last-verified date and internal owner. Superseded versions are retained, never deleted.',
      },
      { h: 'Next action', p: nextAction || 'None — maintain on the compliance calendar.' },
    ],
    actions: [
      {
        label: 'Mark verified today',
        kind: 'primary',
        onClick: { toast: 'Verification recorded · audit event written (demo)' },
      },
      { label: 'Flag for review', onClick: { toast: 'Routed to regulatory review queue (demo)' } },
    ],
  };
}
