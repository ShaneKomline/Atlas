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
import type { Role } from '@/data/types';

/**
 * Role identifiers, matching the `app_role` enum in
 * `supabase/migrations/…_roles_and_profiles.sql`. The prototype's role list had
 * "Shane Decker" as an entry, but that is a person; the role is Director.
 */
export type RoleId =
  | 'director' | 'engineering' | 'rnd' | 'sales' | 'admin' | 'executive' | 'readonly';

export const DEFAULT_ROLE: RoleId = 'director';

/** The design's role ids, kept so the extracted dataset still resolves. */
export const LEGACY_ROLE_ALIASES: Record<string, RoleId> = {
  shane: 'director',
  eng: 'engineering',
  rnd: 'rnd',
  sales: 'sales',
  admin: 'admin',
  exec: 'executive',
  read: 'readonly',
};

export function normalizeRole(value: string | null | undefined): RoleId {
  if (!value) return 'readonly';
  if (value in GRANTS) return value as RoleId;
  return LEGACY_ROLE_ALIASES[value] ?? 'readonly';
}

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
  director: ['commit', 'writeStanding', 'confirmScreening', 'advanceGate'],
  engineering: ['commit', 'writeStanding', 'confirmScreening'],
  rnd: ['commit', 'confirmScreening', 'advanceGate'],
  sales: ['confirmScreening'],
  admin: ['commit', 'writeStanding', 'confirmScreening', 'advanceGate', 'administer'],
  executive: [],
  readonly: [],
};

/**
 * Display labels. `role_capability` in the database is the authority on what a
 * role may do; this is only how it is named on screen.
 */
export const ROLE_LABELS: Record<RoleId, { label: string; scope: string }> = {
  director: { label: 'Director, Stormwater Technology', scope: 'Full regulatory authority' },
  engineering: { label: 'Engineering Reviewer', scope: 'Technical approval authority' },
  rnd: { label: 'R&D / Laboratory', scope: 'Stage-gate owner view' },
  sales: { label: 'Sales / Business Development', scope: 'Commercial view' },
  admin: { label: 'Administrator', scope: 'Configuration & audit' },
  executive: { label: 'Executive Viewer', scope: 'Portfolio oversight' },
  readonly: { label: 'Read Only User', scope: 'View only' },
};

/** The capability grants, flattened — asserted against the database in tests. */
export function capabilityMatrix(): { role: RoleId; capability: Capability }[] {
  return (Object.entries(GRANTS) as [RoleId, Capability[]][])
    .flatMap(([role, caps]) => caps.map((capability) => ({ role, capability })));
}

export function can(role: RoleId, capability: Capability): boolean {
  return GRANTS[role]?.includes(capability) ?? false;
}

/** True for roles that must see no commit affordances at all (§4). */
export function isViewOnly(role: RoleId): boolean {
  return GRANTS[role]?.length === 0;
}

export function roleById(id: string): Role {
  const normalized = normalizeRole(id);
  const meta = ROLE_LABELS[normalized];
  return { id: normalized, label: meta.label, scope: meta.scope };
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
