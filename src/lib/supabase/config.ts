/**
 * Whether this deployment is connected to Supabase.
 *
 * Atlas runs in two modes on purpose:
 *
 *  · **Connected** — Supabase env vars present. Sign-in is required, the role
 *    comes from the authenticated user's profile, reads come from the database
 *    and writes persist. This is the real product.
 *  · **Demo** — no env vars. The app serves the design's extracted dataset
 *    read-only, keeps the prototype's role switcher, and says so in a banner.
 *    Nothing is saved.
 *
 * The split exists so the app still runs for a reviewer with a fresh clone, and
 * so a misconfigured deployment fails loudly into demo mode rather than silently
 * appearing to save work.
 */

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';

export function isSupabaseConfigured(): boolean {
  return SUPABASE_URL.length > 0 && SUPABASE_ANON_KEY.length > 0;
}

/** Microsoft Entra sign-in, shown only when the provider is enabled (see README). */
export function isAzureSsoEnabled(): boolean {
  return process.env.NEXT_PUBLIC_SUPABASE_AZURE_SSO === 'true';
}
