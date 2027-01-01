// The cast, the settings and the five difficulty tiers.
export const CAST = [
  { id: 'ansel', name: 'Ansel', job: 'night porter', hat: true },
  { id: 'beatrix', name: 'Beatrix', job: 'cartographer', glasses: true },
  { id: 'corwin', name: 'Corwin', job: 'piano tuner' },
  { id: 'delphine', name: 'Delphine', job: 'retired acrobat', hat: true },
  { id: 'emeka', name: 'Emeka', job: 'ship’s doctor', glasses: true },
  { id: 'fern', name: 'Fern', job: 'beekeeper', hat: true, glasses: true },
  { id: 'gideon', name: 'Gideon', job: 'auction clerk' },
  { id: 'hana', name: 'Hana', job: 'stage manager' },
  { id: 'ivo', name: 'Ivo', job: 'locksmith', hat: true },
  { id: 'junia', name: 'Junia', job: 'perfumer', glasses: true },
  { id: 'kofi', name: 'Kofi', job: 'glassblower' },
  { id: 'leonie', name: 'Leonie', job: 'crossword setter', hat: true },
  { id: 'mirek', name: 'Mirek', job: 'pastry chef', hat: true },
  { id: 'nadia', name: 'Nadia', job: 'radio actor' },
  { id: 'osric', name: 'Osric', job: 'taxidermist', glasses: true },
  { id: 'priya', name: 'Priya', job: 'clockmaker', glasses: true },
  { id: 'quill', name: 'Quill', job: 'obituary writer', hat: true, glasses: true },
  { id: 'rosalind', name: 'Rosalind', job: 'botanist' },
  { id: 'stellan', name: 'Stellan', job: 'ferry pilot', hat: true },
  { id: 'tove', name: 'Tove', job: 'ski instructor' },
  { id: 'umberto', name: 'Umberto', job: 'opera critic', glasses: true },
  { id: 'vesna', name: 'Vesna', job: 'puppeteer' },
  { id: 'wendell', name: 'Wendell', job: 'stamp dealer', hat: true },
  { id: 'yara', name: 'Yara', job: 'astronomer', glasses: true },
];

// floor: [pattern, colour index]
export const THEMES = {
  observatory: { place: 'Hollin Ridge Observatory', rooms: [
    ['Dome', 'rings', 0, ['telescope', 'chair', 'clock']], ['Chart Room', 'plain', 1, ['bookcase', 'table', 'chair']],
    ['Kitchen', 'check', 2, ['stove', 'table', 'barrel']], ['Bunk Room', 'boards', 3, ['bunk', 'lamp', 'rug']],
    ['Workshop', 'dots', 4, ['crate', 'table', 'lamp']], ['Foyer', 'check', 5, ['plant', 'rug', 'statue']],
    ['Terrace', 'dots', 6, ['telescope', 'plant', 'chair']], ['Archive', 'boards', 1, ['bookcase', 'crate', 'lamp']]] },
  ferry: { place: 'the night ferry Marigold', rooms: [
    ['Bridge', 'plain', 0, ['radio', 'chair', 'clock']], ['Saloon', 'boards', 3, ['piano', 'table', 'chair', 'rug']],
    ['Galley', 'check', 2, ['stove', 'barrel', 'table']], ['Cabins', 'boards', 1, ['bunk', 'lamp', 'rug']],
    ['Cargo Hold', 'dots', 4, ['crate', 'barrel', 'lamp']], ['Sun Deck', 'boards', 6, ['chair', 'plant', 'table']],
    ['Engine Room', 'dots', 5, ['barrel', 'crate', 'clock']], ['Mail Room', 'plain', 1, ['crate', 'bookcase', 'lamp']]] },
  radio: { place: 'Station 9, the all-night radio house', rooms: [
    ['Studio A', 'rings', 0, ['radio', 'chair', 'lamp', 'piano']], ['Studio B', 'rings', 4, ['radio', 'table', 'chair']],
    ['Record Library', 'boards', 1, ['bookcase', 'crate', 'lamp']], ['Green Room', 'plain', 6, ['rug', 'plant', 'chair']],
    ['Canteen', 'check', 2, ['stove', 'table', 'chair']], ['Lobby', 'check', 5, ['plant', 'statue', 'rug', 'clock']],
    ['Props Store', 'dots', 3, ['crate', 'barrel', 'clock']], ['Control Room', 'plain', 3, ['radio', 'clock', 'chair']]] },
  glasshouse: { place: 'the Pellworth Glasshouses', rooms: [
    ['Palm Court', 'check', 6, ['plant', 'chair', 'statue']], ['Fern Gallery', 'dots', 0, ['plant', 'lamp', 'table']],
    ['Potting Shed', 'boards', 3, ['crate', 'table', 'barrel', 'plant']], ['Seed Library', 'boards', 1, ['bookcase', 'lamp', 'chair']],
    ['Tea Room', 'check', 2, ['table', 'chair', 'stove']], ['Boiler House', 'dots', 4, ['stove', 'barrel', 'clock']],
    ['Orchid Room', 'rings', 5, ['plant', 'rug', 'lamp']], ['Water Garden', 'rings', 6, ['statue', 'barrel', 'plant']]] },
  theatre: { place: 'the Corvina Theatre', rooms: [
    ['Stage', 'boards', 3, ['piano', 'rug', 'lamp', 'statue']], ['Wings', 'plain', 4, ['crate', 'lamp', 'statue']],
    ['Dressing Room', 'plain', 5, ['chair', 'lamp', 'rug', 'table']], ['Box Office', 'check', 2, ['clock', 'table', 'chair']],
    ['Scene Dock', 'dots', 1, ['crate', 'barrel', 'statue']], ['Bar', 'boards', 0, ['barrel', 'chair', 'table']],
    ['Royal Box', 'rings', 5, ['chair', 'rug', 'plant']], ['Script Room', 'boards', 1, ['bookcase', 'lamp', 'table']]] },
  clockworks: { place: 'Ottoline & Daughters, clockmakers', rooms: [
    ['Showroom', 'check', 2, ['clock', 'rug', 'plant']], ['Escapement Shop', 'dots', 4, ['table', 'clock', 'lamp']],
    ['Casting Floor', 'plain', 3, ['stove', 'crate', 'barrel']], ['Drawing Office', 'boards', 1, ['table', 'chair', 'bookcase']],
    ['Stockroom', 'dots', 0, ['crate', 'clock', 'bookcase']], ['Parlour', 'rings', 5, ['piano', 'rug', 'chair']],
    ['Courtyard', 'check', 6, ['plant', 'statue', 'barrel']], ['Tower', 'rings', 3, ['clock', 'lamp', 'crate']]] },
  lodge: { place: 'the Varg Pass Lodge', rooms: [
    ['Great Hall', 'boards', 3, ['stove', 'rug', 'chair', 'piano']], ['Dormitory', 'boards', 1, ['bunk', 'lamp', 'rug']],
    ['Ski Store', 'dots', 4, ['crate', 'barrel', 'lamp']], ['Kitchen', 'check', 2, ['stove', 'table', 'barrel']],
    ['Sauna', 'boards', 5, ['stove', 'chair', 'barrel']], ['Library', 'plain', 0, ['bookcase', 'chair', 'lamp']],
    ['Sun Porch', 'check', 6, ['plant', 'chair', 'telescope']], ['Radio Hut', 'plain', 1, ['radio', 'table', 'chair']]] },
  auction: { place: 'Lisle & Thorne Auction Rooms', rooms: [
    ['Saleroom', 'boards', 3, ['chair', 'rug', 'statue', 'clock']], ['Vault', 'dots', 4, ['crate', 'statue', 'lamp']],
    ['Viewing Gallery', 'check', 5, ['statue', 'plant', 'telescope']], ['Cataloguing', 'plain', 1, ['bookcase', 'table', 'lamp']],
    ['Loading Bay', 'dots', 0, ['crate', 'barrel', 'clock']], ['Cloakroom', 'check', 2, ['rug', 'chair', 'plant']],
    ['Music Room', 'rings', 6, ['piano', 'chair', 'rug']], ['Partners’ Office', 'rings', 5, ['table', 'chair', 'clock']]] },
};

// max: dearest plain technique allowed. suppose: longest what-if chain.
// need: [cost, count] the finished solution must use at least this many steps
// of at least this cost, so a case can't be easier than its label.
export const TIERS = [
  { id: 1, name: 'Open Door', note: 'Five people. Most statements settle someone quickly.', n: 5, rects: 5, rooms: 4, max: 3, suppose: 0, score: [12, 20], need: [2, 3], direct: 2, notes: 0 },
  { id: 2, name: 'Crossed Paths', note: 'Six people. Statements start to lean on each other.', n: 6, rects: 7, rooms: 5, max: 4, suppose: 0, score: [24, 38], need: [3, 3], direct: 1, notes: 1 },
  { id: 3, name: 'Locked Rooms', note: 'Seven people. Watch for two people who must fill the same two rows.', n: 7, rects: 8, rooms: 6, max: 5, suppose: 0, score: [42, 62], need: [5, 1], direct: 1, notes: 1 },
  { id: 4, name: 'Long Night', note: 'Eight people. You will need to test a what-if or two.', n: 8, rects: 9, rooms: 7, max: 7, suppose: 3, score: [66, 105], need: [8, 1], direct: 0, notes: 2 },
  { id: 5, name: 'Perjury', note: 'Six people, and the culprit’s statement is a lie.', n: 6, rects: 7, rooms: 5, max: 7, suppose: 3, score: [46, 90], need: [5, 3], direct: 2, notes: 2, liar: true },
];
