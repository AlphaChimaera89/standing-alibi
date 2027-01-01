import originals from '../data/cases.js';
import originalGuides from '../data/guides.js';
import outdoors from '../data/cases-outdoor.js';
import outdoorGuides from '../data/guides-outdoor.js';
import { compile, clueText, isNote, holds, roomName, canStand, OBJECTS } from './engine.js';
import { plan, expand, nextPerson } from './guide.js';
import { explain } from './explain.js';
import { THEMES, TIERS } from './world.js';
import { PLACES, EVERYBODY } from './outdoors.js';
import { makeCase } from './generate.js';
import { FLOORS, EDGE, studio, floorDefs, face } from './art.js';

const cases = [...originals, ...outdoors], guides = { ...originalGuides, ...outdoorGuides };
const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- saved progress (this browser only) ----------
document.body.insertAdjacentHTML('afterbegin', studio());
const HOLD = 750; // milliseconds to hold before a click becomes a placement
const RING = 300; // the ring only shows after this long, so a plain click never sees it
// Everything is kept in this browser. In the copy that lives in Claude it is
// also kept with the player's own account, so it follows them between devices.
const KEY = 'standing-alibi-2';
let save = { solved: {}, boards: {}, shade: true, rules: false }, browserSaves = true, cloud = null;
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { browserSaves = false; }
const waiting = new Map(); // account writes, one at a time per record
function push(id) {
  if (!cloud) return;
  const w = waiting.get(id) || {};
  waiting.set(id, w);
  clearTimeout(w.timer);
  w.timer = setTimeout(async () => {
    if (w.busy) { push(id); return; }
    w.busy = true;
    const data = id === 'solved' ? { solved: save.solved } : { board: save.boards[id.slice(6)] || null };
    try { await cloud.doc(id).set({ json: JSON.stringify(data) }); } catch { /* this browser still has it */ }
    w.busy = false;
  }, 1500);
}
function keep(id) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); browserSaves = true; } catch { browserSaves = false; }
  if (id) push(id);
}
const better = (a, b) => (!a ? b : !b ? a : { ...(b.time < a.time ? b : a), title: a.title || b.title });
async function connect() { // merge what the account has with what this browser has
  try {
    const [db, user] = await Promise.all([globalThis.claude?.use?.('db'), globalThis.claude?.use?.('user')]);
    if (!db || !user) return;
    const mine = db.collection(`data/users/${await user.id()}`), got = await mine.get();
    if (got.metadata?.fromCache) return;
    const there = {};
    for (const d of got.docs) try { there[d.id] = JSON.parse(d.data().json); } catch { /* skip a damaged record */ }
    cloud = mine;
    let news = false;
    const before = JSON.stringify(save.solved), theirs = there.solved?.solved || {};
    for (const id of new Set([...Object.keys(theirs), ...Object.keys(save.solved)])) save.solved[id] = better(save.solved[id], theirs[id]);
    if (JSON.stringify(save.solved) !== before) news = true;
    if (JSON.stringify(save.solved) !== JSON.stringify(theirs)) push('solved');
    for (const [k, v] of Object.entries(there)) if (k.startsWith('board-') && v.board && (v.board.when || 0) > (save.boards[k.slice(6)]?.when || 0)) { save.boards[k.slice(6)] = v.board; news = true; }
    for (const [id, b] of Object.entries(save.boards)) if ((b.when || 0) > (there[`board-${id}`]?.board?.when || 0)) push(`board-${id}`);
    keep();
    if (!run) { if ($('.home')) home(); } else if (news && !run.touched) { const cs = run.cs; clearInterval(run.tick); run = null; play(cs); }
  } catch { /* not signed in, or not in Claude: this browser still saves */ }
}

// ---------- new cases from a seed ----------
const MADE = /^(new|out)-(\d)-(\d+)$/; // indoors, or out
const dress = (p, tierId, seed) => p && { ...p, id: `${p.outdoor ? 'out' : 'new'}-${tierId}-${seed}`, title: `Case ${seed}`, intro: `It happened at ${(THEMES[p.theme] || PLACES[p.theme]).place}. ${p.people.at(-1).name} is dead, and nobody else has looked at this file before you.` };
let maker = null;
const startWorker = () => (globalThis.WORKER_CODE ? new Worker(URL.createObjectURL(new Blob([globalThis.WORKER_CODE], { type: 'text/javascript' }))) : new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }));
function make(tier, seed, search, onAttempt, out) { // resolves with a case, or null
  maker?.terminate(); maker = null;
  return new Promise((resolve) => {
    const here = async () => { // no workers available: take turns with the page
      const themes = Object.keys(out ? PLACES : THEMES);
      for (let i = 0; ; i++) {
        onAttempt(i + 1);
        await new Promise((r) => setTimeout(r, 30));
        const s = search ? seed + i : seed, cs = makeCase(s, TIERS[tier - 1], themes[s % themes.length]);
        if (cs || !search) { resolve(dress(cs, tier, s)); return; }
      }
    };
    try {
      const w = maker = startWorker();
      w.onmessage = ({ data }) => { if (data.done) { w.terminate(); resolve(dress(data.cs, tier, data.seed)); } else onAttempt(data.attempt); };
      w.onerror = () => { w.terminate(); if (maker === w) here(); };
      w.postMessage({ tier, seed, search, out });
    } catch { here(); }
  });
}

// ---------- plan drawing ----------
const portrait = (p) => `<svg viewBox="0 0 100 100" class="face" aria-hidden="true">${face(p)}</svg>`;
function walls(cs, w) {
  const n = cs.n, at = (r, c) => cs.rooms[r]?.[c];
  let d = '';
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) if (at(r, c) !== at(r - 1, c)) d += `M${c * 100} ${r * 100}h100`;
  for (let c = 0; c <= n; c++) for (let r = 0; r < n; r++) if (at(r, c) !== at(r, c - 1)) d += `M${c * 100} ${r * 100}v100`;
  const line = (c, k) => `<path d="${d}" stroke="${c}" stroke-width="${k}" stroke-linecap="square" fill="none"/>`;
  if (cs.outdoor && w <= 16) return EDGE[cs.edge]((c, k, cap = 'square', dash = '') => `<path d="${d}" stroke="${c}" stroke-width="${k.toFixed(1)}" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ''} fill="none"/>`, w);
  return w > 16 ? line('#1f2a4d', w) : line('#2a1c18', w) + line('#7c6251', w * 0.56) + `<g transform="translate(-1.500 -1.500)">${line('#b99c84', w * 0.14)}</g>`;
}
const tint = (cs, i) => (cs.tints || FLOORS)[i];
const icon = (cs, o) => (o === 'water' && cs.wade ? 'shallows' : cs.outdoor && o === 'lamp' ? 'lantern' : cs.outdoor && o === 'clock' ? 'stationclock' : o);
// Water is drawn as one pool, with a bank wherever it meets dry land.
function water(cs, plain) {
  const n = cs.n, cells = cs.objects.water || [], wet = (c, r, k) => r >= 0 && r < n && k >= 0 && k < n && cells.includes(r * n + k) && cs.rooms[r][k] === cs.rooms[Math.floor(c / n)][c % n];
  if (!cells.length) return '';
  const d = cells.map((c) => {
    const r = Math.floor(c / n), k = c % n, N = wet(c, r - 1, k), S = wet(c, r + 1, k), W = wet(c, r, k - 1), E = wet(c, r, k + 1), x0 = k * 100 + (W ? -1 : 11), x1 = k * 100 + (E ? 101 : 89), y0 = r * 100 + (N ? -1 : 11), y1 = r * 100 + (S ? 101 : 89);
    const q = (a, b) => (a || b ? 0 : 30), [a, b, e, f] = [q(N, W), q(N, E), q(S, E), q(S, W)];
    return `M${x0 + a} ${y0}H${x1 - b}Q${x1} ${y0} ${x1} ${y0 + b}V${y1 - e}Q${x1} ${y1} ${x1 - e} ${y1}H${x0 + f}Q${x0} ${y1} ${x0} ${y1 - f}V${y0 + a}Q${x0} ${y0} ${x0 + a} ${y0}Z`;
  }).join('');
  return `<path d="${d}" fill="none" stroke="#3a2f22" stroke-opacity=".55" stroke-width="15" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#efdfb4" stroke-width="11" stroke-linejoin="round"/><path d="${d}" fill="${plain ? (cs.wade ? '#93dad3' : '#3a7fae') : `url(#p-${cs.wade ? 'shallow' : 'deep'}P)`}"/>`;
}
function thumb(cs, lit) {
  const n = cs.n;
  let s = '';
  if (lit) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) s += `<rect x="${c * 100}" y="${r * 100}" width="101" height="101" fill="${tint(cs, cs.rooms[r].charCodeAt(c) - 97)}"/>`;
  if (lit && cs.outdoor) s += water(cs, true);
  return `<svg viewBox="-12 -12 ${n * 100 + 24} ${n * 100 + 24}" aria-hidden="true">${s}${walls(cs, 22)}</svg>`;
}
function roomLabels(cs) { // a plate on the wall above the widest stretch of each room
  const n = cs.n, big = 15 * Math.max(1, n / 7);
  return cs.roomNames.map((name, i) => {
    const ch = String.fromCharCode(97 + i);
    let best = null;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const top = (k) => cs.rooms[r][k] === ch && cs.rooms[r - 1]?.[k] !== ch;
      if (!top(c) || top(c - 1)) continue;
      let w = 1; while (top(c + w)) w++;
      if (!best || w > best.w) best = { r, c, w };
    }
    const fit = (b) => Math.min(big, (b.w * 100 - 34) / (name.length * 0.53));
    if (cs.outdoor && fit(best) < big * 0.8) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { // ragged areas: anywhere the name fits
      let w = 0; while (cs.rooms[r][c + w] === ch) w++;
      if (fit({ w }) > fit(best) + 0.5) best = { r, c, w };
    }
    const size = Math.min(big, (best.w * 100 - 34) / (name.length * 0.53)), wide = name.length * size * 0.53 + 16, h = size * 1.42;
    const x = best.c * 100 + 12, y = best.r * 100 - h / 2;
    return `<g class="room-label"><rect x="${x}" y="${y}" width="${wide}" height="${h}" rx="4" fill="#f7ecd0" stroke="#2a1c18" stroke-width="2"/><text x="${x + wide / 2}" y="${y + h * 0.72}" font-size="${size}" text-anchor="middle">${esc(name)}</text></g>`;
  }).join('');
}

// ---------- front page ----------
function home() {
  stop();
  const begun = (id) => save.boards[id]?.at?.some((x) => x !== null) || Object.keys(save.boards[id]?.pen || {}).length || save.boards[id]?.x?.length;
  const next = cases.find((c) => !save.solved[c.id] && begun(c.id)) || cases.find((c) => !save.solved[c.id]), done = cases.filter((c) => save.solved[c.id]).length;
  const started = next && begun(next.id);
  const made = [...new Set([...Object.keys(save.solved), ...Object.keys(save.boards)])].filter((id) => MADE.test(id) && (save.solved[id] || begun(id))).reverse().slice(0, 12);
  const where = cloud ? 'Progress is saved to your Claude account.' : browserSaves ? 'Progress is saved in this browser.' : 'This browser isn’t letting the game save. Your progress will be lost when you close it.';
  const card = (c, kind, frame) => {
    const s = save.solved[c.id], open = begun(c.id) && (!s || save.boards[c.id].replay);
    return `<li><a href="#${c.id}" class="${kind}${s ? ' lit' : ''}${open ? ' ajar' : ''}"><span class="${frame}">${thumb(c, s || kind === 'plot')}</span><span class="name">${esc(c.title)}</span>${s || open ? `<span class="state">${s ? `<span class="sr">Solved in</span> ✓ ${clock(s.time)}` : ''}${s && open ? ', ' : ''}${open ? (s ? 'replaying' : 'In progress') : ''}</span>` : ''}</a></li>`;
  };
  app.innerHTML = `<main class="home">
    <section class="pitch">
      <h1>Standing <br>Alibi</h1>
      <p class="lead">Everyone says where they stood. Put them all on the floor plan, and see who was in the room with the victim.</p>
      ${next ? `<a class="go" href="#${next.id}">${started ? 'Carry on with' : done ? 'Next case:' : 'First case:'} ${esc(next.title)}</a>` : '<p class="lead">You’ve solved every case. Try a new one below.</p>'}
      <form class="fresh">
        <h2>Need another?</h2>
        <p>Make a brand-new case at any level. It gets its own link, so a friend can play the same one.</p>
        <div><label for="place">Setting</label><select id="place"><option value="out">Outdoors</option><option value="new">Indoors</option></select></div>
        <div><label for="lvl">Level</label><select id="lvl">${TIERS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select><button>Make a new case</button></div>
        <p class="status" role="status"></p>
      </form>
      ${made.length ? `<div class="made"><h2>Cases you’ve made</h2><ul>${made.map((id) => { const [kind, t, seed] = id.split('-'), s = save.solved[id]; return `<li><a href="#${id}">Case ${seed}</a> ${TIERS[t - 1]?.name || ''}${kind === 'out' ? ' outdoors' : ''}, ${s ? `solved in ${clock(s.time)}` : 'in progress'}</li>`; }).join('')}</ul></div>` : ''}
      <p class="links"><button class="text" data-rules>How to play</button>${shareButton('Share the game')}<span>${done} of ${cases.length} solved</span></p>
      <p class="saved">${where}</p>
    </section>
    <section class="building" aria-label="Cases">
      <div class="roof" aria-hidden="true"><i></i><i></i></div>
      ${[...TIERS].reverse().map((t) => `<div class="storey"><div class="sign"><h2>${t.name}</h2><p>${t.note}</p></div>
        <ol>${originals.filter((c) => c.tier === t.id).map((c) => card(c, 'window', 'pane')).join('')}</ol></div>`).join('')}
    </section>
    <section class="grounds" aria-label="Outdoor cases">
      <h2 class="turf">Out in the grounds</h2>
      <p class="turf">Forty cases under open sky, with water, animals, vehicles and plenty to hide behind. They run from easiest to hardest, just like the building.</p>
      ${TIERS.map((t) => `<div class="bed"><div class="sign"><h3>${t.name}</h3><p>${t.note}</p></div><ol>${outdoors.filter((c) => c.tier === t.id).map((c) => card(c, 'plot', 'map')).join('')}</ol></div>`).join('')}
    </section></main>`;
  $('[data-rules]').onclick = () => rules(); wireShare('Standing Alibi');
  $('.fresh').onsubmit = async (e) => {
    e.preventDefault();
    const t = +$('#lvl').value, wild = $('#place').value === 'out', out = $('.fresh .status'), btn = $('.fresh button');
    btn.disabled = true;
    const cs = await make(t, 10000 + Math.floor(Math.random() * 9e6), true, (i) => { if (out.isConnected) out.textContent = `Drawing ${wild ? 'maps' : 'floor plans'} and checking alibis. Attempt ${i}.${t > 3 ? ' Big boards can take a minute.' : ''}`; }, wild);
    if (cs && out.isConnected) { ready = cs; location.hash = cs.id; }
  };
}

// Sharing only makes sense where the address bar holds a link anyone can open.
const canShare = !globalThis.claude && /^https?:/.test(location.protocol);
const shareButton = (t) => (canShare ? `<button class="text" data-share>${t}</button>` : '');
function wireShare(what) {
  const b = $('[data-share]');
  if (b) b.onclick = async () => {
    const url = location.href.replace(/#$/, ''), was = b.textContent;
    if (navigator.share && matchMedia('(hover: none)').matches) { try { await navigator.share({ title: what, url }); } catch { /* closed */ } return; }
    try { await navigator.clipboard.writeText(url); b.textContent = 'Link copied'; } catch { b.textContent = url; return; }
    setTimeout(() => { if (b.isConnected) b.textContent = was; }, 2200);
  };
}

// ---------- rules ----------
function dialog(html, cls = '') {
  const d = document.createElement('dialog');
  d.className = cls; d.innerHTML = html;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
  d.showModal();
  return d;
}
function rules() {
  save.rules = true; keep();
  const ex = (g) => `<svg viewBox="-6 -6 312 212" aria-hidden="true">${g}</svg>`;
  const floors = `<svg width="0" height="0" style="position:absolute">${floorDefs(['boards', 'tile'], 'r')}${floorDefs(['grass', 'meadow'], 'rg', ['#b2d48c', '#e6d27c'])}</svg>`;
  const P = (id) => EVERYBODY.find((c) => c.id === id);
  const tok = (id, x, y) => `<svg x="${x + 18}" y="${y + 20}" width="64" height="64" viewBox="0 0 100 100"><clipPath id="r-${id}"><circle cx="50" cy="50" r="48"/></clipPath><g clip-path="url(#r-${id})">${face(P(id))}</g></svg>`;
  const two = (a, b) => `<rect width="200" height="200" fill="url(#r-0)"/><rect x="200" width="100" height="200" fill="url(#r-1)"/>${a}<path d="M0 0H300V200H0ZM200 0V200" fill="none" stroke="#2a1c18" stroke-width="11"/><path d="M0 0H300V200H0ZM200 0V200" fill="none" stroke="#7c6251" stroke-width="5"/>${b}`;
  const it = (k, x, y) => `<use href="#o-${k}" x="${x + 6}" y="${y + 8}" width="88" height="88"/>`;
  dialog(`${floors}<h2>How to play</h2>
    <div class="rule">${ex(two('<path d="M100 0V200M0 100H300" stroke="#1f2a4d" stroke-opacity=".2" stroke-width="3"/>', `<path d="M70 50H290M50 90V190" stroke="#e2452f" stroke-width="7" stroke-dasharray="3 15" stroke-linecap="round"/>${tok('klaus', 0, 0)}`))}<p><b>One person in each row, one in each column.</b> Once you place someone, nobody else can use their row or column.</p></div>
    <div class="rule">${ex(two('', `${it('table', 0, 0)}${it('chair', 100, 0)}${tok('keiko', 100, 0)}${it('rug', 0, 100)}${it('crate', 200, 100)}`))}<p><b>People can only stand on empty floor, rugs, chairs and bunks.</b> Everything else is solid. “Beside” means directly next to something, not diagonally.</p></div>
    <div class="rule">${ex(two('', `${tok('emeka', 0, 0)}${tok('dagny', 100, 100)}${tok('ivo', 200, 0)}`))}<p><b>The culprit was alone with the victim.</b> The victim was found in a room with exactly one other person. Work out who.</p></div>
    <p><b>Walls count.</b> “Beside” and “next to” only ever mean within the same room, never through a wall. That goes for “diagonally next to” as well.</p>
    <div class="rule">${ex(`<path d="M0 0H200V200H0Z" fill="url(#rg-0)"/><path d="M200 0H300V200H200Z" fill="url(#rg-1)"/>${water({ n: 3, rooms: ['aab', 'aab', 'aab'], objects: { water: [0, 3] } })}${it('tree', 100, 100)}${it('deckchair', 200, 0)}${it('cow', 200, 100)}<path d="M-6 200H306V206H-6Z" fill="#fff"/>${EDGE.hedge((c, k, cap = 'square', dash = '') => `<path d="M0 0h100M100 0h100M200 0h100M0 200h100M100 200h100M200 200h100M0 0v100M0 100v100M200 0v100M200 100v100M300 0v100M300 100v100" stroke="${c}" stroke-width="${k}" stroke-linecap="${cap}"${dash ? ` stroke-dasharray="${dash}"` : ''} fill="none"/>`, 11)}`)}<p><b>Outdoors, areas take the place of rooms.</b> Hedges, fences, ropes and stone walls separate them. People can stand on benches, deckchairs and picnic blankets, or in flower beds and rowboats. Animals, trees and vehicles are solid. <b>Water changes from case to case:</b> each one tells you whether people could stand in it.</p></div>
    <p>Some clues are about the people themselves: men and women, hats, glasses, scarves and beards. Outdoor cases list these next to each name.</p>
    <p>Every statement is true, except in Perjury cases, where the culprit’s is a lie. North is up. Every case has one answer, and you never need to guess.</p>
    <h3>Working it out</h3>
    <p>Choose a person, then work on the plan:</p>
    <ul class="how"><li><b>Click</b> a square to pencil them in. Click again to rub it out.</li><li><b>Hold</b> until the ring closes to place them. Their row and column are crossed off, and the pencil marks there go. Hold again to take them off.</li><li><b>Right-click</b> to cross off any square, furniture included. Any pencil marks in it go. You can drag.</li></ul>
    <p>On a touchscreen, tap to pencil and hold to place, or switch to “Cross off” under the plan. On a keyboard, press a person’s initial to choose them, use the arrow keys to move, Enter to pencil, Shift+Enter to place and X to cross off.</p>
    <button class="go" data-close>Start looking</button>`, 'rules');
}

// ---------- a case ----------
let ready = null, run = null;
function stop() { if (run) { stash(); clearInterval(run.tick); run = null; } }
function stash() {
  const { cs, S } = run, was = save.boards[cs.id];
  if (run.done && !run.won) return; // looking at a finished case changes nothing
  // a true copy: the live board must never share arrays with the saved one
  const b = { ...JSON.parse(JSON.stringify({ at: S.at, x: S.x, pen: S.pen })), time: run.time, help: run.help, replay: run.replay && !run.done };
  if (!run.touched && !was) return;
  if (was && JSON.stringify({ ...was, when: 0 }) === JSON.stringify({ ...b, when: 0 })) return;
  save.boards[cs.id] = { ...b, when: Date.now() };
  const made = Object.keys(save.boards).filter((k) => MADE.test(k));
  if (made.length > 20) delete save.boards[made[0]];
  keep(`board-${cs.id}`);
}

function play(cs) {
  stop();
  const n = cs.n, V = n - 1, G = compile(cs), tier = TIERS[cs.tier - 1], b = save.boards[cs.id];
  const fresh = () => ({ at: Array(n).fill(null), x: [], pen: {} });
  const won = save.solved[cs.id], right = b?.at?.length === n && b.at.every((c, p) => c === cs.solution[p]);
  const some = b?.at?.length === n && (b.at.some((c) => c !== null) || b.x?.length || Object.keys(b.pen || {}).length);
  const review = won && (right || !(b?.replay || some)); // solved and not being replayed: show the answer
  run = review ? { cs, S: { ...fresh(), at: [...cs.solution] }, time: won.time, help: won.help, done: true }
    : { cs, S: b?.at?.length === n && !right ? JSON.parse(JSON.stringify({ at: b.at, x: b.x, pen: b.pen })) : fresh(), time: right ? 0 : b?.time || 0, help: right ? 0 : b?.help || 0, done: false, replay: !!won };
  let who = 0, tool = 'pen', focus = 0, undo = [], redo = [], drag = null, held = null, lit = null, hinting = false;
  const me = run, name = (p) => cs.people[p].name, objAt = {};
  for (const k in cs.objects) for (const c of cs.objects[k]) objAt[c] = k;
  const solid = (c) => objAt[c] && !canStand(cs, objAt[c]), ground = (o) => o !== 'water';
  const plan_ = cs.outdoor ? 'map' : 'plan', room_ = cs.outdoor ? 'area' : 'room', look = (p) => (cs.outdoor ? [p.woman ? 'woman' : 'man', p.hat && 'hat', p.glasses && 'glasses', p.scarf && 'scarf', p.beard && 'beard'] : [p.hat && 'hat', p.glasses && 'glasses']).filter(Boolean).join(', ');
  const notes = cs.clues.map((c, i) => [c, i]).filter(([c]) => isNote(cs, c));
  const kinds = Object.keys(cs.objects), M = 46 * Math.max(1, n / 8), sayings = (p) => cs.clues.filter((c) => c.p === p).map((c) => clueText(cs, c)).join(' ');
  const roomAt = (c) => cs.rooms[Math.floor(c / n)]?.[c % n];

  app.innerHTML = `<main class="case${n > 8 ? ' big' : ''}">
    <header><a href="#" class="back">All cases</a><div><h1>${esc(cs.title)}</h1><p>${tier.name}</p></div><time aria-label="Time taken">0:00</time>${shareButton('Share this case')}<button class="text" data-rules>How to play</button></header>
    <section class="plan">
      <div class="frame"><svg class="board" viewBox="${-M} ${-M} ${n * 100 + M + 12} ${n * 100 + M + 12}" role="group" aria-label="${cs.outdoor ? 'Map' : 'Floor plan'}">${floorDefs(cs.floors, 'f', cs.tints)}
        ${[...Array(n).keys()].map((i) => `<text class="axis" x="${i * 100 + 50}" y="${-M * 0.48}" font-size="${M * 0.58}" text-anchor="middle">${i + 1}</text><text class="axis" x="${-M * 0.55}" y="${i * 100 + 50 + M * 0.2}" font-size="${M * 0.58}" text-anchor="middle">${i + 1}</text>`).join('')}
        ${[...Array(n * n).keys()].map((c) => { const r = cs.rooms[Math.floor(c / n)].charCodeAt(c % n) - 97, xy = `x="${(c % n) * 100}" y="${Math.floor(c / n) * 100}" width="100" height="100"`; return `<rect ${xy} fill="url(#f-${r})"/>`; }).join('')}
        <path d="${[...Array(n - 1).keys()].map((i) => `M${i * 100 + 100} 0V${n * 100}M0 ${i * 100 + 100}H${n * 100}`).join('')}" stroke="#1c1420" stroke-opacity=".3" stroke-width="2"/>
        ${[...Array(n * n).keys()].map((c) => { const x = (c % n) * 100, y = Math.floor(c / n) * 100; return `${roomAt(c - n) !== roomAt(c) ? `<rect x="${x}" y="${y}" width="100" height="26" fill="url(#g-wallN)"/>` : ''}${c % n === 0 || roomAt(c - 1) !== roomAt(c) ? `<rect x="${x}" y="${y}" width="18" height="100" fill="url(#g-wallW)"/>` : ''}`; }).join('')}
        ${water(cs)}${Object.entries(objAt).filter(([, k]) => ground(k)).map(([c, k]) => `<use href="#o-${icon(cs, k)}" x="${(c % n) * 100 + 7}" y="${Math.floor(c / n) * 100 + 10}" width="86" height="86"/>`).join('')}
        <g class="marks"></g>${walls(cs, 15)}${roomLabels(cs)}<g class="people"></g><g class="ring"></g>
        <g class="hits">${[...Array(n * n).keys()].map((c) => `<rect data-c="${c}" x="${(c % n) * 100}" y="${Math.floor(c / n) * 100}" width="100" height="100" role="button" tabindex="${c ? -1 : 0}"/>`).join('')}</g>
      </svg></div>
      <div class="strip"><div>${cs.people.map((p, i) => `<button data-q="${i}" aria-label="${p.name}">${portrait(p)}</button>`).join('')}</div><p></p></div>
      <div class="tools" role="toolbar" aria-label="Tools">
        <div class="modes">${[['pen', 'Pencil'], ['x', 'Cross off']].map(([k, t]) => `<button data-tool="${k}">${t}</button>`).join('')}</div>
        <button data-do="zoom" class="zoom" aria-pressed="false">Zoom</button>
        <button data-do="undo">Undo</button><button data-do="redo">Redo</button><button data-do="clear">Clear</button><button data-do="hint" class="hint">Hint</button>
      </div>
      <p class="status" role="status"></p>
      <p class="tips">${matchMedia('(hover: none)').matches ? 'Tap to pencil, hold to place.' : 'Click to pencil, hold to place, right-click to cross off.'}</p>
      <label class="opt"><input type="checkbox" ${save.shade ? 'checked' : ''}> Cross off rows and columns that are taken</label>
      <div class="key"><ul class="rooms">${cs.roomNames.map((r, i) => `<li><i style="background:${tint(cs, i)}"></i>${esc(r)}</li>`).join('')}</ul>
      ${[['You can stand on', true], ['Solid', false]].map(([t, st]) => { const k = kinds.filter((o) => canStand(cs, o) === st); return k.length ? `<div><b>${t}</b><ul>${k.map((o) => `<li><svg viewBox="0 0 100 96" aria-hidden="true"><use href="#o-${icon(cs, o)}" width="100" height="100"/></svg>${o === 'water' ? (cs.wade ? 'shallow water' : 'deep water') : OBJECTS[o].name}</li>`).join('')}</ul></div>` : ''; }).join('')}</div>
    </section>
    <section class="file">
      <p class="intro">${esc(cs.intro)}</p>
      <div class="done"></div>
      ${cs.objects.water ? `<p class="waterline ${cs.wade ? 'wade' : 'deep'}"><svg viewBox="0 0 100 96" aria-hidden="true"><use href="#o-${icon(cs, 'water')}" width="100" height="100"/></svg><span>${cs.wade ? '<b>The water here is shallow.</b> People could be standing in it.' : '<b>The water here is deep.</b> Nobody could be standing in it.'}</span></p>` : ''}
      ${cs.liar ? '<p class="perjury">One of these statements is false: the culprit’s. Everyone else is telling the truth, and so are the scene notes.</p>' : ''}
      <ul class="cast">${cs.people.map((p, i) => {
    const wears = look(p);
    return `<li><button data-p="${i}" class="person${i === V ? ' victim' : ''}">${portrait(p)}<span class="who"><b>${p.name}</b><small>${i === V ? 'The victim' : EVERYBODY.find((c) => c.id === p.id).job}${wears ? ` (${wears})` : ''}</small></span><span class="says">${i === V ? `Found with exactly one other person in the ${room_}.` : `“${esc(sayings(i))}”`}</span></button></li>`;
  }).join('')}</ul>
      ${notes.length ? `<div class="notes"><h2>Notes from the scene</h2><ul>${notes.map(([c, i]) => `<li data-n="${i}">${esc(clueText(cs, c))}</li>`).join('')}</ul></div>` : ''}
      <button class="go accuse">Name the culprit</button>
      <div class="help" aria-live="polite"></div>
    </section></main>`;

  const say = (t) => { $('.plan .status').textContent = t; };
  const cellName = (c) => {
    const p = run.S.at.indexOf(c);
    return `Row ${Math.floor(c / n) + 1}, column ${c % n + 1}, ${cs.roomNames[G.room[c]]}${objAt[c] ? `, ${OBJECTS[objAt[c]].name}` : ''}${p >= 0 ? `, ${name(p)}` : run.S.x.includes(c) || taker(c) >= 0 ? ', crossed off' : ''}`;
  };

  // Who, other than `but`, already has this square's row or column?
  const taker = (c, but = -1) => (save.shade ? run.S.at.findIndex((d, p) => p !== but && d !== null && d !== c && (Math.floor(d / n) === Math.floor(c / n) || d % n === c % n)) : -1);
  const closeHint = () => { hinting = false; lit = null; const b = $('.help'); b.innerHTML = ''; b.hidden = false; };

  function draw() {
    const S = run.S;
    let m = '';
    for (let c = 0; c < n * n; c++) {
      const x = (c % n) * 100, y = Math.floor(c / n) * 100;
      if (S.at.includes(c) || !(S.x.includes(c) || taker(c) >= 0)) continue;
      const d = `M${x + 30} ${y + 34}l40 40m0 -40l-40 40`; // lighter over furniture, so you can still see what it is
      m += `<g opacity="${solid(c) ? 0.72 : 1}"><path d="${d}" stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="${d}" stroke="#c22f1c" stroke-width="8.500" stroke-linecap="round"/></g>`;
    }
    const mark1 = (c, col, dash) => `<rect x="${(c % n) * 100 + 7}" y="${Math.floor(c / n) * 100 + 7}" width="86" height="86" rx="8" fill="none" stroke="${col}" stroke-width="7" stroke-dasharray="${dash}"/>`;
    for (const c of lit?.yes || []) m += mark1(c, '#fff', 'none') + mark1(c, '#17833f', '20 7');
    for (const c of lit?.no || []) m += mark1(c, '#c22f1c', '14 9');
    $('.marks').innerHTML = m;
    let t = '';
    // every person has their own corner of the square, so marks never jump about
    const cols = n > 9 ? 4 : 3, rows = Math.ceil(n / cols), sw = 88 / cols, sh = 84 / rows, fs = Math.min(sw, sh) * 0.9;
    for (const c in S.pen) if (!S.at.includes(+c) && taker(+c) < 0) for (const p of S.pen[c]) {
      const x = (c % n) * 100 + 6 + sw * (p % cols + 0.5), y = Math.floor(c / n) * 100 + 11 + sh * (Math.floor(p / cols) + 0.5), k = fs * 0.5;
      t += `<g class="pen${p === who ? ' on' : ''}"><rect x="${x - k}" y="${y - k}" width="${2 * k}" height="${2 * k}" rx="5"/><text x="${x}" y="${y + fs * 0.33}" font-size="${fs * 0.92}" text-anchor="middle">${name(p)[0]}</text></g>`;
    }
    const bs = Math.min(1.5, Math.max(1, n / 7.5));
    S.at.forEach((c, p) => {
      if (c === null) return;
      const x = (c % n) * 100, y = Math.floor(c / n) * 100;
      t += `<g class="token" transform="translate(${x + 50} ${y + 53})"><ellipse cx="3" cy="7" rx="42" ry="41" fill="url(#g-shadow)"/><clipPath id="k${p}"><circle r="37"/></clipPath><circle r="40.500" fill="${p === V ? '#a8281a' : '#2a1c18'}"/><circle r="38.500" fill="url(#g-brass)"/><g clip-path="url(#k${p})"><svg x="-36" y="-36" width="72" height="72" viewBox="0 0 100 100">${face(cs.people[p])}</svg></g><g transform="translate(${43 - 14 * bs} ${41 - 14 * bs}) scale(${bs})"><circle r="14" fill="${p === V ? '#a8281a' : '#1f2a4d'}" stroke="#f7ecd0" stroke-width="2"/><text y="6.500" text-anchor="middle">${name(p)[0]}</text></g></g>`;
    });
    $('.people').innerHTML = t;
    app.querySelectorAll('.hits rect').forEach((r) => { r.setAttribute('aria-label', cellName(+r.dataset.c)); });
    app.querySelectorAll('.person').forEach((el) => {
      const p = +el.dataset.p;
      el.classList.toggle('on', p === who); el.classList.toggle('placed', S.at[p] !== null);
      el.setAttribute('aria-pressed', p === who);
    });
    app.querySelectorAll('[data-q]').forEach((el) => { const p = +el.dataset.q; el.setAttribute('aria-pressed', p === who); el.classList.toggle('placed', S.at[p] !== null); });
    $('.strip p').innerHTML = `<b>${name(who)}</b>${cs.outdoor ? ` (${look(cs.people[who])})` : ''} ${$(`[data-p="${who}"] .says`).innerHTML}`;
    app.querySelectorAll('[data-tool]').forEach((el) => { el.setAttribute('aria-pressed', el.dataset.tool === tool); });
    $('[data-do=undo]').disabled = !undo.length || run.done; $('[data-do=redo]').disabled = !redo.length || run.done;
    const hb = $('[data-do=hint]'); hb.textContent = hinting ? 'Hide hint' : 'Hint'; hb.setAttribute('aria-expanded', hinting);
    $('.accuse').disabled = S.at.includes(null); $('.accuse').hidden = run.done;
    for (const k of ['clear', 'hint']) $(`[data-do=${k}]`).disabled = run.done;
  }
  const snap = () => JSON.stringify(run.S);
  function change(f) {
    if (run.done) return;
    const before = snap(); f(run.S);
    if (snap() !== before) { run.touched = true; undo.push(before); redo = []; closeHint(); stash(); }
    draw();
  }
  const pick = (p) => { who = p; draw(); };
  const rub = (S, c, p) => { // rub out one person's mark, or everyone's
    const L = p === undefined ? [] : (S.pen[c] || []).filter((q) => q !== p);
    if (L.length) S.pen[c] = L; else delete S.pen[c];
  };
  const put = (S, p, c) => { // someone placed can't be anywhere else
    const there = S.at.indexOf(c);
    if (there >= 0) S.at[there] = null;
    S.at[p] = c; S.x = S.x.filter((d) => d !== c);
    for (const d of Object.keys(S.pen)) rub(S, d, p);
    if (save.shade) for (let i = 0; i < n; i++) { rub(S, Math.floor(c / n) * n + i); rub(S, i * n + (c % n)); } // the row and column are taken
  };
  const blocked = (c) => {
    if (solid(c)) say(`Nobody can stand ${objAt[c] === 'water' ? 'in this water: it’s too deep' : `on the ${OBJECTS[objAt[c]].name}`}. Row ${Math.floor(c / n) + 1}, column ${c % n + 1}, ${cs.roomNames[G.room[c]]}.`);
    return solid(c);
  };
  const acts = {
    pen(c) {
      const there = run.S.at.indexOf(c);
      if (there >= 0) { pick(there); say(`${name(there)} chosen. Hold here to take them off.`); return; }
      if (run.S.x.includes(c)) { say('That square is crossed off. Right-click it to clear the cross.'); return; }
      if (taker(c, who) >= 0) { say(`${name(taker(c, who))} already has that row or column.`); return; }
      if (run.S.at[who] !== null) { say(`${name(who)} is already placed. Hold on a square to move them.`); return; }
      change((S) => { if (S.pen[c]?.includes(who)) rub(S, c, who); else S.pen[c] = [...(S.pen[c] || []), who]; });
      say(cellName(c));
    },
    place(c) {
      if (run.S.at[who] !== c && taker(c, who) >= 0) { say(`${name(taker(c, who))} already has that row or column. Take them off first.`); return; }
      change((S) => { if (S.at[who] === c) S.at[who] = null; else put(S, who, c); });
      say(cellName(c));
    },
    x(c) {
      if (!run.S.at.includes(c) && !run.S.x.includes(c) && taker(c) >= 0) { say(`Crossed off because ${name(taker(c))} has that row or column.`); return; }
      change((S) => {
        const there = S.at.indexOf(c);
        if (there >= 0) { S.at[there] = null; return; }
        if (S.x.includes(c)) S.x = S.x.filter((d) => d !== c); else { S.x.push(c); rub(S, c); }
      });
      say(cellName(c));
    },
  };
  const mark = (c, as) => { focus = c; if (as === 'x' || !blocked(c)) acts[as](c); };

  const cellOf = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.hits rect'); return el ? +el.dataset.c : null; };
  const hits = $('.hits');
  // A short click pencils; holding still for a moment places.
  const ring = $('.ring');
  const letGo = () => { clearTimeout(held?.timer); held = null; ring.innerHTML = ''; };
  hits.addEventListener('pointerdown', (e) => {
    const c = +e.target.dataset.c;
    if (e.button === 1 || Number.isNaN(c) || run.done) return;
    letGo();
    if (e.button === 2 || (tool === 'x' && e.pointerType === 'mouse')) {
      if (!run.S.at.includes(c)) drag = { add: !run.S.x.includes(c), seen: new Set([c]) };
      mark(c, 'x');
      return;
    }
    if (tool !== 'x' && blocked(c)) return;
    const x = (c % n) * 100 + 50, y = Math.floor(c / n) * 100 + 53;
    held = { c, x: e.clientX, y: e.clientY, as: tool, timer: solid(c) ? 0 : setTimeout(() => { letGo(); navigator.vibrate?.(15); mark(c, 'place'); }, HOLD) };
    if (!solid(c)) ring.innerHTML = `<circle cx="${x}" cy="${y}" r="41" pathLength="100" style="animation-delay:${RING}ms;animation-duration:${HOLD - RING}ms"/>`;
  });
  hits.addEventListener('pointermove', (e) => {
    if (run !== me) return;
    if (held && Math.hypot(e.clientX - held.x, e.clientY - held.y) > 12 && cellOf(e) !== held.c) letGo();
    if (!drag) return;
    const c = cellOf(e);
    if (c === null || drag.seen.has(c) || run.S.at.includes(c) || (taker(c) >= 0 && !run.S.x.includes(c))) return;
    drag.seen.add(c);
    if (run.S.x.includes(c) !== drag.add) mark(c, 'x');
  });
  hits.addEventListener('pointerup', () => { if (held) { const { c, as } = held; letGo(); mark(c, as); } drag = null; });
  const up = () => { letGo(); drag = null; };
  hits.addEventListener('pointercancel', up); hits.addEventListener('pointerleave', up);
  hits.addEventListener('contextmenu', (e) => e.preventDefault());
  hits.addEventListener('focusin', (e) => { focus = +e.target.dataset.c; });
  run.keys = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); act(e.shiftKey ? 'redo' : 'undo'); } return; }
    if ($('dialog') || /INPUT|SELECT/.test(e.target.tagName)) return;
    const step = { ArrowUp: -n, ArrowDown: n, ArrowLeft: -1, ArrowRight: 1 }[e.key], onCell = e.target.closest?.('.hits');
    if (step && onCell) {
      e.preventDefault();
      const t = focus + step;
      if (t < 0 || t >= n * n || (Math.abs(step) === 1 && Math.floor(t / n) !== Math.floor(focus / n))) return;
      const el = hits.children[t]; hits.children[focus].tabIndex = -1; el.tabIndex = 0; el.focus(); say(cellName(t));
    } else if (onCell && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mark(focus, e.shiftKey ? 'place' : 'pen'); }
    else if (onCell && e.key.toLowerCase() === 'x') mark(focus, 'x');
    else { const p = cs.people.findIndex((q) => q.name[0].toLowerCase() === e.key.toLowerCase()); if (p >= 0 && e.key.length === 1) pick(p); }
  };

  function act(what) {
    if (run.done && what !== 'zoom') return;
    if (what === 'undo' && undo.length) { redo.push(snap()); run.S = JSON.parse(undo.pop()); closeHint(); stash(); }
    if (what === 'redo' && redo.length) { undo.push(snap()); run.S = JSON.parse(redo.pop()); closeHint(); stash(); }
    if (what === 'clear') { change((S) => Object.assign(S, fresh())); say('Board cleared. Undo brings it back.'); }
    if (what === 'hint') hint();
    if (what === 'zoom') { const on = $('.plan').classList.toggle('zoomed'); $('.zoom').setAttribute('aria-pressed', on); }
    draw();
  }

  // ---------- hints: where to look, then why, then the answer ----------
  let hintLit = null, hintReady = false;
  function hint() {
    const box = $('.help');
    if (hinting) { hinting = false; hintReady = true; hintLit = lit; lit = null; box.hidden = true; return; }
    hinting = true;
    if (hintReady && box.hidden) { box.hidden = false; lit = hintLit; box.scrollIntoView({ block: 'nearest' }); return; }
    const S = run.S, wrong = S.at.map((c, p) => p).filter((p) => S.at[p] !== null && S.at[p] !== cs.solution[p]);
    lit = null;
    run.help++; run.touched = true; stash();
    const show = (html) => { box.innerHTML = html; box.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); };
    if (wrong.length) {
      show(`<h2>Something’s off</h2><p>${wrong.length === 1 ? 'One person is' : `${wrong.length} people are`} in the wrong place.</p><button data-h>Show me who</button>`);
      $('[data-h]', box).onclick = () => { lit = { no: wrong.map((p) => S.at[p]) }; draw(); $('p', box).textContent = `Check ${wrong.map(name).join(' and ')} again.`; $('[data-h]', box).remove(); };
      return;
    }
    const nx = nextPerson(G, S.at, tier);
    if (!nx) { show('<p>Everyone is placed. Name the culprit when you’re ready.</p>'); return; }
    const steps = explain(G, nx.seq, nx.start), use = [...new Set(steps.filter((s) => s.clue !== undefined).map((s) => s.clue))];
    const src = use.slice(0, 3).map((i) => (isNote(cs, cs.clues[i]) ? `the note “${esc(clueText(cs, cs.clues[i]))}”` : `${name(cs.clues[i].p)}’s statement`)).filter((t, i, a) => a.indexOf(t) === i);
    show(`<h2>Look at ${name(nx.person)}</h2><p>You have enough to place ${name(nx.person)} next. ${src.length ? `Start with ${src.length > 1 ? src.slice(0, -1).join(', ') + ' and ' + src.at(-1) : src[0]}.` : 'Look at which rows and columns are still free.'}</p>${steps.length ? '<button data-h>Explain the reasoning</button>' : ''}`);
    const btn = $('[data-h]', box);
    if (!btn) return;
    let i = 0;
    const step = () => {
      const s = steps[i], end = i === steps.length - 1, star = end ? nx.person : s.star, all = star === 'all', no = all ? s.taken : s.cut.find(([p]) => p === star)?.[1] || [];
      lit = { yes: all ? (s.owners || []).flatMap((o) => s.open[o]) : s.open[star] || [nx.cell], no: all || no.length <= 15 ? no : [] };
      show(`<h2>${esc(s.title)}</h2><p class="small">Placing ${name(nx.person)}, step ${i + 1} of ${steps.length}</p>${stepBody(s)}<p class="small">${all ? `${s.owners ? `Outlined in green: where ${s.owners.map(name).join(' and ')} could be. ` : ''}In red: squares nobody${s.owners ? ' else' : ''} can use now.` : `Outlined in green: where ${name(star)} could still be.${lit.no.length ? ` In red: what this step rules out for ${name(star)}.` : ''}`}</p><div class="row">${i ? '<button data-b>Back</button>' : ''}${end ? `<button data-e>Place ${name(nx.person)}</button>` : '<button data-f>Next step</button>'}</div>`);
      draw();
      if ($('[data-b]', box)) $('[data-b]', box).onclick = () => { i--; step(); };
      if ($('[data-f]', box)) $('[data-f]', box).onclick = () => { i++; step(); };
      if ($('[data-e]', box)) $('[data-e]', box).onclick = () => { change((T) => put(T, nx.person, nx.cell)); say(`${name(nx.person)} placed.`); };
    };
    btn.onclick = step;
  }

  // ---------- the accusation ----------
  function accuse() {
    closeHint(); draw();
    const S = run.S, box = $('.help'), at = S.at, R = (c) => Math.floor(c / n);
    if (at.some((c, p) => c !== cs.solution[p])) {
      const mates = at.map((c, p) => p).filter((p) => p !== V && G.room[at[p]] === G.room[at[V]]);
      let why;
      if (new Set(at.map(R)).size < n) why = 'Two people share a row.';
      else if (new Set(at.map((c) => c % n)).size < n) why = 'Two people share a column.';
      else if (mates.length !== 1) why = `${name(V)} has to be in ${cs.outdoor ? 'an area' : 'a room'} with exactly one other person. Here it’s ${mates.length || 'nobody'}.`;
      else {
        const plain = compile({ ...cs, liar: false }), bad = cs.clues.findIndex((c, i) => (cs.liar && c.p === mates[0]) !== !holds(plain, plain.cons[i], at)), cl = cs.clues[bad];
        why = isNote(cs, cl) ? `The scene note “${esc(clueText(cs, cl))}” doesn’t fit.` : cs.liar && cl.p === mates[0] ? `${name(cl.p)} would be the culprit, but that statement would be true. The culprit’s has to be false.` : `${name(cl.p)}’s statement doesn’t fit.`;
      }
      box.innerHTML = `<h2>That doesn’t hold up</h2><p>${why}</p>`;
      box.scrollIntoView({ block: 'nearest' });
      return;
    }
    run.done = run.won = true; clearInterval(run.tick);
    const old = save.solved[cs.id], record = !old || run.time < old.time;
    if (record) { save.solved[cs.id] = { time: run.time, help: run.help }; keep('solved'); }
    stash(); draw(); finished();
    const ix = cases.findIndex((x) => x.id === cs.id), nextCase = ix >= 0 ? cases[ix + 1] : null, c = cs.people[cs.culprit];
    const d = dialog(`<div class="verdict"><div class="mug">${portrait(c)}</div><h2>${c.name} did it.</h2>
      <p>${verdict()} ${cs.liar ? '' : 'Everyone told you the truth. Nobody told you the whole of it.'}</p>
      <p>Solved in ${clock(run.time)}${hints(run.help)}.${old ? (record ? ` That beats your best of ${clock(old.time)}.` : ` Your best is ${clock(old.time)}.`) : ''}</p>
      <div class="row">${nextCase ? `<a class="go" href="#${nextCase.id}" data-close>Next case: ${esc(nextCase.title)}</a>` : '<a class="go" href="#" data-close>All cases</a>'}<button data-full>See how to solve it</button><button data-again>Play again</button></div></div>`);
    $('[data-full]', d).onclick = () => { d.close(); walkthrough(); };
    $('[data-again]', d).onclick = () => { d.close(); again(); };
  }
  const hints = (k) => (k ? ` with ${k} hint${k > 1 ? 's' : ''}` : ' without a hint');
  const verdict = () => `${name(cs.culprit)} was the only person with ${name(V)} in ${esc(roomName(cs.roomNames[G.room[cs.solution[V]]]))}.${cs.liar ? ` “${esc(clueText(cs, cs.clues[cs.culprit]))}” was the lie.` : ''}`;
  function again() { // a clean board; the solved window and best time stay
    clearInterval(me.tick); run = null;
    save.boards[cs.id] = { ...fresh(), time: 0, help: 0, replay: true, when: Date.now() };
    keep(`board-${cs.id}`);
    play(cs); scrollTo(0, 0);
  }
  function finished() { // the note above the statements
    const s = save.solved[cs.id], box = $('.done');
    if (run.done && s) {
      box.innerHTML = `<h2>Solved: ${name(cs.culprit)} did it</h2><p>${verdict()} Your best time is ${clock(s.time)}${hints(s.help)}.</p><div class="row"><button data-again>Play again</button><button data-full>See how to solve it</button></div>`;
      $('[data-again]', box).onclick = again; $('[data-full]', box).onclick = walkthrough;
    } else if (run.replay) box.innerHTML = `<p>You’ve solved this one before. Your best time is ${clock(s.time)}${hints(s.help)}.</p><div class="row"><button data-stop>Stop replaying and show the answer</button></div>`;
    const stopB = $('[data-stop]', box);
    if (stopB) stopB.onclick = () => { clearInterval(me.tick); run = null; save.boards[cs.id] = { ...fresh(), time: 0, help: 0, when: Date.now() }; keep(`board-${cs.id}`); play(cs); };
  }

  // ---------- the whole solution, one illustrated step at a time ----------
  const stepBody = (s) => `<p>${esc(s.text)}</p>${s.chain ? `<ol class="chain">${s.chain.map((t) => `<li>${esc(t)}</li>`).join('')}</ol><p>${esc(s.after)}</p>` : ''}<ul class="points">${s.points.map(([p, t]) => `<li${s.found.some((f) => f[0] === p) ? ' class="found"' : ''}>${esc(t)}</li>`).join('')}</ul>${s.notes.map((t) => `<p class="note">${esc(t)}</p>`).join('')}${s.also ? `<p class="small">${esc(s.also)}</p>` : ''}`;
  function walkthrough() {
    const steps = explain(G, expand(G, guides[cs.id] || plan(G, tier, 6).path).seq), u = 100, all = n * u;
    const spot = (c) => [(c % n) * u, Math.floor(c / n) * u];
    const over = (s, star) => {
      const at = s.at.map((c, p) => {
        if (c === null) return '';
        const [x, y] = spot(c), now = s.found.some((f) => f[0] === p);
        return `<circle cx="${x + 50}" cy="${y + 50}" r="42" fill="${now ? '#17833f' : p === V ? '#a8281a' : '#1f2a4d'}" stroke="#fff" stroke-width="6"/><text x="${x + 50}" y="${y + 69}" font-size="54" fill="#fff" text-anchor="middle">${name(p)[0]}</text>`;
      }).join('');
      const all = star === 'all', who = all ? s.owners || [] : [star];
      const no = (all ? s.taken : s.cut.find(([p]) => p === star)?.[1] || []).map((c) => { const [x, y] = spot(c); return `M${x + 30} ${y + 30}l40 40m0 -40l-40 40`; }).join('');
      const yes = who.flatMap((p) => (s.open[p] || []).filter((c) => !s.at.includes(c)).map((c) => [c, who.filter((o) => s.open[o]?.includes(c)).map((o) => name(o)[0]).join('')])).filter(([c], i, a) => a.findIndex((x) => x[0] === c) === i).map(([c, letters]) => { const [x, y] = spot(c); return `<rect x="${x + 6}" y="${y + 6}" width="88" height="88" rx="10" fill="#2fb45f" fill-opacity=".55" stroke="#0f6b30" stroke-width="7"/><text x="${x + 50}" y="${y + 68}" font-size="${letters.length > 1 ? 40 : 50}" fill="#fff" stroke="#0f6b30" stroke-width="7" paint-order="stroke" text-anchor="middle">${letters}</text>`; }).join('');
      // squares this person had already lost before this step
      const lost = all ? [] : G.open.filter((c) => !s.at.includes(c) && !(s.open[star] || []).includes(c) && !(s.cut.find(([p]) => p === star)?.[1] || []).includes(c));
      const dim = `<path d="${lost.map((c) => { const [x, y] = spot(c); return `M${x} ${y}h100v100h-100Z`; }).join('')}" fill="#1c1420" opacity=".5"/>`;
      return `${dim}<path d="${no}" stroke="#fff" stroke-width="17" stroke-linecap="round"/><path d="${no}" stroke="#c22f1c" stroke-width="9" stroke-linecap="round"/>${yes}${at}`;
    };
    const base = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><symbol id="base" viewBox="${-M} ${-M} ${all + M + 12} ${all + M + 12}">${[...Array(n * n).keys()].map((c) => { const [x, y] = spot(c); return `<rect x="${x}" y="${y}" width="101" height="101" fill="${tint(cs, G.room[c])}"/>`; }).join('')}${water(cs)}<path d="${[...Array(n - 1).keys()].map((i) => `M${i * 100 + 100} 0V${all}M0 ${i * 100 + 100}H${all}`).join('')}" stroke="#1c1420" stroke-opacity=".25" stroke-width="2"/>${Object.entries(objAt).filter(([, k]) => ground(k)).map(([c, k]) => { const [x, y] = spot(c); return `<use href="#o-${icon(cs, k)}" x="${x + 10}" y="${y + 12}" width="80" height="80" opacity=".8"/>`; }).join('')}${walls(cs, 15)}${roomLabels(cs)}${[...Array(n).keys()].map((i) => `<text class="axis" x="${i * 100 + 50}" y="${-M * 0.48}" font-size="${M * 0.6}" text-anchor="middle">${i + 1}</text><text class="axis" x="${-M * 0.55}" y="${i * 100 + 50 + M * 0.2}" font-size="${M * 0.6}" text-anchor="middle">${i + 1}</text>`).join('')}</symbol></defs></svg>`;
    const box = `${-M} ${-M} ${all + M + 12} ${all + M + 12}`, star0 = (s) => s.star, label = (s, p) => (p === 'all' ? (s.owners ? 'Everyone else' : 'Everyone') : name(p)), views = (s) => [...new Set([...(s.taken ? ['all'] : []), ...(s.owners || []), ...s.points.map((x) => x[0]), s.star])];
    const d = dialog(`${base}<h2 tabindex="-1" autofocus>How to solve ${esc(cs.title)}</h2>
      <p>This is one way through, using only what you were told. Everyone starts out possibly anywhere they could stand. Each step narrows down where one or more people could be, until each has a single square left.</p>
      <p>On the ${plan_}s, <b class="ok">green squares</b> are where the chosen person could still be, and <b class="bad">red crosses</b> are squares that step rules out <b>for that person only</b>. Darkened squares were ruled out for them earlier. Somebody else may still belong there, so if you’re following along on your own board, use pencil marks rather than crossing those squares off. When a whole row or column is taken, the picture shows “Everyone else”, and those squares are safe to cross off.</p>
      <ol class="walk">${steps.map((s, i) => `<li data-i="${i}"><div class="fig"><svg viewBox="${box}" role="img" aria-label="${cs.outdoor ? 'Map' : 'Plan'} for step ${i + 1}"><use href="#base" x="${-M}" y="${-M}" width="${all + M + 12}" height="${all + M + 12}"/><g class="over">${over(s, star0(s))}</g></svg><div class="chips">Showing ${views(s).length > 1 ? views(s).map((p) => `<button data-star="${p}" aria-pressed="${p === star0(s)}">${label(s, p)}</button>`).join('') : label(s, star0(s))}</div></div><div><h3><span>${i + 1}.</span> ${esc(s.title)}</h3>${stepBody(s)}</div></li>`).join('')}</ol>
      <div class="end"><h3>So who did it?</h3><p>Everyone is placed. ${verdict()} That makes ${name(cs.culprit)} the culprit.</p></div><button class="go" data-close>Close</button>`, 'walkthrough');
    d.addEventListener('click', (e) => {
      const b = e.target.closest('[data-star]');
      if (!b) return;
      const li = b.closest('li');
      li.querySelectorAll('[data-star]').forEach((x) => x.setAttribute('aria-pressed', x === b));
      $('.over', li).innerHTML = over(steps[li.dataset.i], b.dataset.star === 'all' ? 'all' : +b.dataset.star);
    });
  }

  if (innerWidth <= 820) $('.tools').after($('.help')); // keep hints next to the board
  app.querySelectorAll('[data-q]').forEach((el) => { el.onclick = () => pick(+el.dataset.q); });
  app.querySelectorAll('.person').forEach((el) => { el.onclick = () => pick(+el.dataset.p); });
  app.querySelectorAll('[data-tool]').forEach((el) => { el.onclick = () => { tool = el.dataset.tool; draw(); }; });
  app.querySelectorAll('[data-do]').forEach((el) => { el.onclick = () => act(el.dataset.do); });
  $('.opt input').onchange = (e) => { save.shade = e.target.checked; keep(); draw(); };
  $('.accuse').onclick = accuse;
  $('[data-rules]').onclick = () => rules(); wireShare(`Standing Alibi: ${cs.title}`);
  const time = $('time');
  time.textContent = clock(run.time);
  run.tick = setInterval(() => { if (document.hidden || me.done || $('dialog')) return; me.time++; time.textContent = clock(me.time); if (me.time % 10 === 0) stash(); }, 1000);
  draw(); finished();
  if (!save.rules) rules();
}

addEventListener('keydown', (e) => run?.keys?.(e));
addEventListener('pagehide', () => run && stash());

function route() {
  document.querySelectorAll('dialog').forEach((d) => d.close());
  maker?.terminate(); maker = null;
  const id = decodeURIComponent(location.hash.slice(1)), known = cases.find((c) => c.id === id), m = id.match(MADE);
  if (known) play(known);
  else if (m) {
    if (ready?.id === id) play(ready);
    else {
      stop();
      app.innerHTML = '<p class="loading" role="status">Opening the case file. Big boards can take a few seconds.</p>';
      if (!TIERS[m[2] - 1]) { location.hash = ''; return; }
      make(+m[2], +m[3], false, () => {}, m[1] === 'out').then((cs) => { if (location.hash.slice(1) !== id) return; if (cs) play(cs); else { location.hash = ''; } });
    }
  } else home();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
connect();
