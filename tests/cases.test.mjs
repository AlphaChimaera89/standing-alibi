// The original 40 cases. They are finished: nothing may change them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import cases from '../data/cases.js';
import guides from '../data/guides.js';
import { clueText } from '../src/engine.js';
import { THEMES } from '../src/world.js';
import { check } from './referee.mjs';

const hash = (x) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
test('the original 40 are exactly as they were', () => {
  assert.equal(hash(cases), '61966ac7f3c8c687');
  assert.equal(hash(cases.map((c) => c.clues.map((k) => clueText(c, k)))), '4ef96968315b82d6');
});
check(cases, guides, THEMES);
