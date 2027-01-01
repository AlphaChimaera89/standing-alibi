// Builds the 40 outdoor cases. Never touches the original 40 in data/cases.js.
//   node tools/build-outdoor.mjs make <tier> [candidates]   find candidates, a process per setting
//   node tools/build-outdoor.mjs pick                       choose one per setting and level, and write data/cases-outdoor.js
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { makeCase, family } from '../src/generate.js';
import { compile, solve, apply, cellsOf } from '../src/engine.js';
import { TIERS } from '../src/world.js';
import { PLACES } from '../src/outdoors.js';
import stories from './stories-outdoor.mjs';

const [, me, job, a, b, c] = process.argv, names = Object.keys(PLACES), tmp = new URL('../dist/candidates/', import.meta.url);
mkdirSync(tmp, { recursive: true });
const file = (tier, place) => new URL(`${tier}-${place}.json`, tmp);

// How far into the working the culprit stays hidden (0 to 1).
function suspense(puz, tier) {
  const G = compile(puz), s = solve(G, tier), D = G.start.slice();
  for (let i = 0; i < s.path.length; i++) {
    apply(G, D, s.path[i][1]);
    const vr = new Set(cellsOf(G, D, G.V).map((x) => G.room[x]));
    let sus = 0;
    for (let p = 0; p < G.V; p++) if (cellsOf(G, D, p).some((x) => vr.has(G.room[x]))) sus++;
    if (sus === 1) return i / s.path.length;
  }
  return 1;
}

if (job === 'one') {
  const tier = TIERS[a - 1], ti = names.indexOf(b), side = tier.sizes[Math.floor(ti * tier.sizes.length / 8)], want = +c, out = [];
  for (let k = 0; out.length < want && (k < want * 12 || !out.length); k++) {
    const p = makeCase(tier.id * 1e6 + 5e5 + ti * 1e4 + k, tier, b, { side });
    if (p) out.push({ ...p, late: suspense(p, tier) });
  }
  writeFileSync(file(a, b), JSON.stringify(out));
  console.log(tier.name, b, `${side}x${side}`, out.length);
} else if (job === 'make') {
  const todo = [...names], next = () => { const n = todo.shift(); if (n) spawn(process.execPath, [fileURLToPath(new URL('file://' + me)), 'one', a, n, b || '12'], { stdio: 'inherit' }).on('exit', next); };
  cpus().forEach(next);
} else if (job === 'pick') {
  const all = [];
  for (const tier of TIERS) {
    const out = [], seen = {}, culprits = {}, pools = { wade: 0, deep: 0, dry: 0 };
    for (const place of names) {
      if (!existsSync(file(tier.id, place))) { console.log('missing', tier.id, place); process.exit(1); }
      const kind = (p) => (p.objects.water ? (p.wade ? 'wade' : 'deep') : 'dry');
      const value = (p) => p.quality + 25 * p.late - 6 * (culprits[p.people[p.culprit].id] || 0) - 7 * pools[kind(p)] - (kind(p) === 'dry' ? 14 : 0) - p.clues.reduce((s, x) => s + 0.6 * (seen[family(x)] || 0), 0); // keep the set varied
      const best = JSON.parse(readFileSync(file(tier.id, place))).sort((x, y) => value(y) - value(x))[0], { quality, late, ...p } = best;
      p.clues.forEach((x) => { seen[family(x)] = (seen[family(x)] || 0) + 1; });
      pools[kind(p)]++; culprits[p.people[p.culprit].id] = (culprits[p.people[p.culprit].id] || 0) + 1;
      const [title, intro] = stories[place][tier.id - 1];
      out.push({ title, intro: intro.replaceAll('{v}', p.people.at(-1).name), ...p });
    }
    out.sort((x, y) => x.n - y.n || x.score - y.score);
    out.forEach((p, i) => { all.push({ id: `o${tier.id}-${i + 1}`, ...p }); });
    console.log(tier.name, pools, out.map((p) => `${p.title} ${p.n} (${p.score})`).join(', '));
  }
  writeFileSync(new URL('../data/cases-outdoor.js', import.meta.url), '// The newer, outdoor cases. The original 40 are in cases.js.\nexport default [\n' + all.map((p) => JSON.stringify(p)).join(',\n') + '\n];\n');
  console.log('wrote', all.length, 'outdoor cases');
}
