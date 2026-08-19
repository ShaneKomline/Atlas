/**
 * Roles and permissions — handoff §4 (role switcher) and §6 (invariants).
 *
 * The role switcher is not decorative. §4: "Read Only and Executive must not see
 * commit actions." §6 invariant 1: `approval_record.standing` may only be written
 * by a request carrying a `confirmed_by` user with a Regulatory/Admin role.
 *
 * `can()` is the single gate the UI and the server-side writes both consult, so
 * a hidden button and a rejected write cannot drift apart.
 */
import { ROLES } from '@/data';
import type { Role } from '@/data/types';

export type RoleId = 'shane' | 'sales' | 'eng' | 'rnd' | 'exec' | 'admin' | 'read';

export const DEFAULT_ROLE: RoleId = 'shane';

export type Capability =
  /** Commit any staged value into the record (watcher diffs, meeting facts). */
  | 'commit'
  /** Move an official approval status — the narrowest gate (§6 invariant 1). */
  | 'writeStanding'
  /** Confirm extracted screening fields so analysis may run (§6 invariant 2). */
  | 'confirmScreening'
  /** Advance an R&D stage gate. */
  | 'advanceGate'
  /** Change configuration, roles and connectors. */
  | 'administer';

/**
 * Capability grants per role. Executive Viewer and Read Only hold none — they
 * see the record but never a commit action.
 */
const GRANTS: Record<RoleId, Capability[]> = {
  shane: ['commit', 'writeStanding', 'confirmScreening', 'advanceGate'],
  eng: ['commit', 'writeStanding', 'confirmScreening'],
  rnd: ['commit', 'confirmScreening', 'advanceGate'],
  sales: ['confirmScreening'],
  admin: ['commit', 'writeStanding', 'confirmScreening', 'advanceGate', 'administer'],
  exec: [],
  read: [],
};

export function can(role: RoleId, capability: Capability): boolean {
  return GRANTS[role]?.includes(capability) ?? false;
}

/** True for roles that must see no commit affordances at all (§4). */
export function isViewOnly(role: RoleId): boolean {
  return GRANTS[role]?.length === 0;
}

export function roleById(id: string): Role {
  return ROLES.find((r) => r.id === id) ?? (ROLES[0] as Role);
}

/** Avatar initials for the topbar (§4) — first letters of the role's label. */
export function roleInitials(id: string): string {
  return roleById(id)
    .label.split(' ')
    .map((w) => w[0] ?? '')
    .slice(0, 2)
    .join('');
}

/**
 * Why an action is unavailable, for the disabled affordance's tooltip. Hiding a
 * control with no explanation reads as a bug; the handoff wants the guardrail
 * legible.
 */
export function denialReason(role: RoleId, capability: Capability): string | null {
  if (can(role, capability)) return null;
  const label = roleById(role).label;
  if (capability === 'writeStanding') {
    return `${label} cannot move an official status — this requires a Regulatory reviewer or Administrator.`;
  }
  if (isViewOnly(role)) return `${label} is a view-only role.`;
  return `${label} does not hold this permission.`;
}
