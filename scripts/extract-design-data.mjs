/**
 * Extracts the demo dataset and screen copy from the design prototype, verbatim.
 *
 * The handoff (§2) is explicit that the `.dc.html` prototypes are design
 * references, not code to lift — their streaming-template runtime (`support.js`)
 * must not be ported. But the prototype *is* the authoritative spec for content:
 * "the `<script data-dc-script>` block ... holds all the demo data ... and is the
 * best spec for content and data shape" (§2), and §6 says the seed data lives in
 * its `REGISTRIES()` / `ST` / `OPPS()` / `PROGRAMS()` / `WATCHER()` / `CCFEED()`
 * functions.
 *
 * So rather than retyping ~800 lines of registry records, agency URLs, approval
 * dates and screen copy by hand — where a transcription slip would silently
 * become a wrong regulatory fact — this script evaluates the prototype's data
 * class inside a minimal shim (no React DOM, no DC runtime) and serializes the
 * results to JSON under `src/data/generated/`.
 *
 * Handlers are not dropped: each is invoked against an instrumented harness so
 * that `() => this.go('initiative', { ini: o.id })` is recorded as the
 * declarative intent `{ nav: 'initiative', ini: 'odot' }`, which the app maps to
 * a real route. Nothing from the design runtime survives into the app — only
 * plain data.
 *
 * Re-run with:  node scripts/extract-design-data.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const DESIGN = 'AquaShield Atlas/design_handoff_aquashield_atlas/design/AquaShield Atlas.dc.html';
const OUT = 'src/data/generated';

if (!fs.existsSync(DESIGN)) {
  console.error(`Design prototype not found at ${DESIGN}`);
  process.exit(1);
}
fs.mkdirSync(OUT, { recursive: true });

// ── Load the prototype's data class into a shim ───────────────────────────────
const lines = fs.readFileSync(DESIGN, 'utf8').split('\n');
const start = lines.findIndex((l) => l.startsWith('class Component extends DCLogic'));
const end = lines.length - 1 - [...lines].reverse().findIndex((l) => l.trim() === '</script>');
if (start < 0) throw new Error('prototype data class not found');

const body = lines
  .slice(start, end)
  .join('\n')
  .replace(/class Component extends DCLogic \{/, 'class Component {');

const shimmed = `
const React = { createRef: () => ({ current: null }) };
const document = { addEventListener() {}, removeEventListener() {} };
${body}
export default Component;
`;

const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'atlas-extract-')), 'proto.mjs');
fs.writeFileSync(tmp, shimmed);
const { default: Component } = await import('file://' + tmp);

const c = new Component();
c.say = () => {};
c.openDrawer = () => {};
c.openModal = () => {};
c.go = () => {};
c.setState = (o) => Object.assign(c.state, o);

// ── Resolve handlers into declarative intents ─────────────────────────────────
const probe = (fn) => {
  let hit = null;
  const saved = {
    go: c.go, say: c.say, setState: c.setState,
    openDrawer: c.openDrawer, openModal: c.openModal, win: globalThis.window,
  };
  c.go = (screen, extra) => { hit = { nav: screen, ...(extra || {}) }; };
  c.say = (msg) => { hit = hit || { toast: msg }; };
  c.setState = (o) => { hit = hit || { set: o }; };
  c.openDrawer = () => { hit = hit || { drawer: true }; };
  c.openModal = () => { hit = hit || { modal: true }; };
  globalThis.window = { open: (url) => { hit = { href: url, external: true }; } };
  try { fn(); } catch { hit = hit || { handler: 'input' }; }
  Object.assign(c, {
    go: saved.go, say: saved.say, setState: saved.setState,
    openDrawer: saved.openDrawer, openModal: saved.openModal,
  });
  globalThis.window = saved.win;
  if (hit?.nav) { delete hit.drawer; delete hit.modal; }
  return hit || { handler: 'noop' };
};

const clean = (v) =>
  JSON.parse(JSON.stringify(v, (_k, val) => (typeof val === 'function' ? probe(val) : val)));

const written = [];
const dump = (name, val) => {
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(clean(val), null, 2) + '\n');
  written.push(name);
};

// ── Reference data and copy ───────────────────────────────────────────────────
dump('registries', c.REGISTRIES());
dump('registry-dates', c.REG_DATES);
dump('registry-type-meta', c.REG_TYPE_META);
dump('state-db', c.STATE_DB());
dump('opportunities', c.OPPS());
dump('programs', c.PROGRAMS());
dump('watcher', c.WATCHER());
dump('constructconnect-feed', c.CCFEED());
dump('demo-steps', c.DEMO_STEPS());
dump('status-meta', c.ST);
dump('tiers', c.TIERS);
dump('env-legend', c.ENVL);
dump('urls', c.URLS);
dump('registry-urls', c.REG_URLS);
dump('roles', c.ROLES);
dump('screen-pillars', c.PILLARS);
dump('nav', c.navDef());
dump('start-cards', c.starts());
dump('conclusions', c.conclusions());
dump('evidence-chain', c.chain());
dump('wizard-steps', c.stepDefs());
dump('tier-groups', c.tierGroups());
dump('memo', c.memo());

// Screen headers (title, subtitle, notice strip, actions) for every route.
const SCREENS = ['command', 'market', 'registries', 'opps', 'initiative', 'decisions',
  'wizard', 'result', 'answers', 'lab', 'prog', 'products', 'meetings', 'data', 'reports'];
dump('screen-heads', Object.fromEntries(SCREENS.map((sc) => {
  c.state.screen = sc;
  return [sc, c.headFor(sc)];
})));

// Panel content per screen.
dump('panels', Object.fromEntries(SCREENS.map((sc) => {
  c.state.screen = sc;
  return [sc, c.panelsFor(sc)];
})));

// The Command Center's metric tiles and panels change with the pillar toggle.
dump('command-by-pillar', Object.fromEntries(['all', 'reg', 'lab'].map((p) => {
  c.state.pillar = p;
  c.state.screen = 'command';
  return [p, { kpis: c.kpis(), panels: c.panelsFor('command') }];
})));
c.state.pillar = 'all';

// Initiative detail pages — one per opportunity.
dump('initiatives', Object.fromEntries(c.OPPS().map((o) => {
  c.state.ini = o.id;
  c.state.screen = 'initiative';
  const meta = c.metaFor('initiative');
  const stages = c.stagesFor('initiative');
  const stageTitle = c._stageTitle;
  const timeline = c.timelineFor('initiative');
  return [o.id, {
    data: c.iniData(), meta, stages, stageTitle,
    timeline, timelineTitle: c._tlTitle, panels: c.panelsFor('initiative'),
  }];
})));

// R&D program detail pages.
dump('program-detail', Object.fromEntries(Object.keys(c.PROGRAMS()).map((id) => {
  c.state.prog = id;
  c.state.screen = 'prog';
  const meta = c.metaFor('prog');
  const stages = c.stagesFor('prog');
  return [id, { meta, stages, stageTitle: c._stageTitle, panels: c.panelsFor('prog') }];
})));

// R&D pipeline boards: existing products vs new development.
dump('lab-boards', Object.fromEntries(['existing', 'newdev'].map((t) => {
  c.state.labTab = t;
  c.state.screen = 'lab';
  return [t, { tabs: c.labTabs(), cards: c.labCards() }];
})));

// Screening wizard field groups, per step.
c.state.screen = 'wizard';
dump('wizard-groups', Object.fromEntries([1, 2, 3, 4].map((s) => {
  c.state.step = s;
  return [s, c.groupsFor(s)];
})));

c.state.screen = 'result';
dump('result-timeline', { timeline: c.timelineFor('result'), title: c._tlTitle });

fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
console.log(`extracted ${written.length} datasets → ${OUT}/`);
