// Independent referee. Shares no logic with the solver: it re-reads each
// statement from scratch and brute-forces every possible arrangement.
import test from 'node:test';
import assert from 'node:assert/strict';
import cases from '../data/cases.js';
import { compile, solve, explain } from '../src/engine.js';
import { TIERS, THEMES } from '../src/world.js';

const STAND = ['chair', 'rug', 'bunk'];
function referee(cs) {
  const n = cs.n, V = n - 1, thing = {};
  for (const k in cs.objects) cs.objects[k].forEach((c) => { assert.ok(!(c in thing)); thing[c] = k; });
  const row = (c) => (c - (c % n)) / n, col = (c) => c % n, room = (c) => cs.rooms[row(c)].charCodeAt(col(c)) - 97;
  const beside = (c) => {
    const o = [];
    for (let d = 0; d < n * n; d++) if (Math.abs(row(c) - row(d)) + Math.abs(col(c) - col(d)) === 1 && room(c) === room(d)) o.push(d);
    return o;
  };
  const nextTo = (c, o) => beside(c).some((d) => thing[d] === o);
  const spot = (c, cl) => (cl.act === 'on' ? thing[c] === cl.obj : nextTo(c, cl.obj));
  const wears = (i, set) => set === 'all' || cs.people[i][set];
  const need = (cl) => [cl.p, cl.q, cl.r].filter((x) => x !== undefined);
  const truth = (cl, S) => {
    const me = S[cl.p], him = S[cl.q];
    const roomies = () => S.map((_, i) => i).filter((i) => i !== cl.p && room(S[i]) === room(me));
    switch (cl.t) {
      case 'in': return room(me) === cl.room;
      case 'notin': return room(me) !== cl.room;
      case 'either': return room(me) === cl.rooms[0] || room(me) === cl.rooms[1];
      case 'by': return nextTo(me, cl.obj) && (cl.room === undefined || room(me) === cl.room);
      case 'both': return nextTo(me, cl.objs[0]) && nextTo(me, cl.objs[1]);
      case 'on': return thing[me] === cl.obj;
      case 'row': return row(me) === cl.i;
      case 'col': return col(me) === cl.i;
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
      case 'diag': return Math.abs(row(me) - row(him)) === 1 && Math.abs(col(me) - col(him)) === 1;
      case 'next': return Math.abs(cl.axis === 'row' ? row(me) - row(him) : col(me) - col(him)) === 1;
      case 'mid': { const f = cl.axis === 'row' ? row : col; return (f(me) - f(him)) * (f(S[cl.r]) - f(me)) > 0; }
      case 'company': return roomies().filter((i) => wears(i, cl.set)).length === cl.k;
      case 'someone': return roomies().some((i) => spot(S[i], cl));
      case 'tally': return S.filter((c, i) => wears(i, cl.set) && (cl.room !== undefined ? room(c) === cl.room : spot(c, cl))).length === cl.k;
    }
    throw new Error(cl.t);
  };
  const local = (cl) => !['company', 'someone', 'tally'].includes(cl.t);
  const final = (S) => {
    const mates = S.map((_, i) => i).filter((i) => i !== V && room(S[i]) === room(S[V]));
    if (mates.length !== 1) return false;
    return cs.clues.every((cl) => truth(cl, S) === !(cs.liar && cl.p === mates[0]));
  };
  // place people in an order that lets statements fail early
  const order = [], left = new Set([...Array(n).keys()]);
  while (left.size) {
    const gain = (p) => (cs.liar ? 0 : cs.clues.filter((cl) => local(cl) && need(cl).every((x) => x === p || order.includes(x)) && need(cl).includes(p)).length);
    const p = [...left].sort((a, b) => gain(b) - gain(a))[0];
    order.push(p); left.delete(p);
  }
  const open = [...Array(n * n).keys()].filter((c) => !(c in thing) || STAND.includes(thing[c]));
  const found = [], S = Array(n);
  (function go(k, rows, cols) {
    if (k === n) { if (final(S)) found.push([...S]); return; }
    const p = order[k], done = order.slice(0, k + 1);
    const live = cs.liar ? [] : cs.clues.filter((cl) => local(cl) && need(cl).includes(p) && need(cl).every((x) => done.includes(x)));
    for (const c of open) {
      if (rows >> row(c) & 1 || cols >> col(c) & 1) continue;
      S[p] = c;
      if (live.every((cl) => truth(cl, S))) go(k + 1, rows | 1 << row(c), cols | 1 << col(c));
    }
    S[p] = undefined;
  })(0, 0, 0);
  return found;
}

test('there are 40 cases, eight per tier, no duplicates', () => {
  assert.equal(cases.length, 40);
  for (const t of TIERS) assert.equal(cases.filter((c) => c.tier === t.id).length, 8);
  assert.equal(new Set(cases.map((c) => c.title)).size, 40);
  assert.equal(new Set(cases.map((c) => c.rooms.join() + c.solution.join())).size, 40);
  for (const c of cases) assert.ok(THEMES[c.theme]);
});
for (const c of cases) test(`${c.id} ${c.title}: exactly one answer, reachable without guessing`, () => {
  assert.deepEqual(referee(c), [c.solution]);
  const t = TIERS[c.tier - 1], G = compile(c), s = solve(G, t);
  assert.ok(s.ok);
  assert.ok(s.score >= t.score[0] && s.score <= t.score[1]);
  const found = new Map(explain(G, s.path).flatMap((e) => e.found));
  c.solution.forEach((cell, p) => { if (found.has(p)) assert.equal(found.get(p), cell); });
});
