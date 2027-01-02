// Names and numbers for the cases people make. The name comes from the seed, so
// everyone who opens the same case number sees the same name.
const HOW = 'Crooked Silent Borrowed Missing Second Painted Hollow Midnight Broken Gilded Forgotten Stolen Crimson Empty Whispering Secret Velvet Frozen Vanishing Counterfeit Wandering Scarlet Haunted Spare Muddy Tarnished Unopened Left-Handed Upside-Down Last Invisible Unlucky'.split(' ');
const WHAT = {
  observatory: ['Eclipse', 'Star Chart', 'Eyepiece', 'Meteor', 'Sundial', 'Comet'], ferry: ['Anchor', 'Lifebelt', 'Ticket', 'Gangway', 'Foghorn', 'Porthole'],
  radio: ['Microphone', 'Broadcast', 'Turntable', 'Signal', 'Headphones', 'Jingle'], glasshouse: ['Fern', 'Trellis', 'Watering Can', 'Lily', 'Flowerpot', 'Secateurs'],
  theatre: ['Curtain', 'Prompter', 'Mask', 'Encore', 'Spotlight', 'Dress Rehearsal'], clockworks: ['Pendulum', 'Mainspring', 'Cuckoo', 'Hour Hand', 'Pocket Watch', 'Alarm'],
  lodge: ['Snowshoe', 'Lantern', 'Chimney', 'Toboggan', 'Ski Pole', 'Fireplace'], auction: ['Gavel', 'Portrait', 'Vase', 'Ledger', 'Candlestick', 'Bidder'],
  farm: ['Scarecrow', 'Haystack', 'Weathervane', 'Milk Churn', 'Pitchfork', 'Rooster'], cove: ['Lobster Pot', 'Sandbank', 'Oar', 'Conch', 'Bucket and Spade', 'Lighthouse'],
  reserve: ['Watering Hole', 'Footprint', 'Binoculars', 'Field Guide', 'Zebra Crossing', 'Tripod'], camp: ['Tent Peg', 'Compass', 'Kettle', 'Campfire', 'Sleeping Bag', 'Torch'],
  park: ['Bandstand', 'Balloon', 'Park Bench', 'Kite String', 'Fountain Pen', 'Lamppost'], dig: ['Scarab', 'Obelisk', 'Trowel', 'Amulet', 'Inscription', 'Sandal'],
  fair: ['Carousel', 'Rosette', 'Candyfloss', 'Tombola', 'Helter-Skelter', 'Toffee Apple'], pass: ['Signal Box', 'Snowplough', 'Timetable', 'Goods Van', 'Whistle', 'Luggage Label'],
};
export const MADE = /^(new|out)-([1-5])-(\d{1,9})$/; // new: indoors, out: outdoors
export function nameOf(seed, theme) {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h = (h ^ (h >>> 16)) >>> 0;
  return `The ${HOW[h % HOW.length]} ${WHAT[theme][Math.floor(h / 64) % 6]}`;
}
/** new-2-481 <-> IN2-481, out-2-481 <-> OUT2-481 */
export const numberOf = (id) => { const m = id.match(MADE); return m ? `${m[1] === 'out' ? 'OUT' : 'IN'}${m[2]}-${m[3]}` : ''; };
export function idOf(text) { // a case number, however it was typed, or a whole link
  const s = text.trim(), link = s.match(/#((?:new|out)-[1-5]-\d{1,9})$/);
  if (link) return link[1];
  const m = s.match(/^(?:case\s*)?(in|out)\s*([1-5])\s*[-–—\s]?\s*(\d{1,9})$/i);
  return m ? `${m[1].toLowerCase() === 'out' ? 'out' : 'new'}-${m[2]}-${+m[3]}` : null;
}
