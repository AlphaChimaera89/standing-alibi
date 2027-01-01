// Generates the shipped cases. Usage: node tools/build-cases.mjs [candidates] [tier]
// Writes data/tier-N.json and then data/cases.js from all five.
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { makeCase, family } from '../src/generate.js';
import { compile, solve, apply, cellsOf } from '../src/engine.js';
import { TIERS, THEMES } from '../src/world.js';
import stories from './stories.mjs';

const want = +(process.argv[2] || 12), only = +(process.argv[3] || 0), half = process.argv[4]; // half: 'a' or 'b', to split a slow level over two runs
const dir = new URL('../data/', import.meta.url);

// How far into the working the culprit stays hidden (0 to 1).
function suspense(puz, tier) {
  const G = compile(puz), s = solve(G, tier), D = G.start.slice();
  for (let i = 0; i < s.path.length; i++) {
    apply(G, D, s.path[i][1]);
    const vr = new Set(cellsOf(G, D, G.V).map((c) => G.room[c]));
    let sus = 0;
    for (let p = 0; p < G.V; p++) if (cellsOf(G, D, p).some((c) => vr.has(G.room[c]))) sus++;
    if (sus === 1) return i / s.path.length;
  }
  return 1;
}

for (const tier of TIERS) {
  if (only && tier.id !== only) continue;
  const out = [], seen = {}, culprits = {};
  Object.keys(THEMES).forEach((theme, ti) => {
    if (half && (ti % 2 ? 'b' : 'a') !== half) return;
    let best = null, n = 0;
    const side = tier.sizes[Math.floor(ti * tier.sizes.length / 8)]; // smaller boards first
    for (let k = 0; n < want && (k < want * 12 || !best); k++) {
      const p = makeCase(tier.id * 1e6 + ti * 1e4 + k, tier, theme, { side });
      if (!p) continue;
      n++;
      const late = suspense(p, tier);
      const v = p.quality + 25 * late - 6 * (culprits[p.people[p.culprit].id] || 0)
        - p.clues.reduce((s, c) => s + 0.6 * (seen[family(c)] || 0), 0); // keep the set varied
      if (!best || v > best.v) best = { v, p, late };
    }
    const p = best.p, [title, intro] = stories[theme][tier.id - 1];
    p.clues.forEach((c) => { seen[family(c)] = (seen[family(c)] || 0) + 1; });
    const who = p.people[p.culprit].id; culprits[who] = (culprits[who] || 0) + 1;
    delete p.quality;
    out.push({ title, intro: intro.replaceAll('{v}', p.people.at(-1).name), ...p });
    console.log(tier.name, '|', title, `${side}x${side}`, '| score', p.score, '| culprit hidden for', Math.round(best.late * 100) + '%', '| from', n);
  });
  if (half) {
    writeFileSync(new URL(`part-${tier.id}${half}.json`, dir), JSON.stringify(out));
    const parts = ['a', 'b'].map((h) => new URL(`part-${tier.id}${h}.json`, dir));
    if (!parts.every((f) => existsSync(f))) continue;
    out.splice(0, out.length, ...parts.flatMap((f) => JSON.parse(readFileSync(f))));
  }
  out.sort((a, b) => a.n - b.n || a.score - b.score);
  out.forEach((c, i) => { c.id = `${tier.id}-${i + 1}`; });
  writeFileSync(new URL(`tier-${tier.id}.json`, dir), JSON.stringify(out));
}
const files = TIERS.map((t) => new URL(`tier-${t.id}.json`, dir));
if (files.every((f) => existsSync(f))) {
  const all = files.flatMap((f) => JSON.parse(readFileSync(f)));
  writeFileSync(new URL('cases.js', dir), 'export default [\n' + all.map((c) => JSON.stringify(c)).join(',\n') + '\n];\n');
  console.log('wrote', all.length, 'cases');
}
