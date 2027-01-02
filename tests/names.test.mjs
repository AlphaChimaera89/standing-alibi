// Names and case numbers for the cases people make, and the order of the road.
import test from 'node:test';
import assert from 'node:assert/strict';
import originals from '../data/cases.js';
import outdoors from '../data/cases-outdoor.js';
import { nameOf, numberOf, idOf } from '../src/names.js';
import { THEMES } from '../src/world.js';
import { PLACES } from '../src/outdoors.js';
import { layout } from '../src/scene.js';

const places = [...Object.keys(THEMES), ...Object.keys(PLACES)];
test('a case number always gives the same name, and never one of ours', () => {
  const ours = new Set([...originals, ...outdoors].map((c) => c.title)), seen = new Set();
  for (const p of places) for (let s = 10000; s < 14000; s += 7) { const n = nameOf(s, p); assert.equal(n, nameOf(s, p)); assert.ok(!ours.has(n) && !/undefined/.test(n), n); seen.add(n); }
  assert.ok(seen.size > 2500);
  assert.equal(nameOf(30028, 'park'), 'The Borrowed Bandstand'); // shared cases must keep their names
});
test('case numbers survive being typed by hand', () => {
  for (const id of ['new-1-10003', 'out-5-8999999']) assert.equal(idOf(numberOf(id)), id);
  for (const t of ['OUT2-30028', ' out2 30028 ', 'Case OUT2-30028', 'out 2 – 30028', 'https://example.com/standing-alibi/#out-2-30028']) assert.equal(idOf(t), 'out-2-30028');
  for (const t of ['', 'OUT6-1', '30028', 'OUT2-', 'hello']) assert.equal(idOf(t), null);
});
test('every stop has its own place on the road, at any window size', () => {
  for (const [w, h, full] of [[900, 560, true], [1440, 860, true], [2560, 1300, true], [320, 640, false], [390, 844, false], [820, 1100, false]]) for (let l = 0; l < 5; l++) {
    const g = layout(l, w, h, full);
    assert.ok(g.size > 60, `${w}x${h}: ${g.size}`);
    for (const [x, y] of g.at) assert.ok(x > g.size / 2 - 1 && x < w - g.size / 2 + 1 && y < g.H - 40);
    for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) assert.ok(Math.abs(g.at[a][0] - g.at[b][0]) >= g.size * 0.98 || Math.abs(g.at[a][1] - g.at[b][1]) >= g.size + 40, `${w}x${h}`);
  }
});
