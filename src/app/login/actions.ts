'use server';

import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export type LoginState = { error: string | null };

/**
 * Email + password sign-in.
 *
 * Auth errors are returned verbatim from Supabase rather than being reworded,
 * except that we never distinguish "no such account" from "wrong password" —
 * that difference tells an attacker which addresses are real.
 */
export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  if (!isSupabaseConfigured()) {
    return { error: 'This deployment is not connected to Supabase.' };
  }

  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const next = String(formData.get('next') ?? '/');

  if (!email || !password) return { error: 'Enter your email address and password.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    return { error: 'That email address and password combination was not recognised.' };
  }

  // Only ever redirect within the app — an attacker-supplied `next` must not
  // become an open redirect.
  redirect((next.startsWith('/') && !next.startsWith('//') ? next : '/') as Route);
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect('/login' as Route);
}
