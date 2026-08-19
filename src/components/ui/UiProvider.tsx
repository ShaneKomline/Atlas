'use client';

/**
 * Shared shell state: role, pillar toggle, toast, drawer, modal and the guided
 * demo (§4). The prototype held all of this in one component's `state`; here it
 * is a context so server-rendered screens can drop client affordances into it.
 */
import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { DEMO_STEPS } from '@/data';
import type { Drawer, Modal } from '@/data/types';
import type { RoleId } from '@/lib/roles';
import { screenHref, type Pillar } from '@/lib/routes';
import { TOAST_MS } from '@/lib/tokens';

/** Who the shell is rendering for — see `src/lib/session.ts`. */
export type SessionInfo = {
  role: RoleId;
  actor: string;
  email: string | null;
  demo: boolean;
};

type UiState = {
  session: SessionInfo;
  role: RoleId;
  /** Demo mode only. In connected mode the role is the signed-in user's. */
  setRole: (role: RoleId) => void;
  pillar: Pillar;
  setPillar: (pillar: Pillar) => void;

  toast: string | null;
  /** Show a transient confirmation. Every demo-only write ends in "(demo)" (§8). */
  say: (message: string) => void;

  drawer: Drawer | null;
  openDrawer: (drawer: Drawer) => void;
  closeDrawer: () => void;

  modal: Modal | null;
  openModal: (modal: Modal) => void;
  closeModal: () => void;

  /** Guided demo cursor: -1 when the tour is not running. */
  demo: number;
  startDemo: () => void;
  goDemo: (index: number) => void;
  endDemo: () => void;
};

const UiContext = createContext<UiState | null>(null);

export function UiProvider({
  children, session,
}: { children: ReactNode; session: SessionInfo }) {
  const router = useRouter();
  // In connected mode the role comes from the authenticated user's profile and
  // cannot be changed from the client; the switcher only exists in demo mode.
  const [role, setRoleState] = useState<RoleId>(session.role);
  const [pillar, setPillar] = useState<Pillar>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [demo, setDemo] = useState(-1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const say = useCallback((message: string) => {
    setToast(message);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const setRole = useCallback((next: RoleId) => {
    if (!session.demo) return;   // identity is not client-switchable when signed in
    setRoleState(next);
    setDrawer(null);
    setModal(null);
  }, [session.demo]);

  const closeDrawer = useCallback(() => setDrawer(null), []);
  const closeModal = useCallback(() => setModal(null), []);

  /**
   * Each tour step drives the real UI — it sets the screen and pillar (and for
   * two steps a sub-state), rather than playing a slideshow (§4).
   */
  const goDemo = useCallback((index: number) => {
    if (index < 0 || index >= DEMO_STEPS.length) {
      setDemo(-1);
      setDrawer(null);
      setModal(null);
      if (index >= DEMO_STEPS.length) say('Demo finished — every screen stays live for questions.');
      return;
    }
    const step = DEMO_STEPS[index];
    if (!step) return;
    const [screen, stepPillar] = step;
    setDemo(index);
    setPillar(stepPillar as Pillar);
    setDrawer(null);
    setModal(null);

    // Two steps target a sub-state rather than a bare screen.
    if (screen === 'wizard4') router.push(screenHref('wizard', { step: 4 }));
    else if (screen === 'memo') router.push(screenHref('memo'));
    else if (screen === 'labnew') router.push(screenHref('lab', { labTab: 'newdev' }));
    else if (screen === 'lab') router.push(screenHref('lab', { labTab: 'existing' }));
    else if (screen === 'prog') router.push(screenHref('prog', { prog: 'nextap' }));
    else if (screen === 'market') router.push(screenHref('market', { selState: 'TX' }));
    else router.push(screenHref(screen));
  }, [router, say]);

  const value = useMemo<UiState>(() => ({
    session, role, setRole, pillar, setPillar,
    toast, say,
    drawer, openDrawer: setDrawer, closeDrawer,
    modal, openModal: setModal, closeModal,
    demo, startDemo: () => goDemo(0), goDemo, endDemo: () => goDemo(-1),
  }), [session, role, setRole, pillar, toast, say, drawer, closeDrawer, modal, closeModal, demo, goDemo]);

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi(): UiState {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error('useUi must be used inside <UiProvider>');
  return ctx;
}
