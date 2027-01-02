// Every class the page uses has a style, so clearing out old styles can't
// quietly leave something unsized.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const PLAIN = ['accuse', 'marks', 'people', 'over', 'tale']; // only there for the script to find, or plain text
test('nothing on the page has lost its styles', () => {
  const css = read('src/style.css').replace(/url\("[^"]*"\)/g, ''), page = read('src/app.js') + read('src/scene.js') + read('index.html');
  const styled = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  const used = new Set([...page.matchAll(/class="([\w -]+)/g)].flatMap((m) => m[1].trim().split(/\s+/)));
  const made = read('src/marks.js'); // the landmarks bring their own
  const lost = [...used].filter((c) => !styled.has(c) && !PLAIN.includes(c) && !made.includes(`.${c}`));
  assert.deepEqual(lost, []);
});
