// The cast, the settings and the five difficulty tiers.
// Suspects are lettered A, B, C... in order, and the victim is always a V.
const who = (names) => names.trim().split('\n').map((l) => {
  const [name, job, wears = ''] = l.trim().split(' | ');
  return { id: name.toLowerCase(), name, job, hat: wears.includes('hat'), glasses: wears.includes('glasses') };
});
export const SUSPECTS = who(`
  Ansel | night porter | hat
  Anouk | map maker | glasses
  Abel | lighthouse keeper
  Beatrix | bookbinder | glasses
  Bram | butcher | hat
  Bettina | opera singer
  Corwin | piano tuner
  Cleo | fortune teller | hat
  Callum | gamekeeper | hat glasses
  Delphine | retired acrobat | hat
  Dagny | ice sculptor
  Dashiell | gossip columnist | glasses
  Emeka | ship’s doctor | glasses
  Esme | florist | hat
  Elio | violin maker
  Fern | beekeeper | hat glasses
  Florian | dance teacher
  Farida | chess champion | glasses
  Gideon | auction clerk
  Greta | train driver | hat
  Gustavo | chocolatier | glasses
  Hana | stage manager
  Hugo | retired colonel | hat
  Hester | governess | glasses
  Ivo | locksmith | hat
  Imogen | portrait painter
  Idris | geologist | glasses
  Junia | perfumer | glasses
  Jasper | bookmaker | hat
  Jocasta | antiques dealer
  Kofi | glassblower
  Keiko | tailor | glasses
  Klaus | brewer | hat`);
export const VICTIMS = who(`
  Vesna | puppeteer
  Valentin | stamp dealer | hat
  Verity | obituary writer | glasses
  Viggo | taxidermist | hat glasses`);
export const CAST = [...SUSPECTS, ...VICTIMS];

// Each room: name, kind of floor, and what can be found in it.
export const THEMES = {
  observatory: { place: 'Hollin Ridge Observatory', rooms: [
    ['Dome', 'carpet', ['telescope', 'chair', 'clock']], ['Chart Room', 'parquet', ['bookcase', 'table', 'chair']],
    ['Kitchen', 'tile', ['stove', 'table', 'barrel']], ['Bunk Room', 'boards', ['bunk', 'lamp', 'rug']],
    ['Workshop', 'stone', ['crate', 'table', 'lamp']], ['Foyer', 'tile', ['plant', 'rug', 'statue']],
    ['Terrace', 'stone', ['telescope', 'plant', 'chair']], ['Archive', 'boards', ['bookcase', 'crate', 'lamp']],
    ['Music Room', 'carpet', ['piano', 'chair', 'rug']], ['Store', 'stone', ['crate', 'barrel', 'clock']], ['Dining Hall', 'parquet', ['table', 'chair', 'stove']]] },
  ferry: { place: 'the night ferry Marigold', rooms: [
    ['Bridge', 'parquet', ['radio', 'chair', 'clock']], ['Saloon', 'boards', ['piano', 'table', 'chair', 'rug']],
    ['Galley', 'tile', ['stove', 'barrel', 'table']], ['Cabins', 'boards', ['bunk', 'lamp', 'rug']],
    ['Cargo Hold', 'stone', ['crate', 'barrel', 'lamp']], ['Sun Deck', 'boards', ['chair', 'plant', 'table']],
    ['Engine Room', 'stone', ['barrel', 'crate', 'clock']], ['Mail Room', 'parquet', ['crate', 'bookcase', 'lamp']],
    ['Chart Room', 'parquet', ['table', 'telescope', 'chair']], ['Chain Locker', 'stone', ['barrel', 'crate', 'lamp']], ['First Class', 'carpet', ['rug', 'plant', 'piano', 'chair']]] },
  radio: { place: 'Station 9, the all-night radio house', rooms: [
    ['Studio A', 'carpet', ['radio', 'chair', 'lamp', 'piano']], ['Studio B', 'carpet', ['radio', 'table', 'chair']],
    ['Record Library', 'boards', ['bookcase', 'crate', 'lamp']], ['Green Room', 'parquet', ['rug', 'plant', 'chair']],
    ['Canteen', 'tile', ['stove', 'table', 'chair']], ['Lobby', 'tile', ['plant', 'statue', 'rug', 'clock']],
    ['Props Store', 'stone', ['crate', 'barrel', 'clock']], ['Control Room', 'parquet', ['radio', 'clock', 'chair']],
    ['Newsroom', 'parquet', ['table', 'chair', 'clock']], ['Echo Chamber', 'stone', ['statue', 'piano', 'lamp']], ['Archive', 'boards', ['bookcase', 'crate', 'table']]] },
  glasshouse: { place: 'the Pellworth Glasshouses', rooms: [
    ['Palm Court', 'tile', ['plant', 'chair', 'statue']], ['Fern Gallery', 'stone', ['plant', 'lamp', 'table']],
    ['Potting Shed', 'boards', ['crate', 'table', 'barrel', 'plant']], ['Seed Library', 'boards', ['bookcase', 'lamp', 'chair']],
    ['Tea Room', 'tile', ['table', 'chair', 'stove']], ['Boiler House', 'stone', ['stove', 'barrel', 'clock']],
    ['Orchid Room', 'carpet', ['plant', 'rug', 'lamp']], ['Water Garden', 'carpet', ['statue', 'barrel', 'plant']],
    ['Cactus House', 'tile', ['plant', 'statue', 'crate']], ['Gardener’s Flat', 'boards', ['bunk', 'rug', 'lamp']], ['Bulb Store', 'stone', ['crate', 'barrel', 'bookcase']]] },
  theatre: { place: 'the Corvina Theatre', rooms: [
    ['Stage', 'boards', ['piano', 'rug', 'lamp', 'statue']], ['Wings', 'parquet', ['crate', 'lamp', 'statue']],
    ['Dressing Room', 'parquet', ['chair', 'lamp', 'rug', 'table']], ['Box Office', 'tile', ['clock', 'table', 'chair']],
    ['Scene Dock', 'stone', ['crate', 'barrel', 'statue']], ['Bar', 'boards', ['barrel', 'chair', 'table']],
    ['Royal Box', 'carpet', ['chair', 'rug', 'plant']], ['Script Room', 'boards', ['bookcase', 'lamp', 'table']],
    ['Foyer', 'tile', ['statue', 'plant', 'rug', 'clock']], ['Orchestra Pit', 'boards', ['piano', 'chair', 'lamp']], ['Wardrobe', 'carpet', ['crate', 'rug', 'bookcase']]] },
  clockworks: { place: 'Ottoline & Daughters, clockmakers', rooms: [
    ['Showroom', 'tile', ['clock', 'rug', 'plant']], ['Escapement Shop', 'stone', ['table', 'clock', 'lamp']],
    ['Casting Floor', 'parquet', ['stove', 'crate', 'barrel']], ['Drawing Office', 'boards', ['table', 'chair', 'bookcase']],
    ['Stockroom', 'stone', ['crate', 'clock', 'bookcase']], ['Parlour', 'carpet', ['piano', 'rug', 'chair']],
    ['Courtyard', 'tile', ['plant', 'statue', 'barrel']], ['Tower', 'carpet', ['clock', 'lamp', 'crate']],
    ['Kitchen', 'tile', ['stove', 'table', 'barrel']], ['Attic', 'boards', ['crate', 'bunk', 'lamp']], ['Library', 'carpet', ['bookcase', 'chair', 'rug']]] },
  lodge: { place: 'the Varg Pass Lodge', rooms: [
    ['Great Hall', 'boards', ['stove', 'rug', 'chair', 'piano']], ['Dormitory', 'boards', ['bunk', 'lamp', 'rug']],
    ['Ski Store', 'stone', ['crate', 'barrel', 'lamp']], ['Kitchen', 'tile', ['stove', 'table', 'barrel']],
    ['Sauna', 'boards', ['stove', 'chair', 'barrel']], ['Library', 'parquet', ['bookcase', 'chair', 'lamp']],
    ['Sun Porch', 'tile', ['plant', 'chair', 'telescope']], ['Radio Hut', 'parquet', ['radio', 'table', 'chair']],
    ['Drying Room', 'tile', ['stove', 'crate', 'rug']], ['Trophy Room', 'parquet', ['statue', 'clock', 'rug']], ['Wine Cellar', 'stone', ['barrel', 'crate', 'lamp']]] },
  auction: { place: 'Lisle & Thorne Auction Rooms', rooms: [
    ['Saleroom', 'boards', ['chair', 'rug', 'statue', 'clock']], ['Vault', 'stone', ['crate', 'statue', 'lamp']],
    ['Viewing Gallery', 'tile', ['statue', 'plant', 'telescope']], ['Cataloguing', 'parquet', ['bookcase', 'table', 'lamp']],
    ['Loading Bay', 'stone', ['crate', 'barrel', 'clock']], ['Cloakroom', 'tile', ['rug', 'chair', 'plant']],
    ['Music Room', 'carpet', ['piano', 'chair', 'rug']], ['Partners’ Office', 'carpet', ['table', 'chair', 'clock']],
    ['Restoration', 'tile', ['table', 'lamp', 'clock']], ['Archive', 'boards', ['bookcase', 'crate', 'chair']], ['Garden', 'stone', ['plant', 'statue', 'barrel']]] },
};

// sizes: board sizes used at this level; there are as many people as rows.
// max: dearest plain technique allowed. suppose: longest what-if chain.
// need: [cost, count] the solution must use at least this many steps of at
// least this cost, so a case can't be easier than its label.
// min: lowest total score the solution may have.
// double: share of suspects with a second statement (big boards need more).
export const TIERS = [
  { id: 1, name: 'Open Door', level: 'Very Easy', note: '5×5 and 6×6. Most statements settle someone quickly.', sizes: [5, 6], max: 3, suppose: 0, need: [2, 3], min: 10, direct: 2, notes: 0, double: 0 },
  { id: 2, name: 'Crossed Paths', level: 'Easy', note: '7×7. Statements start to lean on each other.', sizes: [7], max: 4, suppose: 0, need: [3, 4], min: 26, direct: 1, notes: 1, double: 0 },
  { id: 3, name: 'Locked Rooms', level: 'Medium', note: '8×8 and 9×9. Watch for two people who must fill the same two rows.', sizes: [8, 9], max: 5, suppose: 0, need: [5, 1], min: 42, direct: 1, notes: 2, double: 0.2 },
  { id: 4, name: 'Long Night', level: 'Hard', note: '10×10. You will need to test a what-if or two.', sizes: [10], max: 7, suppose: 3, need: [8, 1], min: 64, direct: 1, notes: 3, double: 0.25 },
  { id: 5, name: 'Perjury', level: 'Very Hard', note: '11×11 and 12×12, and the culprit’s statement is a lie.', sizes: [11, 12], max: 7, suppose: 3, need: [5, 3], min: 84, direct: 2, notes: 5, double: 0, liar: true },
];
export const levelName = (t) => `${t.name} (${t.level})`;
export const ROOMS = { 5: 4, 6: 5, 7: 6, 8: 7, 9: 7, 10: 8, 11: 9, 12: 10 };
