// Finds the clearest explanation for every shipped case and saves the route.
// Usage: node tools/build-guides.mjs [tries] [outdoor]
import { writeFileSync } from 'node:fs';
import { compile } from '../src/engine.js';
import { plan, expand } from '../src/guide.js';
import { TIERS } from '../src/world.js';

const tries = +(process.argv[2] || 300), set = process.argv[3] === 'outdoor' ? '-outdoor' : '', out = {};
const { default: cases } = await import(`../data/cases${set}.js`);
for (const c of cases) {
  const G = compile(c), a = plan(G, TIERS[c.tier - 1], 1), b = plan(G, TIERS[c.tier - 1], tries);
  out[c.id] = b.path;
  console.log(c.id, c.title, `reading cost ${a.cost.toFixed(0)} -> ${b.cost.toFixed(0)}, ${expand(G, b.path).seq.length} moves`);
}
writeFileSync(new URL(`../data/guides${set}.js`, import.meta.url), `export default {\n${Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n};\n`);
