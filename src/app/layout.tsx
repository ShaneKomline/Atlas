import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/shell/AppShell';
import { UiProvider } from '@/components/ui/UiProvider';
import { getSession } from '@/lib/session';

export const metadata: Metadata = {
  title: 'AquaShield Atlas — market access & design navigator',
  description:
    'The system of record for market access: where AquaShield products may be sold, who decides, what to work on next, and whether a specific project can be won.',
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  return (
    <html lang="en">
      <body className="antialiased">
        <UiProvider
          session={{
            role: session.role,
            actor: session.actor,
            email: session.email,
            demo: session.demo,
          }}
        >
          <AppShell demo={session.demo}>{children}</AppShell>
        </UiProvider>
      </body>
    </html>
  );
}
