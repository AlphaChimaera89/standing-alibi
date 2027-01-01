// Plans explanations. The solver in engine.js looks for the cheapest route, to
// grade a case. This looks for the clearest one, to teach it. Two rules:
//   1. The moment something obvious follows, say so. If someone is placed, or
//      every square they have left is in one row, that row is taken.
//   2. Among the routes that work, prefer the one that is easiest to read.
import { apply, broken, place, size, lineBits, cellsOf, movesFor } from './engine.js';

const one = (bits) => bits && !(bits & (bits - 1));
const isDirect = (G, m) => m[0] === 'clue' && !!G.cons[m[1]].cellMask;
const ofOne = (G, m) => m[0] === 'clue' && !!(G.cons[m[1]].cellMask || G.cons[m[1]].story?.inner.cellMask); // about the speaker alone

// Apply everything obvious, adding each move to `log`. Things that are obvious
// at the same moment go in one round, so they can be said together.
function settle(G, D, log) {
  for (;;) {
    const B = D.slice(), round = [];
    for (const p of G.everyone) {
      const all = size(G, B, p) === 1 ? [['place', p]] : ['row', 'col'].filter((ax) => one(lineBits(G, B, p, ax))).map((ax) => ['naked', [p], ax]);
      for (const m of all) if (apply(G, B.slice(), m)) { apply(G, D, m); round.push(m); }
    }
    if (!round.length) return;
    log?.push(...round.map((m) => [m, round]));
  }
}
// The main moves with every obvious consequence written in. Each entry is
// { moves, obvious }; obvious ones may hold several moves said together.
export function expand(G, path, start = G.start) {
  const D = start.slice(), out = [], auto = () => { const log = []; settle(G, D, log); for (const r of new Set(log.map((x) => x[1]))) out.push({ moves: r, obvious: true }); };
  auto();
  for (const m of path) if (apply(G, D, m)) { out.push({ moves: [m], obvious: false }); auto(); }
  return { seq: out, D };
}
const after = (G, path, start) => { const D = start.slice(); settle(G, D); for (const m of path) if (apply(G, D, m)) settle(G, D); return D; };

// How hard a step is to follow.
function effort(G, m) {
  switch (m[0]) {
    case 'clue': {
      const c = G.cons[m[1]], t = c.clue?.t, lie = c.liar ? 1.2 : 0;
      if (ofOne(G, m)) return 1 + lie;
      return (['dir', 'next', 'diag', 'same', 'diff'].includes(t) ? 1.6 : t === 'mid' || t === 'beyond' ? 2 : c.clue?.k === 0 && t === 'tally' ? 1.4 : 2.6) + lie;
    }
    case 'hidden': return [0, 1.7, 3.8, 5.5][m[1].length];
    case 'naked': return [0, 0.5, 3.2, 5][m[1].length];
    case 'block': case 'blockline': return 3.4;
    case 'suppose': return 6 + 1.3 * m[3].length;
    default: return 0.3;
  }
}
const reading = (G, seq) => {
  const seen = new Set();
  return seq.reduce((s, { moves, obvious: auto }) => { const m = moves[0]; let e = effort(G, m) * (auto ? 0.6 : 1); if (m[0] === 'clue') { if (seen.has(m[1])) e += 0.9; seen.add(m[1]); } return s + e + (auto ? 0 : 0.4); }, 0);
};

// Follow "suppose p was on c" until it breaks. Obvious consequences are free.
function whatIf(G, D, p, c, moves, longest) {
  const fresh = () => { const T = new Int32Array(G.W * G.P); place(G, D, p, c, T); settle(G, T); return T; };
  const T = fresh(), used = [];
  while (!broken(G, T)) {
    let hit = false;
    for (const [, m] of moves) if (apply(G, T, m)) { used.push(m); settle(G, T); hit = true; break; }
    if (!hit || used.length > longest * 3 + 3) return null;
  }
  const breaks = (path) => { const S = fresh(); for (const m of path) if (apply(G, S, m)) settle(G, S); return broken(G, S); };
  let keep = used;
  for (let i = used.length - 1; i >= 0; i--) { const t = keep.filter((m) => m !== used[i]); if (breaks(t)) keep = t; }
  if (keep.length > longest) return null;
  // write the chain out in full, then drop obvious steps that play no part
  const S = new Int32Array(G.W * G.P), chain = [], log = () => { const l = []; settle(G, S, l); chain.push(...l.map((x) => x[0])); };
  place(G, D, p, c, S); log();
  for (const m of keep) if (apply(G, S, m)) { chain.push(m); log(); }
  const plain = (path) => { const Q = new Int32Array(G.W * G.P); place(G, D, p, c, Q); for (const m of path) apply(G, Q, m); return broken(G, Q); };
  let full = chain;
  for (let i = chain.length - 1; i >= 0; i--) { const t = full.filter((m) => m !== chain[i]); if (plain(t)) full = t; }
  return full;
}

// One route through. `until` stops as soon as somebody new is placed.
function route(G, tier, start, { until = false, rnd = null } = {}) {
  // One conclusion at a time: a clue that touches everybody is tried on each person separately.
  const single = ([w, m, who]) => (m[0] === 'clue' && who.length > 2 && !(G.cons[m[1]].clue?.t === 'tally' && G.cons[m[1]].clue.k === 0) ? who.map((p) => [w, ['clue', m[1], [p]], who]) : [[w, m, who]]);
  const D = start.slice(), all = movesFor(G, tier.max).filter(([, m]) => m[0] !== 'place' && !(m[0] === 'naked' && m[1].length === 1)).flatMap(single).map((m) => [effort(G, m[1]), m[1], m[2]]).sort((a, b) => a[0] - b[0]);
  const inner = tier.suppose ? movesFor(G, 5, true).filter(([w, m]) => m[0] === 'clue' || (w < 5 && m[0] === 'hidden')) : null;
  const sleeping = new Map(), stamp = new Int32Array(G.P), path = [], before = new Set(G.everyone.filter((p) => size(G, D, p) === 1));
  let now = 1, last = new Set();
  const note = (B) => { now++; last = new Set(); for (const p of G.everyone) for (let w = 0; w < G.W; w++) if (B[p * G.W + w] !== D[p * G.W + w]) { stamp[p] = now; last.add(p); break; } };
  settle(G, D);
  for (;;) {
    const open = G.everyone.filter((p) => size(G, D, p) > 1);
    if (!open.length) break;
    if (until && G.everyone.some((p) => !before.has(p) && size(G, D, p) === 1)) break;
    if (broken(G, D)) return null;
    let least = Infinity, best = null;
    for (const [w, m, who] of all) {
      if (w > least + 1.3) break;
      const slept = sleeping.get(m);
      if (slept && !(who || G.everyone).some((p) => stamp[p] > slept)) continue;
      const T = D.slice(), cut = apply(G, T, m);
      if (!cut) { sleeping.set(m, now); continue; }
      if (isDirect(G, m)) { best = [0, m]; break; } // plain facts first, in the order they're listed
      if (least === Infinity) least = w;
      const pins = cut.filter(([p]) => size(G, T, p) === 1).length, narrows = cut.filter(([p]) => size(G, T, p) <= 3).length, near = cut.some(([p]) => last.has(p));
      const v = w - Math.min(2, pins * 1.4) - Math.min(0.8, narrows * 0.4) - (near ? 0.3 : 0) + (rnd ? rnd() * 1.6 : 0);
      if (!best || v < best[0]) best = [v, m];
    }
    let move = best?.[1];
    if (!move) {
      if (!inner) return null;
      let pick = null;
      const few = open.filter((p) => size(G, D, p) <= 5).sort((a, b) => size(G, D, a) - size(G, D, b));
      hunt: for (const p of few) for (const c of cellsOf(G, D, p)) {
        const chain = whatIf(G, D, p, c, inner, tier.suppose);
        if (chain && (!pick || chain.length < pick[3].length)) { pick = ['suppose', p, c, chain]; if (chain.length < 2) break hunt; }
      }
      if (!pick) return null;
      move = pick;
    }
    const B = D.slice();
    apply(G, D, move); settle(G, D); note(B); path.push(move);
  }
  return { path, D, fresh: G.everyone.filter((p) => !before.has(p) && size(G, D, p) === 1) };
}
// Drop steps that turn out not to matter, hardest first.
function prune(G, start, path, done, keep = () => false) {
  for (const m of [...path].sort((a, b) => effort(G, b) - effort(G, a) || path.indexOf(b) - path.indexOf(a))) {
    if (keep(m)) continue;
    const t = path.filter((x) => x !== m);
    if (done(after(G, t, start))) path = t;
  }
  return path;
}
// Put neighbouring conclusions from the same clue back together.
function merge(G, start, path, done) {
  for (let i = path.length - 2; i >= 0; i--) {
    const [a, b] = [path[i], path[i + 1]];
    if (a[0] !== 'clue' || b[0] !== 'clue' || a[1] !== b[1] || !a[2] || !b[2]) continue;
    const t = [...path.slice(0, i), ['clue', a[1], [...new Set([...a[2], ...b[2]])]], ...path.slice(i + 2)];
    if (done(after(G, t, start))) path = t;
  }
  return path;
}
function dice(seed) { let a = seed * 7919 + 1; return () => { a = (a * 48271) % 2147483647; return a / 2147483647; }; }

/** The clearest full solution found in `tries` attempts: a list of main moves. */
export function plan(G, tier, tries = 3) {
  let best = null;
  const done = (D) => G.everyone.every((p) => size(G, D, p) === 1);
  for (let i = 0; i < tries; i++) {
    const r = route(G, tier, G.start, { rnd: i ? dice(i) : null });
    if (!r) continue;
    const path = merge(G, G.start, prune(G, G.start, r.path, done, (m) => isDirect(G, m)), done), cost = reading(G, expand(G, path).seq);
    if (!best || cost < best.cost) best = { path, cost };
  }
  return best;
}

/**
 * The clearest way to the next person, from wherever the player is.
 * `placed` holds a square or null for each person. Returns the person, their
 * square, and the steps, already expanded.
 */
export function nextPerson(G, placed, tier, tries = 3) {
  const start = G.start.slice();
  placed.forEach((c, p) => { if (c !== null) place(G, start.slice(), p, c, start); });
  const sure = G.everyone.find((p) => placed[p] === null && size(G, start, p) === 1);
  if (sure !== undefined) return { person: sure, cell: cellsOf(G, start, sure)[0], seq: [], start };
  const direct = G.cons.map((_, i) => ['clue', i]).filter((m) => isDirect(G, m));
  let best = null;
  for (let i = 0; i < tries; i++) {
    const r = route(G, tier, start, { until: true, rnd: i ? dice(i) : null });
    if (!r) continue;
    for (const person of r.fresh) {
      const done = (D) => size(G, D, person) === 1;
      let path = merge(G, start, prune(G, start, r.path, done), done), seq, people;
      // Anyone we talk about has to be shown honestly: their own plain
      // statement counts, and so does anybody who plainly owns a line they use.
      for (let more = true; more;) {
        more = false;
        ({ seq } = expand(G, path, start));
        people = new Set([person]);
        const D = start.slice();
        for (const { moves } of seq) for (const m of moves) {
          const cut = apply(G, D, m) || [];
          if (m[0] === 'clue' && G.cons[m[1]].who.length < 4) G.cons[m[1]].who.forEach((p) => people.add(p));
          if (m[0] === 'clue' && G.cons[m[1]].clue?.p !== undefined) people.add(G.cons[m[1]].clue.p);
          if (m[0] === 'suppose') people.add(m[1]);
          if (m[0] !== 'place' && m[0] !== 'naked') cut.filter(([p]) => size(G, D, p) <= 15).forEach(([p]) => people.add(p));
        }
        for (const m of direct) if (!path.some((x) => x[0] === 'clue' && x[1] === m[1])) {
          const p = G.cons[m[1]].who[0], T = start.slice();
          if (placed[p] !== null || !apply(G, T, m)) continue;
          const line = ['row', 'col'].map((ax) => [ax, lineBits(G, T, p, ax)]).find(([, b]) => one(b));
          if (people.has(p) || (line && [...people].some((q) => q !== p && lineBits(G, start, q, line[0]) & line[1]))) { path = [m, ...path]; more = true; break; }
        }
      }
      path = [...path.filter((m) => isDirect(G, m)).sort((a, b) => a[1] - b[1]), ...path.filter((m) => !isDirect(G, m))];
      ({ seq } = expand(G, path, start));
      // stop at the person we're after; anything about people we never mention is an aside
      const D = start.slice(), out = [];
      for (const x of seq) {
        const cut = x.moves.flatMap((m) => apply(G, D, m) || []);
        out.push({ ...x, about: people, aside: x.obvious && !cut.some(([p]) => people.has(p)) });
        if (size(G, D, person) === 1) break;
      }
      const cost = reading(G, out.filter((x) => !x.aside));
      if (!best || cost < best.cost) best = { person, cell: cellsOf(G, D, person)[0], seq: out, start, cost };
    }
  }
  return best;
}
