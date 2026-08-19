/**
 * Renders the extracted design dataset into `supabase/seed.sql`.
 *
 * Runs against the same JSON the app reads, so the seeded register and the demo
 * mode cannot diverge. Re-run after `scripts/extract-design-data.mjs`.
 */
import fs from 'node:fs';

const G = 'src/data/generated';
const read = (name) => JSON.parse(fs.readFileSync(`${G}/${name}.json`, 'utf8'));

const registries = read('registries');
const registryDates = read('registry-dates');
const stateNames = JSON.parse(
  fs.readFileSync('src/data/map.ts', 'utf8').match(/STATE_NAMES[^=]*=\s*(\{[\s\S]*?\n\});/)[1]
    .replace(/,(\s*\})/g, '$1'),
);
const env = JSON.parse(
  fs.readFileSync('src/data/map.ts', 'utf8').match(/export const ENV[^=]*=\s*(\{[\s\S]*?\n\});/)[1]
    .replace(/'/g, '"').replace(/,(\s*\})/g, '$1'),
);
const opportunities = read('opportunities');
const programs = read('programs');
const watcher = read('watcher');

const q = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`);

const PRODUCTS = [
  ['AS', 'Aqua-Swirl', 'Hydrodynamic separator'],
  ['XP', 'Aqua-Swirl XCelerator (XP)', 'Hydrodynamic separator'],
  ['XC', 'Aqua-Swirl XCelerator', 'Hydrodynamic separator'],
  ['AF', 'Aqua-Filter', 'Swirl concentrator + media filter'],
  ['AP', 'Aqua-Ponic', 'Biofiltration'],
  ['AG', 'Aqua-Guardian', 'Screening / trash capture'],
];

/** The prototype used a few presentation-only status keys; map them onto the enum. */
const STANDING = {
  approved: 'approved', conditions: 'conditions', pathway: 'pathway', pending: 'pending',
  expired: 'expired', denied: 'denied', reciprocity: 'reciprocity', research: 'research',
  disputed: 'disputed', listed: 'approved', offercond: 'conditions', equal: 'conditions',
  techrev: 'pending', nosupport: 'denied', insuff: 'pending',
};
const standing = (v) => STANDING[v] ?? 'research';

const out = [];
out.push(fs.readFileSync('supabase/seed.sql', 'utf8').split('\n').slice(0, 14).join('\n'));

out.push('\nbegin;\n');

out.push('-- Jurisdictions ─────────────────────────────────────────────────────────────');
out.push('insert into jurisdiction (id, name, kind, state_code, approval_env) values');
out.push(Object.entries(stateNames)
  .map(([code, name]) => `  ('US-${code}', ${q(name)}, 'state', '${code}', '${env[code] ?? 'none'}')`)
  .join(',\n') + '\non conflict (id) do nothing;\n');

out.push('-- Products ──────────────────────────────────────────────────────────────────');
out.push('insert into product (id, name, family) values');
out.push(PRODUCTS.map(([id, name, family]) => `  (${q(id)}, ${q(name)}, ${q(family)})`).join(',\n')
  + '\non conflict (id) do nothing;\n');

out.push(`-- Registries (${registries.length}) ───────────────────────────────────────────────────`);
out.push('insert into registry (id, short_name, agency_name, list_name, jurisdiction_id, type, official_url, url_label, governs, approved_label, last_checked_at) values');
out.push(registries.map((r) =>
  `  (${q(r.id)}, ${q(r.short)}, ${q(r.name)}, ${q(r.list)}, ${q('US-' + r.st)}, ${q(r.type)}, ` +
  `${q(r.url)}, ${q(r.urlLabel)}, ${q(r.governs)}, ${q(registryDates[r.id] ?? '—')}, now())`
).join(',\n') + '\non conflict (id) do nothing;\n');

out.push('-- Approval records — UNCONFIRMED: no seeded standing is official ─────────────');
out.push('insert into approval_record (registry_id, standing, status_text, notes, do_not_represent) values');
out.push(registries.map((r) =>
  `  (${q(r.id)}, ${q(standing(r.kom))}, ${q(r.komNote)}, ` +
  `'Seeded from the design dataset — unverified against the agency page.', ` +
  `${standing(r.kom) === 'research' || standing(r.kom) === 'disputed' ? 'true' : 'false'})`
).join(',\n') + ';\n');

out.push('-- Competitor presence ───────────────────────────────────────────────────────');
const presence = registries.flatMap((r) =>
  (r.also || '').split('·').map((m) => m.trim()).filter(Boolean)
    .map((m) => `  (${q(r.id)}, ${q(m)}, 'listed', 'Read from the watcher pass — verify against the live page before quoting.', now())`));
if (presence.length) {
  out.push('insert into competitor_presence (registry_id, manufacturer, presence, note, checked_at) values');
  out.push(presence.join(',\n') + '\non conflict (registry_id, manufacturer) do nothing;\n');
}

out.push(`-- Opportunity backlog (${opportunities.length}) ─────────────────────────────────────────`);
out.push('insert into opportunity (id, title, subtitle, tier, standing, value_label, next_action, due_label, owner, why, state_code, status) values');
out.push(opportunities.map((o) =>
  `  (${q(o.id)}, ${q(o.title)}, ${q(o.sub)}, ${/^t([1-5])$/.exec(o.tier)?.[1] ?? 'null'}, ` +
  `${q(standing(o.status))}, ${q(o.value)}, ${q(o.next)}, ${q(o.due)}, ${q(o.owner)}, ${q(o.why)}, ` +
  `${q(o.state)}, 'open')`
).join(',\n') + '\non conflict (id) do nothing;\n');

const progs = Object.values(programs);
out.push(`-- R&D programs (${progs.length}) ────────────────────────────────────────────────────`);
out.push('insert into rd_program (id, name, track, stage, gate_status, pain, outcome, deliverable, risk, value_label, owner) values');
out.push(progs.map((p) =>
  `  (${q(p.key)}, ${q(p.name)}, ${q(p.kind === 'newdev' ? 'new' : 'existing')}, ${q(p.stage)}, ` +
  `${q((p.badge || '').toLowerCase())}, ${q(p.pain)}, ${q(p.outcome)}, ${q(p.deliver)}, ${q(p.risk)}, ` +
  `${q(p.value)}, ${q(p.owner)})`
).join(',\n') + '\non conflict (id) do nothing;\n');

out.push('-- Staged watcher diffs — staged, never applied ──────────────────────────────');
out.push('insert into watch_diff (registry_id, summary, severity, official_url, detected_at) values');
out.push(watcher.map((w) => {
  const sev = w.dot === '#4ADE80' ? 'win' : w.dot === '#F87171' ? 'critical' : 'warning';
  return `  (null, ${q(w.change)}, ${q(sev)}, ${q(w.url)}, now())`;
}).join(',\n') + ';\n');

out.push('commit;\n');
out.push('-- Reminder: every approval record above is unconfirmed. Until a Regulatory');
out.push('-- reviewer confirms one, it is not an official standing (§6 invariant 1).');

fs.writeFileSync('supabase/seed.sql', out.join('\n') + '\n');
console.log(`supabase/seed.sql written — ${registries.length} registries, ${opportunities.length} opportunities, ${progs.length} programs`);
