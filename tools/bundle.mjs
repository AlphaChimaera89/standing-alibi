// Packs the whole game into one HTML file that works offline: dist/standing-alibi.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('../', import.meta.url), read = (f) => readFileSync(new URL(f, root), 'utf8');
const strip = (s) => s.replace(/^import .*?;( \/\/.*)?$/gm, '').replace(/^export default /m, 'const cases = ').replace(/^export /gm, '');
const wrap = (f, names) => `const { ${names} } = (() => {\n${strip(read(f))}\nreturn { ${names} };\n})();`;
const worker = [
  wrap('src/engine.js', 'compile, solve, size, cellTest, holds, canStand, OBJECTS'),
  wrap('src/world.js', 'CAST, THEMES, TIERS, SUSPECTS, VICTIMS, ROOMS'),
  wrap('src/outdoors.js', 'PLACES, outdoorScene'),
  wrap('src/generate.js', 'makeCase'),
  strip(read('src/worker.js')),
].join('\n');
const js = [
  `globalThis.WORKER_CODE = ${JSON.stringify(worker).replaceAll('</', '<\\/')};`,
  ...[['originals', 'cases'], ['originalGuides', 'guides'], ['outdoors', 'cases-outdoor'], ['outdoorGuides', 'guides-outdoor']].map(([name, f]) => `const ${name} = (() => {\n${read(`data/${f}.js`).replace('export default', 'return')}\n})();`),
  wrap('src/engine.js', 'compile, clueText, isNote, holds, solve, OBJECTS, cellTest, size, apply, broken, place, cellsOf, lineBits, meets, inside, whereMask, peopleSet, roomName, movesFor, placeWords, outside, canStand, SETS'),
  wrap('src/guide.js', 'plan, expand, nextPerson'),
  wrap('src/explain.js', 'explain'),
  wrap('src/world.js', 'CAST, THEMES, TIERS, SUSPECTS, VICTIMS, ROOMS, levelName'),
  wrap('src/outdoors.js', 'PLACES, EVERYBODY, outdoorScene'),
  wrap('src/generate.js', 'makeCase'),
  wrap('src/outart.js', 'outart'),
  wrap('src/art.js', 'ART, paint, FLOORS, EDGE, studio, floorDefs, face'),
  wrap('src/marks.js', 'landmarkStyles, landmarkAt'),
  wrap('src/scene.js', 'layout, land, nightSky'),
  wrap('src/names.js', 'MADE, nameOf, numberOf, idOf'),
  strip(read('src/app.js')).replace("new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })", 'null'),
].join('\n');
const css = read('src/style.css').replace(/url\('\.\.\/(assets\/[^']+)'\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(new URL(f, root)).toString('base64')})`);
const html = read('index.html')
  .replace(/^<(link rel="(canonical|manifest|apple-touch-icon)"|meta (property="og:|name="twitter:)).*\n/gm, '') // only for the website
  .replace('<link rel="stylesheet" href="src/style.css">', () => `<style>\n${css}</style>`)
  .replace('<script type="module" src="src/app.js"></script>', () => `<script type="module">\n${js}</script>`);
mkdirSync(new URL('dist/', root), { recursive: true });
writeFileSync(new URL('dist/standing-alibi.html', root), html);
console.log('dist/standing-alibi.html', Math.round(html.length / 1024) + ' KB');
