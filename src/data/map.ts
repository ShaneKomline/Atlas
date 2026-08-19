/**
 * Jurisdiction posture for the map — handoff §7.
 *
 * §7 closes with: "In production, drive ENV / STANDING from the API rather than
 * the module's inline constants." This module is that seam. The values below are
 * the design's demo dataset, lifted from `us-map.js`; `jurisdictionPosture()` is
 * the single accessor the map calls, so swapping in a real query touches one
 * function rather than the component.
 *
 * ENV maps to `jurisdiction.approval_env` (§6) — *who decides*. STANDING is the
 * derived worst-case Komline standing across that state's records, plus a record
 * count — never a statewide approval verdict (§1, first principle).
 */
import type { EnvKey, StandingKey } from '@/lib/tokens';

/** Approval environment per state — which kind of authority governs. */
export const ENV: Record<string, EnvKey> = {
  "WA": 'verif',
  "NJ": 'verif',
  "CA": 'list',
  "VA": 'list',
  "MN": 'list',
  "RI": 'list',
  "WI": 'list',
  "FL": 'list',
  "VT": 'list',
  "MD": 'list',
  "NC": 'list',
  "GA": 'list',
  "ME": 'list',
  "NH": 'list',
  "DE": 'list',
  "MA": 'list',
  "NY": 'list',
  "OH": 'dotqpl',
  "CT": 'dotqpl',
  "OR": 'dotqpl',
  "TX": 'local',
  "TN": 'local',
  "IN": 'local',
  "KY": 'local',
  "MO": 'local',
  "MI": 'local',
  "AR": 'local',
  "HI": 'local',
  "PA": 'local',
  "CO": 'local',
  "IL": 'local',
  "AZ": 'local',
  "DC": 'recip',
  "AK": 'recip'
};

/**
 * Komline standing per state as `[worstStanding, recordCount]`. The worst status
 * governs the dot, so a state with one disputed record does not read as green.
 */
export const STANDING: Record<string, [StandingKey, number]> = {
  "NJ": [
    'ok',
    5
  ],
  "VA": [
    'ok',
    5
  ],
  "CA": [
    'ok',
    2
  ],
  "MN": [
    'ok',
    1
  ],
  "IN": [
    'ok',
    2
  ],
  "KY": [
    'ok',
    1
  ],
  "MO": [
    'ok',
    2
  ],
  "RI": [
    'ok',
    1
  ],
  "CT": [
    'ok',
    1
  ],
  "AR": [
    'ok',
    1
  ],
  "GA": [
    'ok',
    1
  ],
  "TN": [
    'ok',
    3
  ],
  "WA": [
    'cond',
    3
  ],
  "MD": [
    'cond',
    2
  ],
  "MI": [
    'cond',
    2
  ],
  "TX": [
    'risk',
    3
  ],
  "OH": [
    'risk',
    2
  ],
  "WI": [
    'risk',
    1
  ],
  "FL": [
    'risk',
    2
  ],
  "NC": [
    'risk',
    1
  ],
  "NY": [
    'pend',
    3
  ],
  "OR": [
    'pend',
    2
  ],
  "VT": [
    'ok',
    2
  ],
  "MA": [
    'pend',
    1
  ],
  "DC": [
    'pend',
    1
  ],
  "PA": [
    'pend',
    1
  ],
  "HI": [
    'pend',
    1
  ],
  "CO": [
    'pend',
    1
  ],
  "NH": [
    'pend',
    1
  ],
  "SC": [
    'pend',
    1
  ]
};

export const STATE_NAMES: Record<string, string> = {
  "AL": "Alabama",
  "AK": "Alaska",
  "AZ": "Arizona",
  "AR": "Arkansas",
  "CA": "California",
  "CO": "Colorado",
  "CT": "Connecticut",
  "DE": "Delaware",
  "DC": "District of Columbia",
  "FL": "Florida",
  "GA": "Georgia",
  "HI": "Hawaii",
  "ID": "Idaho",
  "IL": "Illinois",
  "IN": "Indiana",
  "IA": "Iowa",
  "KS": "Kansas",
  "KY": "Kentucky",
  "LA": "Louisiana",
  "ME": "Maine",
  "MD": "Maryland",
  "MA": "Massachusetts",
  "MI": "Michigan",
  "MN": "Minnesota",
  "MS": "Mississippi",
  "MO": "Missouri",
  "MT": "Montana",
  "NE": "Nebraska",
  "NV": "Nevada",
  "NH": "New Hampshire",
  "NJ": "New Jersey",
  "NM": "New Mexico",
  "NY": "New York",
  "NC": "North Carolina",
  "ND": "North Dakota",
  "OH": "Ohio",
  "OK": "Oklahoma",
  "OR": "Oregon",
  "PA": "Pennsylvania",
  "RI": "Rhode Island",
  "SC": "South Carolina",
  "SD": "South Dakota",
  "TN": "Tennessee",
  "TX": "Texas",
  "UT": "Utah",
  "VT": "Vermont",
  "VA": "Virginia",
  "WA": "Washington",
  "WV": "West Virginia",
  "WI": "Wisconsin",
  "WY": "Wyoming"
};

/** TopoJSON feature id (FIPS) → 2-letter code. */
export const FIPS_TO_CODE: Record<string, string> = {
  "01": "AL",
  "02": "AK",
  "04": "AZ",
  "05": "AR",
  "06": "CA",
  "08": "CO",
  "09": "CT",
  "10": "DE",
  "11": "DC",
  "12": "FL",
  "13": "GA",
  "15": "HI",
  "16": "ID",
  "17": "IL",
  "18": "IN",
  "19": "IA",
  "20": "KS",
  "21": "KY",
  "22": "LA",
  "23": "ME",
  "24": "MD",
  "25": "MA",
  "26": "MI",
  "27": "MN",
  "28": "MS",
  "29": "MO",
  "30": "MT",
  "31": "NE",
  "32": "NV",
  "33": "NH",
  "34": "NJ",
  "35": "NM",
  "36": "NY",
  "37": "NC",
  "38": "ND",
  "39": "OH",
  "40": "OK",
  "41": "OR",
  "42": "PA",
  "44": "RI",
  "45": "SC",
  "46": "SD",
  "47": "TN",
  "48": "TX",
  "49": "UT",
  "50": "VT",
  "51": "VA",
  "53": "WA",
  "54": "WV",
  "55": "WI",
  "56": "WY"
};

/** Legend labels for the choropleth — the "who decides" row (§5.2). */
export const ENV_META: Record<EnvKey, { label: string; color: string }> = {
  "verif": {
    "label": "Verification program governs (TAPE / NJDEP)",
    "color": "#21526E"
  },
  "list": {
    "label": "Statewide list / manual credit",
    "color": "#6E9EBD"
  },
  "dotqpl": {
    "label": "DOT approved-list gate",
    "color": "#8B81B8"
  },
  "local": {
    "label": "County / municipal reviews govern",
    "color": "#CBA96B"
  },
  "recip": {
    "label": "Accepts out-of-state certifications",
    "color": "#74AC94"
  },
  "none": {
    "label": "Case-by-case \u00b7 no formal program",
    "color": "#EBEFF3"
  }
};

/** Legend labels for the standing dots — the "our standing" row (§5.2). */
export const DOT_META: Record<StandingKey, { label: string; color: string }> = {
  "ok": {
    "label": "On the list / approved",
    "color": "#0F7B4F"
  },
  "cond": {
    "label": "Conditional / limited",
    "color": "#B45309"
  },
  "risk": {
    "label": "Action needed \u2014 expired \u00b7 disputed \u00b7 rescinded",
    "color": "#B91C1C"
  },
  "pend": {
    "label": "In review / filing ready",
    "color": "#6D28D9"
  }
};

export type Posture = {
  code: string;
  name: string;
  env: EnvKey;
  standing: [StandingKey, number] | null;
};

/** The map's only data dependency — replace the body to read from the API. */
export function jurisdictionPosture(code: string): Posture {
  return {
    code,
    name: STATE_NAMES[code] ?? code,
    env: ENV[code] ?? 'none',
    standing: STANDING[code] ?? null,
  };
}
