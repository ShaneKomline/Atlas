'use client';

/**
 * Topbar — 52px, white, 1px #EDF1F5 (handoff §4).
 *
 * Search affordance · DEMO DATA chip · guided demo · alerts count (opens the
 * notifications drawer) · role switcher. The role switcher drives permissions,
 * so switching it says so out loud via the toast.
 */
import { ROLES } from '@/data';
import { notificationsDrawer } from '@/data/drawers';
import { isViewOnly, roleById, roleInitials, type RoleId } from '@/lib/roles';
import { useUi } from '@/components/ui/UiProvider';

const ALERT_COUNT = 5;

export function Topbar() {
  const { role, setRole, say, openDrawer, startDemo, demo } = useUi();
  const current = roleById(role);

  return (
    <header className="sticky top-0 z-20 flex h-topbar shrink-0 items-center gap-[10px] border-b border-line-100 bg-surface px-[16px]">
      <label className="flex min-w-0 flex-1 items-center gap-[7px]" aria-label="Search Atlas">
        <span aria-hidden className="text-[13px] text-ink-400">⌕</span>
        <input
          type="search"
          placeholder="Search registries, states, products, projects…"
          className="min-w-0 flex-1 bg-transparent text-cell text-ink-700 placeholder:text-ink-400 focus:outline-none"
          onKeyDown={(event) => {
            if (event.key === 'Enter') say('Search is not wired in this build (demo)');
          }}
        />
      </label>

      <span className="shrink-0 rounded-[4px] border border-[#F0D8AE] bg-[#FDF1DF] px-[7px] py-[3px] text-[10px] font-bold tracking-[0.5px] text-status-conditions uppercase">
        Demo data
      </span>

      <button
        type="button"
        onClick={startDemo}
        aria-pressed={demo >= 0}
        className="shrink-0 rounded-[5px] border border-[#D8E0E8] px-[9px] py-[5px] text-meta font-semibold text-ink-900 transition-colors duration-200 hover:border-teal-600 hover:text-teal-600"
      >
        ▶ Guided demo
      </button>

      <button
        type="button"
        onClick={() => openDrawer(notificationsDrawer())}
        className="shrink-0 rounded-[5px] px-[8px] py-[5px] text-meta font-semibold text-ink-600 transition-colors duration-200 hover:bg-surface-hover"
      >
        Alerts{' '}
        <span className="font-bold text-[#C2410C]">{ALERT_COUNT}</span>
      </button>

      <div className="flex shrink-0 items-center gap-[8px] border-l border-line-100 pl-[12px]">
        <span
          aria-hidden
          className="grid size-[26px] place-items-center rounded-full bg-navy-900 text-[10px] font-bold text-white"
        >
          {roleInitials(role)}
        </span>
        <div className="min-w-0">
          <label className="sr-only" htmlFor="role-switcher">Signed in as</label>
          <select
            id="role-switcher"
            value={role}
            onChange={(event) => {
              const next = event.target.value as RoleId;
              setRole(next);
              const label = roleById(next).label;
              say(
                isViewOnly(next)
                  ? `Signed in as ${label} — view only, commit actions hidden (demo)`
                  : `Signed in as ${label} — permissions updated (demo)`,
              );
            }}
            className="max-w-[190px] cursor-pointer truncate bg-transparent text-cell font-semibold text-ink-900 focus:outline-none"
          >
            {ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
          <p className="text-[10px] text-ink-400">{current.scope}</p>
        </div>
      </div>
    </header>
  );
}
