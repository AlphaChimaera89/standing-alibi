// Independent referee. Shares no logic with the solver: it re-reads each
// statement from scratch and brute-forces every possible arrangement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, solve } from '../src/engine.js';
import { explain } from '../src/explain.js';
import { expand, nextPerson } from '../src/guide.js';
import { TIERS } from '../src/world.js';

const STAND = ['chair', 'rug', 'bunk', 'blanket', 'deckchair', 'bench', 'flowers', 'rowboat'];
const KINDS = {
  '@animal': ['cow', 'horse', 'sheep', 'dog', 'goose', 'flamingo', 'camel', 'tortoise', 'zebra', 'elephant'],
  '@vehicle': ['car', 'camper', 'tractor', 'jeep', 'bicycle', 'engine'], '@tree': ['tree', 'pine', 'palm'],
};
const is = (o, want) => o !== undefined && (KINDS[want] ? KINDS[want].includes(o) : o === want);
function referee(cs) {
  const n = cs.n, V = n - 1, thing = {};
  for (const k in cs.objects) cs.objects[k].forEach((c) => { assert.ok(!(c in thing)); thing[c] = k; });
  const row = (c) => (c - (c % n)) / n, col = (c) => c % n, room = (c) => cs.rooms[row(c)].charCodeAt(col(c)) - 97;
  const beside = (c) => {
    const o = [];
    for (let d = 0; d < n * n; d++) if (Math.abs(row(c) - row(d)) + Math.abs(col(c) - col(d)) === 1 && room(c) === room(d)) o.push(d);
    return o;
  };
  const nextTo = (c, o) => beside(c).some((d) => is(thing[d], o));
  const spot = (c, cl) => (!cl.act ? true : cl.act === 'on' ? is(thing[c], cl.obj) : nextTo(c, cl.obj));
  const wears = (i, set) => set === 'all' || cs.people[i][set];
  const truth = (cl, S) => {
    const me = S[cl.p], him = S[cl.q];
    const roomies = () => S.map((_, i) => i).filter((i) => i !== cl.p && room(S[i]) === room(me));
    switch (cl.t) {
      case 'in': return room(me) === cl.room;
      case 'notin': return room(me) !== cl.room;
      case 'either': return room(me) === cl.rooms[0] || room(me) === cl.rooms[1];
      case 'by': return nextTo(me, cl.obj) && (cl.room === undefined || room(me) === cl.room);
      case 'both': return nextTo(me, cl.objs[0]) && nextTo(me, cl.objs[1]);
      case 'on': return thing[me] === cl.obj && (cl.room === undefined || room(me) === cl.room);
      case 'edge': return row(me) === 0 || col(me) === 0 || row(me) === n - 1 || col(me) === n - 1;
      case 'row': return row(me) === cl.i;
      case 'col': return col(me) === cl.i;
      case 'inline': return Object.keys(thing).some((d) => is(thing[d], cl.obj) && (cl.axis === 'row' ? row(+d) === row(me) : col(+d) === col(me)));
      case 'beyond': return S.every((c, i) => i === cl.p || !wears(i, cl.set) || { N: row(me) < row(c), S: row(me) > row(c), W: col(me) < col(c), E: col(me) > col(c) }[cl.d]);
      case 'bare': return beside(me).every((d) => !thing[d]);
      case 'corner': {
        const b = beside(me), ud = b.filter((d) => col(d) === col(me)).length, lr = b.filter((d) => row(d) === row(me)).length;
        return ud < 2 && lr < 2;
      }
      case 'dir': {
        const gap = { N: row(him) - row(me), S: row(me) - row(him), W: col(him) - col(me), E: col(me) - col(him) }[cl.d];
        return cl.k ? gap === cl.k : gap > 0;
      }
      case 'same': return room(me) === room(him);
      case 'diff': return room(me) !== room(him);
      case 'diag': return room(me) === room(him) && Math.abs(row(me) - row(him)) === 1 && Math.abs(col(me) - col(him)) === 1;
      case 'next': return Math.abs(cl.axis === 'row' ? row(me) - row(him) : col(me) - col(him)) === 1;
      case 'mid': { const f = cl.axis === 'row' ? row : col; return (f(me) - f(him)) * (f(S[cl.r]) - f(me)) > 0; }
      case 'company': return roomies().filter((i) => wears(i, cl.set)).length === cl.k;
      case 'someone': return roomies().some((i) => wears(i, cl.set || 'all') && spot(S[i], cl));
      case 'tally': return S.filter((c, i) => wears(i, cl.set) && (cl.room !== undefined ? room(c) === cl.room : spot(c, cl))).length === cl.k;
    }
    throw new Error(cl.t);
  };
  // Try each suspect as the culprit in turn. That settles which statements are
  // true, and then it is a plain search: always place whoever has the fewest
  // squares left, and drop squares that contradict the people already placed.
  const found = [], two = (cl) => ['dir', 'same', 'diff', 'diag', 'next'].includes(cl.t), one = (cl) => ['in', 'notin', 'either', 'by', 'both', 'on', 'row', 'col', 'bare', 'corner', 'edge', 'inline'].includes(cl.t);
  const open = [...Array(n * n).keys()].filter((c) => !(c in thing) || STAND.includes(thing[c]) || (cs.wade && thing[c] === 'water'));
  let nodes = 0;
  for (let guilty = 0; guilty < V; guilty++) {
    const want = (cl) => !(cs.liar && cl.p === guilty);
    const S = Array(n), start = S.fill(null).map((_, p) => open.filter((c) => cs.clues.every((cl) => !one(cl) || cl.p !== p || truth(cl, Object.assign([], { [p]: c })) === want(cl))));
    const counts = cs.clues.filter((cl) => ['company', 'someone', 'tally'].includes(cl.t));
    const fits = (S, dom) => { // could the head-counts still come out right?
      const could = (i, f) => (S[i] !== null ? f(S[i]) : dom[i].some(f)), must = (i, f) => (S[i] !== null ? f(S[i]) : dom[i].every(f));
      const range = (who, f) => [who.filter((i) => must(i, f)).length, who.filter((i) => could(i, f)).length];
      for (const cl of counts) {
        if (cl.t === 'tally') {
          const [lo, hi] = range([...S.keys()].filter((i) => wears(i, cl.set)), (c) => (cl.room !== undefined ? room(c) === cl.room : spot(c, cl)));
          if (lo > cl.k || hi < cl.k) return false;
        } else if (S[cl.p] !== null) {
          const rm = room(S[cl.p]), mates = [...S.keys()].filter((i) => i !== cl.p && wears(i, cl.set || 'all'));
          const [lo, hi] = range(mates, (c) => room(c) === rm && (cl.t !== 'someone' || spot(c, cl)));
          const yes = cl.t === 'someone' ? hi > 0 : lo <= cl.k && cl.k <= hi, no = cl.t === 'someone' ? lo === 0 : !(lo === cl.k && hi === cl.k);
          if (want(cl) ? !yes : !no) return false;
        }
      }
      return true;
    };
    (function go(S, dom) {
      if (++nodes > 3e6) throw new Error('search too large');
      const left = [...S.keys()].filter((i) => S[i] === null);
      if (!left.length) { if (cs.clues.every((cl) => truth(cl, S) === want(cl))) found.push([...S]); return; }
      const p = left.reduce((a, b) => (dom[b].length < dom[a].length ? b : a));
      for (const c of dom[p]) {
        const T = [...S]; T[p] = c;
        const next = dom.map((d, i) => (T[i] !== null ? d : d.filter((x) => {
          if (row(x) === row(c) || col(x) === col(c)) return false;
          if (p === V && (room(x) === room(c)) !== (i === guilty)) return false;
          if (i === V && (room(x) === room(c)) !== (p === guilty)) return false;
          T[i] = x;
          const ok = cs.clues.every((cl) => !two(cl) || !((cl.p === p && cl.q === i) || (cl.p === i && cl.q === p)) || truth(cl, T) === want(cl));
          T[i] = null;
          return ok;
        })));
        if (next.some((d, i) => T[i] === null && !d.length)) continue;
        if (cs.clues.some((cl) => cl.t === 'mid' && [cl.p, cl.q, cl.r].every((i) => T[i] !== null) && truth(cl, T) !== want(cl))) continue;
        if (cs.clues.some((cl) => cl.t === 'beyond' && want(cl) && T[cl.p] !== null && T.some((x, i) => x !== null && i !== cl.p && wears(i, cl.set) && !{ N: row(T[cl.p]) < row(x), S: row(T[cl.p]) > row(x), W: col(T[cl.p]) < col(x), E: col(T[cl.p]) > col(x) }[cl.d]))) continue;
        if (fits(T, next)) go(T, next);
      }
    })(S, start);
  }
  return found;
}

// The explanations have to be honest as well as correct. Replays the steps with
// nothing but what a reader has been told, and checks every square they offer.
function readAlong(c, steps, placed) {
  const n = c.n, V = n - 1, col = (x) => x % n, row = (x) => Math.floor(x / n), gone = { row: new Map(), col: new Map() };
  const thing = {}; for (const k in c.objects) for (const x of c.objects[k]) thing[x] = k;
  const room = (x) => c.rooms[row(x)].charCodeAt(col(x)) - 97, last = {};
  const own = { in: (x, k) => room(x) === k.room, notin: (x, k) => room(x) !== k.room, either: (x, k) => k.rooms.includes(room(x)), row: (x, k) => row(x) === k.i, col: (x, k) => col(x) === k.i, on: (x, k) => thing[x] === k.obj && (k.room === undefined || room(x) === k.room) };
  const settle = (p, cells) => { // whoever can only be in one line owns it
    if (new Set(cells.map(row)).size === 1) gone.row.set(row(cells[0]), p);
    if (new Set(cells.map(col)).size === 1) gone.col.set(col(cells[0]), p);
  };
  placed.forEach((x, p) => { if (x !== null) settle(p, [x]); });
  for (const e of steps) {
    for (const [p, cells] of Object.entries(e.open)) {
      for (const x of cells) {
        for (const [kind, f] of [['row', row], ['col', col]]) {
          const o = gone[kind].get(f(x));
          assert.ok(o === undefined || o === +p, `${c.title}, “${e.title}”: offers ${c.people[p].name} ${kind} ${f(x) + 1}, which ${c.people[o]?.name} has`);
        }
        if (!c.liar) for (const k of c.clues) if (k.p === +p && own[k.t]) assert.ok(own[k.t](x, k), `${c.title}, “${e.title}”: offers ${c.people[p].name} a square their own statement rules out`);
      }
      if (last[p]) assert.ok(cells.every((x) => last[p].includes(x)), `${c.title}: ${c.people[p].name} regains a square`);
      last[p] = cells;
    }
    for (const [p, cells] of Object.entries(e.open)) settle(+p, cells);
  }
}
export function check(cases, guides, places) {
test('there are 40 cases, eight per tier, no duplicates', () => {
  assert.equal(cases.length, 40);
  for (const t of TIERS) assert.equal(cases.filter((c) => c.tier === t.id).length, 8);
  assert.equal(new Set(cases.map((c) => c.title)).size, 40);
  assert.equal(new Set(cases.map((c) => c.rooms.join() + c.solution.join())).size, 40);
  for (const c of cases) assert.ok(places[c.theme]);
  assert.equal(Math.min(...cases.map((c) => c.n)), 5);
  assert.equal(Math.max(...cases.map((c) => c.n)), 12);
  for (const c of cases) { // one person per row and column, named A, B, C... then V
    assert.equal(c.people.length, c.n);
    assert.equal(new Set(c.solution.map((x) => x % c.n)).size, c.n);
    assert.equal(new Set(c.solution.map((x) => Math.floor(x / c.n))).size, c.n);
    assert.equal(c.people.map((p) => p.name[0]).join(''), 'ABCDEFGHIJK'.slice(0, c.n - 1) + 'V');
  }
});
test('every room is one connected space', () => {
  for (const c of cases) c.roomNames.forEach((name, i) => {
    const mine = (r, k) => c.rooms[r]?.charCodeAt(k) - 97 === i, cells = [];
    for (let r = 0; r < c.n; r++) for (let k = 0; k < c.n; k++) if (mine(r, k)) cells.push(r + ',' + k);
    const seen = new Set([cells[0]]), todo = [cells[0]];
    while (todo.length) {
      const [r, k] = todo.pop().split(',').map(Number);
      for (const [y, x] of [[r - 1, k], [r + 1, k], [r, k - 1], [r, k + 1]]) if (mine(y, x) && !seen.has(y + ',' + x)) { seen.add(y + ',' + x); todo.push(y + ',' + x); }
    }
    assert.equal(seen.size, cells.length, `${c.title}: ${name} is split`);
  });
});
test('nobody is called “next to” someone in another room', () => {
  for (const c of cases) for (const cl of c.clues) if (cl.t === 'diag' && !(c.liar && cl.p === c.culprit)) {
    const room = (x) => c.rooms[Math.floor(x / c.n)][x % c.n];
    assert.equal(room(c.solution[cl.p]), room(c.solution[cl.q]), c.title);
  }
});
for (const c of cases) test(`${c.id} ${c.title}: exactly one answer, reachable without guessing`, () => {
  assert.deepEqual(referee(c), [c.solution]);
  const t = TIERS[c.tier - 1], G = compile(c), s = solve(G, t);
  assert.ok(s.ok);
  assert.ok(s.score >= t.min);
  const steps = explain(G, expand(G, guides[c.id]).seq), found = new Map(steps.flatMap((e) => e.found));
  assert.equal(found.size, c.n); // the explanation places everyone
  for (const e of steps) {
    assert.ok(e.title && e.text && (e.points.length || e.taken));
    for (const t of [e.text, e.chain || '', e.after || '', ...e.notes, e.also, ...e.points.map((x) => x[1])].flat()) assert.doesNotMatch(t, /undefined|NaN|ROOM|  |leaves (0|no) possible|only  |: and/);
    for (const [p, cells] of e.cut) assert.ok(!cells.includes(c.solution[p])); // never rules out the truth
  }
  c.solution.forEach((cell, p) => { if (found.has(p)) assert.equal(found.get(p), cell); });
});

test('full explanations never offer a square somebody else has taken', () => {
  for (const c of cases) readAlong(c, explain(compile(c), expand(compile(c), guides[c.id]).seq), c.solution.map(() => null));
});
test('hints are right, and honest, from many positions', () => {
  let s = 7; const rnd = () => { s = (s * 48271) % 2147483647; return s / 2147483647; };
  for (const c of cases) for (let t = 0; t < 4; t++) {
    const G = compile(c), at = c.solution.map((x) => (rnd() < t * 0.17 ? x : null));
    while (at.includes(null)) {
      const h = nextPerson(G, at, TIERS[c.tier - 1]);
      assert.ok(h, `${c.title}: no hint`);
      assert.equal(h.cell, c.solution[h.person]);
      const steps = explain(G, h.seq, h.start);
      if (steps.length) assert.ok(steps.at(-1).open[h.person]?.length === 1, `${c.title}: hint ends before placing ${c.people[h.person].name}`);
      readAlong(c, steps, at);
      at[h.person] = h.cell;
    }
  }
});
}
