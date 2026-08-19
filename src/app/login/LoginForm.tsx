'use client';

import { useActionState, useState } from 'react';
import { signIn, type LoginState } from './actions';
import { createClient } from '@/lib/supabase/browser';
import { Button } from '@/components/ui/Button';

export function LoginForm({
  next, azure, initialError,
}: { next: string; azure: boolean; initialError: string | null }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(
    signIn,
    { error: initialError },
  );
  const [ssoPending, setSsoPending] = useState(false);

  const signInWithAzure = async () => {
    setSsoPending(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'azure',
      options: {
        scopes: 'email openid profile',
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) setSsoPending(false);
  };

  return (
    <>
      <form action={formAction} className="mt-[14px] flex flex-col gap-[10px]">
        <input type="hidden" name="next" value={next} />

        <div>
          <label htmlFor="email" className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
            Work email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[8px] text-cell text-ink-900"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-kicker font-extrabold tracking-[0.5px] text-ink-300 uppercase">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="mt-[4px] w-full rounded-[5px] border border-[#DCE3EA] px-[9px] py-[8px] text-cell text-ink-900"
          />
        </div>

        {state.error ? (
          <p role="alert" className="rounded-chip border border-[#F3D3D3] bg-[#FDECEC] px-[10px] py-[7px] text-meta text-[#7F1D1D]">
            {state.error}
          </p>
        ) : null}

        <Button kind="primary" type="submit" disabled={pending} className="mt-[2px] justify-center">
          {pending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      {azure ? (
        <>
          <div className="my-[13px] flex items-center gap-[9px]">
            <span className="h-px flex-1 bg-line-200" />
            <span className="text-meta text-ink-400">or</span>
            <span className="h-px flex-1 bg-line-200" />
          </div>
          <Button onClick={signInWithAzure} disabled={ssoPending} className="w-full justify-center">
            {ssoPending ? 'Redirecting…' : 'Continue with Microsoft'}
          </Button>
        </>
      ) : null}
    </>
  );
}
