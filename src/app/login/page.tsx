import { redirect } from 'next/navigation';
import { isAzureSsoEnabled, isSupabaseConfigured } from '@/lib/supabase/config';
import { LoginForm } from './LoginForm';

export const metadata = { title: 'Sign in — AquaShield Atlas' };

export default async function LoginPage({
  searchParams,
}: { searchParams: Promise<{ next?: string; error?: string }> }) {
  // With no Supabase project there is nothing to sign in to; the app runs in
  // demo mode instead of showing a form that cannot work.
  if (!isSupabaseConfigured()) redirect('/');

  const { next, error } = await searchParams;

  return (
    <main className="grid min-h-dvh place-items-center bg-navy-900 px-[20px] py-[40px]">
      <div className="w-full max-w-[380px]">
        <div className="mb-[20px] text-center">
          <h1 className="text-[19px] font-extrabold text-white">
            AquaShield <span className="text-cyan-400">Atlas</span>
          </h1>
          <p className="mt-[5px] text-[9px] font-bold tracking-[0.7px] text-[#5E7A93] uppercase">
            Market access &amp; design navigator
          </p>
        </div>

        <div className="rounded-card border border-navy-600 bg-surface p-[20px]">
          <h2 className="text-panel font-bold text-ink-900">Sign in</h2>
          <p className="mt-[4px] text-meta leading-[1.55] text-ink-400">
            Atlas records who confirms every official status, so actions are attributed to you
            by name.
          </p>

          <LoginForm next={next ?? '/'} azure={isAzureSsoEnabled()} initialError={error ?? null} />
        </div>

        <p className="mt-[14px] text-center text-meta leading-[1.6] text-[#6E869B]">
          New accounts start with view-only access until an administrator grants a role.
        </p>
      </div>
    </main>
  );
}
