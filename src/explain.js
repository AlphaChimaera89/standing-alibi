// Turns the solver's working into plain English.
//
// Each step says what we know, why it matters, and exactly where that leaves
// each person it affects. Nothing here decides anything: every reason is read
// off the same candidate squares the solver used.
import { apply, broken, place, size, cellsOf, clueText, isNote, lineBits, meets, inside, whereMask, peopleSet, roomName, OBJECTS } from './engine.js';

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const join = (a, w) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${w} ${a[a.length - 1]}`);
const and = (a) => join(a, 'and'), or = (a) => join(a, 'or');
const WORD = { row: 'row', col: 'column' };
const COMPASS = { N: ['row', -1, 'north'], S: ['row', 1, 'south'], W: ['col', -1, 'west'], E: ['col', 1, 'east'] };

function teller(G) {
  const puz = G.puz, N = (p) => puz.people[p].name, V = G.V;
  const sq = (c) => `row ${Math.floor(c / G.n) + 1} column ${(c % G.n) + 1}`;
  const rm = (r) => roomName(puz.roomNames[r]), roomsOf = (D, p) => [...new Set(cellsOf(G, D, p).map((c) => G.room[c]))].sort((a, b) => a - b);
  const linesOf = (D, p, ax) => { const b = lineBits(G, D, p, ax); return [...Array(G.n).keys()].filter((i) => b >> i & 1); };
  const lines = (ix, ax, w = or) => `${WORD[ax]}${ix.length > 1 ? 's' : ''} ${w(ix.map((i) => i + 1))}`;
  const people = (k, more = '') => `${NUM[k]} ${more}${k === 1 ? 'person' : 'people'}`;

  // Where someone stands after a step, in the most useful words available.
  function now(B, A, p) {
    const left = cellsOf(G, A, p), n = left.length;
    if (n === 1) return `${N(p)} must be at ${sq(left[0])}, in ${rm(G.room[left[0]])}.`;
    if (n <= 3) return `${N(p)} can only be at ${or(left.map(sq))}.`;
    const must = [], cant = [], ra = roomsOf(A, p), lostRooms = roomsOf(B, p).filter((r) => !ra.includes(r));
    if (lostRooms.length) { if (ra.length <= 3) must.push(`in ${or(ra.map(rm))}`); else if (lostRooms.length <= 3) cant.push(`in ${or(lostRooms.map(rm))}`); }
    for (const ax of ['row', 'col']) {
      const la = linesOf(A, p, ax), lost = linesOf(B, p, ax).filter((x) => !la.includes(x));
      if (lost.length && la.length <= 3) must.push(`in ${WORD[ax]} ${or(la.map((x) => x + 1))}`); else if (lost.length && lost.length <= 3) cant.push(`in ${WORD[ax]} ${or(lost.map((x) => x + 1))}`);
    }
    const out = cellsOf(G, B, p).filter((c) => !left.includes(c));
    const say = must.length ? `must be ${and(must)}` : cant.length ? `can’t be ${or(cant)}` : out.length <= 4 ? `can’t be at ${or(out.map(sq))}` : `loses ${out.length} possible squares`;
    return `${N(p)} ${say}. That leaves ${n} possible squares.`;
  }
  // "in the Kitchen" if the whole room is ruled out, otherwise the squares
  const spot = (B, p, cells) => {
    const r = G.room[cells[0]], all = cellsOf(G, B, p).filter((c) => G.room[c] === r);
    return all.length === cells.length && all.length > 1 ? `in ${rm(r)}` : cells.length <= 3 ? `at ${or(cells.map(sq))}` : `on ${NUM[cells.length] || cells.length} of the squares in ${rm(r)}`;
  };
  const byRoom = (cells) => { const m = new Map(); for (const c of cells) m.set(G.room[c], [...(m.get(G.room[c]) || []), c]); return [...m.values()]; };
  const few = (a, k = 3) => (a.length > k ? [...a.slice(0, k), 'The other squares go for the same kind of reason.'] : a).join(' ');
  const wearing = { all: '', hat: ' in a hat', glasses: ' in glasses' };
  const masked = (D, p, m, e) => { let yes = 0, no = 0; for (let w = 0; w < G.W; w++) { const l = D[p * G.W + w] & (e ? e[w] : -1); yes |= l & m[w]; no |= l & ~m[w]; } return [!!yes, !!yes && !no]; };
  const tally = (D, who, m, e) => ({ may: who.filter((q) => masked(D, q, m, e)[0]), must: who.filter((q) => masked(D, q, m, e)[1]) });

  // Head-counts: "exactly two others were in my room", "alone", and the victim.
  function countWhy(p, set, k, B, q, cells) {
    const others = peopleSet(G, set).filter((x) => x !== p), kind = wearing[set];
    const needs = k === 0 ? (set === 'all' ? `${N(p)} was alone` : `nobody else with ${N(p)} was${kind}`) : `${N(p)} needs exactly ${people(k, 'other ')}${kind} there`;
    if (q === p) return few(byRoom(cells).map((cs) => {
      const { may, must } = tally(B, others, G.roomM[G.room[cs[0]]], G.excl[cs[0]]), at = spot(B, p, cs);
      if (may.length < k) return `${N(p)} wasn’t ${at}: ${may.length ? `only ${and(may.map(N))} could have been in that room too` : `nobody else${kind} could have been in that room too`}, and ${needs}.`;
      return `${N(p)} wasn’t ${at}: ${and(must.map(N))} ${must.length > 1 ? 'were' : 'was'} certainly in that room, and ${needs}.`;
    }));
    const home = roomsOf(B, p);
    if (home.length === 1) {
      const R = home[0], m = G.roomM[R], inR = cells.filter((c) => G.room[c] === R), rest = others.filter((x) => x !== q), { may } = tally(B, others, m), { must } = tally(B, rest, m);
      if (inR.length === cells.length && must.length >= k) return `${N(p)} was in ${rm(R)}${k ? `, and ${and(must.map(N))} already ${must.length > 1 ? 'make' : 'makes'} up the ${NUM[k]} there` : `, and ${needs}`}.`;
      if (!inR.length && may.length <= k) return `${N(p)} was in ${rm(R)} and ${needs.replace(`${N(p)} `, '')}. Only ${and(may.map(N))} could be ${k === 1 ? 'that person' : 'those people'}.`;
    }
    // show one square failing, room by room
    const T = new Int32Array(G.W * G.P); place(G, B, q, cells[0], T);
    const open = cellsOf(G, T, p), at = `Suppose ${N(q)} was at ${sq(cells[0])}${cells.length > 1 ? ', for example' : ''}.`;
    if (!open.length) return `${at} ${N(p)} would have no square left at all.`;
    const rooms = byRoom(open);
    if (rooms.length <= 3) {
      const why = new Map();
      for (const cs of rooms) {
        const { may, must } = tally(T, others, G.roomM[G.room[cs[0]]], G.excl[cs[0]]), r = rm(G.room[cs[0]]);
        const say = may.length < k ? `${may.length ? `only ${and(may.map(N))}` : `nobody else${kind}`} could be with ${N(p)}` : `${and(must.map(N))} would be there too`;
        why.set(say, [...(why.get(say) || []), r]);
      }
      return `${at} ${[...why].map(([say, rs]) => `In ${or(rs)}, ${say}.`).join(' ')} ${cap(needs)}, so that doesn’t work${cells.length > 1 ? '. The other squares fail the same way' : ''}.`;
    }
    return `If ${N(q)} had been ${few1(B, q, cells)}, ${N(p)} would have no room left ${k ? `with exactly ${people(k, 'other ')}${kind}` : set === 'all' ? 'to be alone in' : `without someone else${kind}`}.`;
  }
  const few1 = (B, q, cells) => (cells.length <= 3 ? `at ${or(cells.map(sq))}` : byRoom(cells).length === 1 ? spot(B, q, cells) : 'on any of the squares ruled out here');

  function tallyWhy(cl, B, q, cells) {
    const m = whereMask(G, cl), set = peopleSet(G, cl.set), isIn = (c) => m[c >> 5] >> (c & 31) & 1;
    const where = cl.room !== undefined ? `in ${rm(cl.room)}` : `${cl.act === 'on' ? 'on' : 'beside'} a ${OBJECTS[cl.obj].name}`;
    if (cl.k === 0) return '';
    const { may } = tally(B, set, m), { must } = tally(B, set.filter((x) => x !== q), m);
    if (cells.every(isIn) && must.length >= cl.k) return `${and(must.map(N))} ${must.length > 1 ? 'were' : 'was'} certainly ${where}, and that makes ${NUM[cl.k]} already.`;
    if (!cells.some(isIn) && may.length <= cl.k) return `Only ${and(may.map(N))} could have been ${where}, and the note needs ${NUM[cl.k]}${cl.k > 1 ? cl.k === 2 ? ', so both of them were' : ', so all of them were' : ''}.`;
    return `If ${N(q)} had been ${few1(B, q, cells)}, the numbers in the note couldn’t come out right.`;
  }

  function liarWhy(con, B, q, cells) {
    const { inner, apart, s } = con.story, T = new Int32Array(G.W * G.P), groups = { lie: [], truth: [] };
    for (const c of cells) { place(G, B, q, c, T); (inner.can(T) && !apart(T) ? groups.truth : inner.can(T) ? groups.truth : groups.lie).push(c); }
    const out = [], both = groups.lie.length && groups.truth.length;
    for (const k of groups.lie.length > 3 ? ['truth', 'lie'] : ['lie', 'truth']) if (groups[k].length) {
      const at = groups[k].length <= 3 ? `At ${or(groups[k].map(sq))}` : both ? 'On the rest of the squares we’re ruling out' : 'On the squares we’re ruling out';
      const head = q === s ? at : groups[k].length <= 3 ? `With ${N(q)} ${at[0].toLowerCase() + at.slice(1)}` : `With ${N(q)} on the squares we’re ruling out`;
      out.push(k === 'lie' ? `${head}, ${N(s)}’s statement would be false. That would make ${N(s)} the culprit, but there ${N(s)} couldn’t have been in the same room as ${N(V)}.`
        : `${head}, ${N(s)}’s statement would be true. That would make ${N(s)} innocent, but then ${N(s)} would have been in the same room as ${N(V)}.`);
    }
    return out.join(' ');
  }

  // What a statement about two or three people boils down to.
  function between(cl, B, A) {
    const { p, q } = cl, ax = cl.axis || COMPASS[cl.d]?.[0];
    const pairs = (ok) => { const o = []; for (const i of linesOf(A, p, ax)) for (const j of linesOf(A, q, ax)) if (ok(i, j)) o.push([i, j]); return o; };
    const match = (ok) => { const a = pairs(ok); return a.length <= 5 ? ` That leaves ${or(a.map(([i, j]) => `${WORD[ax]} ${i + 1} for ${N(p)} with ${WORD[ax]} ${j + 1} for ${N(q)}`))}.` : ` We can drop any ${WORD[ax]} where the other person has no matching ${WORD[ax]}.`; };
    switch (cl.t) {
      case 'dir': {
        const [, sign, word] = COMPASS[cl.d];
        if (cl.k) return `So ${N(p)}’s ${WORD[ax]} number is always ${cl.k} ${sign > 0 ? 'more' : 'less'} than ${N(q)}’s.${match((i, j) => (i - j) * sign === cl.k)}`;
        const a = linesOf(B, p, ax), b = linesOf(B, q, ax), far = sign > 0 ? Math.min(...b) : Math.max(...b), near = sign > 0 ? Math.max(...a) : Math.min(...a), back = { north: 'south', south: 'north', east: 'west', west: 'east' }[word];
        return `The furthest ${back} ${N(q)} could be is ${WORD[ax]} ${far + 1}, so ${N(p)} has to be ${word} of that. The furthest ${word} ${N(p)} could be is ${WORD[ax]} ${near + 1}, so ${N(q)} has to be ${back} of that.`;
      }
      case 'next': return `So their ${WORD[ax]} numbers differ by one.${match((i, j) => Math.abs(i - j) === 1)}`;
      case 'same': { const r = roomsOf(A, p).filter((x) => roomsOf(A, q).includes(x)); return `So the room has to be one they could both be in, without sharing a row or column. That’s ${or(r.map(rm))}.`; }
      case 'diff': { const a = roomsOf(B, p), b = roomsOf(B, q); return a.length === 1 ? `${N(p)} was certainly in ${rm(a[0])}, so ${N(q)} wasn’t.` : b.length === 1 ? `${N(q)} was certainly in ${rm(b[0])}, so ${N(p)} wasn’t.` : 'So no square works if it forces them into one room.'; }
      case 'diag': return `So they touch corner to corner, inside one room. A square only works for one of them if the other could be diagonally next to it without crossing a wall.`;
      case 'mid': return `So ${N(q)} was on one side of ${N(p)} and ${N(cl.r)} on the other. ${N(p)} needs room for one of them on each side, and those two can’t both be on the same side.`;
    }
    return '';
  }

  // { title, text, why(person, cells ruled out) }
  function describe(B, A, mv, again, told) {
    const [kind, a, b, c] = mv, none = () => '';
    if (kind === 'place') {
      const cell = cellsOf(G, B, a)[0];
      return { title: `${N(a)} is settled`, text: `${N(a)} is at ${sq(cell)}. That uses up row ${Math.floor(cell / G.n) + 1} and column ${(cell % G.n) + 1}, so nobody else can be in either.`, why: none };
    }
    if (kind === 'clue') {
      const con = G.cons[a], cl = con.clue, back = again ? 'Back to ' : '';
      if (con.victim) return { title: `${back}${back ? 'who' : 'Who'} was with ${N(V)}`, text: `${N(V)} was found with exactly one other person in the room: the culprit. So any room where ${N(V)} would be alone, or with two or more people, is wrong.`, why: (q, x) => countWhy(V, 'all', 1, B, q, x) };
      const q0 = `“${clueText(puz, cl)}”`;
      if (isNote(puz, cl)) {
        const title = back ? 'Back to a scene note' : 'A note from the scene';
        if (con.cellMask) return { title, clue: a, text: `${q0} ${cellsOf(G, con.cellMask, 0).length} squares on the plan fit that.`, why: none };
        return { title, clue: a, text: `${q0}${cl.k === 0 ? ' So we can forget those squares for everyone it covers.' : ' Let’s count who could be there, and who has to be.'}`, why: (q, x) => tallyWhy(cl, B, q, x) };
      }
      const s = cl.p, nth = puz.clues.findIndex((x) => x.p === s) === a ? '' : 'second ', title = `${back}${N(s)}’s ${nth}statement`, says = `${N(s)} says ${q0}`;
      if (con.liar) return { title, clue: a, text: `${says} ${told ? `Either that’s true and ${N(s)} wasn’t with ${N(V)}, or it’s false and ${N(s)} was.` : `In this case the culprit lies, so there are two ways to read that. If ${N(s)} is innocent, it’s true, and ${N(s)} wasn’t in the room with ${N(V)}. If ${N(s)} is the culprit, it’s false, and ${N(s)} was in the room with ${N(V)}. A square is only possible if it fits one of those two stories.`}`, why: (q, x) => liarWhy(con, B, q, x) };
      if (con.cellMask) {
        const fit = cellsOf(G, con.cellMask, 0), still = cellsOf(G, A, s).length;
        return { title, clue: a, text: `${says} ${cap(NUM[fit.length] || String(fit.length))} squares on the plan fit that${still < fit.length ? `, and ${still} of them ${still === 1 ? 'is' : 'are'} still open to ${N(s)}` : ''}.`, why: none };
      }
      if (cl.t === 'company') return { title, clue: a, text: `${says} So we look at each room ${N(s)} could be in, and ask who else could be there.`, why: (q, x) => countWhy(s, cl.set, cl.k, B, q, x) };
      if (cl.t === 'someone') {
        const what = `${cl.act === 'on' ? 'on' : 'beside'} a ${OBJECTS[cl.obj].name}`;
        return { title, clue: a, text: `${says} So ${N(s)}’s room must be one where another person could be ${what}.`, why: (q, x) => (q === s ? few(byRoom(x).map((cs) => `${N(s)} wasn’t ${spot(B, s, cs)}: nobody else could be ${what} in that room without sharing ${N(s)}’s row or column.`)) : `If ${N(q)} had been ${few1(B, q, x)}, there would be nobody left to be ${what} with ${N(s)}.`) };
      }
      return { title, clue: a, text: `${says} ${between(cl, B, A)}`, why: none };
    }
    if (kind === 'hidden') {
      const who = G.everyone.filter((p) => linesOf(B, p, b).some((i) => a.includes(i)));
      if (a.length === 1) return { title: `Look along ${WORD[b]} ${a[0] + 1}`, text: `Every ${WORD[b]} has exactly one person in it. Go through everybody’s possible squares, and only ${N(who[0])} has any in ${WORD[b]} ${a[0] + 1}. So that’s where ${N(who[0])} was, and ${N(who[0])}’s possible squares in other ${WORD[b]}s can be forgotten.`, why: none };
      return { title: `Look at ${lines(a, b, and)} together`, text: `Each of those ${NUM[a.length]} ${WORD[b]}s needs a person, and only ${and(who.map(N))} have possible squares in any of them. ${cap(NUM[a.length])} ${WORD[b]}s, ${NUM[a.length]} people: so each of them takes one, and none of them can be anywhere else.`, why: none };
    }
    if (kind === 'naked') {
      const ix = [...new Set(a.flatMap((p) => linesOf(B, p, b)))].sort((x, y) => x - y);
      if (a.length === 1) return { title: `${N(a[0])} has ${WORD[b]} ${ix[0] + 1}`, text: `We may not know ${N(a[0])}’s exact square yet, but every one still possible is in ${WORD[b]} ${ix[0] + 1}. So that ${WORD[b]} is taken, and nobody else can be in it.`, why: none };
      return { title: `${and(a.map(N))} share ${NUM[ix.length]} ${WORD[b]}s`, text: `The only ${WORD[b]}s left for ${and(a.map(N))} are ${and(ix.map((i) => i + 1))}. They need one each, so between them they use up ${ix.length === 2 ? 'both' : `all ${NUM[ix.length]}`}. We don’t know who has which, but nobody else can be there.`, why: none };
    }
    if (kind === 'block') {
      const mine = cellsOf(G, B, a);
      return { title: `Leave ${N(a)} somewhere to stand`, text: `${N(a)} ${mine.length <= 4 ? `can only be at ${or(mine.map(sq))}` : `has ${mine.length} possible squares left`}. Some squares share a row or column with every one of those. If anyone else stood on one, ${N(a)} would have nowhere to go.`, why: none };
    }
    if (kind === 'blockline') {
      const M = (a === 'row' ? G.rowM : G.colM)[b], who = G.everyone.filter((p) => meets(B, p * G.W, M)), at = who.flatMap((p) => cellsOf(G, B, p).filter((x) => M[x >> 5] >> (x & 31) & 1).map((x) => `${N(p)} at ${sq(x)}`));
      return { title: `Someone has to be in ${WORD[a]} ${b + 1}`, text: `${at.length <= 5 ? `The only ways to fill ${WORD[a]} ${b + 1} are ${or(at)}.` : `Only ${and(who.map(N))} could be in ${WORD[a]} ${b + 1}.`} Anyone standing where they would block all of those would leave the ${WORD[a]} empty, and that isn’t allowed.`, why: none };
    }
    // suppose: follow the what-if until something breaks
    const T = new Int32Array(G.W * G.P), chain = [];
    place(G, B, a, b, T);
    for (const m of c) {
      const was = T.slice();
      const r = apply(G, T, m);
      if (!r) continue;
      const d = describe(was, T, m, false), hit = [...new Set(r.map((x) => x[0]))].sort((x, y) => size(G, T, x) - size(G, T, y)).slice(0, 2);
      const lead = m[0] === 'clue' ? (G.cons[m[1]].victim ? `${N(V)} needs exactly one companion.` : isNote(puz, G.cons[m[1]].clue) ? `The scene note says “${clueText(puz, G.cons[m[1]].clue)}”` : `${N(G.cons[m[1]].clue.p)} says “${clueText(puz, G.cons[m[1]].clue)}”`) : d.text;
      chain.push(`${lead} So then: ${hit.map((p) => (size(G, T, p) ? now(was, T, p) : `${N(p)} would have no square left.`)).join(' ')}`);
    }
    const w = broken(G, T), lead = chain.length ? 'But now ' : 'Straight away, ';
    let end;
    if (w.person !== undefined) end = `${N(w.person)} has nowhere left to stand.`;
    else if (w.axis) end = `nobody can be in ${WORD[w.axis]} ${w.i + 1}, and every ${WORD[w.axis]} needs someone.`;
    else {
      const con = G.cons[w.con];
      end = con.victim ? `there’s no way for ${N(V)} to be with exactly one other person.` : isNote(puz, con.clue) ? `the scene note “${clueText(puz, con.clue)}” can’t be true.`
        : con.liar ? `${N(con.clue.p)}’s statement doesn’t work either way: ${N(con.clue.p)} can’t be innocent and truthful, and can’t be the culprit and lying.` : `${N(con.clue.p)}’s statement can’t be true: “${clueText(puz, con.clue)}”`;
    }
    chain.push(lead + end);
    return { title: `What if ${N(a)} was at ${sq(b)}?`, text: `${N(a)} has only ${NUM[size(G, B, a)]} squares left, so it’s worth testing one. Suppose ${N(a)} was at ${sq(b)}, and follow what happens.`, chain, why: none, after: `That can’t happen, so ${N(a)} wasn’t at ${sq(b)}.` };
  }
  return { describe, now, sq };
}

/**
 * Replay a path and describe each step.
 * `finish` also spells out the last placements that follow automatically.
 * Each step: title, text, chain (a what-if, in order), points ([person, text]),
 * also (people who lose squares but still have plenty), found ([person, cell]),
 * cut ([person, cells ruled out]), open ({person: squares left}), at (who is placed).
 */
export function explain(G, path, start = G.start, finish = false) {
  const D = start.slice(), out = [], { describe, now } = teller(G), N = (p) => G.puz.people[p].name, seen = new Set(), placed = new Map();
  let told = false; // the two-stories idea only needs explaining once
  for (const p of G.everyone) if (size(G, D, p) === 1) placed.set(p, cellsOf(G, D, p)[0]);
  const step = (mv) => {
    const B = D.slice(), res = apply(G, D, mv);
    if (!res) return false;
    const cut = res.map(([p, gone]) => [p, cellsOf(G, gone, 0)]), key = mv[0] === 'clue' ? mv[1] : null;
    const found = cut.filter(([p]) => size(G, D, p) === 1 && !placed.has(p)).map(([p]) => [p, cellsOf(G, D, p)[0]]);
    for (const [p, c] of found) placed.set(p, c);
    if (mv[0] === 'place' && !found.length) return true; // the crosses on the board already show this
    const d = describe(B, D, mv, key !== null && seen.has(key), told);
    if (key !== null && G.cons[key].liar) told = true;
    if (key !== null) seen.add(key);
    const order = [...cut].sort((x, y) => size(G, D, x[0]) - size(G, D, y[0]));
    // spell out everyone who is nearly pinned down, and at least the main few
    const main = order.filter(([p], i) => i < 3 || size(G, D, p) <= 3).slice(0, 7), rest = order.filter((x) => !main.includes(x));
    const whys = main.map(([p, cells]) => d.why(p, cells)), same = main.length > 1 && whys[0] && whys.every((w) => w === whys[0]); // say a shared reason once
    out.push({
      title: d.title, text: same ? `${d.text} ${whys[0]}` : d.text, chain: d.chain, after: d.after, clue: d.clue, kind: mv[0], cut, found,
      points: main.map(([p], i) => [p, `${same ? '' : whys[i]} ${now(B, D, p)}`.trim()]),
      also: rest.length ? `${rest.map(([p]) => `${N(p)} (${size(G, D, p)} left)`).join(', ')}` : '',
      open: Object.fromEntries(cut.map(([p]) => [p, cellsOf(G, D, p)])), at: G.everyone.map((p) => placed.get(p) ?? null),
    });
    return true;
  };
  for (const [, mv] of path) step(mv);
  // say the last easy placements out loud too
  if (finish) for (let go = true; go;) { go = false; for (const p of G.everyone) if (step(['place', p])) go = true; }
  return out;
}
