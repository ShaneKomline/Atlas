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

export function AppShell({ children }: { children: ReactNode }) {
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

/** Screen body — the scrollable panels area under the header (§4). */
export function ScreenBody({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-[12px] px-[22px] py-[14px]">{children}</div>;
}
