// The pup roster and the portrait renderer.
// Pups are built from breed data (ears, muzzle, markings, tail) so one renderer draws every breed,
// in two styles: 'bean' (full-body sitting pup, wobbly colored line) and 'sticker' (head, ink outline, white border).
(function (root) {
  'use strict';

  const RARITY = {
    common: { label: 'Common', stars: 1, refund: 10, color: '#9fdcb4' },
    rare: { label: 'Rare', stars: 2, refund: 25, color: '#62bdff' },
    epic: { label: 'Epic', stars: 3, refund: 60, color: '#c38cff' },
    legendary: { label: 'Legendary', stars: 4, refund: 150, color: '#ffd04a' },
  };

  // ---------------------------------------------------------------- breeds
  // ears: prick | big | huge | bat | tiny | tipped (stand up)   flop | drop | fold | poodle | hair (hang over the head)
  // muzzle: long | short | flat        tail: curl | plume | thin | otter | wag | nub | pompom
  const BREEDS = {
    // Shibas get the Doge face: wedge head with cheek tufts, big ears, cream cheeks and brow dots, cream chest.
    shiba: { name: 'Shiba Inu', fur: '#e8913a', light: '#fff4e2', ears: 'doge', head: 'fox', muzzle: 'long', tail: 'curl', marks: ['doge', 'chest'], eyes: 'almond', mouth: 'grin' },
    corgi: { name: 'Corgi', fur: '#ee9d4c', light: '#fffaf2', ears: 'big', muzzle: 'long', tail: 'nub', body: 'long', marks: ['blaze', 'chest'], eyes: 'puppy', mouth: 'pant' },
    beagle: { name: 'Beagle', fur: '#c97f3c', dark: '#3b3036', light: '#ffffff', ears: 'flop', earColor: '#9a5a26', muzzle: 'long', tail: 'wag', marks: ['blaze', 'saddle', 'chest'], eyes: 'puppy', mouth: 'grin' },
    dachshund: { name: 'Dachshund', fur: '#8d4b28', light: '#c08455', ears: 'flop', earColor: '#6e3519', muzzle: 'long', tail: 'thin', body: 'long', marks: ['chest'], eyes: 'puppy', mouth: 'small' },
    pug: { name: 'Pug', fur: '#e7c896', dark: '#3a2e2e', light: '#f3e2c4', ears: 'fold', muzzle: 'flat', tail: 'curl', marks: ['wrinkles', 'chest'], eyes: 'bug', mouth: 'pug' },
    lab: { name: 'Black Labrador', fur: '#34303b', light: '#6b6576', ears: 'drop', muzzle: 'long', tail: 'otter', eyes: 'puppy', mouth: 'pant' },
    chihuahua: { name: 'Chihuahua', fur: '#e2b67c', light: '#f7e4c6', ears: 'huge', muzzle: 'short', tail: 'thin', size: 0.84, marks: ['chest'], eyes: 'sparkle', mouth: 'small' },
    pomeranian: { name: 'Pomeranian', fur: '#f2a24a', light: '#ffd9a3', ears: 'tiny', muzzle: 'short', tail: 'plume', size: 0.86, mane: true, eyes: 'sparkle', mouth: 'pant' },
    frenchie: { name: 'French Bulldog', fur: '#9b98aa', dark: '#5f5c6e', light: '#dcdae6', ears: 'bat', muzzle: 'flat', tail: 'nub', marks: ['blaze', 'chest'], eyes: 'puppy', mouth: 'pug' },
    // Jack Russell: white with a tan patch over one eye and tan folded ears.
    jackrussell: { name: 'Jack Russell', fur: '#fbf8f2', dark: '#c98a45', light: '#ffffff', ears: 'fold', muzzle: 'long', tail: 'wag', marks: ['patch'], eyes: 'puppy', mouth: 'pant' },
    // German Shepherd pup: tan with a black saddle, black ears and a dark muzzle.
    shepherd: { name: 'German Shepherd', fur: '#c98a45', dark: '#2e2730', light: '#ecc994', earColor: '#3a3036', ears: 'prick', muzzle: 'long', tail: 'plume', muzzleColor: '#5e4535', marks: ['saddle', 'chest'], eyes: 'puppy', mouth: 'pant', brows: true },
    golden: { name: 'Golden Retriever', fur: '#e2a64c', light: '#f5d08c', ears: 'drop', muzzle: 'long', tail: 'plume', marks: ['chest'], eyes: 'happy', mouth: 'pant' },
    dalmatian: { name: 'Dalmatian', fur: '#fbfaf7', dark: '#2f2a36', light: '#ffffff', ears: 'drop', earColor: '#2f2a36', muzzle: 'long', tail: 'thin', marks: ['spots'], eyes: 'puppy', mouth: 'grin' },
    husky: { name: 'Husky', fur: '#6d7790', light: '#ffffff', ears: 'doge', head: 'fox', muzzle: 'long', tail: 'plume', marks: ['huskymask'], eye: '#3aa6f0', eyes: 'husky', mouth: 'pant', ruff: true },
    samoyed: { name: 'Samoyed', fur: '#ffffff', light: '#f3eff8', ears: 'doge', muzzle: 'long', tail: 'plume', mane: true, eyes: 'happy', mouth: 'pant' },
    collie: { name: 'Border Collie', fur: '#2c2832', light: '#ffffff', ears: 'drop', muzzle: 'long', tail: 'low', marks: ['blaze', 'collar', 'chest'], eyes: 'puppy', mouth: 'grin', brows: true },
    poodle: { name: 'Poodle', fur: '#7d4b33', light: '#946049', ears: 'poodle', muzzle: 'long', tail: 'pompom', marks: ['curls'], eyes: 'sparkle', mouth: 'grin' },
    bernese: { name: 'Bernese', fur: '#2a2630', rust: '#c46a2f', light: '#ffffff', ears: 'drop', muzzle: 'long', tail: 'plume', size: 1.06, marks: ['blaze', 'tricolor', 'chest'], eyes: 'puppy', mouth: 'pant' },
    // Akita: broad red head, cream urajiro mask, small thick ears tipped forward, curled tail.
    akita: { name: 'Akita', fur: '#e0a058', light: '#fdf6ec', ears: 'scrunch', muzzle: 'long', tail: 'curl', marks: ['urajiro', 'brows', 'chest'], eyes: 'almond', mouth: 'pant' },
    // Saint Bernard: rust coat, white blaze, chest and muzzle, dark mask around the eyes. The mountain rescue dog.
    stbernard: { name: 'Saint Bernard', fur: '#b8642f', dark: '#5a2f1a', light: '#ffffff', ears: 'drop', earColor: '#8a4521', muzzle: 'long', tail: 'plume', size: 1.06, marks: ['blaze', 'mask', 'chest'], eyes: 'puppy', mouth: 'pant' },
    shihtzu: { name: 'Shih Tzu', fur: '#f4e6d2', dark: '#b07c4c', light: '#fffaf3', ears: 'hair', earColor: '#b07c4c', muzzle: 'short', tail: 'plume', marks: ['topknot'], eyes: 'sparkle', mouth: 'small' },
  };

  // ---------------------------------------------------------------- roster
  // Commons and rares are distinct breeds. Epics and legendaries are dressed-up versions of those breeds,
  // but each gets its own coat, eyes, mouth and head tilt so it never reads as the common in a hat.
  const P = (id, name, breed, rarity, power, extra) => ({ id, name, breed, rarity, power, look: Object.assign({}, BREEDS[breed], extra), breedName: BREEDS[breed].name });
  const ROSTER = [
    // The game's face: sparkly eyes and a red bandana that's always his.
    P('mochi', 'Mochi', 'shiba', 'common', 'fetch', { eyes: 'sparkle', acc: 'bandana', bandana: '#e8473c' }),
    P('biscuit', 'Biscuit', 'corgi', 'common', 'goodsit'),
    P('pudding', 'Pudding', 'beagle', 'common', 'scratch'),
    P('noodle', 'Noodle', 'dachshund', 'common', 'stick'),
    P('peanut', 'Peanut', 'pug', 'common', 'nap'),
    P('waffles', 'Waffles', 'lab', 'common', 'spin'),
    P('pickles', 'Pickles', 'chihuahua', 'common', 'nibble'),
    P('toffee', 'Toffee', 'pomeranian', 'common', 'pampered'),
    P('bean', 'Bean', 'frenchie', 'common', 'shakeoff'),
    P('muffin', 'Muffin', 'golden', 'common', 'treattoss'),
    P('pretzel', 'Pretzel', 'jackrussell', 'common', 'rollover', { tilt: 6 }),
    P('nacho', 'Nacho', 'shepherd', 'common', 'swipe'),

    P('sprout', 'Sprout', 'dalmatian', 'rare', 'spotted', { acc: 'bandana' }),
    P('clover', 'Clover', 'husky', 'rare', 'howl', { acc: 'bandana' }),
    P('marshmallow', 'Marshmallow', 'samoyed', 'rare', 'dig', { acc: 'bandana' }),
    P('domino', 'Domino', 'collie', 'rare', 'pounce', { acc: 'bandana' }),
    P('cocoa', 'Cocoa', 'poodle', 'rare', 'zigzag', { acc: 'bandana' }),
    P('ziggy', 'Ziggy', 'bernese', 'rare', 'tailwag', { acc: 'bandana' }),
    P('scoop', 'Scoop', 'shihtzu', 'rare', 'sniff', { acc: 'bandana' }),
    P('dumpling', 'Dumpling', 'akita', 'rare', 'rolypoly', { acc: 'bandana', bandana: '#e23a55', bandana2: '#ffd23f', scrunchies: '#f7a8c4', tilt: -4 }),

    // Black pug (Peanut is fawn), tongue out, head cocked.
    P('disco', 'Disco', 'pug', 'epic', 'zoomies', { acc: 'shades', fur: '#4a4352', dark: '#1f1b25', light: '#6d6578', mouth: 'pant', tilt: -7 }),
    // Deep sable corgi with bushy brows and a smirk (Biscuit is bright red, wide-eyed and panting).
    P('captain', 'Captain Bark', 'corgi', 'epic', 'cannonball', { acc: 'captain', fur: '#b3592a', light: '#fff4e6', eyes: 'wink', mouth: 'smug', brows: true, tilt: 6 }),
    // Chocolate pom with lashes (Toffee is orange; the white pups are Marshmallow and Scoop).
    P('duchess', 'Duchess', 'pomeranian', 'epic', 'doover', { acc: 'tiara', fur: '#8f5638', light: '#e2b38f', eyes: 'lashes', mouth: 'small', tilt: 8 }),
    // Black-and-tan shiba, sleepy wise eyes and a long white beard (Mochi is the red one with sparkles).
    P('merlin', 'Merlin', 'shiba', 'epic', 'clairvoyance', { acc: 'wizard', fur: '#3d3540', light: '#f1dcbc', eyes: 'sleepy', mouth: 'smug', beard: true, tilt: -5 }),
    // Red husky with brown eyes closed in a grin, bopping (Clover is the grey one with blue eyes).
    P('dj', 'DJ Woofles', 'husky', 'epic', 'dropthebeat', { acc: 'headphones', fur: '#b35e33', eyes: 'happy', mouth: 'grin', tilt: 9 }),
    // Boomer: the class clown in a sideways cap. Bass Drop (the middle 4x4) came off DJ Woofles in Dec 2026.
    P('boomer', 'Boomer', 'frenchie', 'epic', 'bassdrop', { acc: 'cap', fur: '#d9a46a', dark: '#8a5a33', light: '#f6e3c8', eyes: 'happy', mouth: 'grin', tilt: -8 }),
    // Bijou: the groomer's pride, fresh from the salon. Trim clears the outer edge.
    P('bijou', 'Bijou', 'poodle', 'epic', 'trim', { acc: 'bow', fur: '#f4f0f6', light: '#ffffff', eyes: 'lashes', mouth: 'smug', tilt: 7 }),

    // A lion-maned sun dog (Muffin is the plain golden).
    P('sunny', 'Sunny', 'golden', 'legendary', 'guardian', { acc: 'crown', fur: '#f6ad2a', light: '#ffe6a0', mane: true, eyes: 'sparkle', mouth: 'grin', aura: true, tilt: -4 }),
    // Midnight-indigo samoyed full of stars (Marshmallow is the white one).
    P('cosmo', 'Cosmo', 'samoyed', 'legendary', 'bigbang', { acc: 'halo', fur: '#5a55c4', light: '#c7c2ff', aura: true, stars: true, eyes: 'sparkle', mouth: 'small', tilt: 5 }),
    // Skippy: a Jack Russell who never stops bouncing. Hopscotch clears every other square.
    P('skippy', 'Skippy', 'jackrussell', 'legendary', 'hopscotch', { acc: 'propeller', dark: '#3b3036', aura: true, eyes: 'sparkle', mouth: 'pant', tilt: 9 }),

    // Limited pups: only from an event (event.js), never from the Pup-a-Matic. `limited` names the event.
    // Flurry: a Saint Bernard in a knit hat and scarf, the winter 2026 event pup.
    P('flurry', 'Flurry', 'stbernard', 'legendary', 'avalanche', { acc: 'beanie', scarf: '#3f8fe0', aura: true, eyes: 'sparkle', mouth: 'pant', tilt: -6, limited: 'winter2026' }),
    // Cupid: a Border Collie in heart boppers, the Valentine 2027 event pup. Herding dog, so Herd.
    P('cupid', 'Cupid', 'collie', 'legendary', 'herd', { acc: 'boppers', scarf: '#ff5f8f', aura: true, eyes: 'sparkle', mouth: 'grin', tilt: 6, limited: 'love2027' }),
  ];
  ROSTER.forEach((p) => { p.breed = p.breedName; delete p.breedName; if (p.look.limited) p.limited = p.look.limited; });
  const BY_ID = Object.fromEntries(ROSTER.map((p) => [p.id, p]));

  const STARTER_ID = 'mochi';

  // Copies raise a pup's level, and each level is one more power charge per run.
  // Copies per level scale with rarity: commons turn up often so need more, legendaries need fewer.
  // Max level 5 takes 1 + 4 x copies: 21 common, 17 rare, 13 epic, 9 legendary.
  const MAX_LEVEL = 5;
  const COPIES_PER_LEVEL = { common: 5, rare: 4, epic: 3, legendary: 2 };

  function chargesFor(pup, level) {
    return Math.max(1, Math.min(level || 1, MAX_LEVEL));
  }
  function copiesToNext(level, rarity) {
    return level >= MAX_LEVEL ? 0 : COPIES_PER_LEVEL[rarity || 'common'];
  }

  // ---------------------------------------------------------------- drawing helpers
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
  }
  function isLight(hex) {
    const n = parseInt(hex.slice(1), 16);
    return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) > 200;
  }
  const MIRROR = 'transform="translate(120 0) scale(-1 1)"';
  const both = (left) => left + `<g ${MIRROR}>${left}</g>`;

  // Ears that stand up sit behind the head; hanging ears are drawn over its sides.
  const UP_EARS = { scrunch: 1, doge: 1, prick: 1, big: 1, huge: 1, bat: 1, tiny: 1, tipped: 1 };

  function earsSvg(l, L, inner) {
    const c = l.earColor || l.fur;
    const pink = '#f6b6c4';
    switch (l.ears) {
      case 'prick': return both(`<path d="M27 42 C22 31 22 17 27 9 C30 5 35 5 39 9 C46 15 52 21 55 28 Z" fill="${c}" ${L}/><path d="M31 33 C28 26 28 18 31 13 C33 11 36 12 39 15 C43 19 46 23 47 26 L43 25 L44 29 L40 28 L39 32 L35 30 Z" fill="${inner}"/>`);
      case 'doge': return both(`<path d="M25 47 C19 33 19 15 25 6 C29 2 35 3 39 8 C46 15 53 23 56 31 Z" fill="${c}" ${L}/><path d="M29 37 C26 29 26 18 29 12 C32 10 35 11 38 15 C42 20 45 25 46 29 Z" fill="${inner}"/>`);
      case 'big': return both(`<path d="M30 38 C19 26 16 10 21 0 C34 4 46 15 51 26 Z" fill="${c}" ${L}/><path d="M32 30 C25 22 23 12 25 7 C33 10 40 17 44 25 Z" fill="${pink}"/>`);
      case 'huge': return both(`<path d="M32 40 C16 36 4 20 6 7 C21 8 40 17 50 29 Z" fill="${c}" ${L}/><path d="M33 33 C21 29 13 20 12 13 C23 14 36 20 43 28 Z" fill="${pink}"/>`);
      case 'bat': return both(`<path d="M34 32 C23 25 21 6 31 3 C42 0 51 12 51 25 Z" fill="${c}" ${L}/><path d="M36 26 C29 21 28 10 33 8 C40 7 46 15 46 23 Z" fill="${pink}"/>`);
      case 'tiny': return both(`<path d="M36 26 C34 19 35 12 38 8 C44 11 49 16 51 22 Z" fill="${c}" ${L}/><path d="M39 22 C38 18 38 15 40 12 C43 14 46 17 47 20 Z" fill="${pink}"/>`);
      // Dumpling's ears: a soft rounded tip gathered into a narrow waist by a scrunchie, the back of the band behind the ear.
      case 'scrunch': return both(`<g transform="${EAR_SCRUNCH}">${L ? scrunchRing(l, false) : ''}<path d="M-10 15 C-8 9 -7 5 -6.5 0 C-8 -3 -9 -6 -8.5 -9 C-7 -12 -3 -15.5 -0.5 -17.5 C1 -18.2 2 -17.8 2.6 -16.8 C5.5 -13 8.5 -9 8.8 -6 C8.8 -3 7.5 -1 6.5 0 C7 5 8.5 9 10 15 Z" fill="${c}" ${L}/><path d="M-2 -4.5 C-4.5 -6 -5.5 -8 -5 -9.5 C-3.5 -11.5 -1.5 -13 0 -13.8 C2 -11 4.2 -8.5 4.5 -6 C2.5 -4.6 0.3 -4.3 -2 -4.5 Z" fill="${inner}"/></g>`);
      case 'tipped': return both(`<path d="M32 34 C30 24 32 15 36 10 C44 12 51 19 53 26 Z" fill="${c}" ${L}/><path d="M36 10 C40 12 45 14 47 18 C42 20 38 17 36 10 Z" fill="${l.light}"/>`);
      case 'flop': return both(`<path d="M39 21 C25 19 16 37 17 57 C18 72 32 76 35 63 C38 51 40 37 43 25 Z" fill="${c}" ${L}/>`);
      case 'drop': return both(`<path d="M37 21 C26 21 21 33 22 46 C23 56 33 58 38 49 C42 41 43 31 41 24 Z" fill="${c}" ${L}/>`);
      case 'fold': return both(`<path d="M28 30 C26 20 34 15 43 20 L47 29 C40 34 33 35 28 30 Z" fill="${l.dark || c}" ${L}/>`);
      case 'poodle': return both(`<circle cx="27" cy="42" r="9" fill="${c}" ${L}/><circle cx="25" cy="54" r="8.5" fill="${c}" ${L}/><circle cx="29" cy="64" r="7" fill="${c}" ${L}/><circle cx="27" cy="42" r="8" fill="${c}"/><circle cx="25" cy="54" r="7.5" fill="${c}"/><circle cx="29" cy="64" r="6" fill="${c}"/>`);
      case 'hair': return both(`<path d="M37 23 C23 25 17 45 19 65 C21 75 31 76 34 67 C36 53 40 38 43 28 Z" fill="${c}" ${L}/><path d="M27 44 C26 52 26 60 28 66 M33 36 C31 46 31 56 32 64" stroke="${shade(c, -0.2)}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`);
      default: return '';
    }
  }

  function maneSvg(l, L) {
    if (!l.mane) return '';
    const pts = [];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      pts.push([60 + Math.cos(a) * 33, 46 + Math.sin(a) * 28]);
    }
    return pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${l.fur}" ${L}/>`).join('') +
      pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8" fill="${l.fur}"/>`).join('');
  }

  const HEAD = 'M60 17 C81 17 92 29 92 45 C92 61 80 71 60 71 C40 71 28 61 28 45 C28 29 39 17 60 17 Z';
  // A shiba's wedge-shaped face: narrower forehead, cheeks that flare into fluffy tufts.
  const FOX_HEAD = 'M60 17 C79 17 89 27 90 40 C91 46 94 51 97 55 C93 56 92 58 93 61 C87 68 76 72 60 72 C44 72 33 68 27 61 C28 58 27 56 23 55 C26 51 29 46 30 40 C31 27 41 17 60 17 Z';
  const headPath = (l) => (l.head === 'fox' ? FOX_HEAD : HEAD);

  // Head markings, drawn without outlines on top of the head shape.
  function headMarks(l) {
    const m = l.marks || [];
    // Every pup gets a soft darker crown, so heads read round like Mochi's instead of flat. Lighter on pale fur.
    let s = m.includes('doge') ? '' : `<path d="M42 22 C51 17 69 17 78 22 C73 31 66 35 60 35 C54 35 47 31 42 22 Z" fill="${shade(l.fur, isLight(l.fur) ? -0.07 : l.fur < '#5' ? 0.12 : -0.13)}" opacity=".5"/>`;
    if (m.includes('huskymask')) s += `<path d="M60 31 C51 35 45 40 33 46 C31 61 44 70 60 70 C76 70 89 61 87 46 C75 40 69 35 60 31 Z" fill="${l.light}"/><ellipse cx="46" cy="34" rx="4" ry="2.4" fill="${l.light}"/><ellipse cx="74" cy="34" rx="4" ry="2.4" fill="${l.light}"/>`;
    // Doge: darker crown, cream cheeks and muzzle rising toward the eyes, raised cream brow dots.
    if (m.includes('doge')) s += `<path d="M42 22 C51 17 69 17 78 22 C73 31 66 35 60 35 C54 35 47 31 42 22 Z" fill="${shade(l.fur, -0.14)}" opacity=".55"/>` +
      `<path d="M27 54 C32 47 40 46 47 50 C51 47 55 45.5 60 45.5 C65 45.5 69 47 73 50 C80 46 88 47 93 54 C92 63 80 72 60 72 C40 72 28 63 27 54 Z" fill="${l.light}"/>` +
      `<ellipse cx="44.5" cy="34" rx="3.8" ry="2.6" transform="rotate(-18 44.5 34)" fill="${l.light}"/><ellipse cx="75.5" cy="34" rx="3.8" ry="2.6" transform="rotate(18 75.5 34)" fill="${l.light}"/>`;
    if (m.includes('mask')) s += `<ellipse cx="44" cy="43" rx="9" ry="8" fill="${l.dark}" opacity=".55"/><ellipse cx="76" cy="43" rx="9" ry="8" fill="${l.dark}" opacity=".55"/>`;
    if (m.includes('blaze')) s += `<path d="M60 20 C56 28 54 38 52 50 L68 50 C66 38 64 28 60 20 Z" fill="${l.light}"/>`;
    if (m.includes('urajiro')) s += `<path d="M33 52 C37 46 49 46 60 50 C71 46 83 46 87 52 C88 62 77 70 60 70 C43 70 32 62 33 52 Z" fill="${l.light}"/>`;
    if (m.includes('brows')) s += `<ellipse cx="46" cy="34.5" rx="3.6" ry="2.3" fill="${l.light}"/><ellipse cx="74" cy="34.5" rx="3.6" ry="2.3" fill="${l.light}"/>`;
    if (m.includes('tricolor')) s += `<ellipse cx="46" cy="35" rx="3.4" ry="2.2" fill="${l.rust}"/><ellipse cx="74" cy="35" rx="3.4" ry="2.2" fill="${l.rust}"/><ellipse cx="42" cy="58" rx="7" ry="6" fill="${l.rust}"/><ellipse cx="78" cy="58" rx="7" ry="6" fill="${l.rust}"/>`;
    if (m.includes('patch')) s += `<path d="M31 46 C30 34 38 27 47 28 C55 29 58 36 56 44 C54 52 46 55 39 54 C34 53 31 50 31 46 Z" fill="${l.dark}"/>`;
    if (m.includes('spots')) s += `<circle cx="38" cy="34" r="3.2" fill="${l.dark}"/><circle cx="70" cy="25" r="2.6" fill="${l.dark}"/><circle cx="84" cy="50" r="2.4" fill="${l.dark}"/><circle cx="52" cy="24" r="1.8" fill="${l.dark}"/>`;
    if (m.includes('wrinkles')) s += `<path d="M50 30 q10 -5 20 0 M52 35 q8 -3 16 0" stroke="${shade(l.fur, -0.3)}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
    if (m.includes('curls') || l.ears === 'poodle') s += '';
    return s;
  }

  // Where Dumpling's ear is pinched: above the head line, leaning out.
  const EAR_SCRUNCH = 'translate(35 23) rotate(-26)';
  // Half of a puffy hair tie around the ear's waist: the back half goes behind the ear, the front half over it.
  function scrunchRing(l, front) {
    const c = l.scrunchies || '#f7a8c4', edge = shade(c, -0.35);
    let out = front ? '' : `<ellipse rx="9" ry="2.8" fill="${shade(c, -0.2)}"/>`;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      if ((Math.sin(a) >= 0) !== front) continue;
      out += `<circle cx="${(Math.cos(a) * 9).toFixed(1)}" cy="${(Math.sin(a) * 3).toFixed(1)}" r="3.1" fill="${c}" stroke="${edge}" stroke-width="1.1"/>`;
    }
    if (front) out += `<path d="M-7 2.8 Q0 5.2 7 2.8" stroke="${shade(c, 0.45)}" stroke-width="1.2" fill="none" stroke-linecap="round"/>`;
    return out;
  }
  function scrunchieSvg(l) {
    if (l.ears !== 'scrunch') return '';
    return both(`<g transform="${EAR_SCRUNCH}">${scrunchRing(l, true)}</g>`);
  }

  function topknotSvg(l, L) {
    if (l.ears === 'poodle') {
      return `<circle cx="48" cy="20" r="8" fill="${l.fur}" ${L}/><circle cx="60" cy="15" r="9" fill="${l.fur}" ${L}/><circle cx="72" cy="20" r="8" fill="${l.fur}" ${L}/>` +
        `<circle cx="48" cy="20" r="7" fill="${l.fur}"/><circle cx="60" cy="15" r="8" fill="${l.fur}"/><circle cx="72" cy="20" r="7" fill="${l.fur}"/>`;
    }
    if ((l.marks || []).includes('topknot')) {
      return `<path d="M54 22 C52 12 58 8 60 8 C62 8 68 12 66 22 Z" fill="${l.fur}" ${L}/>` +
        `<g transform="translate(60 11)"><path d="M0 0 L-9 -5 L-9 5 Z M0 0 L9 -5 L9 5 Z" fill="#ff6f9a" stroke="#c23d68" stroke-width="1.2" stroke-linejoin="round"/><circle r="2.6" fill="#ff4f8b"/></g>`;
    }
    return '';
  }

  // Eye styles give each pup its own personality.
  function eyesSvg(l, ink) {
    if (l.acc === 'shades') return '';
    const style = l.eyes || 'dot';
    const pair = (fn) => fn(45, 1) + fn(75, -1);
    const shine = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/>`;
    const lid = (x) => `<path d="M${x - 6} 42.5 Q${x} 38 ${x + 6} 42.5" stroke="${ink}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    switch (style) {
      // The side-eye: whites showing, pupils glancing to one side under a heavy, half-closed lid.
      case 'side': return pair((x) => `<path d="M${x - 6} 44.5 Q${x} 38.8 ${x + 6} 44.5 Q${x} 49 ${x - 6} 44.5 Z" fill="#fffaf2" stroke="${ink}" stroke-width="1.3"/>` +
        `<circle cx="${x - 2.3}" cy="44.8" r="3.3" fill="${ink}"/>${shine(x - 1.2, 43.6, 1.1)}` +
        `<path d="M${x - 6.6} 43.2 Q${x} 38.6 ${x + 6.6} 43.2 Q${x} 41 ${x - 6.6} 43.2 Z" fill="${l.fur}" stroke="${ink}" stroke-width="1.9" stroke-linejoin="round"/>`);
      case 'happy': return pair((x) => `<path d="M${x - 5} 45.5 Q${x} 38.5 ${x + 5} 45.5" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`);
      case 'wink': return `<ellipse cx="45" cy="44" rx="3.6" ry="4.3" fill="${ink}"/>${shine(46.4, 42.3, 1.3)}` +
        `<path d="M70 44.5 Q75 40 80 44.5" stroke="${ink}" stroke-width="2.8" fill="none" stroke-linecap="round"/>`;
      case 'almond': return pair((x, d) => `<ellipse cx="${x}" cy="44" rx="4.4" ry="3.3" transform="rotate(${-14 * d} ${x} 44)" fill="${ink}"/>${shine(x + 1.4, 42.8, 1.2)}`);
      case 'puppy': return pair((x) => `<ellipse cx="${x}" cy="44" rx="4.6" ry="5.2" fill="${ink}"/>${shine(x + 1.6, 41.8, 1.8)}${shine(x - 1.6, 46.2, 0.9)}`);
      case 'sparkle': return pair((x) => `<ellipse cx="${x}" cy="44" rx="5" ry="5.6" fill="${ink}"/><ellipse cx="${x}" cy="45.5" rx="3.4" ry="3" fill="#5a3f6e" opacity=".55"/>${shine(x + 1.7, 41.6, 2)}${shine(x - 1.8, 46.6, 1)}${shine(x + 2.2, 46, 0.6)}`);
      case 'lashes': return pair((x, d) => `<ellipse cx="${x}" cy="44" rx="4.6" ry="5.2" fill="${ink}"/>${shine(x + 1.6, 41.8, 1.8)}${shine(x - 1.6, 46.2, 0.8)}` +
        `<path d="M${x - 4.5 * d} 40.5 l${-3 * d} -2.4 M${x - 3 * d} 39.2 l${-1.8 * d} -3" stroke="${ink}" stroke-width="1.5" stroke-linecap="round"/>`);
      case 'sleepy': return pair((x) => `<path d="M${x - 4.5} 43.5 Q${x} 49 ${x + 4.5} 43.5 Z" fill="${ink}"/><path d="M${x - 5} 43.5 H${x + 5}" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"/>${shine(x + 1.4, 45.2, 0.9)}`);
      case 'bug': return pair((x) => `<circle cx="${x}" cy="44" r="5.6" fill="#ffffff" stroke="${ink}" stroke-width="1.2"/><circle cx="${x}" cy="44.6" r="4.3" fill="${ink}"/>${shine(x + 1.5, 42.6, 1.5)}`);
      case 'husky': return pair((x) => `<ellipse cx="${x}" cy="44" rx="4.3" ry="4.7" fill="${l.eye}" stroke="${ink}" stroke-width="1.6"/><circle cx="${x}" cy="44.4" r="2" fill="${ink}"/>${shine(x + 1.4, 42.6, 1.2)}`);
      default: return pair((x) => `<ellipse cx="${x}" cy="44" rx="3.6" ry="4.3" fill="${ink}"/>${shine(x + 1.4, 42.3, 1.3)}`);
    }
  }

  // Dog mouths: an open pant with a tongue, a wide grin, a small smile, or a pug's mouth.
  function mouthSvg(l, ink, my) {
    const style = l.mouth || 'grin';
    const pink = '#ff7f9e', pinkLine = shade(pink, -0.35);
    const philtrum = `<path d="M60 ${my - 1.5} v3" stroke="${ink}" stroke-width="2" stroke-linecap="round"/>`;
    switch (style) {
      case 'pant':
        return philtrum + `<path d="M50 ${my + 1.5} Q60 ${my + 4} 70 ${my + 1.5} Q68 ${my + 11} 60 ${my + 11} Q52 ${my + 11} 50 ${my + 1.5} Z" fill="#5a2333" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>` +
          `<path d="M54.5 ${my + 6} C54.5 ${my + 16} 65.5 ${my + 16} 65.5 ${my + 6} Q60 ${my + 4} 54.5 ${my + 6} Z" fill="${pink}" stroke="${pinkLine}" stroke-width="1.2"/>` +
          `<path d="M60 ${my + 6.5} v5" stroke="${pinkLine}" stroke-width="1.1" stroke-linecap="round"/>`;
      case 'smug': // closed, a little lopsided: the knowing smile
        return philtrum + `<path d="M51 ${my + 1.5} Q55.5 ${my + 5.5} 60 ${my + 1.5} Q65 ${my + 6.5} 70.5 ${my - 0.5}" stroke="${ink}" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
      case 'small':
        return philtrum + `<path d="M55 ${my + 2} Q60 ${my + 6} 65 ${my + 2}" stroke="${ink}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      case 'pug': {
        const c = shade(l.dark || '#555555', 0.5);
        return `<path d="M60 ${my - 1.5} v2.5 M51 ${my + 3} Q60 ${my + 6} 69 ${my + 3}" stroke="${c}" stroke-width="2" fill="none" stroke-linecap="round"/>` +
          `<path d="M57 ${my + 4.6} q3 6 6 0 z" fill="${pink}" stroke="${pinkLine}" stroke-width="1"/>`;
      }
      default: // grin: a wide smile with little jowl hooks at the corners
        return philtrum + `<path d="M51 ${my + 1.5} Q60 ${my + 9} 69 ${my + 1.5}" stroke="${ink}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
          `<path d="M51 ${my + 1.5} q-1.2 -0.2 -1.8 -1.6 M69 ${my + 1.5} q1.2 -0.2 1.8 -1.6" stroke="${ink}" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
    }
  }

  function faceSvg(l, ink) {
    let muzzle, noseY, nose;
    if (l.muzzle === 'flat') {
      const mask = l.dark || shade(l.fur, -0.4);
      muzzle = `<path d="M43 56 C43 47 77 47 77 56 C77 66 70 70 60 70 C50 70 43 66 43 56 Z" fill="${mask}"/>` +
        `<ellipse cx="45" cy="45" rx="7.5" ry="6.5" fill="${mask}" opacity=".45"/><ellipse cx="75" cy="45" rx="7.5" ry="6.5" fill="${mask}" opacity=".45"/>`;
      noseY = 52; nose = `<ellipse cx="60" cy="${noseY}" rx="6.4" ry="4.2" fill="#15101a"/>`;
    } else if (l.muzzle === 'short') {
      muzzle = `<ellipse cx="60" cy="58" rx="12.5" ry="9.5" fill="${l.light}"/>`;
      noseY = 53; nose = `<ellipse cx="60" cy="${noseY}" rx="5" ry="3.6" fill="#1d1622"/>`;
    } else {
      // Long snout: wide, sits low, carries a big nose. The nose and open mouth are what read as "dog".
      const edge = isLight(l.fur) ? `stroke="${shade(l.light, -0.12)}" stroke-width="1.4"` : '';
      muzzle = `<path d="M44 57 C44 47 76 47 76 57 C76 66 69 71 60 71 C51 71 44 66 44 57 Z" fill="${l.muzzleColor || l.light}" ${edge}/>`;
      noseY = 52;
      nose = `<path d="M52.5 ${noseY - 2} C52.5 ${noseY - 5.5} 67.5 ${noseY - 5.5} 67.5 ${noseY - 2} C67.5 ${noseY + 2.5} 62.5 ${noseY + 4.5} 60 ${noseY + 4.5} C57.5 ${noseY + 4.5} 52.5 ${noseY + 2.5} 52.5 ${noseY - 2} Z" fill="#1d1622"/>`;
    }
    const shine = `<ellipse cx="57.6" cy="${noseY - 1.8}" rx="2.2" ry="1.2" fill="#fff" opacity=".55"/>`;
    const blush = `<ellipse cx="35" cy="53" rx="4.4" ry="2.6" fill="#ff8fab" opacity=".45"/><ellipse cx="85" cy="53" rx="4.4" ry="2.6" fill="#ff8fab" opacity=".45"/>`;
    const brows = l.brows ? `<path d="M41 37.5 q4 -2.6 8 -0.6 M71 36.9 q4 -2 8 0.6" stroke="${isLight(l.fur) ? '#6a6582' : shade(l.fur, 0.55)}" stroke-width="2" fill="none" stroke-linecap="round"/>` : '';
    const beard = l.beard ? `<path d="M45 62 C44 72 50 80 54 86 C55 82 57 83 58 89 C59 85 61 85 62 89 C63 83 65 82 66 86 C70 80 76 72 75 62 Z" fill="#f6f3fb" stroke="#a9a3bd" stroke-width="1.5" stroke-linejoin="round"/><path d="M54 74 q1 5 0 8 M60 76 v8 M66 74 q-1 5 0 8" stroke="#cfc9de" stroke-width="1.3" fill="none" stroke-linecap="round"/>` : '';
    return beard + muzzle + eyesSvg(l, ink) + brows + blush + mouthSvg(l, ink, noseY + 5) + nose + shine;
  }

  function accSvg(l, rarityColor) {
    switch (l.acc) {
      case 'shades': return `<g><rect x="33" y="38" width="22" height="13" rx="5" fill="#1d1a2b"/><rect x="65" y="38" width="22" height="13" rx="5" fill="#1d1a2b"/><path d="M55 42 h10" stroke="#1d1a2b" stroke-width="3"/><path d="M33 41 L28 38 M87 41 L92 38" stroke="#1d1a2b" stroke-width="2.4" stroke-linecap="round"/><rect x="36" y="40.5" width="7" height="3" rx="1.5" fill="#ff8fd1" opacity=".85"/><rect x="68" y="40.5" width="7" height="3" rx="1.5" fill="#62bdff" opacity=".85"/></g>`;
      case 'captain': return `<g stroke="#1d1a2b" stroke-width="1.6" stroke-linejoin="round"><path d="M36 26 C38 8 82 8 84 26 Z" fill="#ffffff"/><path d="M32 24 h56 v6 q-28 6 -56 0 Z" fill="#24345f"/><path d="M40 30 q20 8 40 0 v3 q-20 8 -40 0 Z" fill="#1d1a2b"/></g><circle cx="60" cy="18" r="4.2" fill="#ffd04a" stroke="#c99a12" stroke-width="1.2"/>`;
      case 'tiara': return `<g stroke="#c99a12" stroke-width="1.4" stroke-linejoin="round"><path d="M40 26 L44 12 L51 21 L60 6 L69 21 L76 12 L80 26 Z" fill="#ffd04a"/></g><circle cx="60" cy="16" r="2.8" fill="#ff7aa8"/><circle cx="46" cy="18" r="1.8" fill="#62bdff"/><circle cx="74" cy="18" r="1.8" fill="#62bdff"/>`;
      case 'wizard': return `<g stroke="#241a66" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">` +
        `<path d="M41 25 C44 16 49 8 57 3 C63 -1 71 -2 77 2 C80 4 80 7 77 8 C72 6 68 8 68 12 C68 17 74 21 79 25 Z" fill="#5b4bd6"/>` +
        `<path d="M55 6 C58 3 63 1 67 2" stroke="#8576f0" stroke-width="2" fill="none"/>` +
        `<path d="M31 25 C31 20 89 20 89 25 C89 31 31 31 31 25 Z" fill="#4637b8"/>` +
        `<path d="M43 21 C50 17.5 70 17.5 77 21 L77.5 24.5 C70 21.5 50 21.5 42.5 24.5 Z" fill="#ffd04a" stroke-width="1.4"/></g>` +
        `<circle cx="78" cy="7" r="3.4" fill="#ffd04a" stroke="#c99a12" stroke-width="1.2"/>` +
        `<path d="M57 11 l1.3 2.7 3 .4-2.2 2 .5 3-2.6-1.5-2.6 1.5.5-3-2.2-2 3-.4z" fill="#ffe680"/><circle cx="66" cy="15" r="1.3" fill="#ffe680"/><circle cx="51" cy="13" r="1" fill="#ffe680"/>`;
      case 'headphones': return `<g stroke="#8a2140" stroke-width="1.4"><path d="M27 48 C25 10 95 10 93 48" stroke="#ff5f7e" stroke-width="6" fill="none"/><rect x="19" y="40" width="13" height="20" rx="6" fill="#ff5f7e"/><rect x="88" y="40" width="13" height="20" rx="6" fill="#ff5f7e"/></g>`;
      case 'crown': return `<g stroke="#c58a0a" stroke-width="1.6" stroke-linejoin="round"><path d="M40 26 L42 8 L51 18 L60 3 L69 18 L78 8 L80 26 Z" fill="#ffd04a"/><path d="M40 26 h40 v5 h-40 Z" fill="#f2b42a"/></g><circle cx="60" cy="16" r="3" fill="#ff5f7e"/><circle cx="48" cy="21" r="1.8" fill="#62bdff"/><circle cx="72" cy="21" r="1.8" fill="#62bdff"/>`;
      case 'beanie': return `<g stroke="#8a1f2e" stroke-width="1.6" stroke-linejoin="round"><path d="M35 27 C35 9 85 9 85 27 Z" fill="#e8473c"/>` +
        `<path d="M32 24 C46 19 74 19 88 24 L88 31 C74 26 46 26 32 31 Z" fill="#fbf4ea"/></g>` +
        `<path d="M46 14 C49 18 50 21 50 24 M60 11 V22 M74 14 C71 18 70 21 70 24" stroke="#b8303a" stroke-width="1.6" fill="none" stroke-linecap="round"/>` +
        `<path d="M38 26.5 v3 M44 25 v3 M50 24 v3 M56 23.5 v3 M62 23.5 v3 M68 24 v3 M74 25 v3 M80 26 v3" stroke="#d8cdbd" stroke-width="1.4" stroke-linecap="round"/>` +
        `<circle cx="60" cy="10" r="5.8" fill="#ffffff" stroke="#c9bfae" stroke-width="1.4"/><circle cx="58.2" cy="8.2" r="1.8" fill="#fff" opacity=".9"/>`;
      case 'cap': return `<g stroke="#1b3a6b" stroke-width="1.6" stroke-linejoin="round"><path d="M80 25 C89 21 99 22 105 27 C98 30 89 30 80 29 Z" fill="#2f6fd0"/>` +
        `<path d="M36 28 C36 8 84 8 84 28 Z" fill="#3f8fe0"/><path d="M60 9 C56 14 55 22 56 27 M60 9 C64 14 65 22 64 27" fill="none" stroke="#2f6fd0"/></g>` +
        `<path d="M37 25 C50 21 70 21 83 25" stroke="#ffd04a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="60" cy="9" r="2.6" fill="#ffd04a" stroke="#c99a12" stroke-width="1"/>`;
      case 'bow': return `<g stroke="#c23d6e" stroke-width="1.6" stroke-linejoin="round"><path d="M72 19 C63 5 53 12 56 21 C59 29 68 25 72 19 Z" fill="#ff7aa8"/>` +
        `<path d="M72 19 C81 5 91 12 88 21 C85 29 76 25 72 19 Z" fill="#ff7aa8"/><circle cx="72" cy="19" r="4.4" fill="#ff5f95"/></g>` +
        `<path d="M60 14 C62 17 64 19 67 20 M84 14 C82 17 80 19 77 20" stroke="#ffc2d8" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
      case 'propeller': return `<g stroke="#3a2a6e" stroke-width="1.6" stroke-linejoin="round"><path d="M37 28 C37 9 83 9 83 28 Z" fill="#ffd04a"/>` +
        `<path d="M37 28 C37 15 46 11 53 10 L56 28 Z" fill="#ff5f7e"/><path d="M83 28 C83 15 74 11 67 10 L64 28 Z" fill="#62bdff"/>` +
        `<path d="M60 10 V3" stroke-width="2.4"/><path d="M60 3 C54 -1 45 0 44 3 C45 6 54 6 60 3 Z" fill="#7ee0a0"/><path d="M60 3 C66 -1 75 0 76 3 C75 6 66 6 60 3 Z" fill="#c38cff"/></g>` +
        `<circle cx="60" cy="3" r="2.2" fill="#ffffff" stroke="#3a2a6e" stroke-width="1.2"/>`;
      case 'boppers': return `<path d="M36 30 C36 12 84 12 84 30" fill="none" stroke="#c23d6e" stroke-width="4" stroke-linecap="round"/>` +
        `<path d="M46 16 C44 10 42 6 40 3 M74 16 C76 10 78 6 80 3" fill="none" stroke="#3a2a3e" stroke-width="1.6" stroke-linecap="round"/>` +
        `<g stroke="#c23d6e" stroke-width="1.4" stroke-linejoin="round"><path d="M40 6 C37 0 30 2 32 8 C33 11 37 13 40 15 C43 13 47 11 48 8 C50 2 43 0 40 6 Z" fill="#ff5f8f"/>` +
        `<path d="M80 6 C77 0 70 2 72 8 C73 11 77 13 80 15 C83 13 87 11 88 8 C90 2 83 0 80 6 Z" fill="#ff5f8f"/></g>` +
        `<circle cx="36" cy="5" r="1.5" fill="#fff" opacity=".85"/><circle cx="76" cy="5" r="1.5" fill="#fff" opacity=".85"/>`;
      case 'halo': return `<ellipse cx="60" cy="8" rx="20" ry="5" fill="none" stroke="#ffe680" stroke-width="4"/>`;
      default: return '';
    }
  }

  function bandanaSvg(l, color) {
    if (l.scarf) {
      // A knit scarf: a band around the neck with stripes, one end hanging down the chest.
      const c = l.scarf, e = shade(c, -0.4), w = '#ffffff';
      return `<g stroke="${e}" stroke-width="1.6" stroke-linejoin="round"><path d="M66 70 L74 70 L76 92 L67 93 Z" fill="${c}"/>` +
        `<path d="M36 64 C46 72 74 72 84 64 L86 71 C74 80 46 80 34 71 Z" fill="${c}"/></g>` +
        `<path d="M44 70 v6 M52 72 v6 M60 73 v6 M68 72 v6 M76 70 v6" stroke="${w}" stroke-width="2" opacity=".75" stroke-linecap="round"/>` +
        `<path d="M67 84 L76 83.5" stroke="${w}" stroke-width="2.2" opacity=".75"/><path d="M68 93 v3 M71 93 v3 M74 92.5 v3" stroke="${e}" stroke-width="1.4" stroke-linecap="round"/>`;
    }
    if (l.acc !== 'bandana') return '';
    color = l.bandana || color;
    if (l.bandana2) {
      const y = l.bandana2;
      return `<path d="M40 66 L80 66 L60 86 Z" fill="${color}" stroke="${shade(color, -0.35)}" stroke-width="1.6" stroke-linejoin="round"/>` +
        `<path d="M44 70 L76 70 L60 86 Z" fill="none" stroke="${y}" stroke-width="2.4" stroke-linejoin="round" opacity=".95"/>` +
        `<circle cx="60" cy="76" r="2" fill="${y}"/><path d="M40 66 Q37 62 34 64 Q36 68 40 67 Z M80 66 Q83 62 86 64 Q84 68 80 67 Z" fill="${y}" stroke="${shade(y, -0.4)}" stroke-width="1.2" stroke-linejoin="round"/>`;
    }
    return `<path d="M40 66 L80 66 L60 86 Z" fill="${color}" stroke="${shade(color, -0.35)}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<circle cx="52" cy="72" r="1.4" fill="#fff" opacity=".8"/><circle cx="66" cy="74" r="1.4" fill="#fff" opacity=".8"/><circle cx="60" cy="80" r="1.4" fill="#fff" opacity=".8"/>`;
  }

  function tailSvg(l, line) {
    const fur = l.fur;
    const stroke = (d, w) => `<path d="${d}" fill="none" stroke="${line}" stroke-width="${w + 3.4}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fur}" stroke-width="${w}" stroke-linecap="round"/>`;
    switch (l.tail) {
      case 'curl': return stroke('M86 92 C104 92 108 72 97 70 C89 69 89 80 97 80', 7);
      case 'plume': return stroke('M86 96 C104 96 110 78 104 66', 11);
      case 'thin': return stroke('M86 100 C100 100 107 88 105 74', 4);
      case 'otter': return stroke('M86 100 C100 100 106 92 106 80', 8);
      case 'low': return stroke('M86 101 C98 104 107 100 110 92', 9);
      case 'wag': return stroke('M86 98 C98 96 104 84 103 72', 5) + `<circle cx="103" cy="71" r="4" fill="#ffffff" stroke="${line}" stroke-width="1.7"/>`;
      case 'pompom': return stroke('M86 98 C98 96 102 86 102 78', 4) + `<circle cx="102" cy="72" r="7.5" fill="${fur}" stroke="${line}" stroke-width="1.7"/>`;
      default: return `<circle cx="88" cy="99" r="4.5" fill="${fur}" stroke="${line}" stroke-width="1.7"/>`;
    }
  }

  function bodyMarks(l) {
    const m = l.marks || [];
    let s = '';
    if (m.includes('saddle')) s += `<path d="M33 88 C33 74 45 67 60 67 C75 67 87 74 87 88 C76 81 44 81 33 88 Z" fill="${l.dark}"/>`;
    if (m.includes('chest') || m.includes('urajiro') || l.marks == null || m.includes('huskymask')) s += `<path d="M47 104 C45 88 51 77 60 77 C69 77 75 88 73 104 Z" fill="${l.light}"/>`;
    if (m.includes('collar')) s += `<path d="M35 76 C44 82 76 82 85 76 C84 69 75 65 60 65 C45 65 36 69 35 76 Z" fill="${l.light}"/>`;
    if (m.includes('patch')) s += `<ellipse cx="74" cy="86" rx="9" ry="7" fill="${l.dark}"/>`;
    if (m.includes('tricolor')) s += `<ellipse cx="45" cy="104" rx="7" ry="3" fill="${l.rust}"/><ellipse cx="75" cy="104" rx="7" ry="3" fill="${l.rust}"/>`;
    if (m.includes('spots')) s += `<circle cx="42" cy="90" r="3.4" fill="${l.dark}"/><circle cx="80" cy="84" r="2.6" fill="${l.dark}"/><circle cx="74" cy="98" r="3.6" fill="${l.dark}"/><circle cx="38" cy="78" r="2" fill="${l.dark}"/>`;
    if (m.includes('curls')) s += `<path d="M40 84 q3 -4 6 0 M70 80 q3 -4 6 0 M44 96 q3 -4 6 0 M72 94 q3 -4 6 0" stroke="${shade(l.fur, 0.25)}" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    return s;
  }

  function sparkles(color) {
    const star = (x, y, s) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -6 C1 -1 1 -1 6 0 C1 1 1 1 0 6 C-1 1 -1 1 -6 0 C-1 -1 -1 -1 0 -6 Z" fill="${color}"/>`;
    return star(16, 26, 1) + star(104, 40, 0.8) + star(20, 86, 0.6) + star(100, 98, 0.7);
  }

  // ---------------------------------------------------------------- render
  // opts.style: 'bean' (default) | 'sticker'; opts.silhouette draws an unknown pup.
  function renderPup(pup, opts) {
    const o = opts || {};
    const style = o.style || (root.PB && root.PB.artStyle) || 'bean';
    // A pup's look can be dressed up: opts.wear previews an item; otherwise the game's lookFor hook
    // supplies what the player has put on it (see COSMETICS). Unknown pups always show their own look.
    const wear = o.wear !== undefined ? o.wear : (!o.silhouette && root.PB && root.PB.wearFor ? root.PB.wearFor(pup) : null);
    const l = wear ? Object.assign({}, pup.look, { acc: wear === 'none' ? null : wear }) : pup.look;
    const rc = RARITY[pup.rarity].color;
    const line = isLight(l.fur) ? '#6a6582' : shade(l.fur, -0.5);
    const ink = '#1d1622';
    const inner = l.light && l.light !== l.fur ? l.light : shade(l.fur, 0.45);
    const label = o.silhouette ? 'Unknown pup' : `${pup.name} the ${pup.breed}`;
    const silo = o.silhouette ? ' style="filter:brightness(0) opacity(.35)"' : '';
    const up = UP_EARS[l.ears];
    const aura = l.aura && !o.plain ? `<circle cx="60" cy="58" r="54" fill="${rc}" opacity=".22"/><circle cx="60" cy="58" r="40" fill="${rc}" opacity=".18"/>` : '';
    const twinkle = !o.plain && (l.stars || l.aura) ? sparkles(l.stars ? '#fff6c2' : rc) : '';

    if (style === 'sticker') {
      // Outlined layers go in one group, drawn twice: a fat white border, then the ink line.
      const silhouette = (up ? earsSvg(l, '', inner) : '') + maneSvg(l, '') + topknotSvg(l, '') + `<path d="${headPath(l)}" fill="${l.fur}"/>` + (up ? '' : earsSvg(l, '', inner));
      const id = `pbs-${pup.id}`;
      return `<svg viewBox="0 0 120 120" overflow="visible" role="img" aria-label="${label}"${silo}>
        <defs><g id="${id}">${silhouette}</g></defs>${aura}
        <g transform="translate(60 66) scale(1.3) translate(-60 -46) rotate(${l.tilt != null ? l.tilt : (pup.id.length % 3) - 1} 60 46)">
          <use href="#${id}" stroke="#000" stroke-opacity=".22" stroke-width="11" stroke-linejoin="round" transform="translate(1.5 3)"/>
          <use href="#${id}" stroke="#ffffff" stroke-width="10" stroke-linejoin="round"/>
          <use href="#${id}" stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"/>
          <path d="${headPath(l)}" fill="${l.fur}"/>${up ? '' : earsSvg(l, `stroke="${ink}" stroke-width="3.2" stroke-linejoin="round"`, inner)}
          ${headMarks(l)}${scrunchieSvg(l)}${faceSvg(l, ink)}${accSvg(l, rc)}
        </g>${twinkle}</svg>`;
    }

    const L = `stroke="${line}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
    const size = l.size || 1;
    const bodyT = l.body === 'long' ? `translate(60 106) scale(${1.16 * size} ${0.9 * size}) translate(-60 -106)` : `translate(60 106) scale(${size}) translate(-60 -106)`;
    const headT = `translate(0 ${(1 - size) * 30 + (l.body === 'long' ? 6 : 0)})${l.tilt ? ` rotate(${l.tilt} 60 66)` : ''}`;
    return `<svg viewBox="0 0 120 120" role="img" aria-label="${label}"${silo}>
      <defs><filter id="pb-wob" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="2.2"/></filter></defs>
      ${aura}<ellipse cx="60" cy="111" rx="33" ry="5" fill="#000" opacity=".22"/>
      <g filter="url(#pb-wob)">
        <g transform="${bodyT}">
          ${tailSvg(l, line)}
          <path d="M31 106 C25 80 37 63 60 63 C83 63 95 80 89 106 Q60 113 31 106 Z" fill="${l.fur}" ${L}/>
          ${bodyMarks(l)}
          <ellipse cx="45" cy="106" rx="8.5" ry="5.2" fill="${l.fur}" ${L}/><ellipse cx="75" cy="106" rx="8.5" ry="5.2" fill="${l.fur}" ${L}/>
          <path d="M42.5 105 v3 M47.5 105 v3 M72.5 105 v3 M77.5 105 v3" stroke="${line}" stroke-width="1.3" stroke-linecap="round"/>
        </g>
        <g transform="${headT}">
          ${l.ruff ? `<path d="M34 64 L38 74 L44 68 L48 78 L54 70 L60 80 L66 70 L72 78 L76 68 L82 74 L86 64 Z" fill="${l.light}" ${L}/>` : ''}
          ${bandanaSvg(l, rc)}
          ${up ? earsSvg(l, L, inner) : ''}${maneSvg(l, L)}${topknotSvg(l, L)}
          <path d="${headPath(l)}" fill="${l.fur}" ${L}/>
          ${headMarks(l)}${up ? '' : earsSvg(l, L, inner)}${scrunchieSvg(l)}
          ${faceSvg(l, ink)}${accSvg(l, rc)}
        </g>
      </g>${twinkle}</svg>`;
  }

  // Signature items: each Epic and Legendary pup's accessory. Finding the pup unlocks its item, and any pup you've
  // reached Bond WEAR_BOND with can wear one. Purely cosmetic. The Legendary glow stays with its owner.
  const COSMETIC_NAMES = { shades: 'Shades', captain: "Captain's hat", tiara: 'Tiara', wizard: 'Wizard hat', headphones: 'Headphones', crown: 'Crown', halo: 'Halo', beanie: 'Snow hat', cap: 'Ball cap', bow: 'Big bow', propeller: 'Propeller hat', boppers: 'Heart boppers' };
  const COSMETICS = ROSTER.filter((p) => (p.rarity === 'epic' || p.rarity === 'legendary') && COSMETIC_NAMES[p.look.acc])
    .map((p) => ({ id: p.look.acc, name: COSMETIC_NAMES[p.look.acc], from: p.id }));
  const RENAME_BOND = 2; // bond level that lets you rename a pup
  const WEAR_BOND = 3; // bond level that lets a pup wear another pup's signature item
  const NAME_MAX = 12;
  // Names go into the page as text and HTML, so markup characters are dropped.
  function cleanName(s) { return String(s || '').replace(/'/g, '’').replace(/[<>&"`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX); }

  // Bond: a second track per pup, separate from copies. It grows by playing with that pup as
  // your buddy (and faster by feeding it bones), and each bond level adds a small score bonus.
  // Star targets are tuned with no bond, so bond is pure headroom for chasing 3 stars.
  const BOND = {
    MAX: 10,
    PCT_PER_LEVEL: 3, // +3% score per bond level above 1
    XP: [0, 100, 300, 600, 1000, 1500, 2100, 2800, 3600, 4500], // total XP to reach bond 1..10
    SCORE_PER_XP: 20, // a run gives 1 XP per 20 points
    BONES_PER_XP: 1, // feeding: 1 bone = 1 XP
  };
  function bondLevel(xp) {
    let lv = 1;
    while (lv < BOND.MAX && (xp || 0) >= BOND.XP[lv]) lv++;
    return lv;
  }
  function bondBonus(level) { return ((Math.min(level, BOND.MAX) - 1) * BOND.PCT_PER_LEVEL) / 100; }
  function bondXpForRun(score) { return Math.floor(score / BOND.SCORE_PER_XP); }
  // XP still needed for the next bond level (0 at max).
  function bondToNext(xp) {
    const lv = bondLevel(xp);
    return lv >= BOND.MAX ? 0 : BOND.XP[lv] - (xp || 0);
  }
  // Adds XP to an owned pup's record. Returns { from, to } bond levels.
  function addBond(record, xp) {
    const from = bondLevel(record.bond);
    record.bond = Math.min((record.bond || 0) + Math.max(0, Math.floor(xp)), BOND.XP[BOND.MAX - 1]);
    return { from, to: bondLevel(record.bond) };
  }

  const Pups = {
    RARITY, BREEDS, ROSTER, BY_ID, STARTER_ID, MAX_LEVEL, COPIES_PER_LEVEL, chargesFor, copiesToNext, renderPup,
    COSMETICS, RENAME_BOND, WEAR_BOND, NAME_MAX, cleanName,
    BOND, bondLevel, bondBonus, bondXpForRun, bondToNext, addBond,
  };

  root.PB = root.PB || {};
  root.PB.Pups = Pups;
  if (typeof module !== 'undefined' && module.exports) module.exports = Pups;
})(typeof globalThis !== 'undefined' ? globalThis : this);
