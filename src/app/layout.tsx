import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/shell/AppShell';
import { UiProvider } from '@/components/ui/UiProvider';

export const metadata: Metadata = {
  title: 'AquaShield Atlas — market access & design navigator',
  description:
    'The system of record for market access: where AquaShield products may be sold, who decides, what to work on next, and whether a specific project can be won.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <UiProvider>
          <AppShell>{children}</AppShell>
        </UiProvider>
      </body>
    </html>
  );
}
