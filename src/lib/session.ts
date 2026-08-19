import 'server-only';

import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { DEFAULT_ROLE, normalizeRole, type RoleId } from '@/lib/roles';

/**
 * Who is asking, and what they may do.
 *
 * In connected mode this is the authenticated user and the role on their
 * profile row — the same row the database's RLS policies read, so the UI and the
 * policies cannot disagree about what someone is allowed to do.
 *
 * In demo mode there is no user; the role is whatever the prototype's switcher
 * is set to, and `readOnly` is true because nothing can be written anyway.
 */
export type Session = {
  connected: boolean;
  userId: string | null;
  /** The name recorded in `confirmed_by` and `audit_event.actor`. */
  actor: string;
  email: string | null;
  role: RoleId;
  /** True in demo mode: the app is not connected to a database. */
  demo: boolean;
};

const DEMO_SESSION: Session = {
  connected: false,
  userId: null,
  actor: 'Demo user',
  email: null,
  role: DEFAULT_ROLE,
  demo: true,
};

/**
 * Deduplicated per request — several server components ask for the session while
 * rendering one page, and each call would otherwise revalidate the token.
 */
export const getSession = cache(async (): Promise<Session> => {
  if (!isSupabaseConfigured()) return DEMO_SESSION;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return DEMO_SESSION;

  const { data: profile } = await supabase
    .from('profile')
    .select('full_name, role')
    .eq('id', user.id)
    .single();

  return {
    connected: true,
    userId: user.id,
    // A profile is created by trigger on sign-up, so its absence means something
    // is wrong; fall back to the least-privilege role rather than guessing up.
    actor: profile?.full_name ?? user.email ?? 'unknown',
    email: user.email ?? null,
    role: normalizeRole(profile?.role),
    demo: false,
  };
});
