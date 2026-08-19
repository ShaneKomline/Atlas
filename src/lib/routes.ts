/**
 * Routes — handoff §8 ("deep-linkable routes recommended").
 *
 * The prototype was a single component switching on a `screen` state string.
 * This module is the bridge: it maps those screen ids (which the extracted
 * dataset still refers to, in resolved click intents) onto real URLs.
 */
import type { Route } from 'next';
import type { Intent } from '@/data/types';

/**
 * `typedRoutes` checks href literals against the route tree, which cannot see
 * paths assembled at runtime. Route construction is centralized in this module
 * so that escape hatch lives in exactly one place instead of at every call site.
 */
const route = (path: string) => path as Route;

/** The prototype's single demo screening — "Project P-2416" on the result screen. */
export const DEMO_SCREENING_ID = 'p-2416';

export type Pillar = 'all' | 'reg' | 'lab';

export const ROUTES = {
  command: route('/'),
  market: (state?: string) => route(state ? `/map/${state.toLowerCase()}` : '/map'),
  registries: (type?: string) => route(type && type !== 'all' ? `/registries?type=${type}` : '/registries'),
  opps: route('/opportunities'),
  initiative: (id: string) => route(`/initiative/${id}`),
  decisions: route('/decisions'),
  wizard: (step?: number) => route(step && step > 1 ? `/screening/new?step=${step}` : '/screening/new'),
  confirm: (id = DEMO_SCREENING_ID) => route(`/screening/${id}/confirm`),
  result: (id = DEMO_SCREENING_ID) => route(`/screening/${id}/result`),
  memo: (id = DEMO_SCREENING_ID) => route(`/screening/${id}/memo`),
  answers: route('/answers'),
  lab: (track?: string) =>
    route(track && track !== 'existing' ? `/lab?track=${track}` : '/lab'),
  workstream: (id: string) => route(`/lab/workstream/${id}`),
  prog: (id: string) => route(`/program/${id}`),
  products: route('/products'),
  meetings: route('/meetings'),
  data: route('/data'),
  reports: route('/reports'),
} as const;

/** Screen id → pillar, for the sidebar toggle (§4). Mirrors the prototype's `PILLARS`. */
export const SCREEN_PILLAR: Record<string, Pillar> = {
  market: 'reg', registries: 'reg', opps: 'reg', initiative: 'reg', decisions: 'reg',
  wizard: 'reg', result: 'reg', answers: 'reg',
  lab: 'lab', prog: 'lab', products: 'lab',
};

/** Resolve a prototype screen id (+ extras) to a URL. */
export function screenHref(screen: string, extra?: Record<string, unknown>): Route {
  switch (screen) {
    case 'command': return ROUTES.command;
    case 'market': return ROUTES.market(extra?.selState as string | undefined);
    case 'registries': return ROUTES.registries();
    case 'opps': return ROUTES.opps;
    case 'initiative': return ROUTES.initiative((extra?.ini as string) ?? 'odot');
    case 'decisions': return ROUTES.decisions;
    case 'wizard': return ROUTES.wizard(extra?.step as number | undefined);
    case 'result': return ROUTES.result();
    case 'memo': return ROUTES.memo();
    case 'answers': return ROUTES.answers;
    case 'lab': return ROUTES.lab(extra?.labTab as string | undefined);
    case 'prog': return ROUTES.prog((extra?.prog as string) ?? 'nextap');
    case 'products': return ROUTES.products;
    case 'meetings': return ROUTES.meetings;
    case 'data': return ROUTES.data;
    case 'reports': return ROUTES.reports;
    default: return ROUTES.command;
  }
}

/**
 * What a resolved design intent should actually do in the app.
 *
 * `link`     — navigate internally (the overwhelming majority: 60+ of 67 intents)
 * `external` — open the agency's / Power BI's own page in a new tab
 * `toast`    — a demo-only write; shows the confirmation toast (§8)
 * `toggle`   — a local UI toggle the prototype did via setState
 * `none`     — nothing actionable survived extraction
 */
export type Action =
  | { kind: 'link'; href: Route }
  | { kind: 'external'; href: string }
  | { kind: 'toast'; message: string }
  | { kind: 'toggle'; set: Record<string, unknown> }
  | { kind: 'none' };

export function resolveIntent(intent: Intent | null | undefined): Action {
  if (!intent) return { kind: 'none' };
  if ('nav' in intent) {
    const { nav, ...extra } = intent;
    return { kind: 'link', href: screenHref(nav, extra) };
  }
  if ('href' in intent) return { kind: 'external', href: intent.href };
  if ('toast' in intent) return { kind: 'toast', message: intent.toast };
  if ('set' in intent) return { kind: 'toggle', set: intent.set };
  return { kind: 'none' };
}
