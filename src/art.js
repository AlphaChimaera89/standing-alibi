// All artwork is drawn here as SVG. Solid things have a dark outline; things
// you can stand on are flat shapes with no outline.
const K = '#1f2a4d';
export const FLOORS = ['#b5d8ea', '#f7de8f', '#bde3c9', '#f8c3b5', '#d2c8ee', '#d9e88f', '#9edbd3'];
const SHADE = ['#9bc7dd', '#efcf6d', '#a2d3b2', '#f0ab99', '#bfb2e3', '#c7d974', '#82c9c0'];

const o = (w = 4) => `stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
export const ART = {
  table: `<rect x="17" y="34" width="66" height="46" rx="5" fill="#c9773e" ${o()}/><path d="M25 47H75M25 58H60M34 69H75" stroke="#a95d2b" stroke-width="3" stroke-linecap="round"/><circle cx="64" cy="58" r="9" fill="#fff" ${o(3)}/>`,
  bookcase: `<rect x="14" y="30" width="72" height="54" rx="3" fill="#8d4a2f" ${o()}/><path d="M14 57H86" ${o(3)}/>${[['20', '#e2452f'], ['30', '#f2b632'], ['40', '#fff'], ['50', '#2f8f83'], ['60', '#e2452f'], ['70', '#a9cfe0']].map(([x, c], i) => `<rect x="${x}" y="${35 + (i % 2) * 3}" width="8" height="${20 - (i % 2) * 3}" fill="${c}"/><rect x="${x}" y="${62 + ((i + 1) % 2) * 3}" width="8" height="${19 - ((i + 1) % 2) * 3}" fill="${['#f2b632', '#2f8f83', '#e2452f', '#a9cfe0', '#fff', '#f2b632'][i]}"/>`).join('')}`,
  plant: `<path d="M50 56C22 58 18 40 24 34C40 32 48 42 50 56C46 34 52 24 60 22C70 32 64 46 50 56C64 42 78 42 82 48C78 62 62 64 50 56Z" fill="#2f8f5b" ${o()}/><path d="M34 60H66L61 86H39Z" fill="#e2452f" ${o()}/>`,
  crate: `<rect x="19" y="27" width="62" height="58" rx="2" fill="#e0a04f" ${o()}/><path d="M19 41H81M19 71H81M24 69L76 43" ${o(4)}/>`,
  statue: `<rect x="28" y="72" width="44" height="14" fill="#8e97b5" ${o()}/><path d="M35 72C34 56 40 52 43 50C36 44 37 26 50 26C63 26 64 44 57 50C60 52 66 56 65 72Z" fill="#eef1f7" ${o()}/>`,
  piano: `<path d="M16 34H84V64C84 84 62 86 54 78C46 70 30 84 16 72Z" fill="#3c4a80" ${o()}/><rect x="16" y="30" width="68" height="17" fill="#fff" ${o(3)}/><path d="M27 31V40M37 31V40M52 31V40M62 31V40M73 31V40" stroke="${K}" stroke-width="5"/>`,
  clock: `<rect x="32" y="24" width="36" height="62" rx="4" fill="#a4502f" ${o()}/><circle cx="50" cy="42" r="13" fill="#fff" ${o(3)}/><path d="M50 34V42L56 45" fill="none" ${o(3)}/><path d="M50 60V72" ${o(3)}/><circle cx="50" cy="75" r="5" fill="#f2b632" ${o(2)}/>`,
  stove: `<rect x="20" y="28" width="60" height="57" rx="5" fill="#5a688f" ${o()}/><circle cx="37" cy="43" r="8" fill="#e2452f" ${o(3)}/><circle cx="63" cy="43" r="8" fill="#a9b4d3" ${o(3)}/><rect x="30" y="60" width="40" height="17" rx="2" fill="#f2b632" ${o(3)}/>`,
  lamp: `<circle cx="50" cy="55" r="33" fill="#fff3b8" opacity=".75"/><path d="M50 54V80M36 84H64" ${o(5)}/><path d="M38 27H62L72 55H28Z" fill="#f2b632" ${o()}/>`,
  barrel: `<path d="M30 27H70C80 44 80 68 70 85H30C20 68 20 44 30 27Z" fill="#b5652f" ${o()}/><path d="M25 42H75M25 70H75" ${o(5)}/>`,
  telescope: `<path d="M48 56L32 86M50 56L66 86M49 56V84" ${o(5)}/><g transform="rotate(-28 50 46)"><rect x="18" y="36" width="42" height="20" fill="#2f8f83" ${o()}/><rect x="58" y="39" width="25" height="14" fill="#f2b632" ${o()}/></g>`,
  radio: `<path d="M34 34L24 18" ${o(4)}/><rect x="16" y="34" width="68" height="48" rx="7" fill="#e2452f" ${o()}/><circle cx="36" cy="58" r="13" fill="#fff" ${o(3)}/><path d="M30 54H42M30 61H42" ${o(2.5)}/><rect x="56" y="44" width="20" height="10" fill="#f2b632" ${o(2.5)}/><circle cx="61" cy="68" r="4" fill="${K}"/><circle cx="73" cy="68" r="4" fill="${K}"/>`,
  chair: `<rect x="22" y="26" width="56" height="17" rx="8" fill="#256f8f"/><rect x="18" y="38" width="13" height="46" rx="6" fill="#256f8f"/><rect x="69" y="38" width="13" height="46" rx="6" fill="#256f8f"/><rect x="28" y="40" width="44" height="42" rx="7" fill="#4ba3c3"/>`,
  rug: `<ellipse cx="50" cy="55" rx="42" ry="33" fill="#c8375a"/><ellipse cx="50" cy="55" rx="33" ry="25" fill="#f7b7a3"/><ellipse cx="50" cy="55" rx="23" ry="16" fill="#c8375a"/>`,
  bunk: `<rect x="17" y="24" width="66" height="63" rx="6" fill="#6c5bb0"/><rect x="25" y="29" width="50" height="17" rx="6" fill="#fff"/><path d="M17 53H83V81A6 6 0 0 1 77 87H23A6 6 0 0 1 17 81Z" fill="#9a8ad8"/><path d="M17 62H83" stroke="#6c5bb0" stroke-width="4"/>`,
};

export function patterns() {
  return `<defs>${FLOORS.map((_, i) => {
    const s = SHADE[i];
    return `<pattern id="p-check-${i}" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M0 0H25V25H0ZM25 25H50V50H25Z" fill="${s}" opacity=".55"/></pattern>
<pattern id="p-boards-${i}" width="100" height="40" patternUnits="userSpaceOnUse"><path d="M0 20H100M0 40H100M30 0V20M80 20V40" stroke="${s}" stroke-width="2.5"/></pattern>
<pattern id="p-dots-${i}" width="25" height="25" patternUnits="userSpaceOnUse"><circle cx="12.5" cy="12.5" r="3" fill="${s}"/></pattern>
<pattern id="p-rings-${i}" width="50" height="50" patternUnits="userSpaceOnUse"><circle cx="25" cy="25" r="17" fill="none" stroke="${s}" stroke-width="3"/></pattern>`;
  }).join('')}</defs>`;
}

// id: [skin, hair, hair shape, coat, extra]
const LOOK = {
  ansel: ['#8a5a3c', '#2b2030', 'crop', '#2f8f83', 'cap'], beatrix: ['#f0c6a4', '#b5482a', 'bob', '#f2b632'],
  corwin: ['#f3d2b8', '#d8a13f', 'quiff', '#3c4a80', 'tash'], delphine: ['#e7b48f', '#e9ebf2', 'bun', '#c8375a', 'feather'],
  emeka: ['#5f3b29', '#1d1a22', 'crop', '#a9cfe0', 'beard'], fern: ['#d99f74', '#6a3b22', 'long', '#8fb33c', 'brim'],
  gideon: ['#f0c6a4', '#7a7f92', 'bald', '#8d4a2f', 'tash'], hana: ['#f2cda8', '#1f1c2b', 'bob', '#e2452f'],
  ivo: ['#d8a27c', '#54321f', 'crop', '#6c5bb0', 'beret'], junia: ['#a8704a', '#3a2230', 'bun', '#f7b7a3'],
  kofi: ['#6b432d', '#1d1a22', 'afro', '#f2b632'], leonie: ['#f4d6c2', '#c9452c', 'long', '#256f8f', 'beret'],
  mirek: ['#f0c6a4', '#a4682f', 'crop', '#ffffff', 'toque'], nadia: ['#c98d64', '#241a26', 'long', '#2f8f5b'],
  osric: ['#f5dccb', '#cfd3e0', 'quiff', '#5a688f', 'beard'], priya: ['#9c6540', '#231a22', 'long', '#d9683f'],
  quill: ['#eac3a6', '#3c3550', 'bob', '#4a4f72', 'bowler'], rosalind: ['#f4cfb4', '#d8a13f', 'bun', '#2f8f5b'],
  stellan: ['#f3cdb0', '#d9b95c', 'crop', '#256f8f', 'captain'], tove: ['#f5d4bd', '#e6c15a', 'plaits', '#e2452f'],
  umberto: ['#d9a37b', '#2a2431', 'bald', '#c8375a', 'beard'], vesna: ['#eebf9c', '#7a2f4f', 'afro', '#a9cfe0'],
  wendell: ['#b77b53', '#e9ebf2', 'crop', '#8fb33c', 'bowler'], yara: ['#7c4c33', '#2d1c2a', 'plaits', '#9a8ad8'],
};
const HAIR = {
  crop: (c) => `<path d="M31 46C29 24 71 24 69 46L64 38H36Z" fill="${c}"/>`,
  quiff: (c) => `<path d="M31 44C27 24 46 14 70 24C72 34 70 40 68 44L62 36H37Z" fill="${c}"/>`,
  bald: (c) => `<path d="M31 50C28 44 30 38 32 36L35 48ZM69 50C72 44 70 38 68 36L65 48Z" fill="${c}"/>`,
  bob: (c) => `<path d="M28 62C22 20 78 20 72 62H64V40H36V62Z" fill="${c}"/>`,
  long: (c) => `<path d="M27 80C18 18 82 18 73 80H62V40H38V80Z" fill="${c}"/>`,
  bun: (c) => `<circle cx="50" cy="19" r="10" fill="${c}"/><path d="M31 48C28 22 72 22 69 48L62 37H38Z" fill="${c}"/>`,
  afro: (c) => `<path d="M29 54C14 46 20 18 50 17C80 18 86 46 71 54L66 38H34Z" fill="${c}"/>`,
  plaits: (c) => `<path d="M31 46C28 24 72 24 69 46L50 33Z" fill="${c}"/><path d="M29 44V76M71 44V76" stroke="${c}" stroke-width="9" stroke-linecap="round" stroke-dasharray="6 9"/>`,
};
const HAT = {
  cap: '<path d="M30 34C30 14 70 14 70 34Z" fill="#1f2a4d"/><path d="M28 34H80" stroke="#f2b632" stroke-width="6" stroke-linecap="round"/>',
  feather: '<path d="M32 32C32 14 68 14 68 32Z" fill="#1f2a4d"/><path d="M26 33H74" stroke="#1f2a4d" stroke-width="6" stroke-linecap="round"/><path d="M62 28C66 8 82 6 86 10C82 20 74 28 62 28Z" fill="#f2b632"/>',
  brim: '<path d="M35 30C35 10 65 10 65 30Z" fill="#f2d27a"/><path d="M17 33H83" stroke="#f2d27a" stroke-width="8" stroke-linecap="round"/><path d="M35 28H65" stroke="#e2452f" stroke-width="5"/>',
  beret: '<path d="M26 32C20 12 74 8 78 28C76 36 34 34 26 32Z" fill="#c8375a"/><path d="M52 14V8" stroke="#c8375a" stroke-width="5" stroke-linecap="round"/>',
  toque: '<path d="M33 34V24C20 18 34 2 46 8C56 0 78 8 67 24V34Z" fill="#fff" stroke="#c4cbe0" stroke-width="2.5"/>',
  bowler: '<path d="M33 32C31 8 69 8 67 32Z" fill="#1f2a4d"/><path d="M24 33H76" stroke="#1f2a4d" stroke-width="7" stroke-linecap="round"/><path d="M33 27H67" stroke="#8e97b5" stroke-width="4"/>',
  captain: '<path d="M28 26C26 10 74 10 72 26L68 34H32Z" fill="#fff"/><path d="M30 33H70" stroke="#1f2a4d" stroke-width="8"/><circle cx="50" cy="23" r="5" fill="#f2b632"/>',
};
// A 100x100 bust, meant to be clipped to a circle.
export function face(p) {
  const [skin, hair, cut, coat, extra] = LOOK[p.id];
  const back = cut === 'long' ? HAIR.long(hair) : '';
  return `<rect width="100" height="100" fill="#e9eef8"/>${back}<path d="M12 104C12 78 34 74 50 74C66 74 88 78 88 104Z" fill="${coat}"/><path d="M42 64H58V78C54 84 46 84 42 78Z" fill="${skin}"/><ellipse cx="50" cy="50" rx="19" ry="23" fill="${skin}"/>${extra === 'beard' ? `<path d="M31 52C32 80 68 80 69 52C64 60 58 59 50 59C42 59 36 60 31 52Z" fill="${hair}"/>` : ''}${cut === 'long' ? `<path d="M31 48C29 24 71 24 69 48L58 34H42Z" fill="${hair}"/>` : HAIR[cut](hair)}<circle cx="42" cy="50" r="2.8" fill="#1f2a4d"/><circle cx="58" cy="50" r="2.8" fill="#1f2a4d"/>${extra === 'tash' ? `<path d="M38 62C42 56 48 57 50 60C52 57 58 56 62 62C56 64 52 63 50 62C48 63 44 64 38 62Z" fill="${hair}"/>` : `<path d="M45 ${extra === 'beard' ? 64 : 62}Q50 ${extra === 'beard' ? 67 : 66} 55 ${extra === 'beard' ? 64 : 62}" fill="none" stroke="${extra === 'beard' ? '#fff' : '#1f2a4d'}" stroke-width="2.5" stroke-linecap="round"/>`}${p.glasses ? '<g fill="#fff" fill-opacity=".45" stroke="#1f2a4d" stroke-width="3"><circle cx="41" cy="50" r="8"/><circle cx="59" cy="50" r="8"/></g>' : ''}${p.hat ? HAT[extra] || HAT.cap : ''}`;
}
