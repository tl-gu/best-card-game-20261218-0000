/* Brine & Banner — card data: guild suits, the 60-card deck, Charter cards,
   harbor captains and channel definitions. Pure data plus small factories;
   rules live in game.js, drawing lives in render.js. */
'use strict';

/* Four guild suits, each with its own colour and drawn shape so a card reads
   at thumbnail size by silhouette as well as by number. Icons are inline SVG
   path strings (no image files, no network). */
var SUITS = {
  anchor: {
    key: 'anchor', name: 'Anchors', guild: 'Anchor Guild', color: '#3d7dc4',
    motto: 'Hold fast',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#3d7dc4" stroke-width="3.4" stroke-linecap="round">' +
      '<circle cx="24" cy="8" r="4.4"/><path d="M24 12.5 V40"/><path d="M13 19 H35"/>' +
      '<path d="M8 30 C8 39 15 43 24 43 C33 43 40 39 40 30"/>' +
      '<path d="M8 30 L4.5 35 M8 30 L13.5 33.5 M40 30 L43.5 35 M40 30 L34.5 33.5"/></svg>'
  },
  compass: {
    key: 'compass', name: 'Compasses', guild: 'Compass Guild', color: '#d99a1f',
    motto: 'True north, always',
    icon: '<svg viewBox="0 0 48 48"><path d="M24 3 L28.5 19.5 L45 24 L28.5 28.5 L24 45 L19.5 28.5 L3 24 L19.5 19.5 Z" fill="#d99a1f"/>' +
      '<path d="M24 12 L26.6 21.4 L36 24 L26.6 26.6 L24 36 L21.4 26.6 L12 24 L21.4 21.4 Z" fill="#f3e7cb"/>' +
      '<circle cx="24" cy="24" r="3.6" fill="#8a5f10"/></svg>'
  },
  kelp: {
    key: 'kelp', name: 'Kelp', guild: 'Kelp Guild', color: '#2e9e6b',
    motto: 'Bend, never break',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#2e9e6b" stroke-width="3.4" stroke-linecap="round">' +
      '<path d="M24 44 C18 36 30 30 24 22 C18 14 28 10 24 4"/>' +
      '<path d="M13 44 C9 37 17 32 13 25 C10 19 16 15 13 10" opacity=".65"/>' +
      '<path d="M35 44 C31 37 39 32 35 25 C32 19 38 15 35 10" opacity=".65"/>' +
      '<circle cx="24" cy="31" r="2.6" fill="#2e9e6b" stroke="none"/>' +
      '<circle cx="24" cy="15" r="2.6" fill="#2e9e6b" stroke="none"/></svg>'
  },
  coral: {
    key: 'coral', name: 'Coral', guild: 'Coral Guild', color: '#d94f4f',
    motto: 'We grow on wrecks',
    icon: '<svg viewBox="0 0 48 48" fill="none" stroke="#d94f4f" stroke-width="3.4" stroke-linecap="round">' +
      '<path d="M24 44 V22"/><path d="M24 32 C18 30 14 26 13 19"/><path d="M24 27 C30 25 34 21 35 14"/>' +
      '<path d="M13 19 C10 17 8.5 14 9 10"/><path d="M35 14 C38 12 39.5 9 39 5"/>' +
      '<path d="M24 22 C22 17 22.5 12 24 7"/><path d="M17 44 C19 40 29 40 31 44"/>' +
      '<circle cx="9" cy="9" r="2.4" fill="#d94f4f" stroke="none"/>' +
      '<circle cx="39" cy="4" r="2.4" fill="#d94f4f" stroke="none"/>' +
      '<circle cx="24" cy="6" r="2.4" fill="#d94f4f" stroke="none"/></svg>'
  }
};
var SUIT_KEYS = ['anchor', 'compass', 'kelp', 'coral'];

var RANK_NAMES = {
  2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five', 6: 'Six', 7: 'Seven',
  8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Herald', 12: 'Warden',
  13: 'Commodore', 14: 'Sovereign'
};

/* The 8 Charter cards: one copy each, dark-faced, ink-costed, named powers.
   effect keys are resolved in game.js applyCharter(). */
var CHARTERS = [
  { key: 'ballast', name: 'Ballast Stone', suit: 'anchor', value: 6, cost: 2,
    text: 'Counts +4 extra power in its channel.',
    flavor: 'Heavy is a kind of honest.' },
  { key: 'fairwind', name: 'Fair Wind', suit: 'compass', value: 3, cost: 2,
    text: 'Draw 2 cards when played.',
    flavor: 'The harbor exhales.' },
  { key: 'secondbell', name: 'Second Bell', suit: 'compass', value: 2, cost: 2,
    text: 'Gain 3 ink and draw 1 card.',
    flavor: 'One bell for work, one for wages.' },
  { key: 'fogbank', name: 'Fogbank', suit: 'anchor', value: 4, cost: 2,
    text: 'Enemy cards in this channel count −2 each.',
    flavor: 'What the fog hides, the fog keeps.' },
  { key: 'mutiny', name: 'Mutiny', suit: 'coral', value: 4, cost: 3,
    text: 'Steal the weakest enemy card in this channel.',
    flavor: 'Loyalty is just wages unpaid.' },
  { key: 'kraken', name: "Kraken's Tithe", suit: 'kelp', value: 5, cost: 3,
    text: 'Destroy the strongest enemy card in this channel.',
    flavor: 'It always collects.' },
  { key: 'undertow', name: 'Undertow', suit: 'kelp', value: 7, cost: 3,
    text: 'Enemy power in this channel is reduced by 5.',
    flavor: 'The surface lies. The deep decides.' },
  { key: 'writ', name: "Sovereign's Writ", suit: 'coral', value: 8, cost: 4,
    text: 'Counts double beside 2+ friendly cards here.',
    flavor: 'Sealed in wax, backed by cannon.' }
];

var LANES = [
  { key: 'north', name: 'North Channel', short: 'North', keyHint: 'Q' },
  { key: 'widow', name: "Widow's Cut", short: "Widow's", keyHint: 'W' },
  { key: 'south', name: 'South Reach', short: 'South', keyHint: 'E' }
];

/* Five harbor captains: the Harbor Ladder climbs through all of them,
   Quick Duel lets you pick any one. skill drives ai.js (0.2 .. 1). */
var CAPTAINS = [
  { name: 'Pip Marrow', title: 'The Ferryman', skill: 0.22, diff: 1,
    color: '#9fd4a8', initials: 'PM',
    style: 'Cheerful, careless, plays whatever floats up first.',
    taunt: 'Mind the gap, mind the tide, mind your purse!' },
  { name: 'Sable Vane', title: 'Smuggler-Queen', skill: 0.48, diff: 2,
    color: '#e8b4d8', initials: 'SV',
    style: 'Greedy for channels she can steal cheaply.',
    taunt: 'Everything in this harbor is for sale. Even you.' },
  { name: 'Brother Cask', title: 'Tide-Priest', skill: 0.64, diff: 3,
    color: '#f0d9a0', initials: 'BC',
    style: 'Patient. Builds combos, spends ink late.',
    taunt: 'The tide provides. The tide also repossesses.' },
  { name: 'Ysolde Renn', title: 'Harbor Admiral', skill: 0.84, diff: 4,
    color: '#a8c8f0', initials: 'YR',
    style: 'Reads your lanes and answers them precisely.',
    taunt: 'I have sunk better fleets than your hand.' },
  { name: 'The Drowned Admiral', title: 'He Who Waits Below', skill: 1.0, diff: 5,
    color: '#8fe3d4', initials: 'DA',
    style: 'Near-perfect. Times Charters like cannon fire.',
    taunt: 'Every harbor is mine. Yours is merely unclaimed.' }
];

var MODES = [
  { key: 'quick', name: 'Quick Duel', tag: 'One match · first to 3 seals',
    desc: 'Pick any captain and duel for the harbor. Best of five rounds, eight turns a round.' },
  { key: 'ladder', name: 'Harbor Ladder', tag: 'Five captains · climb them all',
    desc: 'Beat Pip, Sable, Brother Cask, Admiral Renn and the Drowned Admiral in order. Progress is saved.' },
  { key: 'endless', name: 'Endless Tide', tag: 'Survival · hull of 24',
    desc: 'Rounds against ever-sharper captains. Every channel you lose breaches your hull. How long can you float?' }
];

/* Ink cost of an ordinary card: pips are free, faces cost ink. */
function inkCostFor(value) {
  if (value <= 10) return 0;
  if (value <= 13) return 1;
  return 2;
}

var cardSerial = 0;
function makeCard(suit, value) {
  cardSerial += 1;
  return {
    id: 'c' + cardSerial, suit: suit, value: value,
    cost: inkCostFor(value), charter: null,
    name: RANK_NAMES[value] + ' of ' + SUITS[suit].name
  };
}
function makeCharter(def) {
  cardSerial += 1;
  return {
    id: 'c' + cardSerial, suit: def.suit, value: def.value,
    cost: def.cost, charter: def.key, name: def.name,
    text: def.text, flavor: def.flavor
  };
}

/* The full 60-card deck: 4 suits x values 2..14 (52) + 8 Charters. */
function buildDeck() {
  var deck = [];
  SUIT_KEYS.forEach(function (suit) {
    for (var v = 2; v <= 14; v += 1) deck.push(makeCard(suit, v));
  });
  CHARTERS.forEach(function (def) { deck.push(makeCharter(def)); });
  return deck;
}

function charterDef(key) {
  for (var i = 0; i < CHARTERS.length; i += 1) {
    if (CHARTERS[i].key === key) return CHARTERS[i];
  }
  return null;
}

/* Deterministic RNG (mulberry32) so demo scenes and shuffles are stable. */
function makeRng(seed) {
  var a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rng) {
  for (var i = list.length - 1; i > 0; i -= 1) {
    var j = Math.floor(rng() * (i + 1));
    var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
  }
  return list;
}
