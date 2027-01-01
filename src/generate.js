// Builds new cases: a floor plan, a true arrangement, then a hill-climb over
// possible statements until the solver's own working matches the tier.
import { compile, solve, size, cellTest, holds, canStand, OBJECTS } from './engine.js';
import { outdoorScene, PLACES } from './outdoors.js';
import { SUSPECTS, VICTIMS, THEMES, ROOMS } from './world.js';

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.int = (n) => Math.floor(f() * n);
  f.pick = (a) => a[f.int(a.length)];
  f.shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = f.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return f;
}

function floorPlan(R, n, rects, rooms) {
  let L = [[0, 0, n, n]]; // r, c, height, width
  while (L.length < rects) {
    L.sort((a, b) => b[2] * b[3] - a[2] * a[3]);
    const i = R() < 0.75 ? 0 : R.int(L.length), [r, c, h, w] = L[i];
    const across = h > w || (h === w && R() < 0.5), len = across ? h : w;
    if (len < 3 || h * w < 4) { if (i === 0) return null; continue; }
    const cut = len === 3 ? 1 + R.int(2) : 2 + R.int(len - 3);
    L.splice(i, 1, ...(across ? [[r, c, cut, w], [r + cut, c, h - cut, w]] : [[r, c, h, cut], [r, c + cut, h, w - cut]]));
  }
  const id = new Array(n * n);
  L.forEach(([r, c, h, w], i) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) id[y * n + x] = i; });
  let ids = L.map((_, i) => i);
  while (ids.length > rooms) { // join neighbours into L-shapes
    const count = (i) => id.filter((v) => v === i).length;
    const small = [...ids].sort((a, b) => count(a) - count(b))[0], nb = [];
    id.forEach((v, c) => { if (v === small) for (const d of [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n]) if (id[d] !== undefined && id[d] !== small) nb.push(id[d]); });
    const to = R.pick(nb);
    id.forEach((v, c) => { if (v === small) id[c] = to; });
    ids = ids.filter((i) => i !== small);
  }
  const map = new Map(); // letter by reading order
  const out = id.map((v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); });
  const sizes = ids.map((_, i) => out.filter((v) => v === i).length);
  if (Math.min(...sizes) < 3 || Math.max(...sizes) > n * n * (n < 9 ? 0.34 : 0.22)) return null;
  return out;
}

export function scene(R, tier, themeId, n) {
  const rooms = ROOMS[n], rects = rooms + (n > 5 ? 2 : 1) + (n > 9 ? 1 : 0), theme = THEMES[themeId];
  for (;;) {
    const room = floorPlan(R, n, rects, rooms);
    if (!room) continue;
    const cols = R.shuffle([...Array(n).keys()]);
    const sol = R.shuffle([...Array(n).keys()].map((r) => r * n + cols[r]));
    const V = n - 1, mates = sol.filter((c) => room[c] === room[sol[V]]);
    if (mates.length !== 2) continue;
    const info = R.shuffle(theme.rooms).slice(0, rooms);
    const objects = {}, free = R.shuffle([...Array(n * n).keys()].filter((c) => !sol.includes(c)));
    const put = (c, o) => (objects[o] ??= []).push(c);
    let blocked = Math.round(n * n * (0.27 + R() * 0.08));
    for (const c of free) {
      const kinds = info[room[c]][2], solid = kinds.filter((k) => !OBJECTS[k].stand), soft = kinds.filter((k) => OBJECTS[k].stand);
      if (blocked > 0 && solid.length) { put(c, R.pick(solid)); blocked--; }
      else if (soft.length && R() < 0.24) put(c, R.pick(soft));
    }
    for (const c of sol) { const soft = info[room[c]][2].filter((k) => OBJECTS[k].stand); if (soft.length && R() < 0.35) put(c, R.pick(soft)); }
    for (const k in objects) objects[k].sort((a, b) => a - b);
    const cast = [...Array(n - 1).keys()].map((i) => R.pick(SUSPECTS.filter((p) => p.name[0] === String.fromCharCode(65 + i))));
    cast.push(R.pick(VICTIMS));
    const hats = cast.filter((p) => p.hat).length, gl = cast.filter((p) => p.glasses).length;
    if (hats < 2 || hats > n - 2 || gl < 1 || gl > n - 2) continue;
    const rows = [];
    for (let r = 0; r < n; r++) rows.push(room.slice(r * n, r * n + n).map((v) => String.fromCharCode(97 + v)).join(''));
    const culprit = sol.findIndex((c, i) => i !== V && room[c] === room[sol[V]]);
    return { n, theme: themeId, rooms: rows, roomNames: info.map((i) => i[0]), floors: info.map((i) => i[1]), objects,
      people: cast.map((p) => ({ id: p.id, name: p.name, hat: !!p.hat, glasses: !!p.glasses })), solution: sol, culprit, liar: !!tier.liar, clues: [] };
  }
}

// Every statement each suspect could make, grouped by type.
function pools(puz, G) {
  const n = G.n, V = G.V, sol = puz.solution, out = puz.outdoor, stand = (o) => o[0] !== '@' && canStand(puz, o);
  const objs = Object.keys(puz.objects), rooms = puz.roomNames.map((_, i) => i), far = n > 8 ? 5 : 3;
  const honest = compile({ ...puz, clues: [], liar: false }, G), truth = (cl) => holds(G, honest.make(cl), sol);
  // Out of doors: whole families of things, and more ways of describing people.
  const families = out ? ['animal', 'vehicle', 'tree'].filter((g) => objs.filter((o) => OBJECTS[o].group === g).length > 1).map((g) => '@' + g) : [];
  const sorts = ['hat', 'glasses', ...(out ? ['scarf', 'beard', 'woman', 'man'] : [])];
  const all = [];
  for (let p = 0; p < V; p++) {
    const L = [], others = G.everyone.filter((q) => q !== p), liar = puz.liar && p === puz.culprit;
    for (const r of rooms) { L.push({ t: 'in', room: r }, { t: 'notin', room: r }); for (const s of rooms) if (s > r) L.push({ t: 'either', rooms: [r, s] }); }
    for (const o of [...objs, ...families]) {
      const t = stand(o) ? 'on' : 'by';
      L.push({ t, obj: o }, { t: 'someone', act: t, obj: o });
      for (const r of rooms) L.push({ t, obj: o, room: r });
      for (const o2 of objs) if (o[0] !== '@' && !stand(o) && !stand(o2) && o < o2) L.push({ t: 'both', objs: [o, o2] });
    }
    for (let i = 0; i < n; i++) L.push({ t: 'row', i }, { t: 'col', i });
    L.push({ t: 'bare' }, ...(out ? [] : [{ t: 'corner' }]), { t: 'edge' });
    if (out) {
      if (puz.wade) { L.push({ t: 'by', obj: 'water' }); for (const r of rooms) L.push({ t: 'by', obj: 'water', room: r }); }
      for (const o of [...objs.filter((x) => !stand(x) && puz.objects[x].length <= n / 2), ...families]) L.push({ t: 'inline', axis: 'row', obj: o }, { t: 'inline', axis: 'col', obj: o });
      for (const set of sorts) {
        const them = others.filter((q) => puz.people[q][set]);
        if (!them.length) continue;
        L.push({ t: 'someone', set });
        for (const o of [...objs, ...families]) L.push({ t: 'someone', set, act: stand(o) ? 'on' : 'by', obj: o });
        if (them.length > 1) for (const d of 'NSWE') L.push({ t: 'beyond', d, set });
      }
    }
    for (const q of others) {
      for (const d of 'NSWE') for (let k = 0; k <= far; k++) L.push({ t: 'dir', d, k, q });
      if (q !== V) L.push({ t: 'same', q }, { t: 'diff', q });
      if (q !== V || liar) L.push({ t: 'diag', q }); // it would give the culprit away
      L.push({ t: 'next', q, axis: 'row' }, { t: 'next', q, axis: 'col' });
      for (const r of others) if (r > q) L.push({ t: 'mid', q, r, axis: 'row' }, { t: 'mid', q, r, axis: 'col' });
    }
    for (let k = 0; k <= 3; k++) { L.push({ t: 'company', set: 'all', k }); if (k < 3) for (const set of sorts) if (set === 'hat' || set === 'glasses' || others.some((q) => puz.people[q][set])) L.push({ t: 'company', set, k }); }
    const by = {};
    for (const c of L) {
      const cl = { ...c, p };
      if (truth(cl) === liar) continue;
      const ct = cellTest(G, cl);
      if (ct) { const s = G.open.filter(ct).length; if (s < 2 || s > G.open.length * 0.8 || (liar && s < 3)) continue; }
      (by[cl.t] ??= []).push(cl);
    }
    all.push(by);
  }
  const notes = {};
  for (const set of ['all', ...sorts]) for (let k = 0; k <= 3; k++) {
    const add = (c) => { const cl = { t: 'tally', set, k, ...c }; if (truth(cl)) (notes[k ? set : 'none'] ??= []).push(cl); };
    for (const r of rooms) add({ room: r });
    if (set.length && sorts.indexOf(set) > 1 && !puz.people.some((p) => p[set])) continue;
    for (const o of [...objs, ...families]) { const act = stand(o) ? 'on' : 'by'; if (o[0] === '@' || puz.objects[o].length > 1) add({ act, obj: o }); }
  }
  // where the victim was found, for the perjury tier
  const found = [...(out ? [] : [{ t: 'corner' }]), { t: 'edge' }];
  for (const o of objs) found.push({ t: stand(o) ? 'on' : 'by', obj: o });
  for (const r of rooms) for (const q of rooms) if (q > r) found.push({ t: 'either', rooms: [r, q] });
  return { by: all, notes, body: found.map((c) => ({ ...c, p: V })).filter(truth) };
}

const WEIGHT = { in: 1, notin: 1, either: 2, by: 3, both: 2, on: 2, row: 1, col: 1, bare: 1, corner: 2, edge: 1, dir: 6, same: 3, diff: 1, diag: 3, next: 3, mid: 3, company: 5, someone: 4, inline: 2, beyond: 4 };
const DIRECT = new Set(['in', 'row', 'col']);
export const family = (c) => (c.t === 'dir' ? (c.k ? 'dirk' : 'dir') : c.t === 'company' ? 'company' : c.t);
const isCell = (c) => ['in', 'notin', 'either', 'by', 'both', 'on', 'row', 'col', 'bare', 'corner', 'edge', 'inline'].includes(c.t);

function pickFrom(R, by, easy) {
  const ts = Object.keys(by);
  const w = ts.map((t) => WEIGHT[t] * (easy && ['in', 'by', 'either', 'on', 'both'].includes(t) ? 2.5 : 1));
  let x = R() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ts.length; i++) if ((x -= w[i]) <= 0) return R.pick(by[ts[i]]);
  return R.pick(by[ts[0]]);
}

// How good is this set of statements? Solved cases score above 0.
function rate(puz, G0, tier) {
  const G = compile(puz, G0), n = G.n;
  const s = solve(G, { max: tier.max, suppose: tier.suppose, maxSuppose: 4, near: n * 3 });
  if (!s.ok) return { q: -(s.open ?? n * n), s };
  let q = 100;
  const hard = s.path.filter((x) => x[0] >= tier.need[0]).length;
  if (hard < tier.need[1]) q -= 12 * (tier.need[1] - hard);
  q -= 1.5 * Math.max(0, tier.min - s.score);
  q -= 5 * Math.max(0, s.path.filter((x) => x[1][0] === 'suppose').length - 2); // a few what-ifs are plenty
  const fam = {}, most = Math.max(2, Math.ceil(n / 4));
  for (const c of puz.clues) fam[family(c)] = (fam[family(c)] || 0) + 1;
  for (const k in fam) if (fam[k] > most) q -= 10 * (fam[k] - most);
  q += 2 * Object.keys(fam).length;
  q -= 14 * Math.max(0, puz.clues.filter((c) => DIRECT.has(c.t) && c.p !== G.V).length - tier.direct);
  const cells = puz.clues.filter((c) => isCell(c) && c.p !== G.V).length; // solo statements vs. ones about others
  q -= 8 * Math.max(0, cells - Math.ceil(n * 0.45));
  if (puz.outdoor) { // show off what's new: people, animals, vehicles and water
    const fresh = [puz.clues.some((c) => c.set === 'woman' || c.set === 'man'), puz.clues.some((c) => /^@|water/.test(c.obj || '')), puz.clues.some((c) => c.t === 'beyond' || c.t === 'inline'), puz.clues.some((c) => c.set === 'scarf' || c.set === 'beard'), puz.clues.some((c) => OBJECTS[c.obj]?.group)];
    q += 5 * fresh.filter(Boolean).length;
  }
  // every statement has to matter
  const used = new Set();
  for (const [, m] of s.path) { if (m[0] === 'clue') used.add(m[1]); if (m[0] === 'suppose') { for (const k of m[3]) if (k[0] === 'clue') used.add(k[1]); } }
  const idle = puz.clues.filter((_, i) => !used.has(i)).length;
  q -= 9 * idle;
  return { q, s, idle, hard };
}

export function makeCase(seed, tier, themeId, { side, tries, debug } = {}) {
  const n = side || tier.sizes[seed % tier.sizes.length];
  tries ??= tier.liar ? 1100 : 200 + n * 25;
  const R = rng(seed), puz = PLACES[themeId] ? outdoorScene(R, tier, themeId, n, { floorPlan, OBJECTS, ROOMS }) : scene(R, tier, themeId, n), G = compile(puz), pool = pools(puz, G), V = n - 1, easy = tier.id === 1;
  if (pool.by.some((b) => !Object.keys(b).length)) return null;
  const noteKinds = Object.keys(pool.notes);
  // slots: one statement each, then second statements, then scene notes
  const slots = [...Array(V).keys()];
  for (const p of R.shuffle([...Array(V).keys()]).slice(0, Math.round(V * tier.double))) slots.push(p);
  for (let i = 0; i < tier.notes; i++) slots.push(tier.liar && i === tier.notes - 1 ? 'body' : 'note');
  const fill = (s) => (s === 'note' ? R.pick(pool.notes[R.pick(noteKinds)]) : s === 'body' ? R.pick(pool.body) : pickFrom(R, pool.by[s], easy));
  let clues = slots.map(fill);
  // (plain arithmetic only, so a shared seed gives the same case in every browser)
  let cur = { ...rate({ ...puz, clues }, G, tier), clues }, best = cur, since = 0;
  for (let i = 0; i < tries; i++) {
    const t = [...cur.clues];
    let j = R.int(t.length);
    if (cur.q < 0 && -cur.q < n * 3 && R() < 0.6) { // nearly there: work on whoever is still loose
      const loose = G.everyone.filter((p) => size(G, cur.s.D, p) > 1), at = slots.map((_, k) => k).filter((k) => loose.includes(slots[k]));
      if (at.length) j = R.pick(at);
    }
    t[j] = fill(slots[j]);
    if (new Set(t.map((c) => JSON.stringify(c))).size < t.length) continue;
    const mine = t.filter((c) => c.p === slots[j] && c.p !== undefined); // two statements, two subjects
    if (mine.length > 1 && (family(mine[0]) === family(mine[1]) || (isCell(mine[0]) && isCell(mine[1])))) continue;
    const r = rate({ ...puz, clues: t }, G, tier), T = (cur.q < 0 ? n / 2 : 3) * (1 - i / tries), x = (cur.q - r.q) / (T + 0.01);
    if (r.q >= cur.q || R() * (1 + x + x * x / 2 + x * x * x / 6) < 1) cur = { ...r, clues: t };
    if (cur.q > best.q) { best = cur; since = 0; } else if (++since > 130 && best.q > 100) break;
    if (i === Math.floor(tries * 0.6) && best.q < 0) break; // this floor plan isn't going anywhere
  }
  if (debug) console.log(seed, n, 'q', best.q, 'ok', best.s.ok, 'score', best.s.score, 'idle', best.idle, 'hard', best.hard);
  if (!best.s.ok || best.idle || best.hard < tier.need[1] || best.s.score < tier.min) return null;
  return { ...puz, clues: best.clues, tier: tier.id, score: best.s.score, quality: best.q, seed };
}
