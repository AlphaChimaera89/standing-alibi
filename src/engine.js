// Standing Alibi: puzzle engine.
//
// A puzzle is compiled into bitmasks, then solved the way a person would solve
// it: one named technique at a time, cheapest first. Every step is a sound
// deduction, so if the solver finishes, the solution is unique and can be
// reached without guessing. The same steps power the in-game hints.

export const OBJECTS = {
  table: { name: 'table', stand: false },
  bookcase: { name: 'bookcase', stand: false },
  plant: { name: 'plant', stand: false },
  crate: { name: 'crate', stand: false },
  statue: { name: 'statue', stand: false },
  piano: { name: 'piano', stand: false },
  clock: { name: 'clock', stand: false },
  stove: { name: 'stove', stand: false },
  lamp: { name: 'lamp', stand: false },
  barrel: { name: 'barrel', stand: false },
  telescope: { name: 'telescope', stand: false },
  radio: { name: 'radio set', stand: false },
  chair: { name: 'chair', stand: true },
  rug: { name: 'rug', stand: true },
  bunk: { name: 'bunk', stand: true },
};

const DIRS = {
  N: { axis: 'row', sign: -1, word: 'north' },
  S: { axis: 'row', sign: 1, word: 'south' },
  W: { axis: 'col', sign: -1, word: 'west' },
  E: { axis: 'col', sign: 1, word: 'east' },
};
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];
const WEAR = { hat: 'a hat', glasses: 'glasses' };
const article = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

// ---------- bit helpers (a cell set is a pair of 32-bit ints) ----------
const bitLo = (c) => (c < 32 ? 1 << c : 0);
const bitHi = (c) => (c >= 32 ? 1 << (c - 32) : 0);
function pop(x) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
function maskOf(cells) {
  let lo = 0, hi = 0;
  for (const c of cells) { lo |= bitLo(c); hi |= bitHi(c); }
  return [lo, hi];
}
export function cellsOf(lo, hi) {
  const out = [];
  while (lo) { const b = lo & -lo; out.push(31 - Math.clz32(b)); lo ^= b; }
  while (hi) { const b = hi & -hi; out.push(63 - Math.clz32(b)); hi ^= b; }
  return out;
}

// ---------- compile ----------
export function compile(puz) {
  const n = puz.n, nn = n * n;
  const room = [], obj = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    room.push(puz.rooms[r].charCodeAt(c) - 97);
    obj.push(null);
  }
  for (const [k, cells] of Object.entries(puz.objects)) for (const c of cells) obj[c] = k;
  const all = [...Array(nn).keys()];
  const open = all.filter((c) => !obj[c] || OBJECTS[obj[c]].stand);
  const P = puz.people.length, V = P - 1; // the victim is always last
  const rowM = [], colM = [], roomM = [], excl = [];
  for (let i = 0; i < n; i++) {
    rowM.push(maskOf(all.filter((c) => Math.floor(c / n) === i)));
    colM.push(maskOf(all.filter((c) => c % n === i)));
  }
  const nRooms = puz.roomNames.length;
  for (let i = 0; i < nRooms; i++) roomM.push(maskOf(all.filter((c) => room[c] === i)));
  for (const c of all) {
    const r = Math.floor(c / n), k = c % n;
    excl.push([~(rowM[r][0] | colM[k][0]), ~(rowM[r][1] | colM[k][1])]);
  }
  const near = all.map((c) => {
    const r = Math.floor(c / n), k = c % n, o = [];
    if (r > 0) o.push(c - n); if (r < n - 1) o.push(c + n);
    if (k > 0) o.push(c - 1); if (k < n - 1) o.push(c + 1);
    return o.filter((d) => room[d] === room[c]);
  });
  const G = { puz, n, nn, room, obj, open, P, V, rowM, colM, roomM, excl, near, nRooms };
  G.cons = puz.clues.map((cl, i) => makeConstraint(G, cl, i));
  G.cons.push(Object.assign(countCon(G, V, peopleSet(G, 'all'), 1), { victim: true, cost: 3, who: [...Array(P).keys()] }));
  G.start = new Int32Array(2 * P);
  const om = maskOf(open);
  for (let p = 0; p < P; p++) { G.start[2 * p] = om[0]; G.start[2 * p + 1] = om[1]; }
  return G;
}

function peopleSet(G, set) {
  return G.puz.people.map((_, i) => i).filter((i) => set === 'all' || G.puz.people[i][set]);
}

// Squares where a single-person clue is satisfied.
export function cellTest(G, cl) {
  const { n, room, obj, near } = G;
  const by = (c, o) => near[c].some((d) => obj[d] === o);
  switch (cl.t) {
    case 'in': return (c) => room[c] === cl.room;
    case 'notin': return (c) => room[c] !== cl.room;
    case 'either': return (c) => cl.rooms.includes(room[c]);
    case 'by': return (c) => by(c, cl.obj) && (cl.room === undefined || room[c] === cl.room);
    case 'both': return (c) => by(c, cl.objs[0]) && by(c, cl.objs[1]);
    case 'on': return (c) => obj[c] === cl.obj;
    case 'row': return (c) => Math.floor(c / n) === cl.i;
    case 'col': return (c) => c % n === cl.i;
    case 'bare': return (c) => !near[c].some((d) => obj[d]);
    case 'corner': return (c) => {
      const has = (d) => near[c].includes(d);
      return (!has(c - n) || !has(c + n)) && (!has(c - 1) || !has(c + 1));
    };
    default: return null;
  }
}

function relTest(G, cl) {
  const { n, room } = G;
  const R = (c) => Math.floor(c / n), C = (c) => c % n;
  switch (cl.t) {
    case 'dir': {
      const d = DIRS[cl.d], f = d.axis === 'row' ? R : C;
      return cl.k ? (a, b) => (f(a) - f(b)) * d.sign === cl.k : (a, b) => (f(a) - f(b)) * d.sign > 0;
    }
    case 'same': return (a, b) => room[a] === room[b];
    case 'diff': return (a, b) => room[a] !== room[b];
    case 'diag': return (a, b) => Math.abs(R(a) - R(b)) === 1 && Math.abs(C(a) - C(b)) === 1;
    case 'next': return cl.axis === 'row' ? (a, b) => Math.abs(R(a) - R(b)) === 1 : (a, b) => Math.abs(C(a) - C(b)) === 1;
    default: return null;
  }
}

function makeConstraint(G, cl, index) {
  let con;
  const ct = cellTest(G, cl), rt = relTest(G, cl);
  if (ct) con = cellCon(G, cl.p, ct);
  else if (rt) con = relCon(G, cl.p, cl.q, rt);
  else if (cl.t === 'mid') con = midCon(G, cl);
  else if (cl.t === 'company') con = countCon(G, cl.p, peopleSet(G, cl.set), cl.k);
  else if (cl.t === 'someone') con = someoneCon(G, cl);
  else if (cl.t === 'tally') con = tallyCon(G, cl);
  else throw new Error('unknown clue ' + cl.t);
  con.who ??= [...Array(G.P).keys()];
  if (G.puz.liar && cl.p !== undefined && cl.p !== G.V) con = liarCon(G, cl.p, con);
  con.index = index;
  con.clue = cl;
  return con;
}

// Each constraint offers two *necessary* tests on a set of candidate squares:
//   can(D)    the clue could still be true
//   cannot(D) the clue could still be false (used when one suspect is lying)
function cellCon(G, p, test) {
  const m = maskOf(G.open.filter(test)), i = 2 * p;
  return {
    cost: 1, who: [p], cellMask: m,
    can: (D) => !!((D[i] & m[0]) | (D[i + 1] & m[1])),
    cannot: (D) => !!((D[i] & ~m[0]) | (D[i + 1] & ~m[1])),
  };
}
function relCon(G, p, q, test) {
  const yes = [], no = [];
  for (let a = 0; a < G.nn; a++) {
    yes.push(maskOf(G.open.filter((b) => test(a, b))));
    no.push(maskOf(G.open.filter((b) => !test(a, b))));
  }
  const run = (T) => (D) => {
    const ql = D[2 * q], qh = D[2 * q + 1];
    for (let w = 0; w < 2; w++) {
      let x = D[2 * p + w];
      while (x) {
        const b = x & -x; x ^= b;
        const a = 31 - Math.clz32(b) + 32 * w, e = G.excl[a], m = T[a];
        if ((ql & e[0] & m[0]) | (qh & e[1] & m[1])) return true;
      }
    }
    return false;
  };
  return { cost: 2, who: [p, q], can: run(yes), cannot: run(no) };
}
function lineBits(G, D, p, axis) {
  const M = axis === 'row' ? G.rowM : G.colM;
  let s = 0;
  for (let i = 0; i < G.n; i++) if ((D[2 * p] & M[i][0]) | (D[2 * p + 1] & M[i][1])) s |= 1 << i;
  return s;
}
function midCon(G, cl) {
  const run = (want) => (D) => {
    const a = lineBits(G, D, cl.p, cl.axis), b = lineBits(G, D, cl.q, cl.axis), c = lineBits(G, D, cl.r, cl.axis);
    for (let i = 0; i < G.n; i++) if (a >> i & 1)
      for (let j = 0; j < G.n; j++) if (j !== i && b >> j & 1)
        for (let k = 0; k < G.n; k++) if (k !== i && k !== j && c >> k & 1)
          if (((j < i && i < k) || (k < i && i < j)) === want) return true;
    return false;
  };
  return { cost: 3, who: [cl.p, cl.q, cl.r], can: run(true), cannot: run(false) };
}
function countCon(G, p, set, k) {
  const others = set.filter((q) => q !== p);
  const run = (want) => (D) => {
    for (let w = 0; w < 2; w++) {
      let x = D[2 * p + w];
      while (x) {
        const b = x & -x; x ^= b;
        const a = 31 - Math.clz32(b) + 32 * w, e = G.excl[a], m = G.roomM[G.room[a]];
        let must = 0, may = 0;
        for (const q of others) {
          const l = D[2 * q] & e[0], h = D[2 * q + 1] & e[1];
          if ((l & m[0]) | (h & m[1])) { may++; if (!((l & ~m[0]) | (h & ~m[1]))) must++; }
        }
        if (want ? must <= k && k <= may : !(must === k && may === k)) return true;
      }
    }
    return false;
  };
  return { cost: 3, can: run(true), cannot: run(false) };
}
function whereMask(G, cl) {
  if (cl.room !== undefined) return G.roomM[cl.room];
  const t = cl.act === 'on' ? (c) => G.obj[c] === cl.obj : (c) => G.near[c].some((d) => G.obj[d] === cl.obj);
  return maskOf(G.open.filter(t));
}
function someoneCon(G, cl) {
  const m = whereMask(G, cl), p = cl.p;
  const run = (want) => (D) => {
    for (let w = 0; w < 2; w++) {
      let x = D[2 * p + w];
      while (x) {
        const b = x & -x; x ^= b;
        const a = 31 - Math.clz32(b) + 32 * w, e = G.excl[a], rm = G.roomM[G.room[a]];
        const ml = rm[0] & m[0], mh = rm[1] & m[1];
        let may = false, must = false;
        for (let q = 0; q < G.P; q++) if (q !== p) {
          const l = D[2 * q] & e[0], h = D[2 * q + 1] & e[1];
          if ((l & ml) | (h & mh)) { may = true; if (!((l & ~ml) | (h & ~mh))) must = true; }
        }
        if (want ? may : !must) return true;
      }
    }
    return false;
  };
  return { cost: 3, can: run(true), cannot: run(false) };
}
function tallyCon(G, cl) {
  const m = whereMask(G, cl), set = peopleSet(G, cl.set);
  return {
    cost: 3, who: set,
    can: (D) => {
      let must = 0, may = 0;
      for (const q of set) {
        const l = D[2 * q], h = D[2 * q + 1];
        if ((l & m[0]) | (h & m[1])) { may++; if (!((l & ~m[0]) | (h & ~m[1]))) must++; }
      }
      return must <= cl.k && cl.k <= may;
    },
  };
}
// Perjury cases: the culprit's statement is false, everyone else's is true.
function liarCon(G, s, inner) {
  const V = G.V;
  return {
    cost: inner.cost + 2, liar: true, who: [...new Set([...inner.who, s, V])],
    can: (D) => {
      let same = false, apart = false;
      for (let w = 0; w < 2; w++) {
        let x = D[2 * s + w];
        while (x && !(same && apart)) {
          const b = x & -x; x ^= b;
          const a = 31 - Math.clz32(b) + 32 * w, e = G.excl[a], m = G.roomM[G.room[a]];
          const l = D[2 * V] & e[0], h = D[2 * V + 1] & e[1];
          if ((l & m[0]) | (h & m[1])) same = true;
          if ((l & ~m[0]) | (h & ~m[1])) apart = true;
        }
      }
      return (apart && inner.can(D)) || (same && inner.cannot(D));
    },
  };
}

// ---------- techniques ----------
// A move is a small array: [kind, ...args]. apply() runs it on D in place and
// returns null (nothing learned) or { bad } / { cut: [[person, [cells]]] }.
function place(G, D, q, c, out) {
  const e = G.excl[c];
  for (let p = 0; p < G.P; p++) { out[2 * p] = D[2 * p] & e[0]; out[2 * p + 1] = D[2 * p + 1] & e[1]; }
  out[2 * q] = bitLo(c); out[2 * q + 1] = bitHi(c);
}
const size = (D, p) => pop(D[2 * p]) + pop(D[2 * p + 1]);
const tmp = new Int32Array(32);

function cutMask(D, p, lo, hi, cut) { // remove these squares from p
  const l = D[2 * p] & lo, h = D[2 * p + 1] & hi;
  if (!(l | h)) return;
  D[2 * p] ^= l; D[2 * p + 1] ^= h;
  cut.push([p, l, h]);
}
function linesMask(M, bits) {
  let lo = 0, hi = 0;
  for (let i = 0; i < M.length; i++) if (bits >> i & 1) { lo |= M[i][0]; hi |= M[i][1]; }
  return [lo, hi];
}

export function apply(G, D, mv) {
  const cut = [];
  const [kind, a, b, c] = mv;
  if (kind === 'place') {
    if (size(D, a) !== 1) return null;
    const cell = cellsOf(D[2 * a], D[2 * a + 1])[0], e = G.excl[cell];
    for (let p = 0; p < G.P; p++) if (p !== a) cutMask(D, p, ~e[0], ~e[1], cut);
  } else if (kind === 'clue') {
    const con = G.cons[a];
    if (con.cellMask) cutMask(D, con.who[0], ~con.cellMask[0], ~con.cellMask[1], cut);
    else {
      const src = D.slice();
      for (const q of con.who) {
        let lo = 0, hi = 0;
        for (let w = 0; w < 2; w++) {
          let x = src[2 * q + w];
          while (x) {
            const bt = x & -x; x ^= bt;
            place(G, src, q, 31 - Math.clz32(bt) + 32 * w, tmp);
            if (!con.can(tmp)) w ? (hi |= bt) : (lo |= bt);
          }
        }
        cutMask(D, q, lo, hi, cut);
      }
    }
  } else if (kind === 'naked') { // these people fill exactly these lines
    const M = b === 'row' ? G.rowM : G.colM;
    let bits = 0;
    for (const p of a) bits |= lineBits(G, D, p, b);
    if (pop(bits) > a.length) return null;
    const m = linesMask(M, bits);
    for (let p = 0; p < G.P; p++) if (!a.includes(p)) cutMask(D, p, m[0], m[1], cut);
  } else if (kind === 'hidden') { // only these people can reach these lines
    const M = b === 'row' ? G.rowM : G.colM, m = linesMask(M, a.reduce((s, i) => s | 1 << i, 0));
    const ps = [];
    for (let p = 0; p < G.P; p++) if ((D[2 * p] & m[0]) | (D[2 * p + 1] & m[1])) ps.push(p);
    if (ps.length > a.length) return null;
    for (const p of ps) cutMask(D, p, ~m[0], ~m[1], cut);
  } else if (kind === 'block') { // standing here leaves someone nowhere to go
    const src = D.slice();
    for (let q = 0; q < G.P; q++) if (q !== a) {
      let lo = 0, hi = 0;
      for (const cell of cellsOf(src[2 * q], src[2 * q + 1])) {
        const e = G.excl[cell];
        if (!((src[2 * a] & e[0]) | (src[2 * a + 1] & e[1]))) { lo |= bitLo(cell); hi |= bitHi(cell); }
      }
      cutMask(D, q, lo, hi, cut);
    }
  } else if (kind === 'blockline') { // standing here leaves a line with nobody
    const m = (a === 'row' ? G.rowM : G.colM)[b], src = D.slice();
    for (let q = 0; q < G.P; q++) {
      let lo = 0, hi = 0;
      for (const cell of cellsOf(src[2 * q] & ~m[0], src[2 * q + 1] & ~m[1])) {
        const e = G.excl[cell];
        let ok = false;
        for (let p = 0; p < G.P && !ok; p++) if (p !== q) ok = !!((src[2 * p] & e[0] & m[0]) | (src[2 * p + 1] & e[1] & m[1]));
        if (!ok) { lo |= bitLo(cell); hi |= bitHi(cell); }
      }
      cutMask(D, q, lo, hi, cut);
    }
  } else if (kind === 'suppose') {
    const has = (D[2 * a] & bitLo(b)) | (D[2 * a + 1] & bitHi(b));
    if (!has) return null;
    const T = new Int32Array(2 * G.P);
    place(G, D, a, b, T);
    for (const m of c) apply(G, T, m);
    const why = broken(G, T);
    if (!why) return null;
    cutMask(D, a, bitLo(b), bitHi(b), cut);
  }
  return cut.length ? { cut } : null;
}

// Is this position already impossible? Returns a reason or null.
export function broken(G, D) {
  for (let p = 0; p < G.P; p++) if (!(D[2 * p] | D[2 * p + 1])) return { person: p };
  for (const axis of ['row', 'col']) {
    let s = 0;
    for (let p = 0; p < G.P; p++) s |= lineBits(G, D, p, axis);
    for (let i = 0; i < G.n; i++) if (!(s >> i & 1)) return { axis, i };
  }
  for (let i = 0; i < G.cons.length; i++) if (!G.cons[i].can(D)) return { con: i };
  return null;
}

const MOVES = new Map();
function combos(n, k) {
  const out = [];
  (function go(s, cur) {
    if (cur.length === k) { out.push(cur); return; }
    for (let i = s; i < n; i++) go(i + 1, [...cur, i]);
  })(0, []);
  return out;
}
function genericMoves(n) {
  if (MOVES.has(n)) return MOVES.get(n);
  const L = [];
  for (let p = 0; p < n; p++) L.push([4, ['block', p]]);
  for (const ax of ['row', 'col']) {
    for (let i = 0; i < n; i++) {
      L.push([2, ['hidden', [i], ax]]);
      L.push([3, ['naked', [i], ax]]);
      L.push([4, ['blockline', ax, i]]);
    }
    for (const s of combos(n, 2)) { L.push([5, ['hidden', s, ax]]); L.push([5, ['naked', s, ax]]); }
    for (const s of combos(n, 3)) { L.push([7, ['hidden', s, ax]]); L.push([7, ['naked', s, ax]]); }
  }
  MOVES.set(n, L);
  return L;
}
export function movesFor(G, max) {
  const L = [];
  for (let p = 0; p < G.P; p++) L.push([0, ['place', p]]);
  G.cons.forEach((c, i) => L.push([c.cost, ['clue', i]]));
  for (const m of genericMoves(G.n)) L.push(m);
  return L.filter((m) => m[0] <= max).sort((x, y) => x[0] - y[0]);
}
export const solved = (G, D) => { for (let p = 0; p < G.P; p++) if (size(D, p) !== 1) return false; return !broken(G, D); };

// Shortest-ish contradiction from supposing person p on cell c.
function supposition(G, D, p, c, moves, maxLen) {
  const T = new Int32Array(2 * G.P);
  place(G, D, p, c, T);
  let used = [];
  while (!broken(G, T)) {
    let hit = false;
    for (const [, m] of moves) if (apply(G, T, m)) { used.push(m); hit = true; break; }
    if (!hit || used.length > maxLen * 3 + 4) return null;
  }
  for (let i = used.length - 1; i >= 0; i--) {
    const t = used.filter((_, j) => j !== i), S = new Int32Array(2 * G.P);
    place(G, D, p, c, S);
    for (const m of t) apply(G, S, m);
    if (broken(G, S)) used = t;
  }
  return used.length <= maxLen ? used : null;
}

/**
 * Solve like a person.
 * opts.max     most expensive plain technique allowed
 * opts.suppose longest "suppose X stood here" chain allowed (0 = none)
 * opts.start   candidate state to begin from (defaults to an empty board)
 */
export function solve(G, opts = {}) {
  const { max = 7, suppose = 0, trim = true, maxSuppose = 99 } = opts;
  const moves = movesFor(G, max), inner = suppose ? movesFor(G, 4) : null;
  const start = opts.start || G.start;
  const D = start.slice();
  let path = [], sup = 0;
  for (;;) {
    let hit = false;
    for (const [cost, m] of moves) if (apply(G, D, m)) { path.push([cost, m]); hit = true; break; }
    if (hit) continue;
    if (broken(G, D)) return { ok: false, broken: true, D, path };
    if (solved(G, D)) break;
    if (!suppose || sup >= maxSuppose) return { ok: false, D, path };
    let best = null;
    for (let len = 1; len <= suppose && !best; len++) // shortest chain wins
      for (let p = 0; p < G.P && !best; p++)
        for (const c of cellsOf(D[2 * p], D[2 * p + 1])) {
          const u = supposition(G, D, p, c, inner, len);
          if (u) { best = ['suppose', p, c, u]; break; }
        }
    if (!best) return { ok: false, D, path };
    apply(G, D, best); sup++;
    path.push([8 + 2 * best[3].length, best]);
  }
  if (trim) path = trimPath(G, start, path);
  return { ok: true, D, path, score: path.reduce((s, x) => s + x[0], 0) };
}

function replay(G, start, path) {
  const D = start.slice();
  for (const [, m] of path) apply(G, D, m);
  // finishing off forced placements is free
  for (let go = true; go;) { go = false; for (let p = 0; p < G.P; p++) if (apply(G, D, ['place', p])) go = true; }
  return solved(G, D);
}
// Drop every step the solution does not need, dearest first.
export function trimPath(G, start, path) {
  const order = path.map((x, i) => [x[0], i]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).map((x) => x[1]);
  const keep = path.map(() => true);
  for (const i of order) {
    if (path[i][1][0] === 'place') continue;
    keep[i] = false;
    if (!replay(G, start, path.filter((_, j) => keep[j]))) keep[i] = true;
  }
  return path.filter((_, j) => keep[j]);
}

// The shortest honest route to the next person, from wherever the player is.
// `placed` is a list with a cell or null for each person.
export function nextPlacement(G, placed, opts) {
  const start = G.start.slice();
  placed.forEach((c, p) => { if (c !== null) place(G, start.slice(), p, c, start); });
  const s = solve(G, { ...opts, start, trim: false });
  if (!s.ok) return null;
  const reach = (path, want) => {
    const D = start.slice();
    for (let i = 0; i < path.length; i++) {
      apply(G, D, path[i][1]);
      for (let p = 0; p < G.P; p++) if (placed[p] === null && size(D, p) === 1 && (want === undefined || want === p)) return [p, i + 1];
    }
    return null;
  };
  const first = placed.findIndex((c, p) => c === null && size(start, p) === 1);
  if (first >= 0) return { person: first, cell: cellsOf(start[2 * first], start[2 * first + 1])[0], steps: [] };
  const hit = reach(s.path);
  if (!hit) return null;
  const person = hit[0];
  let path = s.path.slice(0, hit[1]);
  for (let i = path.length - 1; i >= 0; i--) {
    const t = path.filter((_, j) => j !== i);
    if (reach(t, person)) path = t;
  }
  return { person, cell: cellsOf(s.D[2 * person], s.D[2 * person + 1])[0], steps: explain(G, path, start) };
}

// ---------- truth check on a finished board ----------
export function holds(G, con, sol) {
  const D = new Int32Array(2 * G.P);
  sol.forEach((c, p) => { D[2 * p] = bitLo(c); D[2 * p + 1] = bitHi(c); });
  return con.can(D);
}

// ---------- words ----------
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export const isNote = (puz, cl) => cl.p === undefined || cl.p === puz.people.length - 1;
export function clueText(puz, cl) {
  if (cl.p === puz.people.length - 1) { // evidence about the victim
    return clueText(puz, { ...cl, p: -1 }).replace('I was', `${puz.people[cl.p].name} was found`).replace(' I forget which.', '');
  }
  const nm = (i) => puz.people[i].name, rm = (i) => 'the ' + puz.roomNames[i];
  const ob = (o) => OBJECTS[o].name;
  switch (cl.t) {
    case 'in': return `I was in ${rm(cl.room)}.`;
    case 'notin': return `I never set foot in ${rm(cl.room)}.`;
    case 'either': return `I was in ${rm(cl.rooms[0])} or ${rm(cl.rooms[1])}. I forget which.`;
    case 'by': return cl.room === undefined ? `I was beside ${article(ob(cl.obj))}.` : `I was in ${rm(cl.room)}, beside ${article(ob(cl.obj))}.`;
    case 'both': return `I was beside ${article(ob(cl.objs[0]))} and ${article(ob(cl.objs[1]))}.`;
    case 'on': return `I was on ${article(ob(cl.obj))}.`;
    case 'row': return `I was in row ${cl.i + 1}.`;
    case 'col': return `I was in column ${cl.i + 1}.`;
    case 'bare': return 'There was nothing at all beside me.';
    case 'corner': return 'I was in the corner of a room.';
    case 'dir': {
      const d = DIRS[cl.d], unit = d.axis === 'row' ? 'row' : 'column';
      return cl.k ? `I was exactly ${NUM[cl.k]} ${unit}${cl.k > 1 ? 's' : ''} ${d.word} of ${nm(cl.q)}.` : `I was somewhere further ${d.word} than ${nm(cl.q)}.`;
    }
    case 'same': return `I was in the same room as ${nm(cl.q)}.`;
    case 'diff': return `${nm(cl.q)} and I were in different rooms.`;
    case 'diag': return `${nm(cl.q)} was diagonally next to me.`;
    case 'next': return `${nm(cl.q)} and I were in neighbouring ${cl.axis === 'row' ? 'rows' : 'columns'}.`;
    case 'mid': return cl.axis === 'row' ? `My row was somewhere between ${nm(cl.q)}’s and ${nm(cl.r)}’s.` : `My column was somewhere between ${nm(cl.q)}’s and ${nm(cl.r)}’s.`;
    case 'company':
      if (cl.set === 'all') return cl.k === 0 ? 'I was alone in my room.' : `Exactly ${NUM[cl.k]} other ${cl.k > 1 ? 'people were' : 'person was'} in the room with me.`;
      return cl.k === 0 ? `Nobody else in my room wore ${WEAR[cl.set]}.` : `Exactly ${NUM[cl.k]} other ${cl.k > 1 ? 'people' : 'person'} in my room wore ${WEAR[cl.set]}.`;
    case 'someone': return `Someone else in my room was ${cl.act === 'on' ? 'on' : 'beside'} ${article(ob(cl.obj))}.`;
    case 'tally': {
      const who = { all: ['person', 'people'], hat: ['person in a hat', 'people in hats'], glasses: ['person in glasses', 'people in glasses'] }[cl.set];
      const where = cl.room !== undefined ? `in ${rm(cl.room)}` : `${cl.act === 'on' ? 'on' : 'beside'} ${article(ob(cl.obj))}`;
      if (cl.k === 0) return cl.set === 'all' ? `Nobody was ${where}.` : `Nobody in ${WEAR[cl.set]} was ${where}.`;
      return `Exactly ${NUM[cl.k]} ${who[cl.k > 1 ? 1 : 0]} ${cl.k > 1 ? 'were' : 'was'} ${where}.`;
    }
  }
  return '';
}

const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]);
export const at = (G, c) => `row ${Math.floor(c / G.n) + 1}, column ${(c % G.n) + 1}`;
const lineName = (ax) => (ax === 'row' ? 'row' : 'column');

// Replay a path and describe each step for hints and the full solution.
export function explain(G, path, start = G.start) {
  const D = start.slice(), out = [], N = (p) => G.puz.people[p].name;
  const placed = new Set();
  for (let p = 0; p < G.P; p++) if (size(D, p) === 1) placed.add(p);
  for (const [, mv] of path) {
    const s = describe(G, D, mv, N);
    const res = apply(G, D, mv);
    if (!res) continue;
    const cut = res.cut.map(([p, l, h]) => [p, cellsOf(l, h)]);
    const found = [];
    for (const [p] of cut) if (size(D, p) === 1 && !placed.has(p)) { placed.add(p); found.push([p, cellsOf(D[2 * p], D[2 * p + 1])[0]]); }
    if (mv[0] === 'place' && !found.length) continue; // just tidying the row and column
    let text = s.text;
    const few = s.people && mv[0] !== 'place' ? [...new Set(cut.map((x) => x[0]))].filter((p) => size(D, p) > 1 && size(D, p) <= 4) : [];
    if (few.length) text += ` ${few.map((p) => `${N(p)} is down to ${NUM[size(D, p)]} squares`).join(', ')}.`;
    if (found.length) text += ' ' + found.map(([p, c]) => `That leaves ${N(p)} only ${at(G, c)}.`).join(' ');
    out.push({ text, people: s.people, clue: s.clue, cut, found, kind: mv[0] });
  }
  return out;
}

function describe(G, D, mv, N) {
  const [kind, a, b, c] = mv;
  const lines = (ix, ax) => `${lineName(ax)}${ix.length > 1 ? 's' : ''} ${list(ix.map((i) => i + 1))}`;
  if (kind === 'place') return { text: `${N(a)} is settled, so nobody else can use that row or column.`, people: [a] };
  if (kind === 'clue') {
    const con = G.cons[a];
    if (con.victim) return { text: `${N(G.V)} was found with exactly one other person in the room. Squares that would break that rule are out.`, people: [G.V] };
    const cl = con.clue, q = `“${clueText(G.puz, cl)}”`;
    if (isNote(G.puz, cl)) return { text: `Scene note: ${q} Squares that would break it are out.`, people: [], clue: a };
    if (con.liar) return { text: `${N(cl.p)} says ${q} That must be true if ${N(cl.p)} is innocent, and false if ${N(cl.p)} is the one with ${N(G.V)}. Squares that fit neither story are out.`, people: [cl.p], clue: a };
    if (con.cellMask) return { text: `${N(cl.p)} says ${q} Cross off every square that doesn’t fit.`, people: [cl.p], clue: a };
    return { text: `${N(cl.p)} says ${q} Compare that with the squares still open: any that would make it impossible are out.`, people: [cl.p], clue: a };
  }
  if (kind === 'hidden') {
    const m = linesMask(b === 'row' ? G.rowM : G.colM, a.reduce((s, i) => s | 1 << i, 0)), ps = [];
    for (let p = 0; p < G.P; p++) if ((D[2 * p] & m[0]) | (D[2 * p + 1] & m[1])) ps.push(p);
    return { text: a.length === 1 ? `Someone has to be in ${lines(a, b)}, and only ${list(ps.map(N))} can be.` : `${cap(lines(a, b))} can only be filled by ${list(ps.map(N))}, so they must be there and nowhere else.`, people: ps };
  }
  if (kind === 'naked') {
    let bits = 0;
    for (const p of a) bits |= lineBits(G, D, p, b);
    const ix = [...Array(G.n).keys()].filter((i) => bits >> i & 1);
    return { text: a.length === 1 ? `Every square left for ${N(a[0])} is in ${lines(ix, b)}, so nobody else can be there.` : `${list(a.map(N))} must share ${lines(ix, b)} between them, so nobody else can be there.`, people: a };
  }
  if (kind === 'block') return { text: `Some squares would cut off every spot ${N(a)} has left. Nobody can stand on those.`, people: [a] };
  if (kind === 'blockline') return { text: `Someone has to be in ${lineName(a)} ${b + 1}. Any square that would leave that ${lineName(a)} with nobody is out.`, people: [] };
  // suppose
  const T = new Int32Array(2 * G.P), bits = [];
  place(G, D, a, b, T);
  for (const m of c) {
    const d = describe(G, T, m, N), r = apply(G, T, m);
    if (!r) continue;
    const f = r.cut.map((x) => x[0]).filter((p) => size(T, p) === 1);
    bits.push(d.text + (f.length ? ' ' + f.map((p) => `${N(p)} would have to be at ${at(G, cellsOf(T[2 * p], T[2 * p + 1])[0])}.`).join(' ') : ''));
  }
  const w = broken(G, T);
  let end;
  if (w.person !== undefined) end = `${N(w.person)} would have nowhere to go.`;
  else if (w.axis) end = `nobody could be in ${lineName(w.axis)} ${w.i + 1}.`;
  else {
    const con = G.cons[w.con];
    end = con.victim ? `${N(G.V)} could not be with exactly one other person.`
      : isNote(G.puz, con.clue) ? `the scene note “${clueText(G.puz, con.clue)}” would fail.`
        : con.liar ? `${N(con.clue.p)}’s statement would fit neither an innocent person nor the culprit.`
          : `${N(con.clue.p)}’s statement “${clueText(G.puz, con.clue)}” could not be true.`;
  }
  return { text: `Suppose ${N(a)} stood at ${at(G, b)}. ${bits.join(' ')}${bits.length ? ' Then ' : ' At once, '}${end} So ${N(a)} was not there.`, people: [a], chain: true };
}
