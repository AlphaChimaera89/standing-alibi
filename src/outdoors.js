// Everything that belongs to the outdoor cases: extra cast, settings and maps.
// Kept apart from world.js so the indoor cases, and links to them, never change.
import { SUSPECTS, VICTIMS, CAST } from './world.js';

const people = (names) => names.trim().split('\n').map((l) => {
  const [name, job, traits] = l.trim().split(' | '), has = (t) => new RegExp(`\\b${t}\\b`).test(traits);
  return { id: name.toLowerCase(), name, job, hat: has('hat'), glasses: has('glasses'), scarf: has('scarf'), beard: has('beard'), woman: has('woman'), man: has('man') };
});
const NEW = people(`
  Astrid | ferry captain | woman hat
  Aurelio | park ranger | man hat scarf
  Birdie | ice-cream seller | woman hat
  Bongani | vet | man glasses
  Caspian | surf instructor | man beard
  Cosima | archaeologist | woman hat glasses
  Desmond | groundskeeper | man beard
  Dorothea | birdwatcher | woman hat glasses
  Edda | mountaineer | woman scarf
  Ezra | kite maker | man
  Fitz | steam engine driver | man hat beard
  Freya | shepherd | woman scarf
  Garrick | fisherman | man hat beard
  Ginevra | racing driver | woman scarf
  Hollis | sand sculptor | man hat
  Hyacinth | rose grower | woman hat glasses
  Ignatius | bell ringer | man glasses beard
  Ines | postwoman | woman hat
  Jomo | safari guide | man hat
  Juniper | tree surgeon | woman glasses
  Katya | balloonist | woman scarf
  Kendrick | dairy farmer | man hat
  Valeria | wildlife painter | woman
  Vernon | landowner | man glasses beard
  Violet | travel writer | woman hat scarf`);
// What the indoor cast look like, for clues about scarves, beards, men and women.
const WOMEN = 'anouk beatrix bettina cleo delphine dagny esme fern farida greta hana hester imogen junia jocasta keiko vesna verity'.split(' ');
const SCARVES = 'anouk cleo fern imogen keiko vesna'.split(' '), BEARDS = 'abel callum emeka gustavo idris viggo'.split(' ');
const known = (p) => ({ ...p, scarf: SCARVES.includes(p.id), beard: BEARDS.includes(p.id), woman: WOMEN.includes(p.id), man: !WOMEN.includes(p.id) });
export const OUT_SUSPECTS = [...SUSPECTS.map(known), ...NEW.filter((p) => p.name[0] !== 'V')].sort((a, b) => (a.name < b.name ? -1 : 1));
export const OUT_VICTIMS = [...VICTIMS.map(known), ...NEW.filter((p) => p.name[0] === 'V')];
export const EVERYBODY = [...CAST, ...NEW];

// Each area: name, kind of ground, colour, and what can be found there.
export const PLACES = {
  farm: { place: 'Low Barrow Farm', edge: 'fence', areas: [
    ['Orchard', 'grass', '#a9c97a', ['tree', 'beehive', 'blanket']], ['Cow Field', 'meadow', '#c3d98c', ['cow', 'boulder', 'flowers']],
    ['Farmyard', 'cobble', '#d2c4ae', ['tractor', 'barrel', 'well', 'dog']], ['Vegetable Patch', 'soil', '#b88d66', ['bush', 'crate', 'bench']],
    ['Hay Meadow', 'meadow', '#e6d27c', ['haybale', 'horse', 'blanket']], ['Pond Field', 'grass', '#86bd98', ['water', 'goose', 'bench']],
    ['Paddock', 'soil', '#dcb48a', ['horse', 'haybale', 'signpost']], ['Sheepfold', 'grass', '#d5e3b8', ['sheep', 'haybale', 'dog']],
    ['Lane', 'gravel', '#c5c6c4', ['car', 'bicycle', 'signpost', 'bench']], ['Bee Garden', 'meadow', '#d7b2c4', ['beehive', 'bush', 'flowers']]] },
  cove: { place: 'Pelican Cove', edge: 'rope', areas: [
    ['Dunes', 'sand', '#ecd9a0', ['bush', 'boulder', 'blanket']], ['Boulder Beach', 'stone', '#a8b4b8', ['water', 'boulder', 'tortoise']],
    ['Cove', 'sand', '#f5e6c0', ['deckchair', 'rowboat', 'crate', 'water']], ['Promenade Gardens', 'cobble', '#d9b9a4', ['bench', 'signpost', 'statue', 'bicycle']],
    ['Car Park', 'tarmac', '#9a9fa8', ['car', 'camper', 'signpost']], ['Palm Grove', 'grass', '#9fce8e', ['palm', 'blanket', 'dog']],
    ['Boatyard', 'boards', '#c79b6b', ['rowboat', 'barrel', 'crate']], ['Picnic Lawn', 'grass', '#c6dd8f', ['tree', 'blanket', 'bench', 'dog']],
    ['Lagoon Beach', 'sand', '#8fcfc4', ['water', 'flamingo', 'palm']], ['Fish Market', 'tile', '#b9cfe2', ['stall', 'barrel', 'crate', 'bench']]] },
  reserve: { place: 'the Tamsin Plains wildlife reserve', edge: 'bank', areas: [
    ['Elephant Hollow', 'mud', '#a88d6a', ['water', 'elephant', 'flamingo']], ['Tall Grass', 'meadow', '#dcc873', ['zebra', 'bush', 'boulder']],
    ['Ranger Camp', 'soil', '#cf9f6c', ['tent', 'campfire', 'deckchair', 'crate']], ['Acacia Wood', 'grass', '#a5bd74', ['tree', 'elephant', 'bush']],
    ['Jeep Park', 'gravel', '#c2bcae', ['jeep', 'barrel', 'signpost']], ['Mud Flats', 'mud', '#8f7e72', ['water', 'zebra', 'flowers']],
    ['Boulder Field', 'stone', '#b9b3a6', ['boulder', 'tortoise', 'bush']], ['River Bend', 'grass', '#8fc6a8', ['water', 'rowboat', 'tree']],
    ['Lookout', 'boards', '#b98a5c', ['telescope', 'bench', 'signpost']], ['Nursery Pen', 'sand', '#eedcae', ['elephant', 'zebra', 'haybale', 'flowers']]] },
  camp: { place: 'Pinewater campsite', edge: 'bank', areas: [
    ['Pine Wood', 'forest', '#7f9d68', ['pine', 'boulder', 'bench']], ['Tent Field', 'grass', '#b5d183', ['tent', 'blanket', 'campfire']],
    ['Van Field', 'gravel', '#c9c5bb', ['camper', 'deckchair', 'bicycle']], ['Reed Beds', 'sand', '#e9d7a5', ['water', 'rowboat', 'goose']],
    ['Fire Circle', 'soil', '#bd8c63', ['campfire', 'bench', 'barrel']], ['Mooring Basin', 'boards', '#cba273', ['rowboat', 'crate', 'water']],
    ['Wildflower Glade', 'meadow', '#d3b7d0', ['flowers', 'bush', 'beehive']], ['Dog Run', 'grass', '#8cc08a', ['dog', 'bench', 'signpost']],
    ['Brook Glade', 'stone', '#a6c0c4', ['water', 'boulder', 'pine']], ['Pony Paddock', 'meadow', '#e2d489', ['horse', 'haybale', 'well']]] },
  park: { place: 'Lantern Park', edge: 'hedge', areas: [
    ['Rose Garden', 'grass', '#a6cc88', ['flowers', 'bush', 'statue', 'bench']], ['Lake Garden', 'cobble', '#b7cfd8', ['water', 'rowboat', 'goose']],
    ['Lime Grove', 'gravel', '#dacfb2', ['tree', 'bench', 'lamp']], ['Bandstand', 'boards', '#cf9f86', ['deckchair', 'piano', 'lamp']],
    ['Dog Lawn', 'grass', '#c9de96', ['dog', 'tree', 'blanket']], ['Fountain Court', 'tile', '#cfc3dd', ['fountain', 'bench', 'statue']],
    ['Street Market', 'cobble', '#e0b595', ['stall', 'bicycle', 'crate']], ['Goose Meadow', 'meadow', '#8fc49c', ['goose', 'bush', 'blanket']],
    ['Carriage Yard', 'tarmac', '#a7a9b0', ['car', 'horse', 'signpost']], ['Kite Field', 'meadow', '#e5d98a', ['boulder', 'blanket', 'telescope']]] },
  dig: { place: 'the Kesh Valley dig', edge: 'rope', areas: [
    ['Main Trench', 'soil', '#b98557', ['crate', 'statue', 'lamp']], ['Oasis', 'grass', '#94c78d', ['water', 'palm', 'blanket']],
    ['Camel Pen', 'sand', '#edd49a', ['camel', 'haybale', 'well']], ['Tent Camp', 'sand', '#f3e4bd', ['tent', 'deckchair', 'campfire']],
    ['Temple Court', 'stone', '#cbbfa9', ['statue', 'lamp', 'bench']], ['Cactus Patch', 'gravel', '#d0b996', ['cactus', 'tortoise', 'boulder']],
    ['Jeep Yard', 'mud', '#a98c74', ['jeep', 'signpost', 'barrel']], ['Salt Pan', 'tile', '#e4e6e6', ['water', 'boulder', 'flamingo']],
    ['Date Garden', 'grass', '#bcd08b', ['palm', 'beehive', 'bench']], ['Finds Yard', 'boards', '#c69668', ['crate', 'statue', 'telescope', 'deckchair']]] },
  fair: { place: 'the Midsummer Fair', edge: 'fence', areas: [
    ['Show Ring', 'sand', '#ead39b', ['horse', 'haybale', 'signpost']], ['Steam Field', 'meadow', '#d3cf86', ['engine', 'tractor', 'barrel']],
    ['Tea Garden', 'grass', '#b2d48c', ['deckchair', 'blanket', 'stall']], ['Market Row', 'gravel', '#d5c6b0', ['stall', 'crate', 'lamp']],
    ['Pond Green', 'grass', '#8bc4a6', ['water', 'goose', 'rowboat']], ['Motor Paddock', 'tarmac', '#a3a5ad', ['car', 'camper', 'bench']],
    ['Dog Ring', 'grass', '#c4e0a2', ['dog', 'bench', 'signpost']], ['Livestock Pens', 'soil', '#c59a6e', ['cow', 'sheep', 'haybale']],
    ['Bandstand', 'boards', '#cf9a90', ['piano', 'deckchair', 'lamp']], ['Flower Tent', 'meadow', '#d9b3cf', ['flowers', 'beehive', 'tent']]] },
  pass: { place: 'Orrin Halt, a mountain railway stop', edge: 'bank', areas: [
    ['Station Garden', 'boards', '#b9855c', ['bench', 'lamp', 'clock', 'crate']], ['Goods Yard', 'gravel', '#b9b6b2', ['engine', 'crate', 'barrel']],
    ['Snowfield', 'snow', '#eef3f8', ['boulder', 'pine', 'signpost']], ['Tarn Hollow', 'snow', '#cfe3ee', ['water', 'goose', 'boulder']],
    ['Pine Glen', 'forest', '#86a284', ['pine', 'bush', 'bench']], ['Sheep Pasture', 'grass', '#b6ce96', ['sheep', 'boulder', 'dog']],
    ['Village Square', 'cobble', '#d8bfa3', ['well', 'statue', 'bicycle', 'bench']], ['Climbers’ Camp', 'stone', '#c3c0cb', ['tent', 'campfire', 'blanket']],
    ['Turning Circle', 'tarmac', '#9ea3ab', ['jeep', 'car', 'signpost']], ['Goat Gully', 'soil', '#c9a57c', ['boulder', 'flowers', 'telescope']]] },
};

// Roughen a plan of rectangles into something that looks like land.
function roughen(R, room, n) {
  const id = [...room], near = (c) => [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n].filter((d) => d >= 0 && d < n * n);
  const whole = (v) => { // still one connected area?
    const cells = [...id.keys()].filter((c) => id[c] === v), seen = new Set([cells[0]]), todo = [cells[0]];
    while (todo.length) for (const d of near(todo.pop())) if (id[d] === v && !seen.has(d)) { seen.add(d); todo.push(d); }
    return cells.length > 3 && seen.size === cells.length;
  };
  for (let i = 0; i < n * 4; i++) {
    const c = R.int(n * n), was = id[c], other = near(c).map((d) => id[d]).filter((v) => v !== was);
    if (!other.length) continue;
    const to = R.pick(other);
    if (near(c).filter((d) => id[d] === to).length < (R() < 0.7 ? 2 : 1)) continue; // mostly smooth
    id[c] = to;
    if (!whole(was)) id[c] = was;
  }
  const map = new Map(); // letters by reading order
  return id.map((v) => { if (!map.has(v)) map.set(v, map.size); return map.get(v); });
}

// A map, its furniture, and where everybody really stood.
export function outdoorScene(R, tier, placeId, n, { floorPlan, OBJECTS, ROOMS }) {
  const count = ROOMS[n], rects = count + (n > 5 ? 2 : 1) + (n > 9 ? 1 : 0), { areas, edge } = PLACES[placeId];
  for (;;) {
    const plan = floorPlan(R, n, rects, count);
    if (!plan) continue;
    const room = roughen(R, plan, n), cols = R.shuffle([...Array(n).keys()]);
    const sol = R.shuffle([...Array(n).keys()].map((r) => r * n + cols[r])), V = n - 1;
    if (sol.filter((c) => room[c] === room[sol[V]]).length !== 2) continue;
    const info = R.shuffle(areas).slice(0, count);
    if (!info.some((a) => a[3].includes('water')) && R() < 0.8) continue; // most maps have water
    const objects = {}, taken = new Set(), put = (c, o) => { (objects[o] ??= []).push(c); taken.add(c); };
    const wet = info.some((a) => a[3].includes('water')), wade = wet && R() < 0.5;
    let blocked = Math.round(n * n * (0.27 + R() * 0.08));
    info.forEach((a, i) => { // pools first, so they come out in one piece
      if (!a[3].includes('water')) return;
      const cells = [...room.keys()].filter((c) => room[c] === i), free = cells.filter((c) => wade || !sol.includes(c));
      if (!free.length) return;
      let pool = [R.pick(free)];
      const size = Math.max(2, Math.round(cells.length * (0.25 + R() * 0.25)));
      while (pool.length < size) {
        const next = free.filter((c) => !pool.includes(c) && pool.some((d) => Math.abs(c - d) === n || (Math.abs(c - d) === 1 && Math.floor(c / n) === Math.floor(d / n))));
        if (!next.length) break;
        pool.push(R.pick(next));
      }
      for (const c of pool) put(c, 'water');
      if (!wade) blocked -= pool.length;
    });
    const some = (c, kinds) => { // favour whatever this area has least of
      const have = (k) => (objects[k] || []).filter((d) => room[d] === room[c]).length, least = Math.min(...kinds.map(have));
      return R.pick(R() < 0.8 ? kinds.filter((k) => have(k) === least) : kinds);
    };
    const kindsAt = (c) => info[room[c]][3].filter((k) => k !== 'water');
    for (const c of R.shuffle([...Array(n * n).keys()].filter((x) => !sol.includes(x) && !taken.has(x)))) {
      const solid = kindsAt(c).filter((k) => !OBJECTS[k].stand), soft = kindsAt(c).filter((k) => OBJECTS[k].stand);
      if (blocked > 0 && solid.length) { put(c, some(c, solid)); blocked--; } else if (soft.length && R() < 0.22) put(c, some(c, soft));
    }
    for (const c of sol) { const soft = kindsAt(c).filter((k) => OBJECTS[k].stand); if (!taken.has(c) && soft.length && R() < 0.35) put(c, some(c, soft)); }
    for (const k in objects) objects[k].sort((a, b) => a - b);
    const cast = [...Array(n - 1).keys()].map((i) => R.pick(OUT_SUSPECTS.filter((p) => p.name[0] === String.fromCharCode(65 + i))));
    cast.push(R.pick(OUT_VICTIMS));
    const has = (t) => cast.filter((p) => p[t]).length;
    if (has('woman') < 2 || has('man') < 2 || has('hat') < 1 || has('hat') > n - 2) continue;
    const rows = [];
    for (let r = 0; r < n; r++) rows.push(room.slice(r * n, r * n + n).map((v) => String.fromCharCode(97 + v)).join(''));
    return { n, set: 'outdoors', outdoor: true, theme: placeId, edge, ...(objects.water ? { wade } : {}), rooms: rows, roomNames: info.map((a) => a[0]), floors: info.map((a) => a[1]), tints: info.map((a) => a[2]), objects,
      people: cast.map(({ id, name, hat, glasses, scarf, beard, woman, man }) => ({ id, name, hat, glasses, scarf, beard, woman, man })), solution: sol, culprit: sol.findIndex((c, i) => i !== V && room[c] === room[sol[V]]), liar: !!tier.liar, clues: [] };
  }
}
