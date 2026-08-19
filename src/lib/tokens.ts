/**
 * Design tokens — handoff §3.
 *
 * Mirrors `src/app/globals.css` for the places that need token values in JS
 * rather than CSS: the SVG map (fills, dot colors) and the extracted prototype
 * data, which carries literal hex values inline.
 */

export const STATUS_COLOR = {
  approved: '#0F7B4F',
  conditions: '#B45309',
  denied: '#B91C1C',
  pending: '#6D28D9',
  research: '#475569',
} as const;

/** Map choropleth — approval environment, i.e. *who decides* (§3). */
export const ENV_COLOR = {
  verif: '#21526E',
  list: '#6E9EBD',
  dotqpl: '#8B81B8',
  local: '#CBA96B',
  recip: '#74AC94',
  none: '#EBEFF3',
} as const;

export type EnvKey = keyof typeof ENV_COLOR;

/** Map dots — Komline standing (§3). */
export const STANDING_COLOR = {
  ok: '#0F7B4F',
  cond: '#B45309',
  risk: '#B91C1C',
  pend: '#6D28D9',
} as const;

export type StandingKey = keyof typeof STANDING_COLOR;

export const STANDING_LABEL: Record<StandingKey, string> = {
  ok: 'On the list',
  cond: 'Conditional',
  risk: 'Action needed',
  pend: 'In review / filing',
};

export const INK = {
  navy900: '#0B2239',
  navy800: '#0F2C47',
  navy700: '#16344F',
  navy600: '#1D446A',
  ink900: '#0F172A',
  ink700: '#1E293B',
  ink400: '#64748B',
  ink300: '#7C8B9C',
  line200: '#E2E8F0',
  white: '#FFFFFF',
  teal600: '#0E7490',
  cyan400: '#2FB3C4',
} as const;

/** Toast auto-dismiss, ms (§4). */
export const TOAST_MS = 3600;
