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
  // out of doors
  tree: { name: 'oak tree', stand: false, group: 'tree' },
  pine: { name: 'pine tree', stand: false, group: 'tree' },
  palm: { name: 'palm tree', stand: false, group: 'tree' },
  cactus: { name: 'cactus', stand: false },
  bush: { name: 'bush', stand: false },
  boulder: { name: 'boulder', stand: false },
  cow: { name: 'cow', stand: false, group: 'animal' },
  horse: { name: 'horse', stand: false, group: 'animal' },
  sheep: { name: 'sheep', stand: false, group: 'animal' },
  dog: { name: 'dog', stand: false, group: 'animal' },
  goose: { name: 'goose', stand: false, group: 'animal' },
  flamingo: { name: 'flamingo', stand: false, group: 'animal' },
  camel: { name: 'camel', stand: false, group: 'animal' },
  tortoise: { name: 'tortoise', stand: false, group: 'animal' },
  zebra: { name: 'zebra', stand: false, group: 'animal' },
  elephant: { name: 'elephant', stand: false, group: 'animal' },
  car: { name: 'car', stand: false, group: 'vehicle' },
  camper: { name: 'camper van', stand: false, group: 'vehicle' },
  tractor: { name: 'tractor', stand: false, group: 'vehicle' },
  jeep: { name: 'jeep', stand: false, group: 'vehicle' },
  bicycle: { name: 'bicycle', stand: false, group: 'vehicle' },
  engine: { name: 'steam engine', stand: false, group: 'vehicle' },
  tent: { name: 'tent', stand: false },
  campfire: { name: 'campfire', stand: false },
  haybale: { name: 'hay bale', stand: false },
  beehive: { name: 'beehive', stand: false },
  well: { name: 'well', stand: false },
  fountain: { name: 'fountain', stand: false },
  signpost: { name: 'signpost', stand: false },
  stall: { name: 'market stall', stand: false },
  blanket: { name: 'picnic blanket', stand: true },
  deckchair: { name: 'deckchair', stand: true },
  bench: { name: 'bench', stand: true },
  flowers: { name: 'flower bed', stand: true, prep: 'in' },
  rowboat: { name: 'rowboat', stand: true, prep: 'in' },
  water: { name: 'water', stand: false }, // each case says whether people can wade: see canStand
};
export const canStand = (puz, o) => (o === 'water' ? !!puz.wade : OBJECTS[o].stand);
// "@animal" and the like mean any object in that group.
export const GROUPS = { animal: 'animal', vehicle: 'vehicle', tree: 'tree' };
export const isKind = (o, want) => o !== null && o !== undefined && (o === want || (want[0] === '@' && OBJECTS[o].group === want.slice(1)));

const DIRS = {
  N: { axis: 'row', sign: -1, word: 'north' },
  S: { axis: 'row', sign: 1, word: 'south' },
  W: { axis: 'col', sign: -1, word: 'west' },
  E: { axis: 'col', sign: 1, word: 'east' },
};
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const WEAR = { hat: 'a hat', glasses: 'glasses', scarf: 'a scarf' };
// Ways of sorting people: [one, several]
export const SETS = {
  all: ['person', 'people'], hat: ['person in a hat', 'people in hats'], glasses: ['person in glasses', 'people in glasses'],
  scarf: ['person in a scarf', 'people in scarves'], beard: ['person with a beard', 'people with beards'], woman: ['woman', 'women'], man: ['man', 'men'],
};
const article = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w;

// ---------- cell sets ----------
// A set of squares is W 32-bit words (one word for 5x5, five for 12x12).
// A state D holds one set per person: the squares they could still be on.
function pop(x) {
  x -= (x >>> 1) & 0x55555555;
  x = (x & 0x33333333) + ((x >>> 2) & 0x33333333);
  return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
function maskOf(W, cells) {
  const m = new Int32Array(W);
  for (const c of cells) m[c >> 5] |= 1 << (c & 31);
  return m;
}
export function cellsOf(G, D, p) {
  const out = [], W = G.W;
  for (let w = 0; w < W; w++) for (let x = D[p * W + w]; x; x &= x - 1) out.push(w * 32 + 31 - Math.clz32(x & -x));
  return out;
}
export const meets = (D, o, m) => { for (let w = 0; w < m.length; w++) if (D[o + w] & m[w]) return true; return false; };
export const inside = (D, o, m) => { for (let w = 0; w < m.length; w++) if (D[o + w] & ~m[w]) return false; return true; };
export function size(G, D, p) { let n = 0; for (let w = 0, o = p * G.W; w < G.W; w++) n += pop(D[o + w]); return n; }

// ---------- compile ----------
// The floor plan side is cached per scene, so trying new statements is cheap.
function geometry(puz) {
  const n = puz.n, nn = n * n, W = Math.ceil(nn / 32);
  const room = [], obj = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { room.push(puz.rooms[r].charCodeAt(c) - 97); obj.push(null); }
  for (const [k, cells] of Object.entries(puz.objects)) for (const c of cells) obj[c] = k;
  const all = [...Array(nn).keys()], open = all.filter((c) => !obj[c] || canStand(puz, obj[c]));
  const P = puz.people.length, V = P - 1; // the victim is always last
  const line = (f) => [...Array(n).keys()].map((i) => maskOf(W, all.filter((c) => f(c) === i)));
  const rowM = line((c) => Math.floor(c / n)), colM = line((c) => c % n);
  const nRooms = puz.roomNames.length, roomM = [...Array(nRooms).keys()].map((i) => maskOf(W, all.filter((c) => room[c] === i)));
  const excl = all.map((c) => maskOf(W, all.filter((d) => d % n !== c % n && Math.floor(d / n) !== Math.floor(c / n))));
  const near = all.map((c) => {
    const r = Math.floor(c / n), k = c % n, o = [];
    if (r > 0) o.push(c - n); if (r < n - 1) o.push(c + n);
    if (k > 0) o.push(c - 1); if (k < n - 1) o.push(c + 1);
    return o.filter((d) => room[d] === room[c]);
  });
  const start = new Int32Array(W * P), om = maskOf(W, open);
  for (let p = 0; p < P; p++) start.set(om, p * W);
  return { n, nn, W, room, obj, open, P, V, rowM, colM, roomM, excl, near, nRooms, start, tables: new Map(), made: new Map(), everyone: [...Array(P).keys()] };
}
export function compile(puz, base) {
  const G = { ...(base || geometry(puz)), puz };
  const make = (cl) => {
    const key = JSON.stringify(cl) + (puz.liar ? '!' : '');
    let con = G.made.get(key);
    if (!con) { con = makeConstraint(G, cl); G.made.set(key, con); }
    return con;
  };
  G.make = make;
  G.cons = puz.clues.map(make);
  if (!G.made.has('victim')) G.made.set('victim', Object.assign(countCon(G, G.V, G.everyone, 1), { victim: true, who: G.everyone }));
  G.cons.push(G.made.get('victim'));
  return G;
}

export function peopleSet(G, set) {
  return G.everyone.filter((i) => set === 'all' || G.puz.people[i][set]);
}

// Squares where a single-person clue is satisfied.
export function cellTest(G, cl) {
  const { n, room, obj, near } = G;
  const by = (c, o) => near[c].some((d) => isKind(obj[d], o)), here = (c) => cl.room === undefined || room[c] === cl.room;
  switch (cl.t) {
    case 'in': return (c) => room[c] === cl.room;
    case 'notin': return (c) => room[c] !== cl.room;
    case 'either': return (c) => cl.rooms.includes(room[c]);
    case 'by': return (c) => here(c) && by(c, cl.obj);
    case 'both': return (c) => by(c, cl.objs[0]) && by(c, cl.objs[1]);
    case 'on': return (c) => here(c) && isKind(obj[c], cl.obj);
    case 'row': return (c) => Math.floor(c / n) === cl.i;
    case 'col': return (c) => c % n === cl.i;
    case 'inline': { // something of that kind somewhere in the same row or column
      const f = cl.axis === 'row' ? (c) => Math.floor(c / n) : (c) => c % n, has = new Set();
      obj.forEach((o, c) => { if (isKind(o, cl.obj)) has.add(f(c)); });
      return (c) => has.has(f(c));
    }
    case 'bare': return (c) => !near[c].some((d) => obj[d]);
    case 'edge': return (c) => c < n || c >= n * n - n || c % n === 0 || c % n === n - 1;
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
    // "next to" never reaches through a wall, diagonals included
    case 'diag': return (a, b) => room[a] === room[b] && Math.abs(R(a) - R(b)) === 1 && Math.abs(C(a) - C(b)) === 1;
    case 'next': return cl.axis === 'row' ? (a, b) => Math.abs(R(a) - R(b)) === 1 : (a, b) => Math.abs(C(a) - C(b)) === 1;
    default: return null;
  }
}

function makeConstraint(G, cl) {
  let con;
  const ct = cellTest(G, cl), rt = relTest(G, cl);
  if (ct) con = cellCon(G, cl.p, ct);
  else if (rt) con = relCon(G, cl, rt);
  else if (cl.t === 'mid') con = midCon(G, cl);
  else if (cl.t === 'company') con = countCon(G, cl.p, peopleSet(G, cl.set), cl.k);
  else if (cl.t === 'beyond') con = beyondCon(G, cl);
  else if (cl.t === 'someone') con = someoneCon(G, cl);
  else if (cl.t === 'tally') con = tallyCon(G, cl);
  else throw new Error('unknown clue ' + cl.t);
  con.who ??= G.everyone;
  if (G.puz.liar && cl.p !== undefined && cl.p !== G.V) con = liarCon(G, cl.p, con);
  con.clue = cl;
  return con;
}

// Each constraint offers two *necessary* tests on a state:
//   can(D)    the clue could still be true
//   cannot(D) the clue could still be false (used when one suspect is lying)
// and may offer trim(D, drop), a fast way to find squares that no longer work.
function cellCon(G, p, test) {
  const m = maskOf(G.W, G.open.filter(test)), o = p * G.W;
  return { cost: 1, who: [p], cellMask: m, can: (D) => meets(D, o, m), cannot: (D) => !inside(D, o, m) };
}
function relCon(G, cl, test) {
  const { p, q } = cl, { W, nn, open, excl } = G, po = p * W, qo = q * W;
  const key = [cl.t, cl.d, cl.k, cl.axis].join();
  let T = G.tables.get(key);
  if (!T) { // squares for q given p's square, and the reverse, minus shared lines
    const clear = (a, b) => excl[a][b >> 5] >> (b & 31) & 1, seq = [...Array(nn).keys()];
    T = { yes: seq.map((a) => maskOf(W, open.filter((b) => clear(a, b) && test(a, b)))), no: seq.map((a) => maskOf(W, open.filter((b) => clear(a, b) && !test(a, b)))), back: seq.map((b) => maskOf(W, open.filter((a) => clear(a, b) && test(a, b)))) };
    G.tables.set(key, T);
  }
  const run = (M) => (D) => {
    for (let w = 0; w < W; w++) for (let x = D[po + w]; x; x &= x - 1) if (meets(D, qo, M[w * 32 + 31 - Math.clz32(x & -x)])) return true;
    return false;
  };
  return {
    cost: 2, who: [p, q], can: run(T.yes), cannot: run(T.no),
    trim: (D, drop) => {
      for (let w = 0; w < W; w++) for (let x = D[po + w]; x; x &= x - 1) { const a = w * 32 + 31 - Math.clz32(x & -x); if (!meets(D, qo, T.yes[a])) drop[po + w] |= x & -x; }
      for (let w = 0; w < W; w++) for (let x = D[qo + w]; x; x &= x - 1) { const b = w * 32 + 31 - Math.clz32(x & -x); if (!meets(D, po, T.back[b])) drop[qo + w] |= x & -x; }
    },
  };
}
export function lineBits(G, D, p, axis) {
  const M = axis === 'row' ? G.rowM : G.colM, o = p * G.W;
  let s = 0;
  for (let i = 0; i < G.n; i++) if (meets(D, o, M[i])) s |= 1 << i;
  return s;
}
// Further north (or south, west, east) than every one of a group of people.
function beyondCon(G, cl) {
  const [axis, sign] = [DIRS[cl.d].axis, DIRS[cl.d].sign], others = peopleSet(G, cl.set).filter((q) => q !== cl.p);
  const run = (want) => (D) => {
    const a = lineBits(G, D, cl.p, axis), them = others.map((q) => lineBits(G, D, q, axis));
    for (let i = 0; i < G.n; i++) if (a >> i & 1) {
      const past = (1 << i) - 1, before = ~((2 << i) - 1), ok = sign > 0 ? past : before, not = sign > 0 ? before : past;
      if (want ? them.every((b) => b & ok) : them.some((b) => b & not)) return true;
    }
    return false;
  };
  return { cost: 3, who: [cl.p, ...others], can: run(true), cannot: run(false) };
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
// Try every square p could be on; f(D, square, room mask, allowed squares)
function somewhere(G, p, f) {
  const W = G.W, o = p * W;
  return (D) => {
    for (let w = 0; w < W; w++) for (let x = D[o + w]; x; x &= x - 1) {
      const a = w * 32 + 31 - Math.clz32(x & -x);
      if (f(D, G.roomM[G.room[a]], G.excl[a])) return true;
    }
    return false;
  };
}
function countCon(G, p, set, k) {
  const others = set.filter((q) => q !== p), W = G.W;
  const run = (want) => somewhere(G, p, (D, m, e) => {
    let must = 0, may = 0;
    for (const q of others) {
      let yes = 0, no = 0;
      for (let w = 0, o = q * W; w < W; w++) { const l = D[o + w] & e[w]; yes |= l & m[w]; no |= l & ~m[w]; }
      if (yes) { may++; if (!no) must++; }
    }
    return want ? must <= k && k <= may : !(must === k && may === k);
  });
  return { cost: 3, can: run(true), cannot: run(false) };
}
export function whereMask(G, cl) {
  if (cl.room !== undefined) return G.roomM[cl.room];
  const t = !cl.act ? () => true : cl.act === 'on' ? (c) => isKind(G.obj[c], cl.obj) : (c) => G.near[c].some((d) => isKind(G.obj[d], cl.obj));
  return maskOf(G.W, G.open.filter(t));
}
function someoneCon(G, cl) {
  const s = whereMask(G, cl), p = cl.p, W = G.W, others = peopleSet(G, cl.set || 'all').filter((q) => q !== p);
  const run = (want) => somewhere(G, p, (D, m, e) => {
    let may = false, must = false;
    for (const q of others) {
      let yes = 0, no = 0;
      for (let w = 0, o = q * W; w < W; w++) { const l = D[o + w] & e[w], g = m[w] & s[w]; yes |= l & g; no |= l & ~g; }
      if (yes) { may = true; if (!no) must = true; }
    }
    return want ? may : !must;
  });
  return { cost: 3, can: run(true), cannot: run(false) };
}
function tallyCon(G, cl) {
  const m = whereMask(G, cl), set = peopleSet(G, cl.set);
  return {
    cost: 3, who: set,
    can: (D) => {
      let must = 0, may = 0;
      for (const q of set) if (meets(D, q * G.W, m)) { may++; if (inside(D, q * G.W, m)) must++; }
      return must <= cl.k && cl.k <= may;
    },
  };
}
// Perjury cases: the culprit's statement is false, everyone else's is true.
function liarCon(G, s, inner) {
  const V = G.V, W = G.W;
  const find = (want) => somewhere(G, s, (D, m, e) => {
    for (let w = 0, o = V * W; w < W; w++) if (D[o + w] & e[w] & (want ? m[w] : ~m[w])) return true;
    return false;
  });
  const same = find(true), apart = find(false);
  return {
    cost: inner.cost + 2, liar: true, story: { inner, same, apart, s }, who: [...new Set([...inner.who, s, V])],
    can: (D) => (inner.can(D) && apart(D)) || (inner.cannot(D) && same(D)),
  };
}

// ---------- techniques ----------
// A move is a small array: [kind, ...args]. apply() runs it on D in place and
// returns null (nothing learned) or [[person, removed squares as words]].
export function place(G, D, q, c, out) {
  const W = G.W, e = G.excl[c];
  for (let p = 0, i = 0; p < G.P; p++) for (let w = 0; w < W; w++, i++) out[i] = D[i] & e[w];
  for (let w = 0; w < W; w++) out[q * W + w] = 0;
  out[q * W + (c >> 5)] = 1 << (c & 31);
}
const tmp = new Int32Array(64), dropBuf = new Int32Array(64);

function cutMask(G, D, p, m, cut, flip) { // remove m (or everything but m) from p
  const W = G.W, o = p * W;
  let any = 0;
  for (let w = 0; w < W; w++) any |= D[o + w] & (flip ? ~m[w] : m[w]);
  if (!any) return;
  const gone = new Int32Array(W);
  for (let w = 0; w < W; w++) { gone[w] = D[o + w] & (flip ? ~m[w] : m[w]); D[o + w] ^= gone[w]; }
  cut.push([p, gone]);
}
function linesMask(G, axis, bits) {
  const M = axis === 'row' ? G.rowM : G.colM, m = new Int32Array(G.W);
  for (let i = 0; i < G.n; i++) if (bits >> i & 1) for (let w = 0; w < G.W; w++) m[w] |= M[i][w];
  return m;
}
const only = (D, o, e, m, W) => { for (let w = 0; w < W; w++) if (D[o + w] & e[w] & (m ? m[w] : -1)) return true; return false; };

export function apply(G, D, mv) {
  const cut = [], W = G.W, [kind, a, b, c] = mv;
  if (kind === 'place') {
    if (size(G, D, a) !== 1) return null;
    const e = G.excl[cellsOf(G, D, a)[0]];
    for (let p = 0; p < G.P; p++) if (p !== a) cutMask(G, D, p, e, cut, true);
  } else if (kind === 'clue') {
    const con = G.cons[a];
    if (con.cellMask) cutMask(G, D, con.who[0], con.cellMask, cut, true);
    else {
      const drop = dropBuf.fill(0);
      const who = b || con.who; // b: look at these people only
      if (con.trim) con.trim(D, drop);
      else for (const q of who) for (let w = 0; w < W; w++) for (let x = D[q * W + w]; x; x &= x - 1) {
        place(G, D, q, w * 32 + 31 - Math.clz32(x & -x), tmp);
        if (!con.can(tmp)) drop[q * W + w] |= x & -x;
      }
      for (const q of who) cutMask(G, D, q, drop.slice(q * W, q * W + W), cut);
    }
  } else if (kind === 'naked') { // these people fill exactly these lines
    let bits = 0;
    for (const p of a) bits |= lineBits(G, D, p, b);
    if (pop(bits) > a.length) return null;
    const m = linesMask(G, b, bits);
    for (let p = 0; p < G.P; p++) if (!a.includes(p)) cutMask(G, D, p, m, cut);
  } else if (kind === 'hidden') { // only these people can reach these lines
    const m = linesMask(G, b, a.reduce((s, i) => s | 1 << i, 0)), ps = G.everyone.filter((p) => meets(D, p * W, m));
    if (ps.length > a.length) return null;
    for (const p of ps) cutMask(G, D, p, m, cut, true);
  } else if (kind === 'block') { // standing here leaves someone nowhere to go
    const src = D.slice();
    for (let q = 0; q < G.P; q++) if (q !== a) cutMask(G, D, q, maskOf(W, cellsOf(G, src, q).filter((x) => !only(src, a * W, G.excl[x], null, W))), cut);
  } else if (kind === 'blockline') { // standing here leaves a line with nobody
    const m = (a === 'row' ? G.rowM : G.colM)[b], src = D.slice();
    const can = G.everyone.filter((p) => meets(src, p * W, m));
    if (can.length > 4) return null; // people only spot this when few are left
    for (let q = 0; q < G.P; q++) cutMask(G, D, q, maskOf(W, cellsOf(G, src, q).filter((x) => !(m[x >> 5] >> (x & 31) & 1) && !can.some((p) => p !== q && only(src, p * W, G.excl[x], m, W)))), cut);
  } else if (kind === 'suppose') {
    if (!(D[a * W + (b >> 5)] >> (b & 31) & 1)) return null;
    const T = new Int32Array(W * G.P);
    place(G, D, a, b, T);
    for (const m of c) apply(G, T, m);
    if (!broken(G, T)) return null;
    cutMask(G, D, a, maskOf(W, [b]), cut);
  }
  return cut.length ? cut : null;
}

function stuck(G, D) { // a person or a line with nothing left
  for (let p = 0; p < G.P; p++) if (!size(G, D, p)) return { person: p };
  for (const axis of ['row', 'col']) {
    let s = 0;
    for (let p = 0; p < G.P; p++) s |= lineBits(G, D, p, axis);
    for (let i = 0; i < G.n; i++) if (!(s >> i & 1)) return { axis, i };
  }
  return null;
}
// Is this position already impossible? Returns a reason or null.
export function broken(G, D) {
  const s = stuck(G, D);
  if (s) return s;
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
// [cost, move, whose squares it depends on (null: everyone's)]
function genericMoves(n) {
  if (MOVES.has(n)) return MOVES.get(n);
  const L = [];
  for (let p = 0; p < n; p++) L.push([4, ['block', p], [p]]);
  for (const ax of ['row', 'col']) {
    for (let i = 0; i < n; i++) L.push([2, ['hidden', [i], ax], null], [3, ['naked', [i], ax], [i]], [4, ['blockline', ax, i], null]);
    for (const s of combos(n, 2)) L.push([5, ['hidden', s, ax], null], [5, ['naked', s, ax], s]);
    for (const s of combos(n, 3)) L.push([7, ['hidden', s, ax], null], [7, ['naked', s, ax], s]);
  }
  MOVES.set(n, L);
  return L;
}
export function movesFor(G, max, quick) {
  const L = [];
  for (let p = 0; p < G.P; p++) L.push([0, ['place', p], [p]]);
  G.cons.forEach((c, i) => L.push([c.cost, ['clue', i], c.who]));
  for (const m of genericMoves(G.n)) L.push(m);
  return L.filter((m) => m[0] <= max && !(quick && m[1][0].startsWith('block'))).sort((x, y) => x[0] - y[0]);
}
export const solved = (G, D) => { for (let p = 0; p < G.P; p++) if (size(G, D, p) !== 1) return false; return !broken(G, D); };

// Remembers what has changed since each move last came up empty.
function tracker(G, moves) {
  const last = new Int32Array(moves.length).fill(-1), seen = new Int32Array(G.P);
  let now = 0;
  return {
    begin(changed) { last.fill(0); seen.fill(0); now = 1; for (const p of changed) seen[p] = 1; },
    stale(i) { const w = moves[i][2]; if (w) { for (const p of w) if (seen[p] > last[i]) return true; } else for (let p = 0; p < G.P; p++) if (seen[p] > last[i]) return true; return last[i] < 0; },
    none(i) { last[i] = now; },
    hit(cut) { now++; for (const x of cut) seen[x[0]] = now; },
  };
}

// The shortest contradiction found from supposing person p on cell c.
function supposition(G, D, p, c, moves, tr, maxLen) {
  const T = new Int32Array(G.W * G.P);
  place(G, D, p, c, T);
  const changed = [];
  for (let q = 0; q < G.P; q++) for (let w = 0; w < G.W; w++) if (T[q * G.W + w] !== D[q * G.W + w]) { changed.push(q); break; }
  tr.begin(changed);
  let used = [];
  search: for (;;) {
    if (stuck(G, T)) break;
    let hit = false;
    for (let i = 0; i < moves.length; i++) {
      if (!tr.stale(i)) continue;
      const m = moves[i][1];
      if (m[0] === 'clue' && !G.cons[m[1]].can(T)) break search;
      const cut = apply(G, T, m);
      tr.none(i);
      if (cut) { used.push(m); tr.hit(cut); hit = true; break; }
    }
    if (!hit || used.length > maxLen * 3 + 3) return null;
  }
  for (let i = used.length - 1; i >= 0; i--) {
    const t = used.filter((_, j) => j !== i), S = new Int32Array(G.W * G.P);
    place(G, D, p, c, S);
    for (const m of t) apply(G, S, m);
    if (broken(G, S)) used = t;
  }
  return used.length <= maxLen ? used : null;
}

const TEST_FEW = 5; // what-ifs are only worth trying on someone with few squares left

/**
 * Solve like a person.
 * opts.max     most expensive plain technique allowed
 * opts.suppose longest "suppose X stood here" chain allowed (0 = none)
 * opts.start   candidate state to begin from (defaults to an empty board)
 * opts.near    give up early if more squares than this are open (generator only)
 */
export function solve(G, opts = {}) {
  const { max = 7, suppose = 0, trim = true, maxSuppose = 99, near = Infinity } = opts;
  const moves = movesFor(G, max), inner = suppose ? movesFor(G, 5, true).filter((m) => m[0] < 5 || m[1][0] === 'clue') : null;
  const start = opts.start || G.start, D = start.slice(), tr = tracker(G, moves), tr2 = inner && tracker(G, inner);
  let path = [], sup = 0;
  for (;;) {
    let hit = false;
    for (let i = 0; i < moves.length; i++) {
      if (!tr.stale(i)) continue;
      const cut = apply(G, D, moves[i][1]);
      tr.none(i);
      if (cut) { path.push([moves[i][0], moves[i][1]]); tr.hit(cut); hit = true; break; }
    }
    if (hit) continue;
    if (broken(G, D)) return { ok: false, broken: true, D, path };
    let open = 0;
    for (let p = 0; p < G.P; p++) open += size(G, D, p);
    if (open === G.P) break;
    if (!suppose || sup >= maxSuppose || open > near) return { ok: false, D, path, open };
    let best = null;
    const order = G.everyone.filter((p) => { const k = size(G, D, p); return k > 1 && k <= TEST_FEW; }).sort((x, y) => size(G, D, x) - size(G, D, y));
    hunt: for (const p of order) for (const c of cellsOf(G, D, p)) {
      const u = supposition(G, D, p, c, inner, tr2, suppose);
      if (u && (!best || u.length < best[3].length)) { best = ['suppose', p, c, u]; if (u.length < 2) break hunt; }
    }
    if (!best) return { ok: false, D, path, open };
    tr.hit(apply(G, D, best)); sup++;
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

// ---------- truth check on a finished board ----------
export function holds(G, con, sol) {
  const D = new Int32Array(G.W * G.P);
  sol.forEach((c, p) => { D[p * G.W + (c >> 5)] = 1 << (c & 31); });
  return con.can(D);
}

// ---------- words ----------
export const roomName = (r) => (/^(Studio|First)/.test(r) ? r : `the ${r}`);
export const isNote = (puz, cl) => cl.p === undefined || cl.p === puz.people.length - 1;
// Out of doors there are areas, not rooms.
export const outside = (puz, s) => (puz.outdoor ? s.replace(/\bA room\b/g, 'An area').replace(/\ba room\b/g, 'an area').replace(/\brooms\b/g, 'areas').replace(/\broom\b(?! for)/g, 'area').replace('crossing a wall', 'crossing a boundary') : s);
const kindName = (o) => (o === 'water' ? 'water' : article(o[0] === '@' ? GROUPS[o.slice(1)] : OBJECTS[o].name));
const standing = (o) => (o === 'water' ? 'in the water' : `${OBJECTS[o].prep || 'on'} ${kindName(o)}`);
/** "in the Orchard", "beside an animal", "on a bench" */
export const placeWords = (puz, cl) => (cl.room !== undefined ? `in ${roomName(puz.roomNames[cl.room])}` : cl.act === 'on' ? standing(cl.obj) : `beside ${kindName(cl.obj)}`);
const had = (set) => (set === 'beard' ? 'had a beard' : `wore ${WEAR[set]}`);

export function clueText(puz, cl) { return outside(puz, words(puz, cl)); }
function words(puz, cl) {
  if (cl.p === puz.people.length - 1) { // evidence about the victim
    return words(puz, { ...cl, p: -1 }).replace('I was', `${puz.people[cl.p].name} was found`).replace(' I forget which.', '');
  }
  const nm = (i) => puz.people[i].name, rm = (i) => roomName(puz.roomNames[i]);
  switch (cl.t) {
    case 'in': return `I was in ${rm(cl.room)}.`;
    case 'notin': return `I never set foot in ${rm(cl.room)}.`;
    case 'either': return `I was in ${rm(cl.rooms[0])} or ${rm(cl.rooms[1])}. I forget which.`;
    case 'by': return cl.room === undefined ? `I was beside ${kindName(cl.obj)}.` : `I was in ${rm(cl.room)}, beside ${kindName(cl.obj)}.`;
    case 'both': return `I was beside ${kindName(cl.objs[0])} and ${kindName(cl.objs[1])}.`;
    case 'on': return cl.room === undefined ? `I was ${standing(cl.obj)}.` : `I was in ${rm(cl.room)}, ${standing(cl.obj)}.`;
    case 'edge': return puz.outdoor ? 'I was at the very edge of the map.' : 'I was against one of the building’s outer walls.';
    case 'inline': return `There was ${kindName(cl.obj)} somewhere in my ${cl.axis === 'row' ? 'row' : 'column'}.`;
    case 'beyond': return `I was further ${DIRS[cl.d].word} than every ${puz.people[cl.p]?.[cl.set] ? 'other ' : ''}${SETS[cl.set][0]}.`;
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
    case 'diag': return `${nm(cl.q)} was in my room, diagonally next to me.`;
    case 'next': return `${nm(cl.q)} and I were exactly one ${cl.axis === 'row' ? 'row' : 'column'} apart.`;
    case 'mid': return cl.axis === 'row' ? `My row was somewhere between ${nm(cl.q)}’s and ${nm(cl.r)}’s.` : `My column was somewhere between ${nm(cl.q)}’s and ${nm(cl.r)}’s.`;
    case 'company':
      if (cl.set === 'all') return cl.k === 0 ? 'I was alone in my room.' : `Exactly ${NUM[cl.k]} other ${cl.k > 1 ? 'people were' : 'person was'} in the room with me.`;
      if (cl.set === 'woman' || cl.set === 'man') {
        const other = puz.people[cl.p]?.[cl.set] ? 'other ' : '', [a, b] = SETS[cl.set];
        return cl.k === 0 ? `There were no ${other}${b} in my room.` : `Exactly ${NUM[cl.k]} ${other}${cl.k > 1 ? `${b} were` : `${a} was`} in the room with me.`;
      }
      return cl.k === 0 ? `Nobody else in my room ${had(cl.set)}.` : `Exactly ${NUM[cl.k]} other ${cl.k > 1 ? 'people' : 'person'} in my room ${had(cl.set)}.`;
    case 'someone': {
      if (!cl.set) return `Someone else in my room was ${placeWords(puz, cl)}.`;
      const other = puz.people[cl.p]?.[cl.set], sex = cl.set === 'woman' || cl.set === 'man', one = SETS[cl.set][0];
      if (!cl.act) return `At least one ${!sex || other ? 'other ' : ''}${one} was in the room with me.`;
      return `${sex ? `${other ? 'Another' : 'A'} ${one}` : `Someone else ${one.replace('person ', '')}`} in my room was ${placeWords(puz, cl)}.`;
    }
    case 'tally': {
      const who = SETS[cl.set], where = placeWords(puz, cl);
      if (cl.k === 0) return cl.set === 'all' ? `Nobody was ${where}.` : cl.set === 'woman' || cl.set === 'man' ? `No ${SETS[cl.set][0]} was ${where}.` : `Nobody ${SETS[cl.set][0].replace('person ', '')} was ${where}.`;
      return `Exactly ${NUM[cl.k]} ${who[cl.k > 1 ? 1 : 0]} ${cl.k > 1 ? 'were' : 'was'} ${where}.`;
    }
  }
  return '';
}
