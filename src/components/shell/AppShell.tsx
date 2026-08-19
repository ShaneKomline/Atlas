'use client';

/**
 * App shell — handoff §4.
 *
 *   ┌────────────┬──────────────────────────────────────────────┐
 *   │ sidebar    │ topbar (52px)                                │
 *   │ 232px      ├──────────────────────────────────────────────┤
 *   │ #0B2239    │ screen header + body (panels grid, scrolls)   │
 *   └────────────┴──────────────────────────────────────────────┘
 *   + right drawer · center modal · toast · guided-demo card
 */
import type { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { GuidedDemo } from './GuidedDemo';
import { DrawerHost } from '@/components/ui/Drawer';
import { ModalHost } from '@/components/ui/Modal';
import { ToastHost } from '@/components/ui/Toast';

export function AppShell({
  children, demo,
}: { children: ReactNode; demo: boolean }) {
  return (
    <>
      <a
        href="#screen"
        className="sr-only focus:not-sr-only focus:absolute focus:top-[8px] focus:left-[8px] focus:z-100 focus:rounded-[5px] focus:bg-navy-900 focus:px-[12px] focus:py-[7px] focus:text-cell focus:text-white"
      >
        Skip to content
      </a>

      <Sidebar />

      {/* Below 1280px the sidebar collapses out of the flow rather than crushing
          the content; wide tables scroll inside their own panel (§8). */}
      <div className="flex min-h-dvh flex-col pl-sidebar max-[1100px]:pl-0">
        <Topbar />
        {demo ? <DemoBanner /> : null}
        <main id="screen" className="flex-1">
          {children}
        </main>
      </div>

      <DrawerHost />
      <ModalHost />
      <ToastHost />
      <GuidedDemo />
    </>
  );
}

/**
 * Says plainly that this deployment has no database behind it. Without this, a
 * demo instance looks identical to the real one right up until someone relies on
 * a confirmation that was never saved.
 */
function DemoBanner() {
  return (
    <div
      role="status"
      className="flex flex-wrap items-baseline gap-x-[8px] gap-y-[2px] border-b border-[#F0D8AE] bg-[#FDF1DF] px-[22px] py-[7px]"
    >
      <span className="text-kicker font-extrabold tracking-[0.6px] text-[#B45309] uppercase">
        Demo mode
      </span>
      <span className="text-meta leading-[1.55] text-[#7A4A08]">
        Not connected to a database — showing the design dataset. Nothing you do here is saved,
        and the role selector is a preview of permissions rather than a sign-in.
      </span>
    </div>
  );
}

/** Screen body — the scrollable panels area under the header (§4). */
export function ScreenBody({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-[12px] px-[22px] py-[14px]">{children}</div>;
}
