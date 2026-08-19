import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from './config';

/**
 * Supabase client for server components, route handlers and server actions.
 *
 * Always the *anon* key, never the service role: every query runs as the
 * signed-in user so Row Level Security is what decides what they can see and
 * change. A server that queried with the service role would bypass all of it and
 * quietly make the policies decorative.
 */
export async function createClient() {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured; call isSupabaseConfigured() first.');
  }

  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a server component, where cookies are read-only. The
          // middleware refreshes the session instead, so this is safe to ignore.
        }
      },
    },
  });
}
