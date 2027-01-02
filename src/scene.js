// The night road: where the stops go, and the land around them.
import { floorDefs } from './art.js';

const GROUND = [['grass', '#3f6b4d'], ['meadow', '#857b42'], ['cobble', '#6a5f70'], ['forest', '#274a45'], ['snow', '#93a9cf']];
const SCENERY = [['bush', 'flowers', 'tree', 'bush', 'lantern', 'beehive'], ['haybale', 'boulder', 'signpost', 'bush', 'haybale', 'tree'], ['lantern', 'bench', 'lantern', 'fountain', 'statue', 'lantern'], ['pine', 'pine', 'campfire', 'boulder', 'pine', 'pine'], ['pine', 'boulder', 'pine', 'lantern', 'boulder', 'pine']];
const clamp = (a, x, b) => Math.max(a, Math.min(x, b));

// `full`: one level fills the window (computers). Otherwise a level is as tall as it needs to be.
export function layout(l, W, view, full) {
  const sky = l ? 0 : full ? clamp(168, view * 0.27, 330) : 196, head = sky + (full ? 96 : 116);
  const room = full ? W - 52 : W, inner = Math.min(room, 1760), left = (room - inner) / 2, // computers keep a strip on the right for the level switcher
    cols = full ? 8 : W < 540 ? 3 : W < 720 ? 4 : 5, rows = Math.ceil(16 / cols);
  const tall = full ? view - head - 46 : 0, size = Math.floor(full ? Math.min(inner / cols * 0.9, tall / 2 - 52, 200) : Math.min(W / cols * 0.76, 118)), spare = full ? tall - 2 * (size + 50) : 0;
  const step = full ? size + 50 + spare * 0.55 : size + 68, edge = left + Math.max(size * 0.62, inner / cols * 0.56), dx = (room - 2 * edge) / (cols - 1);
  const first = head + size + spare * 0.4, at = [...Array(16).keys()].map((i) => { const r = Math.floor(i / cols), c = i % cols; return [Math.round(edge + dx * (r % 2 ? cols - 1 - c : c)), Math.round(first + r * step)]; });
  return { W, H: full ? view : Math.round(first + (rows - 1) * step + 84), sky, cols, rows, size, step, at, bend: Math.min(edge - left - 16, full ? 120 : 52), width: Math.floor(dx - 6) };
}

const LIGHT = '<stop offset="0" stop-color="#f8efcf" stop-opacity=".5"/><stop offset="1" stop-color="#f8efcf" stop-opacity="0"/>';
const skyPaint = (id) => `<linearGradient id="${id}-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#10183f"/><stop offset=".6" stop-color="#2b3a78"/><stop offset="1" stop-color="#5a4f8e"/></linearGradient><radialGradient id="${id}-moon">${LIGHT}</radialGradient><pattern id="${id}-brick" width="96" height="48" patternUnits="userSpaceOnUse"><rect width="96" height="48" fill="#4f241f"/>${[[1, 1, '#8a3f33'], [49, 1, '#7c362c'], [-23, 17, '#803a2f'], [25, 17, '#93473a'], [73, 17, '#803a2f'], [1, 33, '#7a352b'], [49, 33, '#8d4235']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="46" height="14" rx="1.500" fill="${c}"/>`).join('')}</pattern>`;
const dice = (s) => () => (s = (s * 48271) % 2147483647) / 2147483647;
function stars(rnd, W, H, k) {
  const d = ['', '', ''];
  for (let i = 0; i < k; i++) d[i % 3] += `M${(rnd() * W).toFixed(1)} ${(rnd() * H).toFixed(1)}v.1`;
  return d.map((p, i) => `<path d="${p}" stroke="#fff" stroke-width="${1.5 + i * 0.8}" stroke-opacity="${[0.5, 0.75, 0.95][i]}" stroke-linecap="round"/>`).join('');
}
function city(rnd, x0, x1, y, low, high, c) {
  let d = '', l = '';
  for (let x = x0; x < x1;) {
    const w = 46 + rnd() * 62, h = low + rnd() * (high - low);
    d += `M${x.toFixed(0)} ${y}V${(y - h).toFixed(0)}h${w.toFixed(0)}V${y}Z`;
    if (rnd() < 0.5) d += `M${(x + w * 0.6).toFixed(0)} ${(y - h + 1).toFixed(0)}v-13h10v13Z`;
    for (let b = y - h + 13; b < y - 14; b += 25) for (let a = x + 9; a < x + w - 12; a += 18) if (rnd() < 0.33) l += `M${a.toFixed(0)} ${b.toFixed(0)}h7v10h-7Z`;
    x += w - 1;
  }
  return `<path d="${d}" fill="${c}"/><path d="${l}" fill="#f0bd4f" opacity=".7"/>`;
}
const moon = (id, x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 2.6}" fill="url(#${id}-moon)"/><circle cx="${x}" cy="${y}" r="${r}" fill="#f8efcf"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.2}" r="${r * 0.2}" fill="#dccfa6"/><circle cx="${x + r * 0.28}" cy="${y + r * 0.34}" r="${r * 0.26}" fill="#dccfa6"/><circle cx="${x + r * 0.2}" cy="${y - r * 0.45}" r="${r * 0.12}" fill="#dccfa6"/>`;
function house(id, x, y, k) { // the brick building at the start of the road; k scales it
  const lit = [0, 1, 0, 1, 1, 0, 1, 0, 1];
  return `<g transform="translate(${x} ${y}) scale(${k})"><path d="M29 -176q-9 -14 4 -26q14 -12 4 -28" fill="none" stroke="#c9cfe6" stroke-opacity=".3" stroke-width="11" stroke-linecap="round"/><rect x="18" y="-166" width="22" height="26" fill="url(#${id}-brick)"/><rect x="14" y="-172" width="30" height="9" fill="#b9a98c"/><rect width="150" height="160" y="-142" fill="url(#${id}-brick)"/><rect x="-9" y="-150" width="168" height="12" fill="#b9a98c"/><rect x="-9" y="-150" width="168" height="3" fill="#efe3cb"/>${lit.map((on, i) => `<rect x="${18 + i % 3 * 42}" y="${-122 + Math.floor(i / 3) * 37}" width="25" height="25" fill="${on ? '#ffcf63' : '#26335f'}" stroke="#efe2c6" stroke-width="3"/>`).join('')}</g>`;
}

/** The sky alone, for the level designer. */
export function nightSky(W, H) {
  const rnd = dice(91);
  return `<svg class="land" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs>${skyPaint('n')}</defs><rect width="${W}" height="${H}" fill="url(#n-sky)"/>${stars(rnd, W, H * 0.8, 260)}${city(rnd, 0, W, H, 90, 240, '#1a2452')}${city(rnd, 0, W, H + 6, 40, 140, '#10173a')}</svg>`;
}

/** Everything behind the stops on one level. */
export function land(l, { W, H, sky, cols, rows, size, step, at, bend }) {
  const rnd = dice(7 + l * 13), id = `L${l}`, use = (o, x, y, z, a = 0.92) => `<use href="#o-${o}" x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${z.toFixed(0)}" height="${z.toFixed(0)}" opacity="${a}"/>`, some = () => SCENERY[l][Math.floor(rnd() * 6)];
  let g = '';
  if (!l) {
    const big = sky > 210 || W > 800, k = sky / 330;
    g += `<rect width="${W}" height="${sky + 40}" fill="url(#${id}-sky)"/>${stars(rnd, W, sky, Math.round(W / 8))}${moon(id, W - (big ? 150 : 52), big ? sky * 0.3 : 62, big ? 40 * Math.max(0.7, k) : 20)}${city(rnd, 0, W, sky + 14, big ? 50 * k : 20, big ? 150 * k : 62, '#1a2452')}${city(rnd, 0, W, sky + 22, 14, big ? 90 * k : 40, '#10173a')}`;
    if (big) g += house(id, 92, sky + 8, Math.max(0.5, k * 0.98));
  }
  let top = `M-20 ${sky}`; // a rolling edge, which shows over the foot of the level before
  for (let x = -20; x < W + 40; x += 90) top += `q45 ${((rnd() - 0.5) * 46).toFixed(0)} 90 0`;
  g += `<path d="${top}V${H + 40}H-20Z" fill="#080c22" opacity=".5" transform="translate(0 -6)"/><path d="${top}V${H + 40}H-20Z" fill="url(#${id}-0)"/>`;
  // the road: along each row, round the bend, and off towards the next level
  const [x0, y0] = at[0], out = x0 - bend, right = at[cols - 1][0], end = at[15], f = (n) => n.toFixed(0);
  let d = l ? `M${f(out)} -30V${f(Math.min(20, y0 - step * 0.5))}C${f(out)} ${f(y0 - 30)} ${f(out + bend * 0.3)} ${y0} ${x0} ${y0}` : `M-30 ${y0 - 26}Q${f(x0 / 2)} ${y0} ${x0} ${y0}`;
  for (let r = 0; r < rows; r++) {
    const y = Math.round(y0 + r * step), a = r % 2 ? right : x0, b = r % 2 ? x0 : right, last = r === rows - 1, stopAt = last && l === 4 ? end[0] : b, n = Math.max(1, Math.round(Math.abs(stopAt - a) / 170));
    for (let i = 0; i < n; i++) { const p = a + (stopAt - a) * i / n, q = a + (stopAt - a) * (i + 1) / n; d += `Q${f((p + q) / 2)} ${y + (i % 2 ? 9 : -9)} ${f(q)} ${y}`; }
    if (!last) { const k = (r % 2 ? -1 : 1) * bend; d += `C${f(b + k)} ${y} ${f(b + k)} ${f(y + step)} ${f(b)} ${f(y + step)}`; } else if (l < 4) d += `C${f(x0 - bend)} ${y} ${f(out)} ${y + 20} ${f(out)} ${H + 30}`;
  }
  const w = clamp(20, size * 0.25, 38), line = (c, k, x = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${k}" stroke-linejoin="round" ${x}/>`;
  const z = clamp(34, size * 0.46, 84), y1 = at[0][1];
  for (let x = W < 700 ? W * 0.84 : Math.max(W * 0.46, 640); x < W - z; x += z * 1.25) g += use(some(), x + rnd() * 14, sky + 14 + rnd() * 14, z * (0.8 + rnd() * 0.35));
  const gap = step - size - 58; // room between one row's names and the next row's roofs
  if (gap > 26) for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const s = Math.min(gap, z * 0.8); g += use(some(), (at[c][0] + at[c + 1][0]) / 2 - s / 2 + (rnd() - 0.5) * 30, y1 + r * step + 54 + rnd() * Math.max(0, gap - s), s, 0.85); }
  if (l === 4) g += `<circle cx="${end[0]}" cy="${end[1]}" r="${w / 2 + 3}" fill="#3e2f33"/>`;
  g += line('#0b0f26', w + 9, 'opacity=".4" transform="translate(0 6)"') + line('#3e2f33', w + 6) + line('#c8b48a', w) + line('#8f7a58', 2.6, 'stroke-dasharray="2 14" opacity=".9"');
  return `<svg class="land" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${floorDefs([GROUND[l][0]], id, [GROUND[l][1]])}<defs>${l ? '' : skyPaint(id)}</defs>${g}</svg>`;
}
