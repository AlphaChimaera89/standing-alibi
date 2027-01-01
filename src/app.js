import cases from '../data/cases.js';
import { compile, clueText, isNote, holds, solve, explain, nextPlacement, OBJECTS } from './engine.js';
import { CAST, THEMES, TIERS } from './world.js';
import { makeCase } from './generate.js';
import { ART, FLOORS, patterns, face } from './art.js';

const app = document.getElementById('app');
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- saved progress (this browser only) ----------
const KEY = 'standing-alibi';
let save = { solved: {}, boards: {}, shade: true, rules: false };
try { save = { ...save, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* private window */ }
function keep() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* not saved */ } }

// ---------- new cases from a seed ----------
function fromSeed(tierId, seed) {
  const tier = TIERS[tierId - 1], themes = Object.keys(THEMES);
  if (!tier || !(seed >= 0)) return null;
  const p = makeCase(seed, tier, themes[seed % themes.length]);
  return p && { ...p, id: `new-${tierId}-${seed}`, title: `Case ${seed}`, intro: `It happened at ${THEMES[p.theme].place}. ${p.people.at(-1).name} is dead, and nobody else has looked at this file before you.` };
}

// ---------- plan drawing ----------
const portrait = (p) => `<svg viewBox="0 0 100 100" class="face" aria-hidden="true">${face(p)}</svg>`;
function walls(cs, w) {
  const n = cs.n, at = (r, c) => cs.rooms[r]?.[c];
  let d = '';
  for (let r = 0; r <= n; r++) for (let c = 0; c < n; c++) if (at(r, c) !== at(r - 1, c)) d += `M${c * 100} ${r * 100}h100`;
  for (let c = 0; c <= n; c++) for (let r = 0; r < n; r++) if (at(r, c) !== at(r, c - 1)) d += `M${c * 100} ${r * 100}v100`;
  return `<path d="${d}" stroke="#1f2a4d" stroke-width="${w}" stroke-linecap="square" fill="none"/>`;
}
function thumb(cs, lit) {
  const n = cs.n;
  let s = '';
  if (lit) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) s += `<rect x="${c * 100}" y="${r * 100}" width="101" height="101" fill="${FLOORS[cs.rooms[r].charCodeAt(c) - 97]}"/>`;
  return `<svg viewBox="-12 -12 ${n * 100 + 24} ${n * 100 + 24}" aria-hidden="true">${s}${walls(cs, 22)}</svg>`;
}
function roomLabels(cs) { // on the widest stretch of each room
  const n = cs.n;
  return cs.roomNames.map((name, i) => {
    const ch = String.fromCharCode(97 + i);
    let best = null;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (cs.rooms[r][c] !== ch || cs.rooms[r][c - 1] === ch) continue;
      let w = 1; while (cs.rooms[r][c + w] === ch) w++;
      const top = cs.rooms[r - 1]?.[c] !== ch, v = Math.min(w, 2) * 10 + (top ? 5 : 0) - r * 0.1;
      if (!best || v > best.v) best = { v, r, c, w };
    }
    const size = Math.min(17, (best.w * 100 - 20) / (name.length * 0.52)), wide = name.length * size * 0.52 + 14;
    return `<g class="room-label"><rect x="${best.c * 100 + 5}" y="${best.r * 100 + 5}" width="${wide}" height="20" rx="3" fill="#fff" fill-opacity=".86"/><text x="${best.c * 100 + 5 + wide / 2}" y="${best.r * 100 + 20}" font-size="${size}" text-anchor="middle">${esc(name)}</text></g>`;
  }).join('');
}

// ---------- front page ----------
function home() {
  stop();
  const next = cases.find((c) => !save.solved[c.id]), done = cases.filter((c) => save.solved[c.id]).length;
  const started = next && save.boards[next.id]?.at?.some((x) => x !== null);
  app.innerHTML = `<main class="home">
    <section class="pitch">
      <h1>Standing <br>Alibi</h1>
      <p class="lead">Everyone says where they stood. Put them all on the floor plan, and see who was in the room with the victim.</p>
      ${next ? `<a class="go" href="#${next.id}">${started ? 'Carry on with' : done ? 'Next case:' : 'First case:'} ${esc(next.title)}</a>` : '<p class="lead">Every window is lit. Try a new case below.</p>'}
      <form class="fresh">
        <h2>Need another?</h2>
        <p>Make a brand-new case at any level. It gets its own link, so a friend can play the same one.</p>
        <div><label for="lvl">Level</label><select id="lvl">${TIERS.map((t) => `<option value="${t.id}">${t.name}</option>`).join('')}</select><button>Make a new case</button></div>
        <p class="status" role="status"></p>
      </form>
      <p class="links"><button class="text" data-rules>How to play</button><span>${done} of ${cases.length} solved</span></p>
    </section>
    <section class="building" aria-label="Cases">
      <div class="roof" aria-hidden="true"><i></i><i></i></div>
      ${[...TIERS].reverse().map((t) => `<div class="storey"><div class="sign"><h2>${t.name}</h2><p>${t.note}</p></div>
        <ol>${cases.filter((c) => c.tier === t.id).map((c) => {
    const s = save.solved[c.id], open = !s && save.boards[c.id]?.at?.some((x) => x !== null);
    return `<li><a href="#${c.id}" class="window${s ? ' lit' : ''}${open ? ' ajar' : ''}"><span class="pane">${thumb(c, s)}</span><span class="name">${esc(c.title)}</span>${s ? `<span class="sr">Solved in ${clock(s.time)}</span>` : open ? '<span class="sr">In progress</span>' : ''}</a></li>`;
  }).join('')}</ol></div>`).join('')}
    </section></main>`;
  $('[data-rules]').onclick = () => rules();
  $('.fresh').onsubmit = async (e) => {
    e.preventDefault();
    const t = +$('#lvl').value, out = $('.fresh .status'), btn = $('.fresh button');
    btn.disabled = true;
    const from = location.hash;
    for (let i = 0; ; i++) {
      out.textContent = `Drawing floor plans and checking alibis. Attempt ${i + 1}.`;
      await new Promise((r) => setTimeout(r, 30));
      if (location.hash !== from) return;
      const seed = 10000 + Math.floor(Math.random() * 9e6), cs = fromSeed(t, seed);
      if (cs) { ready = cs; location.hash = cs.id; return; }
    }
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
  const ex = (g) => `<svg viewBox="-6 -6 312 212" aria-hidden="true">${patterns()}${g}</svg>`;
  const P = (id) => CAST.find((c) => c.id === id);
  const tok = (id, x, y) => `<svg x="${x + 18}" y="${y + 20}" width="64" height="64" viewBox="0 0 100 100"><clipPath id="r-${id}"><circle cx="50" cy="50" r="48"/></clipPath><g clip-path="url(#r-${id})">${face(P(id))}</g></svg>`;
  const two = (a, b) => `<rect width="200" height="200" fill="${FLOORS[0]}"/><rect x="200" width="100" height="200" fill="${FLOORS[3]}"/>${a}<path d="M0 0H300V200H0ZM200 0V200" fill="none" stroke="#1f2a4d" stroke-width="8"/>${b}`;
  const it = (k, x, y) => `<svg x="${x}" y="${y}" width="100" height="100" viewBox="0 0 100 100">${ART[k]}</svg>`;
  dialog(`<h2>How to play</h2>
    <div class="rule">${ex(two('<path d="M100 0V200M0 100H300" stroke="#1f2a4d" stroke-opacity=".2" stroke-width="3"/>', `<path d="M70 50H290M50 90V190" stroke="#e2452f" stroke-width="7" stroke-dasharray="3 15" stroke-linecap="round"/>${tok('mirek', 0, 0)}`))}<p><b>One person in each row, one in each column.</b> Once you place someone, nobody else can use their row or column.</p></div>
    <div class="rule">${ex(two('', `${it('table', 0, 0)}${it('chair', 100, 0)}${tok('priya', 100, 0)}${it('rug', 0, 100)}${it('crate', 200, 100)}`))}<p><b>Things with a dark outline are solid.</b> You can’t stand on them. You can stand on rugs, chairs and bunks. “Beside” means directly next to something (not diagonally), in the same room.</p></div>
    <div class="rule">${ex(two('', `${tok('osric', 0, 0)}${tok('tove', 100, 100)}${tok('leonie', 200, 0)}`))}<p><b>The culprit was alone with the victim.</b> The victim was found in a room with exactly one other person. Work out who.</p></div>
    <p>Every statement is true, except in Perjury cases, where the culprit’s is a lie. North is up. Every case has one answer, and you never need to guess.</p>
    <h3>Working it out</h3>
    <p>Choose a person, then a square. <b>Pencil</b> notes where someone might be. <b>Cross off</b> marks a square nobody can use; you can drag it, or right-click. On a keyboard, press a person’s initial to choose them, use the arrow keys and Enter to mark squares, and press 1, 2 or 3 to switch tools.</p>
    <button class="go" data-close>Start looking</button>`, 'rules');
}

// ---------- a case ----------
let ready = null, run = null;
function stop() { if (run) { stash(); clearInterval(run.tick); run = null; } }
function stash() {
  const { cs, S } = run;
  save.boards[cs.id] = { at: S.at, x: S.x, pen: S.pen, time: run.time, help: run.help };
  const made = Object.keys(save.boards).filter((k) => k.startsWith('new-'));
  if (made.length > 20) delete save.boards[made[0]];
  keep();
}

function play(cs) {
  stop();
  const n = cs.n, V = n - 1, G = compile(cs), tier = TIERS[cs.tier - 1], b = save.boards[cs.id];
  const fresh = () => ({ at: Array(n).fill(null), x: [], pen: {} });
  run = { cs, S: b?.at?.length === n ? { at: b.at, x: b.x, pen: b.pen } : fresh(), time: b?.time || 0, help: b?.help || 0, done: false };
  if (run.S.at.every((c, p) => c === cs.solution[p])) Object.assign(run, { S: fresh(), time: 0, help: 0 });
  let who = 0, tool = 'place', focus = 0, undo = [], redo = [], drag = null, lit = null;
  const me = run, name = (p) => cs.people[p].name, objAt = {};
  for (const k in cs.objects) for (const c of cs.objects[k]) objAt[c] = k;
  const solid = (c) => objAt[c] && !OBJECTS[objAt[c]].stand;
  const notes = cs.clues.map((c, i) => [c, i]).filter(([c]) => isNote(cs, c));
  const kinds = Object.keys(cs.objects);

  app.innerHTML = `<main class="case">
    <header><a href="#" class="back">All cases</a><div><h1>${esc(cs.title)}</h1><p>${tier.name}</p></div><time aria-label="Time taken">0:00</time><button class="text" data-rules>How to play</button></header>
    <section class="plan">
      <svg class="board" viewBox="-44 -44 ${n * 100 + 54} ${n * 100 + 54}" role="group" aria-label="Floor plan">${patterns()}
        ${[...Array(n).keys()].map((i) => `<text class="axis" x="${i * 100 + 50}" y="-16" text-anchor="middle">${i + 1}</text><text class="axis" x="-24" y="${i * 100 + 59}" text-anchor="middle">${i + 1}</text>`).join('')}
        ${[...Array(n * n).keys()].map((c) => { const r = cs.rooms[Math.floor(c / n)].charCodeAt(c % n) - 97, xy = `x="${(c % n) * 100}" y="${Math.floor(c / n) * 100}" width="100" height="100"`; return `<rect ${xy} fill="${FLOORS[r]}"/>${cs.floors[r][0] === 'plain' ? '' : `<rect ${xy} fill="url(#p-${cs.floors[r][0]}-${r})"/>`}`; }).join('')}
        <path d="${[...Array(n - 1).keys()].map((i) => `M${i * 100 + 100} 0V${n * 100}M0 ${i * 100 + 100}H${n * 100}`).join('')}" stroke="#1f2a4d" stroke-opacity=".22" stroke-width="2"/>
        ${Object.entries(objAt).map(([c, k]) => `<svg x="${(c % n) * 100}" y="${Math.floor(c / n) * 100}" width="100" height="100" viewBox="0 0 100 100">${ART[k]}</svg>`).join('')}
        <g class="marks"></g>${walls(cs, 9)}${roomLabels(cs)}<g class="people"></g>
        <g class="hits">${[...Array(n * n).keys()].map((c) => `<rect data-c="${c}" x="${(c % n) * 100}" y="${Math.floor(c / n) * 100}" width="100" height="100" role="button" tabindex="${c ? -1 : 0}"/>`).join('')}</g>
      </svg>
      <div class="strip"><div>${cs.people.map((p, i) => `<button data-q="${i}" aria-label="${p.name}">${portrait(p)}</button>`).join('')}</div><p></p></div>
      <div class="tools" role="toolbar" aria-label="Tools">
        <div class="modes">${[['place', 'Place'], ['pen', 'Pencil'], ['x', 'Cross off']].map(([k, t], i) => `<button data-tool="${k}" title="Key ${i + 1}">${t}</button>`).join('')}</div>
        <button data-do="undo">Undo</button><button data-do="redo">Redo</button><button data-do="clear">Clear</button><button data-do="hint" class="hint">Hint</button>
      </div>
      <p class="status" role="status"></p>
      <label class="opt"><input type="checkbox" ${save.shade ? 'checked' : ''}> Shade rows and columns that are taken</label>
      <div class="key"><ul class="rooms">${cs.roomNames.map((r, i) => `<li><i style="background:${FLOORS[i]}"></i>${esc(r)}</li>`).join('')}</ul>
      ${[['Solid', false], ['You can stand on', true]].map(([t, st]) => { const k = kinds.filter((o) => OBJECTS[o].stand === st); return k.length ? `<div><b>${t}</b><ul>${k.map((o) => `<li><svg viewBox="10 14 80 76" aria-hidden="true">${ART[o]}</svg>${OBJECTS[o].name}</li>`).join('')}</ul></div>` : ''; }).join('')}</div>
    </section>
    <section class="file">
      <p class="intro">${esc(cs.intro)}</p>
      ${cs.liar ? '<p class="perjury">One of these statements is false: the culprit’s. Everyone else is telling the truth, and so are the scene notes.</p>' : ''}
      <ul class="cast">${cs.people.map((p, i) => {
    const cl = cs.clues.find((c) => c.p === i), wears = [p.hat && 'hat', p.glasses && 'glasses'].filter(Boolean).join(', ');
    return `<li><button data-p="${i}" class="person${i === V ? ' victim' : ''}">${portrait(p)}<span class="who"><b>${p.name}</b><small>${i === V ? 'The victim' : CAST.find((c) => c.id === p.id).job}${wears ? ` (${wears})` : ''}</small></span><span class="says">${i === V ? `Found with exactly one other person in the room.` : `“${esc(clueText(cs, cl))}”`}</span></button></li>`;
  }).join('')}</ul>
      ${notes.length ? `<div class="notes"><h2>Notes from the scene</h2><ul>${notes.map(([c, i]) => `<li data-n="${i}">${esc(clueText(cs, c))}</li>`).join('')}</ul></div>` : ''}
      <button class="go accuse">Name the culprit</button>
      <div class="help" aria-live="polite"></div>
    </section></main>`;

  const say = (t) => { $('.plan .status').textContent = t; };
  const cellName = (c) => {
    const p = run.S.at.indexOf(c);
    return `Row ${Math.floor(c / n) + 1}, column ${c % n + 1}, ${cs.roomNames[G.room[c]]}${objAt[c] ? `, ${OBJECTS[objAt[c]].name}` : ''}${p >= 0 ? `, ${name(p)}` : run.S.x.includes(c) ? ', crossed off' : ''}`;
  };

  function draw() {
    const S = run.S, used = new Set();
    if (save.shade) S.at.forEach((c) => { if (c !== null) for (let i = 0; i < n; i++) { used.add(Math.floor(c / n) * n + i); used.add(i * n + (c % n)); } });
    let m = '';
    for (let c = 0; c < n * n; c++) {
      const x = (c % n) * 100, y = Math.floor(c / n) * 100;
      if (solid(c) || S.at.includes(c)) continue;
      if (used.has(c)) m += `<rect x="${x}" y="${y}" width="100" height="100" fill="#1f2a4d" opacity=".34"/>`;
      if (S.x.includes(c)) m += `<path d="M${x + 30} ${y + 36}l40 40m0 -40l-40 40" stroke="#fff" stroke-width="17" stroke-linecap="round"/><path d="M${x + 30} ${y + 36}l40 40m0 -40l-40 40" stroke="#c22f1c" stroke-width="9" stroke-linecap="round"/>`;
    }
    if (lit) for (const c of lit) m += `<rect x="${(c % n) * 100 + 7}" y="${Math.floor(c / n) * 100 + 7}" width="86" height="86" rx="8" fill="none" stroke="#c22f1c" stroke-width="7" stroke-dasharray="14 9"/>`;
    $('.marks').innerHTML = m;
    let t = '';
    for (const c in S.pen) if (!S.at.includes(+c)) [...S.pen[c]].sort().forEach((p, i) => {
      const x = (c % n) * 100 + 20 + (i % 4) * 20, y = Math.floor(c / n) * 100 + 46 + Math.floor(i / 4) * 27;
      t += `<g class="pen${p === who ? ' on' : ''}"><rect x="${x - 9.5}" y="${y - 17}" width="19" height="22" rx="4"/><text x="${x}" y="${y}" text-anchor="middle">${name(p)[0]}</text></g>`;
    });
    S.at.forEach((c, p) => {
      if (c === null) return;
      const x = (c % n) * 100, y = Math.floor(c / n) * 100;
      t += `<g class="token" transform="translate(${x + 50} ${y + 57})"><clipPath id="k${p}"><circle r="34"/></clipPath><circle r="37" fill="${p === V ? '#c22f1c' : '#1f2a4d'}"/><g clip-path="url(#k${p})"><svg x="-34" y="-34" width="68" height="68" viewBox="0 0 100 100">${face(cs.people[p])}</svg></g><circle cx="27" cy="25" r="14" fill="${p === V ? '#c22f1c' : '#1f2a4d'}"/><text x="27" y="31.5" text-anchor="middle">${name(p)[0]}</text></g>`;
    });
    $('.people').innerHTML = t;
    app.querySelectorAll('.hits rect').forEach((r) => { r.setAttribute('aria-label', cellName(+r.dataset.c)); });
    app.querySelectorAll('.person').forEach((el) => {
      const p = +el.dataset.p;
      el.classList.toggle('on', p === who); el.classList.toggle('placed', S.at[p] !== null);
      el.setAttribute('aria-pressed', p === who);
    });
    app.querySelectorAll('[data-q]').forEach((el) => { const p = +el.dataset.q; el.setAttribute('aria-pressed', p === who); el.classList.toggle('placed', S.at[p] !== null); });
    $('.strip p').innerHTML = `<b>${name(who)}</b> ${$(`[data-p="${who}"] .says`).innerHTML}`;
    app.querySelectorAll('[data-tool]').forEach((el) => { el.setAttribute('aria-pressed', el.dataset.tool === tool); });
    $('[data-do=undo]').disabled = !undo.length; $('[data-do=redo]').disabled = !redo.length;
    $('.accuse').disabled = S.at.includes(null) || run.done;
  }
  const snap = () => JSON.stringify(run.S);
  function change(f) {
    if (run.done) return;
    const before = snap(); f(run.S);
    if (snap() !== before) { undo.push(before); redo = []; lit = null; $('.help').innerHTML = ''; stash(); }
    draw();
  }
  const pick = (p) => { who = p; if (tool === 'x') tool = 'place'; draw(); };
  function mark(c, as = tool) {
    focus = c;
    if (solid(c)) { say(`Nobody can stand on the ${OBJECTS[objAt[c]].name}. ${cs.roomNames[G.room[c]]}, row ${Math.floor(c / n) + 1}, column ${c % n + 1}.`); return; }
    change((S) => {
      if (as === 'x') { if (!S.at.includes(c)) S.x = S.x.includes(c) ? S.x.filter((d) => d !== c) : [...S.x, c]; return; }
      if (as === 'pen') {
        if (S.at.includes(c)) return;
        const L = S.pen[c] || [];
        S.pen[c] = L.includes(who) ? L.filter((p) => p !== who) : [...L, who];
        if (!S.pen[c].length) delete S.pen[c];
        return;
      }
      const there = S.at.indexOf(c);
      if (there === who) { S.at[who] = null; return; }
      if (there >= 0) S.at[there] = null;
      S.at[who] = c; S.x = S.x.filter((d) => d !== c);
    });
    say(cellName(c));
  }

  const cellOf = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.hits rect'); return el ? +el.dataset.c : null; };
  const hits = $('.hits');
  hits.addEventListener('pointerdown', (e) => {
    const c = +e.target.dataset.c, as = e.button === 2 ? 'x' : tool;
    if (e.button === 1 || Number.isNaN(c)) return;
    if (as === 'x' && !solid(c)) drag = { add: !run.S.x.includes(c), seen: new Set([c]) };
    mark(c, as);
  });
  hits.addEventListener('pointermove', (e) => {
    if (!drag || run !== me) return;
    const c = cellOf(e);
    if (c === null || drag.seen.has(c) || solid(c)) return;
    drag.seen.add(c);
    if (run.S.x.includes(c) !== drag.add) mark(c, 'x');
  });
  const up = () => { drag = null; };
  hits.addEventListener('pointerup', up); hits.addEventListener('pointercancel', up); hits.addEventListener('pointerleave', up);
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
    } else if (onCell && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mark(focus); }
    else if ('123'.includes(e.key)) { tool = ['place', 'pen', 'x'][e.key - 1]; draw(); }
    else { const p = cs.people.findIndex((q) => q.name[0].toLowerCase() === e.key.toLowerCase()); if (p >= 0 && e.key.length === 1) pick(p); }
  };

  function act(what) {
    if (run.done) return;
    if (what === 'undo' && undo.length) { redo.push(snap()); run.S = JSON.parse(undo.pop()); stash(); }
    if (what === 'redo' && redo.length) { undo.push(snap()); run.S = JSON.parse(redo.pop()); stash(); }
    if (what === 'clear') { change((S) => Object.assign(S, fresh())); say('Board cleared. Undo brings it back.'); }
    if (what === 'hint') hint();
    draw();
  }

  // ---------- hints: where to look, then why, then the answer ----------
  function hint() {
    const box = $('.help'), S = run.S, wrong = S.at.map((c, p) => p).filter((p) => S.at[p] !== null && S.at[p] !== cs.solution[p]);
    run.help++; stash();
    const show = (html) => { box.innerHTML = html; box.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); };
    if (wrong.length) {
      show(`<h2>Something’s off</h2><p>${wrong.length === 1 ? 'One person is' : `${wrong.length} people are`} in the wrong place.</p><button data-h>Show me who</button>`);
      $('[data-h]', box).onclick = () => { lit = wrong.map((p) => S.at[p]); draw(); $('p', box).textContent = `Check ${wrong.map(name).join(' and ')} again.`; $('[data-h]', box).remove(); };
      return;
    }
    const nx = nextPlacement(G, S.at, tier);
    if (!nx) { show('<p>Everyone is placed. Name the culprit when you’re ready.</p>'); return; }
    const steps = nx.steps, use = [...new Set(steps.filter((s) => s.clue !== undefined).map((s) => s.clue))];
    const src = use.slice(0, 3).map((i) => (isNote(cs, cs.clues[i]) ? `the note “${esc(clueText(cs, cs.clues[i]))}”` : `${name(cs.clues[i].p)}’s statement`));
    show(`<h2>Look at ${name(nx.person)}</h2><p>You have enough to place ${name(nx.person)} next. ${src.length ? `Start with ${src.length > 1 ? src.slice(0, -1).join(', ') + ' and ' + src.at(-1) : src[0]}.` : 'Look at which rows and columns are still free.'}</p>${steps.length ? '<button data-h>Explain the reasoning</button>' : ''}`);
    const btn = $('[data-h]', box);
    if (!btn) return;
    let i = 0;
    const step = () => {
      const s = steps[i], end = i === steps.length - 1;
      lit = end ? [nx.cell] : [...new Set(s.cut.flatMap((c) => c[1]))];
      const whom = s.cut.map(([p, cells]) => `${name(p)} loses ${cells.length}`).join(', ');
      show(`<h2>Placing ${name(nx.person)}: step ${i + 1} of ${steps.length}</h2><p>${esc(s.text)}</p>${end ? '' : `<p class="small">Outlined: squares ruled out here. ${whom}.</p>`}<div class="row">${i ? '<button data-b>Back</button>' : ''}${end ? `<button data-e>Place ${name(nx.person)}</button>` : '<button data-f>Next step</button>'}</div>`);
      draw();
      if ($('[data-b]', box)) $('[data-b]', box).onclick = () => { i--; step(); };
      if ($('[data-f]', box)) $('[data-f]', box).onclick = () => { i++; step(); };
      if ($('[data-e]', box)) $('[data-e]', box).onclick = () => { change((T) => { T.at[nx.person] = nx.cell; T.x = T.x.filter((c) => c !== nx.cell); }); say(`${name(nx.person)} placed.`); };
    };
    btn.onclick = step;
  }

  // ---------- the accusation ----------
  function accuse() {
    const S = run.S, box = $('.help'), at = S.at, R = (c) => Math.floor(c / n);
    if (at.some((c, p) => c !== cs.solution[p])) {
      const mates = at.map((c, p) => p).filter((p) => p !== V && G.room[at[p]] === G.room[at[V]]);
      let why;
      if (new Set(at.map(R)).size < n) why = 'Two people share a row.';
      else if (new Set(at.map((c) => c % n)).size < n) why = 'Two people share a column.';
      else if (mates.length !== 1) why = `${name(V)} has to be in a room with exactly one other person. Here it’s ${mates.length || 'nobody'}.`;
      else {
        const bad = cs.clues.findIndex((c, i) => (cs.liar && c.p === mates[0]) !== !holds(compile({ ...cs, liar: false }), compile({ ...cs, liar: false }).cons[i], at)), cl = cs.clues[bad];
        why = isNote(cs, cl) ? `The scene note “${esc(clueText(cs, cl))}” doesn’t fit.` : cs.liar && cl.p === mates[0] ? `${name(cl.p)} would be the culprit, but that statement would be true. The culprit’s has to be false.` : `${name(cl.p)}’s statement doesn’t fit.`;
      }
      box.innerHTML = `<h2>That doesn’t hold up</h2><p>${why}</p>`;
      box.scrollIntoView({ block: 'nearest' });
      return;
    }
    run.done = true; clearInterval(run.tick);
    const old = save.solved[cs.id];
    if (!old || run.time < old.time) save.solved[cs.id] = { time: run.time, help: run.help };
    stash(); draw();
    const c = cs.people[cs.culprit], room = cs.roomNames[G.room[at[V]]], ix = cases.findIndex((x) => x.id === cs.id), nextCase = ix >= 0 ? cases[ix + 1] : null;
    const d = dialog(`<div class="verdict"><div class="mug">${portrait(c)}</div><h2>${c.name} did it.</h2>
      <p>${c.name} was the only person with ${name(V)} in the ${esc(room)}. ${cs.liar ? `“${esc(clueText(cs, cs.clues[cs.culprit]))}” was the lie.` : 'Everyone told you the truth. Nobody told you the whole of it.'}</p>
      <p>Solved in ${clock(run.time)}${run.help ? ` with ${run.help} hint${run.help > 1 ? 's' : ''}` : ' without a hint'}.</p>
      <div class="row">${nextCase ? `<a class="go" href="#${nextCase.id}" data-close>Next case: ${esc(nextCase.title)}</a>` : '<a class="go" href="#" data-close>All cases</a>'}<button data-full>Read the full reasoning</button></div></div>`);
    $('[data-full]', d).onclick = () => {
      d.close();
      const steps = explain(G, solve(G, tier).path);
      dialog(`<h2>${esc(cs.title)}: one way through</h2><ol class="steps">${steps.map((s) => `<li>${esc(s.text)}</li>`).join('')}</ol><button data-close>Close</button>`, 'rules');
    };
  }

  if (innerWidth <= 820) $('.tools').after($('.help')); // keep hints next to the board
  app.querySelectorAll('[data-q]').forEach((el) => { el.onclick = () => pick(+el.dataset.q); });
  app.querySelectorAll('.person').forEach((el) => { el.onclick = () => pick(+el.dataset.p); });
  app.querySelectorAll('[data-tool]').forEach((el) => { el.onclick = () => { tool = el.dataset.tool; draw(); }; });
  app.querySelectorAll('[data-do]').forEach((el) => { el.onclick = () => act(el.dataset.do); });
  $('.opt input').onchange = (e) => { save.shade = e.target.checked; keep(); draw(); };
  $('.accuse').onclick = accuse;
  $('[data-rules]').onclick = () => rules();
  const time = $('time');
  time.textContent = clock(run.time);
  run.tick = setInterval(() => { if (document.hidden || $('dialog')) return; me.time++; time.textContent = clock(me.time); if (me.time % 10 === 0) stash(); }, 1000);
  draw();
  if (!save.rules) rules();
}

addEventListener('keydown', (e) => run?.keys?.(e));
addEventListener('pagehide', () => run && stash());

function route() {
  document.querySelectorAll('dialog').forEach((d) => d.close());
  const id = decodeURIComponent(location.hash.slice(1)), known = cases.find((c) => c.id === id), m = id.match(/^new-(\d)-(\d+)$/);
  if (known) play(known);
  else if (m) {
    if (ready?.id === id) play(ready);
    else {
      stop();
      app.innerHTML = '<p class="loading" role="status">Opening the case file.</p>';
      setTimeout(() => { if (location.hash.slice(1) !== id) return; const cs = fromSeed(+m[1], +m[2]); if (cs) play(cs); else location.hash = ''; }, 30);
    }
  } else home();
  scrollTo(0, 0);
}
addEventListener('hashchange', route);
route();
