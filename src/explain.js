// Turns the solver's working into plain English.
//
// Each step says what we know, why it matters, and exactly where that leaves
// each person it affects. Nothing here decides anything: every reason is read
// off the same candidate squares the solver used.
import { apply, broken, place, size, cellsOf, clueText, isNote, lineBits, meets, inside, whereMask, peopleSet, roomName, placeWords, outside, SETS } from './engine.js';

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
    const oneLine = ['row', 'col'].some((ax) => linesOf(A, p, ax).length === 1 && linesOf(B, p, ax).length > 1);
    if (lostRooms.length && !(oneLine && ra.length > 1)) { if (ra.length <= 3) must.push(`in ${or(ra.map(rm))}`); else if (lostRooms.length <= 3) cant.push(`in ${or(lostRooms.map(rm))}`); }
    for (const ax of ['row', 'col']) {
      const la = linesOf(A, p, ax), lost = linesOf(B, p, ax).filter((x) => !la.includes(x));
      if (lostRooms.length && ra.length === 1 && la.length > 1) continue; // the room already says it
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
const places = (groups, B, p) => { // whole rooms first, then loose squares
    const whole = [], loose = [];
    for (const cs of groups) { const t = spot(B, p, cs); if (t.startsWith('in ')) whole.push(t.slice(3)); else loose.push(...cs); }
    return or([...(whole.length ? [`in ${or(whole)}`] : []), ...(loose.length ? [loose.length <= 4 ? `at ${or(loose.map(sq))}` : `on ${NUM[loose.length] || loose.length} ${whole.length ? 'other ' : 'of the '}squares${whole.length ? '' : ' ruled out here'}`] : [])]);
  };
  const byRoom = (cells) => { const m = new Map(); for (const c of cells) m.set(G.room[c], [...(m.get(G.room[c]) || []), c]); return [...m.values()]; };
  // Why a set of squares fails. `reason` returns [kind, words]. One reason is
  // given in full; several become a general point and one example of each kind.
  const because = (B, q, cells, reason) => {
    const T = new Int32Array(G.W * G.P), groups = new Map();
    for (const c of cells) { place(G, B, q, c, T); const [kind, r] = reason(T); if (!groups.has(r)) groups.set(r, [kind, []]); groups.get(r)[1].push(c); }
    const all = [...groups].map(([r, [kind, cs]]) => ({ r, kind, cs })).sort((a, b) => b.cs.length - a.cs.length);
    if (all.length === 1) return `If ${N(q)} had been ${few1(B, q, all[0].cs)}, ${all[0].r}`;
    const shown = [...new Map([...all].reverse().map((g) => [g.kind, g])).values()].reverse().slice(0, 2);
    return `${cells.length > shown.length ? 'Every square ruled out here would upset the count. For example, if' : 'If'} ${shown.map((g, i) => `${i ? 'And if ' : ''}${N(q)} had been at ${sq(g.cs[0])}, ${g.r}`).join(' ')}`;
  };
  const wearing = { all: '', hat: ' in a hat', glasses: ' in glasses', scarf: ' in a scarf', beard: ' with a beard' }, sex = (set) => set === 'woman' || set === 'man';
  const nobody = (set) => (sex(set) ? `no other ${set}` : `nobody else${wearing[set]}`), several = (k, set) => `${NUM[k]} other ${SETS[set][k === 1 ? 0 : 1]}`;
  const masked = (D, p, m, e) => { let yes = 0, no = 0; for (let w = 0; w < G.W; w++) { const l = D[p * G.W + w] & (e ? e[w] : -1); yes |= l & m[w]; no |= l & ~m[w]; } return [!!yes, !!yes && !no]; };
  const tally = (D, who, m, e) => ({ may: who.filter((q) => masked(D, q, m, e)[0]), must: who.filter((q) => masked(D, q, m, e)[1]) });

  // Head-counts: "exactly two others were in my room", "alone", and the victim.
  function countWhy(p, set, k, B, q, cells) {
    const others = peopleSet(G, set).filter((x) => x !== p), none = nobody(set);
    const needs = k === 0 ? (set === 'all' ? `${N(p)} was alone` : sex(set) || set === 'beard' ? `${none} was with ${N(p)}` : `nobody else with ${N(p)} was${wearing[set]}`) : `${N(p)} needs exactly ${several(k, set)} there`;
    if (q === p) { // rooms that fail for the same reason go together
      const why = new Map();
      for (const cs of byRoom(cells)) {
        const { may, must } = tally(B, others, G.roomM[G.room[cs[0]]], G.excl[cs[0]]);
        const r = may.length < k ? `${may.length ? `only ${and(may.map(N))}` : none} could have been there too, and ${needs}` : `${and(must.map(N))} ${must.length > 1 ? 'were' : 'was'} certainly there, and ${needs}`;
        why.set(r, [...(why.get(r) || []), cs]);
      }
      const short = [...why].filter(([r]) => !r.includes('certainly'));
      if (short.length > 1) { for (const [r] of short) why.delete(r); why.set(`too few ${SETS[set][1]} could have been there too, and ${needs}`, short.flatMap((x) => x[1])); }
      return [...why].map(([r, at]) => `${N(p)} wasn’t ${places(at, B, p)}: ${r}.`).join(' ');
    }
    const home = roomsOf(B, p);
    if (home.length === 1) {
      const R = home[0], m = G.roomM[R], inR = cells.filter((c) => G.room[c] === R), rest = others.filter((x) => x !== q), { may } = tally(B, others, m), { must } = tally(B, rest, m);
      if (inR.length === cells.length && must.length >= k) return `${N(p)} was in ${rm(R)}${k ? `, and ${and(must.map(N))} already ${must.length > 1 ? 'make' : 'makes'} up the ${NUM[k]} there` : `, and ${needs}`}.`;
      if (!inR.length && may.length <= k) return `${N(p)} was in ${rm(R)} and ${needs.replace(`${N(p)} `, '')}. Only ${and(may.map(N))} could be ${k === 1 ? 'that person' : 'those people'}.`;
    }
    return `${because(B, q, cells, (T) => {
      const open = cellsOf(G, T, p);
      if (!open.length) return ['none', `${N(p)} would have no square left.`];
      const why = new Map();
      for (const cs of byRoom(open)) {
        const m = G.roomM[G.room[cs[0]]], e = G.excl[cs[0]], r = rm(G.room[cs[0]]), { may, must } = tally(T, others, m, e), was = tally(B, others, m);
        const shut = was.may.filter((x) => x !== q && !may.includes(x)), pushed = must.filter((x) => x !== q && !was.must.includes(x));
        const t = may.length < k
          ? `${shut.length && shut.length <= 3 ? `${shut.length === 1 ? `${N(shut[0])} couldn’t` : shut.length === 2 ? `neither ${N(shut[0])} nor ${N(shut[1])} could` : `none of ${or(shut.map(N))} could`} be in ROOM with ${N(p)}, which leaves ${may.length ? `only ${and(may.map(N))}` : 'nobody'}` : `${may.length ? `only ${and(may.map(N))}` : none} could be in ROOM with ${N(p)}`}`
          : `${pushed.length ? `${and(pushed.map(N))} would have to be in ROOM, so there’d be ${and(must.map(N))} with ${N(p)}` : `${and(must.map(N))} would be in ROOM with ${N(p)}`}`;
        why.set(t, [...(why.get(t) || []), r]);
      }
      const parts = [...why].map(([t, at]) => t.replaceAll('ROOM', or(at))).sort(), short = [...why.keys()].every((t) => /leaves|could be/.test(t));
      return [short ? 'few' : 'many', parts.length > 2 ? `none of the rooms left for ${N(p)} would have the right number of people.` : `${parts.join(', while ')}.`];
    })} But ${needs}.`;
  }
  const few1 = (B, q, cells) => (cells.length <= 3 ? `at ${or(cells.map(sq))}` : byRoom(cells).length === 1 ? spot(B, q, cells) : `on any of the ${cells.length} squares ruled out here`);

  function tallyWhy(cl, B, q, cells) {
    const m = whereMask(G, cl), set = peopleSet(G, cl.set), isIn = (c) => m[c >> 5] >> (c & 31) & 1;
    const where = placeWords(puz, cl);
    if (cl.k === 0) return '';
    const { may } = tally(B, set, m), { must } = tally(B, set.filter((x) => x !== q), m);
    if (cells.every(isIn) && must.length >= cl.k) return `${and(must.map(N))} ${must.length > 1 ? 'were' : 'was'} certainly ${where}, and that makes ${NUM[cl.k]} already.`;
    if (may.length <= cl.k) { // everyone who could be there has to be
      const inside = cells.filter(isIn), lead = `The note needs ${NUM[cl.k]}, so it was ${cl.k === 1 ? N(may[0]) : cl.k === 2 ? 'both of them' : 'all of them'}.`;
      if (!inside.length) return lead;
      return `${cells.length > inside.length ? `${lead} ` : ''}${tallyFail(cl, B, q, inside, where, m, set, may, must)}`;
    }
    return tallyFail(cl, B, q, cells, where, m, set, may, must);
  }
  const tallyFail = (cl, B, q, cells, where, m, set, may, must) => because(B, q, cells, (T) => {
    const then = tally(T, set, m), k = NUM[cl.k], shut = may.filter((x) => x !== q && !then.may.includes(x)), pushed = then.must.filter((x) => x !== q && !must.includes(x));
    if (then.must.length > cl.k) return ['many', `${pushed.length ? `${and(pushed.map(N))} would have to be ${where} as well. T` : 't'}hen ${and(then.must.map(N))} would ${then.must.length === 2 ? 'both' : 'all'} be ${where}. That’s too many: the note says ${k}.`];
    const block = shut.length && shut.length <= 4 ? `that would stop ${or(shut.map(N))} from being ${where}, so ` : '';
    return ['few', then.may.length ? `${block}only ${and(then.may.map(N))} could be ${where}. That’s not enough: the note says ${k}.` : `${block}nobody could be ${where}, and the note says ${k}.`];
  });

  const countNow = (cl, B) => { // who could be there, and who has to be
    const { may, must } = tally(B, peopleSet(G, cl.set), whereMask(G, cl)), could = may.filter((x) => !must.includes(x));
    const where = placeWords(puz, cl);
    if (may.length > 7) return ` Let’s count who could have been ${where}.`;
    const set = peopleSet(G, cl.set), group = cl.set !== 'all' && set.length <= 6 ? ` The ${SETS[cl.set][1]} are ${and(set.map(N))}.` : '';
    return `${group} ${must.length ? `${and(must.map(N))} ${must.length > 1 ? 'were' : 'was'} certainly ${where}. ` : ''}${could.length ? `${must.length ? 'Otherwise, only' : 'Only'} ${and(could.map(N))} could have been ${where}.` : 'Nobody else could have been.'}`;
  };

  function liarWhy(con, B, q, cells) {
    const { inner, apart, s } = con.story, T = new Int32Array(G.W * G.P), groups = { lie: [], truth: [] };
    for (const c of cells) { place(G, B, q, c, T); (inner.can(T) && !apart(T) ? groups.truth : inner.can(T) ? groups.truth : groups.lie).push(c); }
    const out = [], both = groups.lie.length && groups.truth.length, vr = roomsOf(B, V);
    for (const k of groups.lie.length > 3 ? ['truth', 'lie'] : ['lie', 'truth']) if (groups[k].length) {
      const g = groups[k], where = g.length <= 3 ? `at ${or(g.map(sq))}` : both ? 'on the other squares ruled out here' : 'on the squares ruled out here';
      if (k === 'lie') {
        if (q === s) out.push(g.every((c) => !vr.includes(G.room[c])) && !both ? `Anywhere else, ${N(s)} would be lying without having been in a room with ${N(V)}.` : `${cap(where)}, ${N(s)} would be lying, but ${N(V)} couldn’t have been in the same room.`);
        else out.push(`With ${N(q)} ${where}, ${N(s)}’s statement couldn’t be true, and ${N(s)} couldn’t have been with ${N(V)} either.`);
      } else out.push(`With ${N(q)} ${where}, ${N(s)} would be telling the truth and yet be in the room with ${N(V)}. Only the culprit was there, and the culprit lied.`.replace(`With ${N(s)} ${where}, ${N(s)}`, `${cap(where)}, ${N(s)}`));
    }
    return out.join(' ');
  }

  // "exactly two rows north of", "one column apart": why a line is out
  function pairWhy(cl, B, q, cells) {
    const ax = cl.axis || COMPASS[cl.d]?.[0];
    if (!ax || cl.t === 'mid' || cl.t === 'beyond' || (cl.t === 'dir' && !cl.k)) return '';
    const o = q === cl.p ? cl.q : cl.p, k = cl.k || 1, sign = cl.t === 'next' ? 0 : COMPASS[cl.d][1] * (q === cl.p ? -1 : 1), theirs = linesOf(B, o, ax);
    const at = (c, x) => (x === 'row' ? Math.floor(c / G.n) : c % G.n), gone = [...new Set(cells.map((c) => at(c, ax)))].sort((x, y) => x - y), other = ax === 'row' ? 'col' : 'row';
    const off = [], none = [], clash = [];
    for (const i of gone) {
      const need = (sign ? [i + sign * k] : [i - 1, i + 1]).filter((x) => x >= 0 && x < G.n);
      if (!need.length) off.push(i); else if (!need.some((x) => theirs.includes(x))) none.push([i, need]); else clash.push([i, need]);
    }
    const out = [];
    if (off.length) out.push(`${cap(lines(off, ax))} would put ${N(o)} off the plan.`);
    if (none.length) {
      const [i, need] = none[0], rest = none.slice(1).map((x) => x[0]);
      out.push(`In ${WORD[ax]} ${i + 1}, ${N(q)} would need ${N(o)} in ${WORD[ax]} ${or(need.map((x) => x + 1))}, and ${N(o)} has no squares left there.${rest.length ? ` ${cap(lines(rest, ax, and))} ${rest.length > 1 ? 'fail' : 'fails'} the same way.` : ''}`);
    }
    if (clash.length) {
      const [i, need] = clash[0], c = cells.find((x) => at(x, ax) === i);
      out.push(`At ${sq(c)}, ${N(q)} would need ${N(o)} in ${WORD[ax]} ${or(need.map((x) => x + 1))}, but ${N(o)}’s only squares there are in the same ${WORD[other]} as ${N(q)}.${cells.filter((x) => clash.some(([l]) => l === at(x, ax))).length > 1 ? ' It’s the same for the others.' : ''}`);
    }
    return out.join(' ');
  }

  // What a statement about two or three people boils down to.
  const fewPairs = (cl, A) => {
    const ax = cl.axis || COMPASS[cl.d]?.[0];
    if (!ax || cl.t === 'mid' || cl.t === 'beyond' || (cl.t === 'dir' && !cl.k)) return true;
    let k = 0;
    for (const i of linesOf(A, cl.p, ax)) for (const j of linesOf(A, cl.q, ax)) if (cl.t === 'next' ? Math.abs(i - j) === 1 : (i - j) * COMPASS[cl.d][1] === cl.k) k++;
    return k <= 4;
  };
  function between(cl, B, A) {
    const { p, q } = cl, ax = cl.axis || COMPASS[cl.d]?.[0];
    const pairs = (ok) => { const o = []; for (const i of linesOf(A, p, ax)) for (const j of linesOf(A, q, ax)) if (ok(i, j)) o.push([i, j]); return o; };
    const match = (ok) => { const a = pairs(ok); return a.length <= 4 ? ` That leaves ${or(a.map(([i, j]) => `${WORD[ax]} ${i + 1} for ${N(p)} with ${WORD[ax]} ${j + 1} for ${N(q)}`))}.` : ''; };
    switch (cl.t) {
      case 'dir': {
        const [, sign, word] = COMPASS[cl.d];
        if (cl.k) return `So ${N(p)}’s ${WORD[ax]} number is always ${cl.k} ${sign > 0 ? 'more' : 'less'} than ${N(q)}’s.${match((i, j) => (i - j) * sign === cl.k)}`;
        const a = linesOf(B, p, ax), b = linesOf(B, q, ax), far = sign > 0 ? Math.min(...b) : Math.max(...b), near = sign > 0 ? Math.max(...a) : Math.min(...a), back = { north: 'south', south: 'north', east: 'west', west: 'east' }[word];
        return `The furthest ${back} ${N(q)} could be is ${WORD[ax]} ${far + 1}, so ${N(p)} has to be ${word} of that. The furthest ${word} ${N(p)} could be is ${WORD[ax]} ${near + 1}, so ${N(q)} has to be ${back} of that.`;
      }
      case 'beyond': {
        const [, sign, word] = COMPASS[cl.d], back = { north: 'south', south: 'north', east: 'west', west: 'east' }[word], them = peopleSet(G, cl.set).filter((x) => x !== p);
        const end = (x) => { const l = linesOf(B, x, ax); return sign > 0 ? Math.min(...l) : Math.max(...l); }, tight = them.reduce((m, x) => ((end(x) - end(m)) * sign > 0 ? x : m)), mine = linesOf(B, p, ax), near = sign > 0 ? Math.max(...mine) : Math.min(...mine);
        return `That means ${and(them.map(N))} ${them.length > 1 ? 'were all' : 'was'} further ${back}. The furthest ${back} ${N(tight)} could be is ${WORD[ax]} ${end(tight) + 1}, so ${N(p)} has to be ${word} of that. The furthest ${word} ${N(p)} could be is ${WORD[ax]} ${near + 1}, so ${them.length > 1 ? 'the others have' : `${N(them[0])} has`} to be ${back} of that.`.replace(them.length === 2 ? 'were all' : '\0', 'were both');
      }
      case 'next': return `So their ${WORD[ax]} numbers differ by one.${match((i, j) => Math.abs(i - j) === 1)}`;
      case 'same': { const r = roomsOf(A, p).filter((x) => roomsOf(A, q).includes(x)); return `So the room has to be one they could both be in, without sharing a row or column. That’s ${or(r.map(rm))}.`; }
      case 'diff': { const a = roomsOf(B, p), b = roomsOf(B, q); return a.length === 1 ? `${N(p)} was certainly in ${rm(a[0])}, so ${N(q)} wasn’t.` : b.length === 1 ? `${N(q)} was certainly in ${rm(b[0])}, so ${N(p)} wasn’t.` : 'So no square works if it forces them into one room.'; }
      case 'diag': return `So they touch corner to corner, inside one room. A square only works for one of them if the other could be diagonally next to it without crossing a wall.`;
      case 'mid': {
        const P = linesOf(B, p, ax), lo = Math.min(...P), hi = Math.max(...P), [up, down] = ax === 'row' ? ['north', 'south'] : ['west', 'east'];
        for (const [x, y] of [[q, cl.r], [cl.r, q]]) {
          const X = linesOf(B, x, ax);
          if (Math.min(...X) >= hi) return `${N(x)} was certainly further ${down} than ${N(p)}, so ${N(y)} has to be further ${up} than ${N(p)}.`;
          if (Math.max(...X) <= lo) return `${N(x)} was certainly further ${up} than ${N(p)}, so ${N(y)} has to be further ${down} than ${N(p)}.`;
        }
      }
      // falls through to the general idea
      case 'between': return `So ${N(q)} was on one side of ${N(p)} and ${N(cl.r)} on the other. ${N(p)} needs room for one of them on each side, and those two can’t both be on the same side.`;
    }
    return '';
  }

  function plainClue(con, cl, a, B, A, title, says) {
    const s = cl.p, none = () => '';
      if (con.cellMask) {
        const fit = cellsOf(G, con.cellMask, 0), still = cellsOf(G, A, s).length;
        return { title, clue: a, text: `${says} ${cap(NUM[fit.length] || String(fit.length))} squares on the plan fit that${still < fit.length ? `, and ${still} of them ${still === 1 ? 'is' : 'are'} still open to ${N(s)}` : ''}.`, why: none };
      }
      if (cl.t === 'company') return { title, clue: a, text: `${says} So we look at each room ${N(s)} could be in, and ask who else could be there.`, why: (q, x) => countWhy(s, cl.set, cl.k, B, q, x) };
      if (cl.t === 'someone') {
        const set = cl.set || 'all', none = nobody(set), what = cl.act ? placeWords(puz, cl) : 'there', there = cl.act ? `${what} there` : 'there', another = `another ${SETS[set][0]}`;
        return { title, clue: a, text: `${says} So ${N(s)}’s room must be one where ${another} could be${cl.act ? ` ${what}` : ''}.`, why: (q, x) => {
          const m = whereMask(G, cl), others = peopleSet(G, set).filter((o) => o !== s), here = (D, c, e) => tally(D, others, m.map((w, i) => w & G.roomM[G.room[c]][i]), e).may;
          if (q === s) {
            const why = new Map();
            for (const cs of byRoom(x)) { const r = here(B, cs[0]).length ? `the only ${SETS[set][1]} who could be ${there} would share ${N(s)}’s row or column` : `${none} could be ${there}`; why.set(r, [...(why.get(r) || []), cs]); }
            return [...why].map(([r, at]) => `${N(s)} wasn’t ${places(at, B, s)}: ${r}.`).join(' ');
          }
          const rooms = roomsOf(B, s), can = [...new Set(rooms.flatMap((r) => here(B, cellsOf(G, B, s).find((c) => G.room[c] === r))))];
          const lead = `${N(s)} ${rooms.length <= 3 ? `was in ${or(rooms.map(rm))}, and ` : ''}needs ${cl.set ? another : 'someone'} ${cl.act ? what : 'in the same room'}.`;
          if (can.length === 1 && can[0] === q) return `${lead} ${N(q)} is the only one who could be.`;
          return `${lead} ${can.length <= 4 ? `That could only be ${or(can.map(N))}. ` : ''}With ${N(q)} ${few1(B, q, x)}, ${can.length === 1 ? `${N(can[0])} couldn’t` : can.length === 2 ? 'neither of them could' : 'none of them could'} be there.`;
        } };
      }
      return { title, clue: a, text: `${says} ${between(cl, B, A)}`, why: (q, x) => (fewPairs(cl, A) ? '' : pairWhy(cl, B, q, x)) };
  }

  // { title, text, why(person, cells ruled out) }
  function describe(B, A, mv, again, ctx = {}) {
    const [kind, a, b, c] = mv, none = () => '';
    const owned = (ax, ix) => ix.map((i) => [ax, i]);
    if (kind === 'place') {
      const cell = cellsOf(G, B, a)[0];
      return { title: `${N(a)} is settled`, text: `${N(a)} is at ${sq(cell)}. That uses up row ${Math.floor(cell / G.n) + 1} and column ${(cell % G.n) + 1}, so nobody else can be in either.`, why: none, who: N(a), cell: true, short: `${N(a)} is at ${sq(cell)}, so nobody else can be in row ${Math.floor(cell / G.n) + 1} or column ${(cell % G.n) + 1}.`, owners: [a], lines: [...owned('row', [Math.floor(cell / G.n)]), ...owned('col', [cell % G.n])], note: `Nobody else can be in row ${Math.floor(cell / G.n) + 1} or column ${(cell % G.n) + 1} now.` };
    }
    if (kind === 'clue') {
      const con = G.cons[a], cl = con.clue, back = again ? 'Back to ' : '';
      if (con.victim) return { title: `${back}${back ? 'who' : 'Who'} was with ${N(V)}`, text: `${N(V)} was found with exactly one other person in the room: the culprit. So any room where ${N(V)} would be alone, or with two or more people, is wrong.`, why: (q, x) => countWhy(V, 'all', 1, B, q, x) };
      const q0 = `“${clueText(puz, cl)}”`;
      if (isNote(puz, cl)) {
        const title = back ? 'Back to a scene note' : 'A note from the scene';
        if (con.cellMask) return { title, clue: a, text: `${q0} ${cellsOf(G, con.cellMask, 0).length} squares on the plan fit that.`, why: none };
        return { title, clue: a, text: `${q0}${cl.k === 0 ? ` So we can forget those squares for ${cl.set === 'all' ? 'everyone' : { hat: 'everyone wearing a hat', glasses: 'everyone wearing glasses', scarf: 'everyone wearing a scarf', beard: 'everyone with a beard', woman: 'all the women', man: 'all the men' }[cl.set]}.` : countNow(cl, B)}`, why: (q, x) => tallyWhy(cl, B, q, x), all: cl.k === 0 ? whereMask(G, cl) : null };
      }
      const s = cl.p, nth = puz.clues.filter((x) => x.p === s).length < 2 ? '' : puz.clues.findIndex((x) => x.p === s) === a ? 'first ' : 'second ', title = `${back}${N(s)}’s ${nth}statement`, says = `${N(s)} says ${q0}`;
      if (con.liar && !con.story.same(B)) { // cleared: now it's an ordinary true statement
        const d = plainClue(con.story.inner, cl, a, B, A, title, ctx.cleared?.has(s) ? `We know ${N(s)} isn’t the culprit, so this is true: ${q0}` : `${N(s)} can’t have been in the room with ${N(V)} any more, so ${N(s)} isn’t the culprit and was telling the truth: ${q0}`);
        ctx.cleared?.add(s);
        return d;
      }
      const vr = roomsOf(B, V), hers = vr.length <= 4 && ctx.vr !== vr.join() ? ` ${N(V)} could only have been in ${or(vr.map(rm))}.` : '';
      if (con.liar) ctx.vr = vr.join();
      if (con.liar) return { title, clue: a, text: `${says} ${ctx.told ? `Either that’s true, or ${N(s)} is the culprit and was in the room with ${N(V)}.${hers}` : `In this case the culprit lies and everyone else tells the truth. So either that’s true, or ${N(s)} is the culprit and was in the room with ${N(V)}.${hers}`}`, why: (q, x) => liarWhy(con, B, q, x) };
      return plainClue(con, cl, a, B, A, title, says);
    }
    if (kind === 'hidden') {
      const who = G.everyone.filter((p) => linesOf(B, p, b).some((i) => a.includes(i)));
      if (a.length === 1) return { title: `Look along ${WORD[b]} ${a[0] + 1}`, text: `Every ${WORD[b]} has exactly one person in it. Go through everybody’s possible squares, and only ${N(who[0])} has any in ${WORD[b]} ${a[0] + 1}. So that’s where ${N(who[0])} was, and ${N(who[0])}’s possible squares in other ${WORD[b]}s can be forgotten.`, why: none };
      return { title: `Look at ${lines(a, b, and)} together`, text: `Each of those ${NUM[a.length]} ${WORD[b]}s needs a person, and only ${and(who.map(N))} have possible squares in any of them. ${cap(NUM[a.length])} ${WORD[b]}s, ${NUM[a.length]} people: so each of them takes one, and none of them can be anywhere else.`, why: none };
    }
    if (kind === 'naked') {
      const ix = [...new Set(a.flatMap((p) => linesOf(B, p, b)))].sort((x, y) => x - y);
      if (a.length === 1) return { title: `${N(a[0])} has ${WORD[b]} ${ix[0] + 1}`, text: `We may not know ${N(a[0])}’s exact square yet, but every one still possible is in ${WORD[b]} ${ix[0] + 1}. So ${WORD[b]} ${ix[0] + 1} is taken, and nobody else can be in it.`, why: none, who: N(a[0]), short: `${N(a[0])} can only be in ${WORD[b]} ${ix[0] + 1}, so nobody else can be.`, owners: a, lines: owned(b, ix), note: `Wherever ${N(a[0])} was, it was in ${WORD[b]} ${ix[0] + 1}. So nobody else can be in ${WORD[b]} ${ix[0] + 1}.` };
      return { title: `${and(a.map(N))} share ${NUM[ix.length]} ${WORD[b]}s`, text: `The only ${WORD[b]}s left for ${and(a.map(N))} are ${and(ix.map((i) => i + 1))}. They need one each, so between them they use up ${ix.length === 2 ? 'both' : `all ${NUM[ix.length]}`}. We don’t know who has which, but nobody else can be in ${ix.length === 2 ? 'either' : 'any of them'}.`, why: none, owners: a, lines: owned(b, ix) };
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
    let over = false;
    for (const m of c) {
      const was = T.slice();
      const r = apply(G, T, m);
      if (!r) continue;
      const hit = [...new Set(r.map((x) => x[0]))].sort((x, y) => size(G, T, x) - size(G, T, y)).filter((x, i) => i < 2 || size(G, T, x) <= 2).slice(0, 4);
      if (m[0] === 'place' || (m[0] === 'naked' && m[1].length === 1)) {
        const o = m[0] === 'place' ? m[1] : m[1][0], ax = m[2];
        const lead = m[0] === 'place' ? `${N(o)} takes up row ${linesOf(was, o, 'row')[0] + 1} and column ${linesOf(was, o, 'col')[0] + 1}.` : `${N(o)} takes up ${WORD[ax]} ${linesOf(was, o, ax)[0] + 1}.`;
        chain.push(`${lead} ${hit.map((p) => (size(G, T, p) ? now(was, T, p) : `${N(p)} would have no square left.`)).join(' ')}`);
        continue;
      }
      const gone = hit.filter((p) => !size(G, T, p)), con0 = m[0] === 'clue' ? G.cons[m[1]] : null;
      const lead = m[0] === 'clue' ? (G.cons[m[1]].victim ? `${N(V)} needs exactly one companion.` : isNote(puz, G.cons[m[1]].clue) ? `The scene note says “${clueText(puz, G.cons[m[1]].clue)}”` : `${N(G.cons[m[1]].clue.p)} says “${clueText(puz, G.cons[m[1]].clue)}”`) : describe(was, T, m, false).text;
      if (gone.length && con0) { // the clue itself can't be met any more
        const count = con0.clue && isNote(puz, con0.clue) && !con0.cellMask && con0.clue.k ? countNow(con0.clue, was) : '';
        chain.push(`${lead}${count} But with everyone else’s squares as they are, there’s no way left to make that true.`);
        over = true;
        break;
      }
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
    if (!over) chain.push(lead + end);
    return { title: `What if ${N(a)} was at ${sq(b)}?`, text: `${N(a)} has only ${NUM[size(G, B, a)]} squares left, so it’s worth testing one. Suppose ${N(a)} was at ${sq(b)}, and follow what happens.`, chain, why: none, after: `That can’t happen, so ${N(a)} wasn’t at ${sq(b)}.` };
  }
  return { describe, now, sq };
}

// Several people claiming rows and columns at the same moment.
function together(ds) {
  const names = and([...new Set(ds.map((d) => d.who))]), settled = ds.every((d) => d.cell);
  return { title: settled ? `${names} are settled` : `${names} take up their rows and columns`, text: ds.map((d) => d.short).join(' '), why: () => '', owners: [...new Set(ds.flatMap((d) => d.owners))], lines: ds.flatMap((d) => d.lines), note: ds.map((d) => d.note).join(' ') };
}

/**
 * Describe a sequence from guide.js: entries of { moves, obvious, aside, about }.
 * `about` limits a hint to the people who matter to it.
 * Each step: title, text, chain (a what-if, in order), points ([person, text]),
 * also (people who lose squares but still have plenty), notes (obvious
 * consequences worth a sentence), found ([person, cell]), cut ([person, cells
 * ruled out]), open ({person: squares left}), at (who is placed), and for
 * rows and columns that get used up: owners, and taken (their squares).
 */
export function explain(G, seq, start = G.start) {
  const D = start.slice(), out = [], { describe, now } = teller(G), N = (p) => G.puz.people[p].name, seen = new Set(), placed = new Map(), ctx = { told: false, cleared: new Set() }; // things that only need explaining once
  for (const p of G.everyone) if (size(G, D, p) === 1) placed.set(p, cellsOf(G, D, p)[0]);
  for (const { moves, obvious: auto, aside, about } of seq) {
    const B = D.slice(), did = moves.filter((m) => apply(G, D, m)), mv = did[0];
    if (!mv) continue;
    const cut = G.everyone.map((p) => { const left = new Set(cellsOf(G, D, p)); return [p, cellsOf(G, B, p).filter((c) => !left.has(c))]; }).filter((x) => x[1].length), key = mv[0] === 'clue' ? mv[1] : null, left = (p) => size(G, D, p);
    const found = cut.filter(([p]) => left(p) === 1 && !placed.has(p)).map(([p]) => [p, cellsOf(G, D, p)[0]]);
    for (const [p, c] of found) placed.set(p, c);
    const d = did.length > 1 ? together(did.map((m) => describe(B, D, m, false, ctx))) : describe(B, D, mv, key !== null && seen.has(key), ctx), prev = out[out.length - 1];
    const order = cut.filter(([p]) => !about || about.has(p) || left(p) === 1).sort((x, y) => left(x[0]) - left(y[0]));
    if (aside && !prev) continue;
    // An obvious consequence is a closing remark, unless it pins someone down or changes what this step just said.
    if (auto && prev && (aside || !order.some(([p]) => left(p) <= 4 || prev.points.some((x) => x[0] === p)))) { prev.notes.push(d.note); prev.spent.push(...d.lines); continue; }
    if (key !== null && G.cons[key].liar) ctx.told = true;
    if (key !== null) seen.add(key);
    // spell out whoever is being narrowed down; others just get a mention
    const main = order.filter(([p], i) => (d.owners || d.all ? left(p) <= 4 || prev?.points.some((x) => x[0] === p) : i < 1 || left(p) <= 15)).slice(0, d.owners ? 6 : 8);
    if (!main.length && !d.all && !d.owners) main.push(order[0] || cut[0]);
    const rest = order.filter((x) => !main.includes(x));
    const whys = main.map(([p, cells]) => d.why(p, cells)), same = main.length > 1 && whys[0] && whys.every((w) => w === whys[0]); // say a shared reason once
    const taken = d.all ? G.open.filter((c) => d.all[c >> 5] >> (c & 31) & 1) : d.owners ? [...Array(G.nn).keys()].filter((c) => d.lines.some(([ax, i]) => (ax === 'row' ? Math.floor(c / G.n) : c % G.n) === i) && G.open.includes(c) && !d.owners.some((o) => cellsOf(G, D, o).includes(c))) : null;
    out.push({
      title: d.title, text: same ? `${d.text} ${whys[0]}` : d.text, chain: d.chain, after: d.after, clue: d.clue, kind: mv[0], cut, found, notes: [], spent: d.lines ? [...d.lines] : [],
      points: main.map(([p], i) => [p, `${same ? '' : whys[i]} ${now(B, D, p)}`.trim()]),
      also: rest.length ? (d.owners || d.all ? '' : `${and(rest.map(([p]) => N(p)))} also ${rest.length > 1 ? 'lose' : 'loses'} some squares, but still ${rest.length > 1 ? 'have' : 'has'} plenty.`) : '',
      open: Object.fromEntries([...main.map(([p]) => p), ...(d.owners || [])].map((p) => [p, cellsOf(G, D, p)])), at: G.everyone.map((p) => placed.get(p) ?? null),
      owners: d.owners || null, taken, star: found[0]?.[0] ?? (taken ? 'all' : main[0][0]),
    });
  }
  if (G.puz.outdoor) for (const e of out) { // areas, not rooms
    for (const k of ['title', 'text', 'after', 'also']) if (e[k]) e[k] = outside(G.puz, e[k]);
    e.chain = e.chain?.map((t) => outside(G.puz, t)); e.notes = e.notes.map((t) => outside(G.puz, t)); e.points = e.points.map(([p, t]) => [p, outside(G.puz, t)]);
  }
  return out;
}
