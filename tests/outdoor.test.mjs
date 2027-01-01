// The newer, outdoor cases.
import test from 'node:test';
import assert from 'node:assert/strict';
import originals from '../data/cases.js';
import cases from '../data/cases-outdoor.js';
import guides from '../data/guides-outdoor.js';
import { clueText } from '../src/engine.js';
import { PLACES, EVERYBODY } from '../src/outdoors.js';
import { check } from './referee.mjs';

test('the new cases are marked as new, and never clash with the originals', () => {
  const ids = new Set(originals.map((c) => c.id)), titles = new Set(originals.map((c) => c.title));
  for (const c of cases) {
    assert.ok(c.set === 'outdoors' && c.outdoor && /^o\d-\d$/.test(c.id));
    assert.ok(!ids.has(c.id) && !titles.has(c.title));
  }
});
test('everything about people and water is stated, and consistent', () => {
  for (const c of cases) {
    assert.equal('water' in c.objects, 'wade' in c, c.title); // a case with water says whether you can wade
    for (const p of c.people) { assert.ok(p.woman !== p.man && EVERYBODY.find((q) => q.id === p.id)); }
    for (const k of c.clues) assert.doesNotMatch(clueText(c, k), /undefined|\brooms?\b(?! for)|\bwalls?\b|@/, c.title);
  }
});
check(cases, guides, PLACES);
