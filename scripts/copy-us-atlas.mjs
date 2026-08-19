// The handoff (§7/§10) calls out the prototype's network fetch of the us-atlas
// TopoJSON as a known weakness: self-host it instead.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dest = 'public/geo/us-states-10m.json';

try {
  const src = require.resolve('us-atlas/states-10m.json');
  mkdirSync('public/geo', { recursive: true });
  copyFileSync(src, dest);
  console.log(`us-atlas → ${dest}`);
} catch (err) {
  if (existsSync(dest)) console.log(`us-atlas already vendored at ${dest}`);
  else console.warn(`could not vendor us-atlas states-10m.json: ${err.message}`);
}
