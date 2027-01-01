// Makes new cases off the main thread, so the page stays responsive.
import { makeCase } from './generate.js';
import { THEMES, TIERS } from './world.js';
import { PLACES } from './outdoors.js';

onmessage = ({ data: { tier, seed, search, out } }) => {
  const themes = Object.keys(out ? PLACES : THEMES);
  for (let i = 0; ; i++) {
    postMessage({ attempt: i + 1 });
    const s = search ? seed + i : seed, cs = makeCase(s, TIERS[tier - 1], themes[s % themes.length]);
    if (cs || !search) { postMessage({ done: true, seed: s, cs }); return; }
  }
};
