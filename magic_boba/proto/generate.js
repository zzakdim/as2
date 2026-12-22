#!/usr/bin/env node
// Generates the Magic Boba campaign (80 numbered levels) and the experimental try-out levels.
// For each level spec: deal many random seeds, solve each one, keep the seed whose
// optimal solution length is closest to the spec's target. Every shipped level is
// proven solvable by the BFS solver.
//
// Usage: node generate.js            -> regenerates every level, writes levels.json + levels.js
//        node generate.js 1-5 C-4   -> regenerates only those levels, keeps the rest
const fs = require('fs');
const path = require('path');
const Boba = require('./engine');

function rng(seed) {
  // mulberry32
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, r) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Pearls always rest at the bottom of a cup, sparkle soda always floats on top.
const settle = (cup) => cup.replace(/[^P]/g, '') + cup.replace(/[PF]/g, '') + cup.replace(/[^F]/g, '');

function deal(tokens, cupCount, cap, r, fillEvenly) {
  const bag = shuffle(tokens.slice(), r);
  const cups = Array.from({ length: cupCount }, () => '');
  if (fillEvenly) {
    bag.forEach((t, i) => (cups[Math.floor(i / cap)] += t));
  } else {
    for (const t of bag) {
      const open = cups.map((c, i) => i).filter((i) => cups[i].length < cap);
      cups[open[Math.floor(r() * open.length)]] += t;
    }
  }
  return cups.map(settle);
}

// Deal tokens at random into cups of the given capacities (odd jars included).
function dealCaps(tokens, caps, r) {
  const cups = caps.map(() => '');
  for (const t of shuffle(tokens.slice(), r)) {
    const open = caps.map((c, i) => i).filter((i) => cups[i].length < caps[i]);
    cups[open[Math.floor(r() * open.length)]] += t;
  }
  return cups.map(settle);
}

// `jars`: extra odd-sized jars (2 = half jar, 1 = single jar) that are dealt into too, so they start
// with drinks in them; they must end up empty, which makes them awkward scratch space.
// `extra`: {flavour: n} gives that flavour n more layers than a cup holds, so it can only be finished
// with the odd jar that fits the rest (tall jar: 6 in one; half jar: cup + 2; single jar: cup + 1).
// A tall jar on such a level is dealt two layers at the bottom (dug out before it can take its six).
function buildSort(spec, r) {
  const cap = spec.cap || 4, tokens = [];
  for (const c of spec.colors) tokens.push(...c.repeat(cap + ((spec.extra || {})[c] || 0)));
  let cups, caps;
  const tallDealt = spec.tall && spec.extra;
  if (spec.jars || tallDealt) {
    caps = spec.colors.map(() => cap).concat(spec.jars || [], tallDealt ? [2] : []);
    cups = dealCaps(tokens, caps, r);
    if (tallDealt) caps[caps.length - 1] = 6;
  } else {
    cups = deal(tokens, spec.colors.length, cap, r, true);
    caps = cups.map(() => cap);
  }
  for (let i = 0; i < spec.empty; i++) { cups.push(''); caps.push(cap); }
  const lvl = addSpecials({ mode: 'sort', cap, cups, caps }, tallDealt ? { ...spec, tall: 0 } : spec, r);
  // Reject deals where a cup is already finished.
  if (!lvl || Boba.finished(Boba.initState(lvl)).some(Boolean)) return null;
  return lvl;
}

// Special cups (see engine.js). All optional:
//   tall: n         -> n extra empty tall jars (6 layers)
//   cracked: [u..]  -> the spare (empty) cups wear out after u pours each; extra entries go to dealt cups
//   lockEmpty: [k]  -> extra empty cups that open after k cups finished / customers served
//   lockDealt: [k]  -> dealt cups (with drinks inside) locked until k
//   fog: true       -> lower layers hidden until revealed (display only; the solver sees everything)
function addSpecials(lvl, spec, r) {
  const { cups, caps } = lvl;
  const uses = cups.map(() => -1), lock = cups.map(() => 0);
  for (let i = 0; i < (spec.tall || 0); i++) { cups.push(''); caps.push(6); uses.push(-1); lock.push(0); }
  for (const k of spec.lockEmpty || []) { cups.push(''); caps.push(lvl.cap); uses.push(-1); lock.push(k); }
  const dealt = cups.map((c, i) => i).filter((i) => cups[i].length && caps[i] === lvl.cap && !lock[i]);
  for (const k of spec.lockDealt || []) {
    if (!dealt.length) return null;
    lock[dealt.splice(Math.floor(r() * dealt.length), 1)[0]] = k;
  }
  const spares = cups.map((c, i) => i).filter((i) => !cups[i].length && caps[i] === lvl.cap && !lock[i]);
  for (const u of spec.cracked || []) {
    const pool = spares.length ? spares : dealt;
    if (!pool.length) return null;
    uses[pool.splice(Math.floor(r() * pool.length), 1)[0]] = u;
  }
  // experimental fat jars: extra empty jars with a special pouring rule
  const kinds = cups.map(() => '');
  for (const f of spec.fat || []) { cups.push(''); caps.push(f.cap || 6); uses.push(-1); lock.push(0); kinds.push(f.rule); }
  if (kinds.some((k) => k)) lvl.kind = kinds;
  if (uses.length < cups.length) for (let i = uses.length; i < cups.length; i++) { uses.push(-1); lock.push(0); }
  if (uses.some((u) => u >= 0)) lvl.uses = uses;
  if (lock.some((k) => k > 0)) lvl.lock = lock;
  if (spec.fog) lvl.fog = true;
  return lvl;
}

function buildOrders(spec, r) {
  const cap = spec.cap || 4;
  const tokens = spec.orders.join('').split('');
  const caps = Array.from({ length: Math.ceil(tokens.length / cap) }, () => cap).concat(spec.jars || []);
  const cups = dealCaps(tokens, caps, r);
  for (let i = 0; i < (spec.empty || 0); i++) { cups.push(''); caps.push(cap); }
  // Reject deals that hand out a finished order for free.
  if (cups.some((c) => spec.orders.includes(c))) return null;
  return addSpecials({ mode: 'orders', cap, cups, caps, orders: spec.orders.slice(), slots: spec.slots || 2 }, spec, r);
}

// Difficulty tiers: max % of casual-player runs (engine.casualStuckRate) allowed to get stuck
// with NO bonus vials. Ads should rescue frustration, never be required.
const STUCK_CAP = { easy: 5, normal: 25, tough: 40, hard: 50 };
// `minTrap` (per spec) is the floor: the % of random playthroughs that dead-end. Levels with few
// wrong turns feel trivially easy, so later worlds reject deals below their floor.

const S = (id, title, note, colors, empty, target, extra = {}) => ({ id, title, note, kind: 'sort', colors, empty, target, ...extra });
const O = (id, title, note, orders, target, extra = {}) => ({ id, title, note, kind: 'orders', orders, slots: 2, empty: 0, extraCups: 1, target, ...extra });
// ---- Campaign: one continuous curve of 160 levels -------------------------------------------
// No blocks or bosses. Each mechanic debuts on a gentle lesson level (fewer flavours, nothing else
// going on), is practised on the next two levels, and from then on stays in rotation: every level
// stacks the mechanics that have gone longest unused. Flavours, stacked mechanics, the trap floor
// and the frustration cap all rise smoothly with the level number.
const FLAV = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];
const cols = (n) => FLAV.slice(0, n);
const LEVEL_COUNT = 200;
const CURVE = 160;   // the difficulty curve was drawn over levels 1-160; 161+ (1.3) stay at its top so 1-160 never change

// Debut order. `orders: false` = can't go on a customer level (locks and cracks are about finishing cups).
const MECHANICS = [
  { id: 'customers', at: 8, tutorial: 'counter', title: 'First Customers', note: 'Make the drink a customer wants. They take the jar!' },
  { id: 'tall', at: 12, tutorial: 'tall', title: 'Tall Order', note: 'One flavour has six layers. Only the tall jar holds them all.' },
  { id: 'pearls', at: 18, tutorial: 'pearls', title: 'Sinking Feeling', note: 'Pearls sink under any drink.' },
  { id: 'half', at: 24, tutorial: 'jars', title: 'Half Jar', note: 'One flavour has six layers: a full cup plus a full half jar.' },
  { id: 'locked', at: 30, tutorial: 'locked', title: 'Locked Cup', note: 'The locked cup opens after you finish a cup.', orders: false },
  { id: 'vault', at: 36, tutorial: 'vault', title: 'The Vault', note: 'A cup of drinks stays locked until two cups are done.', orders: false },
  { id: 'single', at: 42, tutorial: 'single', title: 'Tiny Jar', note: 'One flavour has five layers: a full cup plus the single jar.' },
  { id: 'soda', at: 48, tutorial: 'soda', title: 'Fizzy Hello', note: 'Sparkle soda floats to the top.' },
  { id: 'cracked', at: 56, tutorial: 'cracked', title: 'Cracked Cup', note: 'The cracked cup only takes a few more pours, and you will need every one.', orders: false, clashes: ['soda'] },   // soda + a cracked cup jams casual play (>90% stuck even at 6 flavours),
  { id: 'fog', at: 64, tutorial: 'fog', title: 'Into the Fog', note: 'Lower layers hide in the fog until you uncover them.' },
  { id: 'fat', at: 72, tutorial: 'fat', title: 'Fat Jar', note: 'The fat jar only takes and gives two layers at a time. Careless pours can sink you.', orders: false, lessonTier: 'normal', clashes: ['tall', 'soda'] },   // tall: two kinds of extra room; soda: careless fat-jar pours never lose
  { id: 'oneway', at: 161, tutorial: 'oneway', title: 'One-Way Jar', note: 'Whatever goes into the one-way jar stays there. Fill it with one flavour.', orders: false, lessonTier: 'normal', lessonFlavours: 5, clashes: ['tall', 'soda', 'fat'] },   // 1.3: like the fat jar, a careless pour can sink you
];
const PRACTICE = 3;                                                        // levels after a debut that reuse it
const flavoursAt = (N) => Math.min(9, Math.round(3 + 6 * Math.sqrt((Math.min(N, CURVE) - 1) / (CURVE - 1))));   // 3 → 9, fast early, gentle late
const stackAt = (N) => (N < 12 ? 0 : N < 32 ? 1 : N < 80 ? 2 : 3);       // older mechanics mixed into a level
const tierAt = (N) => (N <= 5 ? 'easy' : N <= 50 ? 'normal' : N <= 120 ? 'tough' : 'hard');
const trapAt = (N) => (N <= 10 ? 0 : Math.min(30, Math.round(N * 0.21)));

const NAMES = ['Warm Up', 'Gentle Start', 'Busy Counter', 'Tight Shelf', 'Big Shelf', 'Night Market', 'Lantern Line',
  'Velvet Hour', 'Rainy Window', 'Cozy Corner', 'Paper Lanterns', 'Sugar Moon', 'Quiet Queue', 'Steam & Stars', 'Honey Lamp',
  'Blossom Rush', 'Owl Shift', 'Kettle Song', 'Ginger Glow', 'Lamp Lighter', 'Plum Rain', 'Fox Hour', 'Frog Pond',
  'Witching Tea', 'Ghost Story', 'Mushroom Ring', 'Bunny Hop', 'Dragon Steam', 'Cinnamon Drift', 'Tea Leaf Reading',
  'Willow Wind', 'Firefly Path', 'Snow Globe', 'Cocoa Cloud', 'Late Bloom', 'Crescent Cafe', 'Hazy Harbor', 'Velvet Queue',
  'Moth Lantern', 'Copper Kettle', 'Silver Spoon', 'Comet Tail', 'Brew Storm', 'Last Orders', 'Lucky Cat', 'Midnight Garden',
  'Aurora Pour', 'Star Anise', 'Wishing Well', 'Long Night', 'Golden Hour', 'Starlit Shelf', 'Midnight Rush', 'Party Order',
  'Grand Brew', 'Night Tea', 'Petal Drift', 'Teacup Parade', 'Sleepy Owl', 'Rooftop Tea', 'Pumpkin Spice', 'Lavender Haze',
  'Little Dipper', 'Cloud Nine', 'Peony Path', 'Twilight Tray', 'Busy Bees', 'Full Moon',
  'Maple Syrup', 'Hot Cocoa', 'Rose Garden', 'Pine Needles', 'Rain Boots', 'Woolly Socks', 'Fireside', 'Candlelight',
  'Morning Dew', 'Sea Breeze', 'Tide Pool', 'Lighthouse', 'Harbor Lights', 'Moon Lantern', 'Coral Reef', 'Seashell',
  'Clover Field', 'Bramble Path', 'Acorn Cap', 'Hedgehog Hollow', 'Badger Den', 'Robin Song', 'Wren Nest', 'Sparrow Hop',
  'Cherry Orchard', 'Apple Cart', 'Pear Tree', 'Fig Jam', 'Honeycomb', 'Butter Toast', 'Sugar Cube', 'Vanilla Bean',
  'Mint Leaf', 'Sage Smoke', 'Chamomile', 'Jasmine Night', 'Oolong Hill', 'Rooibos Sunset', 'Hibiscus', 'Yuzu Zest',
  'Paper Crane', 'Origami Boat', 'Wind Chime', 'Music Box', 'Pocket Watch', 'Old Library', 'Ink & Quill', 'Map Room',
  'Clock Tower', 'Bell Tower', 'Cobblestones', 'Market Day', 'Fair Lights', 'Carousel', 'Kite Day', 'Picnic Blanket',
  'Hammock', 'Stargazer', 'Meteor Shower', 'Polar Lights', 'Ice Skates', 'Sleigh Bells', 'Hearth & Home', 'Last Light',
  'Velvet Night', 'Plum Blossom', 'Rice Paper', 'Bamboo Grove', 'Lotus Pond', 'Koi Pond', 'Stone Bridge', 'Misty Valley',
  'Fern Gully', 'Moss Garden', 'Lilac Lane', 'Bluebell Wood', 'Daisy Chain', 'Marigold', 'Sunflower Row', 'Poppy Field', 'Thistle Down',
  // levels 161-200 (1.3)
  'First Frost', 'Mitten Weather', 'Frosted Pane', 'Snow Lantern', 'Icicle Row', 'Chestnut Cart', 'Fog Bell', 'Cedar Smoke',
  'Quiet Snow', 'Velvet Scarf', 'Tin Star', 'Hollow Pine', 'Winter Plum', 'Ember Glow', 'Frost Fern', 'Starry Sled',
  'Night Ferry', 'Moon Bridge', 'Gingerbread', 'Snow Owl', 'Silver Birch', 'Pine Cone', 'Lantern Fair', 'Hot Toddy',
  'Sugar Plum', 'Northern Star', 'Frozen Pond', 'Cozy Quilt', 'Cinder Path', 'Toasted Rice', 'Black Sesame', 'Red Bean',
  'Taro Moon', 'Sweet Potato', 'Rice Cake', 'Plum Wine', 'Night Bloom', 'Moon Gate', 'Paper Snow', 'Kettle Steam'];

const LIST = (xs) => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
const WORDS = { customers: 'customers', tall: 'a tall jar', pearls: 'pearls', half: 'a half jar', locked: 'a locked cup', vault: 'a vault',
  single: 'a single jar', soda: 'soda', cracked: 'a cracked cup', fog: 'fog', fat: 'a fat jar', oneway: 'a one-way jar' };

// Customer orders over `n` flavour groups: plain drinks, pearl drinks, soda toppers and the odd layered one.
function ordersFor(n, mech, N) {
  const fl = cols(Math.max(3, n - (mech.has('pearls') ? 1 : 0) - (mech.has('soda') ? 1 : 0)));
  const count = Math.max(3, Math.min(6, Math.round(n * 0.75)));
  const out = [];
  for (let i = 0; i < count; i++) {
    const f = fl[i % fl.length], g = fl[(i + 2) % fl.length];
    if (mech.has('pearls') && i % 3 === 0) out.push('P' + f.repeat(3));
    else if (mech.has('soda') && i % 3 === 1) out.push(f.repeat(i % 2 ? 3 : 2) + 'F'.repeat(i % 2 ? 1 : 2));
    else if (N > 28 && i === count - 1) out.push(f + f + g + g);                // a layered drink
    else out.push(f.repeat(4));
  }
  // a tall jar on a customer level has a job too: one drink is six layers, only the tall jar holds it
  if (mech.has('tall')) { const k = out.findIndex((o) => /^(.)\1{3}$/.test(o)); out[k >= 0 ? k : 0] = (k >= 0 ? out[k][0] : fl[0]).repeat(6); }
  return out;
}

function campaign() {
  const last = {}, pack = [], pairs = new Map(), combos = new Set();
  let names = 0;
  for (let N = 1; N <= LEVEL_COUNT; N++) {
    const id = String(N), n = flavoursAt(N);
    const known = MECHANICS.filter((m) => m.at <= N);
    const debut = MECHANICS.find((m) => m.at === N);
    const mech = new Set();
    const byId = (x) => MECHANICS.find((y) => y.id === x);
    const clash = (a, b) => (byId(a).clashes || []).includes(b) || (byId(b).clashes || []).includes(a);
    const ordersOk = (m, set) => !((set.has('customers') || m.id === 'customers') && [...set, m.id].some((x) => byId(x).orders === false))
      && ![...set].some((x) => clash(x, m.id));
    if (debut) mech.add(debut.id);
    else {
      // practise the newest mechanic, then fill up with whatever has waited longest (newer first on ties)
      // overdue first (about to go 8 levels unseen), then practise the newest mechanic
      for (const m of known) if (N - (last[m.id] ?? m.at) >= 7 && ordersOk(m, mech)) mech.add(m.id);
      const fresh = known.find((m) => N - m.at <= PRACTICE);
      if (fresh && !mech.has(fresh.id) && ordersOk(fresh, mech)) mech.add(fresh.id);
      // Then fill up: each pick weighs how long a mechanic has waited against how many new pairings
      // it makes with what's already chosen (rarely paired = better; an exact repeat of an earlier mix is
      // discouraged), so the mixes keep changing instead of cycling.
      while (mech.size < stackAt(N)) {
        let best = null, bestScore = -Infinity;
        for (const m of known) {
          if (mech.has(m.id) || !ordersOk(m, mech) || (N === LEVEL_COUNT && m.id === 'customers')) continue;   // the finale is a big sort
          const wait = N - (last[m.id] ?? m.at);
          const fresh = [...mech].reduce((t, x) => t + 1 / (1 + (pairs.get([x, m.id].sort().join('+')) || 0)), 0);
          const repeat = mech.size + 1 === stackAt(N) && combos.has([...mech, m.id].sort().join('+')) ? 4 : 0;
          const score = wait + 4 * fresh - repeat + m.at / 100;      // newer mechanics win ties
          if (score > bestScore) { bestScore = score; best = m; }
        }
        if (!best) break;
        mech.add(best.id);
      }
    }
    // Safety net: anything about to go 8 levels unseen joins this level, even past the stack size.
    for (const m of known) if (!mech.has(m.id) && N - (last[m.id] ?? m.at) >= 7 && ordersOk(m, mech)) mech.add(m.id);
    for (const x of mech) for (const y of mech) if (x < y) pairs.set(x + '+' + y, (pairs.get(x + '+' + y) || 0) + 1);
    combos.add([...mech].sort().join('+'));
    for (const m of mech) last[m] = N;
    const has = (x) => mech.has(x);
    // lessons are gentle: two fewer flavours, two spare cups, no trap floor
    const flavours = debut ? Math.max(3, Math.min(debut.lessonFlavours || 9, n - 2)) : mech.has('fat') || mech.has('oneway') ? Math.min(6, n - 1)
      : mech.has('soda') && (mech.has('tall') || mech.has('half') || mech.has('single')) ? Math.min(8, n) : n;   // soda + long flavours jams 9-flavour shelves   // fat-jar levels are compact puzzle boxes (≤ 6 flavours)
    const spec = {
      tier: debut ? debut.lessonTier || 'easy' : tierAt(N), minTrap: debut ? 0 : trapAt(N), fast: N > 36, tries: N > 36 ? 30 : 60,
      empty: debut || N <= 10 || has('fog') || has('cracked') ? 2 : has('tall') || has('locked') || N > 80 ? 1 : 2,
    };
    if (has('tall')) spec.tall = 1;
    const jars = [...(has('half') ? [2] : []), ...(has('single') ? [1] : [])];
    if (jars.length) spec.jars = jars;
    if (has('locked')) spec.lockEmpty = [N > 100 ? 2 : 1];
    if (has('vault')) spec.lockDealt = [2];
    if (has('cracked')) spec.cracked = [N > 100 ? 5 : 6];
    if (has('fog')) spec.fog = true;
    // Fat jar (pairs): it's extra room, so one fewer spare cup, and the deal must punish careless use of it.
    if (has('fat')) { spec.fat = [{ cap: 6, rule: 'pairs' }]; spec.empty = 1; spec.fatTrap = 25; spec.casualCap = debut ? 45 : 75; spec.tries = 600; spec.timeLimitMs = 240000; }   // trappy deals are rare: search wide, within 4 minutes
    // One-way jar: pour in, never out, so whatever lands there must end up a full cup of one flavour.
    if (has('oneway')) { spec.fat = [{ cap: 4, rule: 'oneway' }]; spec.empty = 1; spec.fatTrap = 25; spec.casualCap = debut ? 45 : 75; spec.tries = 600; spec.timeLimitMs = 240000; if (!debut) Object.assign(spec, { empty: 0, jarChoices: 2 }); }
    // 1.4: after the lesson the one-way jar is the only spare room, and only one or two flavours may go in it
    // and still win, so choosing what to commit is the puzzle. (In 1.3 a normal spare cup sat beside it and
    // almost any flavour worked: the jar was just an extra cup.)
    if (debut) { spec.tutorial = debut.tutorial; }
    if (N === 1) spec.tutorial = 'basics';
    const extras = [...mech].filter((x) => x !== 'customers').map((x) => WORDS[x]);
    const title = debut ? debut.title : N === 1 ? 'First Pour' : N === CURVE ? 'Grand Finale' : N === LEVEL_COUNT ? 'Encore' : NAMES[names % NAMES.length] + ['', ' II', ' III', ' IV'][Math.floor(names++ / NAMES.length)];
    const note = debut ? debut.note : N === 1 ? 'Tap a cup, then tap where to pour.'
      : has('customers') ? `Customers${extras.length ? ' with ' + LIST(extras) : ''}.` : extras.length ? `${flavours} flavours, ${LIST(extras)}.` : `${flavours} flavours.`;
    if (has('customers')) {
      const orders = debut ? ['TTTT', 'MMMM', 'GGGG'] : ordersFor(n, mech, N);   // (customers debut before the tall jar)
      pack.push(O(id, title, note, orders, Math.round(orders.length * 2.6), { ...spec, empty: debut ? 2 : spec.empty }));
    } else {
      const groups = cols(flavours - (has('pearls') ? 1 : 0) - (has('soda') ? 1 : 0));
      const colors = [...(has('pearls') ? ['P'] : []), ...(has('soda') ? ['F'] : []), ...groups];
      // Every odd jar has a job: one flavour is too long for a cup and needs exactly that jar.
      const extra = {}, long = groups.slice();
      if (has('tall')) extra[long.shift()] = 2;
      if (has('half')) extra[long.shift()] = 2;
      if (has('single')) extra[long.shift()] = 1;
      if (Object.keys(extra).length) spec.extra = extra;
      // Locked and cracked spare cups must be needed: without them the level can't be solved.
      if ((has('locked') || has('cracked')) && !(debut && debut.id === 'locked')) spec.needCups = true;   // (the lock lesson just teaches the rule)
      pack.push(S(id, title, note, colors, spec.empty, Math.round(colors.length * 2.9), spec));
    }
  }
  // the first level with a single spare cup teaches the bonus vial
  const firstTight = pack.find((l) => l.kind === 'sort' && l.empty === 1 && !l.tutorial);
  if (firstTight) firstTight.tutorial = 'vial';
  return pack;
}
const PACK = campaign();
if (process.argv[2] === '--plan') {
  for (const l of PACK) console.log(l.id.padStart(2), l.kind.padEnd(6), (l.tier || '').padEnd(6), String(l.minTrap).padStart(2), (l.title).padEnd(16), l.kind === 'sort' ? l.colors.join('') + ' +' + l.empty : l.orders.join(' '), '|', l.note, l.tutorial ? '[' + l.tutorial + ']' : '');
  process.exit(0);
}

const { coverage } = require('./concepts');
// ---- Experiments: try-out levels for new ideas (Settings ▸ Developer mode ▸ level map) ---------
const EXPERIMENTS = [
  S('X1', 'Fat Jar: pairs', 'Experimental: the fat jar only takes and gives two layers at a time.', cols(4), 1, 12, { fat: [{ cap: 6, rule: 'pairs' }], tries: 60 }),
  S('X2', 'Fat Jar: one-way', 'Experimental: whatever goes into the fat jar stays there.', cols(5), 1, 13, { fat: [{ cap: 4, rule: 'oneway' }], tier: 'tough', minTrap: 20, tries: 80 }),
  S('X3', 'Fat Jar: pairs+', 'Experimental: pairs, with pearls and a half jar.', ['P', ...cols(4)], 1, 14, { fat: [{ cap: 6, rule: 'pairs' }], jars: [2], tries: 60 }),
];

function generate(spec) {
  if (spec.fatTrap) { // fat-jar levels: one 4-minute search; if no deal reaches the bar, take the trappiest fair one
    if (spec.jarChoices) { // a real choice first; then a little looser; then the 1.3 rules
      try { return generateWith({ ...spec, minTrap: 0 }); } catch (e) { /* fall through */ }
      try { const lvl = generateWith({ ...spec, minTrap: 0, jarChoices: spec.jarChoices + 1 }); lvl.stats.jarChoicesRelaxed = true; return lvl; } catch (e) { /* fall through */ }
      const { jarChoices, ...rest } = spec;
      const lvl = generate({ ...rest, empty: 1 }); lvl.stats.jarChoiceDropped = true; return lvl;
    }
    try { return generateWith({ ...spec, minTrap: 0, acceptTrappiest: true }); }
    catch (e) {
      try { const lvl = generateWith({ ...spec, minTrap: 0, casualCap: 90, acceptTrappiest: true }); lvl.stats.casualCapRelaxedTo = 90; return lvl; }
      catch (e2) {
        if (!spec.needCups) throw e2;
        // a fat jar plus a needed locked / cracked cup on six flavours can be too much: let the cup be optional
        const lvl = generateWith({ ...spec, minTrap: 0, casualCap: 90, acceptTrappiest: true, needCups: false });
        Object.assign(lvl.stats, { casualCapRelaxedTo: 90, cupNotNeeded: true }); return lvl;
      }
    }
  }
  // If no deal reaches the difficulty floor, relax it (half, then none) rather than failing.
  const floors = spec.minTrap ? [spec.minTrap, Math.floor(spec.minTrap / 2), 0] : [0];
  for (const floor of floors) {
    try { const lvl = generateWith({ ...spec, minTrap: floor }); if (floor !== (spec.minTrap || 0)) lvl.stats.floorRelaxedTo = floor; return lvl; }
    catch (e) { if (floor !== 0) continue; }
  }
  if (spec.needCups) {
    // A needed locked / cracked cup makes the level harder by design: allow more casual stumbles first...
    const relaxed = (spec.casualCap ?? STUCK_CAP[spec.tier || 'normal']) + 20;
    try { const lvl = generateWith({ ...spec, minTrap: 0, casualCap: relaxed }); lvl.stats.casualCapRelaxedTo = relaxed; return lvl; } catch (e) { /* fall through */ }
    // ...then take away a normal spare, so the locked / cracked cup is the room you need...
    if (spec.empty >= 1) {
      try { const lvl = generateWith({ ...spec, empty: spec.empty - 1, minTrap: 0, casualCap: relaxed }); Object.assign(lvl.stats, { casualCapRelaxedTo: relaxed, spareRemoved: true }); return lvl; } catch (e) { /* fall through */ }
    }
    // ...and only then let the cup be optional (recorded).
    const lvl = generate({ ...spec, needCups: false });
    lvl.stats.cupNotNeeded = true;
    return lvl;
  }
  // Still nothing fair and solvable: give the shelf one more spare cup and try once more.
  try {
    const lvl = generateWith({ ...spec, minTrap: 0, empty: (spec.empty || 0) + 1, ...(spec.fatTrap ? { fatTrap: Math.ceil(spec.fatTrap / 2), empty: spec.empty, casualCap: 90, acceptTrappiest: true } : {}) });
    lvl.stats.extraSpareCup = true;
    return lvl;
  } catch (e) {
    // Crowded shelves (soda on 7-9 flavours): first let casual play stick a little more often...
    if (!spec.fatTrap) {
      const relaxed = (spec.casualCap ?? STUCK_CAP[spec.tier || 'normal']) + 15;
      try { const lvl = generateWith({ ...spec, minTrap: 0, empty: (spec.empty || 0) + 1, casualCap: relaxed }); lvl.stats.casualCapRelaxedTo = relaxed; lvl.stats.extraSpareCup = true; return lvl; } catch (e2) { /* fall through */ }
    }
    // ...then, as a last resort, drop one plain flavour and try again.
    const plain = spec.kind === 'sort' ? spec.colors.filter((c) => c !== 'P' && c !== 'F') : [];
    if (plain.length <= 3 || spec.flavourDropped) throw e;
    const colors = spec.colors.slice(0, spec.colors.lastIndexOf(plain[plain.length - 1])).concat(spec.colors.slice(spec.colors.lastIndexOf(plain[plain.length - 1]) + 1));
    const note = spec.note.replace(/^(\d+) flavours/, (m, k) => `${k - 1} flavours`);
    const lvl = generate({ ...spec, colors, note, flavourDropped: true, target: Math.round(colors.length * 2.9) });
    lvl.stats.flavourDropped = true;
    return lvl;
  }
}

// One-way jar: how many flavours can be the first poured into it and still win? Looks a few moves ahead
// for a chance to pour each flavour in; a search that runs out of budget counts as a win (generous).
function jarChoices(lvl, budget = 30000) {
  const j = lvl.kind.indexOf('oneway');
  if (j < 0) return null;
  const s0 = Boba.initState(lvl), flavours = [...new Set(lvl.cups.join(''))], ok = new Set(), tried = new Set();
  let frontier = [s0];
  const seen = new Set([Boba.key(s0)]);
  for (let depth = 0; depth < 4 && frontier.length && ok.size < flavours.length; depth++) {
    const next = [];
    for (const s of frontier) for (const m of Boba.legalMoves(s)) {
      if (m[1] === j) {
        const src = s.cups[m[0]], f = src[src.length - 1];
        if (ok.has(f)) continue;
        tried.add(f);
        if (Boba.solveAny(lvl, budget, Boba.applyMove(s, m)).solvable !== false) ok.add(f);
      } else if (typeof m[1] === 'number') {
        const n = Boba.applyMove(s, m), k = Boba.key(n);
        if (!seen.has(k)) { seen.add(k); next.push(n); }
      }
    }
    frontier = next.slice(0, 30);
  }
  return ok.size;
}

// Is the level unsolvable without its locked and cracked spare cups? (If the search can't find a
// solution within its budget, that counts too: the cup is what makes it reasonable.)
function needsCups(lvl, budget = 60000) {
  const drop = lvl.cups.map((c, i) => i).filter((i) => !lvl.cups[i].length && ((lvl.lock && lvl.lock[i] > 0) || (lvl.uses && lvl.uses[i] >= 0)));
  if (!drop.length) return true;
  const keep = (arr) => arr && arr.filter((x, i) => !drop.includes(i));
  const without = { ...lvl, cups: keep(lvl.cups), caps: keep(lvl.caps), uses: keep(lvl.uses), lock: keep(lvl.lock), kind: keep(lvl.kind) };
  return Boba.solveAny(without, budget).solvable !== true;
}

function generateWith(spec) {
  let best = null, trappiest = null;
  const tier = spec.tier || 'normal';
  const cap = spec.casualCap ?? STUCK_CAP[tier];   // fat-jar levels set their own: misusing the jar is meant to sink you
  const t0 = Date.now();
  for (let seed = 1; seed <= (spec.tries || 120); seed++) {
    if (spec.timeLimitMs && Date.now() - t0 > spec.timeLimitMs) break;
    const r = rng(seed * 7919 + [...spec.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 17)); // whole id, any length
    const lvl = spec.kind === 'sort' ? buildSort(spec, r) : buildOrders(spec, r);
    if (!lvl) continue;
    let sol, fatTrap, casual;
    const solveIt = () => {
      sol = lvl.cups.length <= 8 && !spec.fast ? Boba.solve(lvl, 250000) : { solvable: null };
      if (sol.solvable === null) sol = Boba.solveAny(lvl, 400000); // proves solvable; par = its move count
      return sol.solvable && sol.optimal >= 3;
    };
    if (spec.fatTrap) {
      // fat-jar levels: cheapest decisive checks first (solvable, uses the jar, careless pours lose), then frustration
      if (!solveIt()) continue;
      if (!sol.path.some(([a, b]) => lvl.kind[a] || lvl.kind[b])) continue;          // the solution must need the fat jar
      if (spec.needCups && !needsCups(lvl)) continue;                                  // and the locked / cracked cup too
      fatTrap = Boba.fatTrapRate(lvl, 16, rng(seed + 5));
      if (fatTrap === null) continue;
      casual = Boba.casualStuckRate(lvl, 60, rng(seed));
      if (casual > cap) continue;
      if (spec.jarChoices && jarChoices(lvl) > spec.jarChoices) continue;            // the jar must be a real choice
      if (!trappiest || fatTrap > trappiest.fatTrap) trappiest = { score: Math.abs(sol.optimal - spec.target), seed, lvl, sol, fatTrap };
      if (fatTrap < spec.fatTrap) continue;                                           // careless fat-jar pours must be able to lose
    } else {
      casual = Boba.casualStuckRate(lvl, 150, rng(seed));
      if (casual > cap) continue; // too punishing without an ad
      if (spec.minTrap && Boba.trapRate(lvl, 150, rng(seed + 99)) < spec.minTrap) continue; // too forgiving for this point in the game
      if (!solveIt()) continue;
      if (spec.needCups && !needsCups(lvl)) continue;                                  // the locked / cracked cup must be needed
    }
    const score = Math.abs(sol.optimal - spec.target);
    if (!best || score < best.score) best = { score, seed, lvl, sol, fatTrap };
    if (score <= (sol.exact === false ? 2 : 0)) break;
  }
  // Last resort for fat-jar levels: the trappiest fair deal found, with its real numbers recorded.
  if (!best && spec.acceptTrappiest && trappiest) best = { ...trappiest, belowFatBar: true };
  if (!best) throw new Error(`No deal for ${spec.id} with casual stuck ≤ ${cap}% and random dead-ends ≥ ${spec.minTrap || 0}%`);
  const trap = Boba.trapRate(best.lvl, 300, rng(best.seed));
  const casual = Boba.casualStuckRate(best.lvl, best.fatTrap != null ? 120 : 400, rng(best.seed + 1));
  const { kind, colors, empty, extraCups, tries, target, jars, minTrap, tall, cracked, lockEmpty, lockDealt, fog, fat, fast, fatTrap, casualCap, timeLimitMs, acceptTrappiest, flavourDropped, extra, needCups, jarChoices: jarCap, ...meta } = spec;
  return {
    ...meta,
    tier,
    ...best.lvl,
    stats: { optimal: best.sol.optimal, target, branching: best.sol.branching, statesSearched: best.sol.states, casualStuckPct: casual, randomPlayStuckPct: trap, seed: best.seed, ...(best.fatTrap != null ? { carelessFatJarLosesPct: best.fatTrap } : {}), ...(best.belowFatBar ? { belowFatBar: true } : {}), ...(spec.needCups ? { cupNeeded: true } : {}), ...(jarCap ? { jarFlavoursThatWin: jarChoices(best.lvl) } : {}) },
    solution: best.sol.path,
  };
}

if (process.argv[2] === '--probe') { // node generate.js --probe 73 [seeds]: why do deals get rejected?
  const spec = { ...PACK.find((l) => l.id === process.argv[3]), ...JSON.parse(process.argv[5] || '{}') }, seeds = +process.argv[4] || 20;
  console.log(JSON.stringify(spec));
  for (let seed = 1; seed <= seeds; seed++) {
    const r = rng(seed * 7919 + [...spec.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 17));
    const lvl = spec.kind === 'sort' ? buildSort(spec, r) : buildOrders(spec, r);
    if (!lvl) { console.log(seed, 'no deal'); continue; }
    const casual = Boba.casualStuckRate(lvl, spec.fat ? 60 : 150, rng(seed), !!spec.fat);
    const sol = Boba.solveAny(lvl, 400000);
    const usesFat = sol.solvable && sol.path.some(([a, b]) => (lvl.kind || [])[a] || (lvl.kind || [])[b]);
    const fat = lvl.kind ? Boba.fatTrapRate(lvl, 16, rng(seed + 5)) : '-';
    console.log(seed, 'casual', casual, 'solvable', sol.solvable, 'moves', sol.optimal, 'usesFat', usesFat, 'fatTrap', fat, 'needs', spec.needCups ? needsCups(lvl) : '-', 'jarChoices', sol.solvable && lvl.kind ? jarChoices(lvl) : '-');
  }
  process.exit(0);
}
// --shard k/n: generate only every n-th uncached level (run n of these side by side, then a plain run
// merges their caches and writes the output).
const shardArg = process.argv.indexOf('--shard');
const shard = shardArg > 0 ? process.argv[shardArg + 1].split('/').map(Number) : null;
// --from N: keep levels below N exactly as they are in levels.json (shipped levels never change) and
// generate only from N on. Works with --shard.
const fromArg = process.argv.indexOf('--from');
const from = fromArg > 0 ? +process.argv[fromArg + 1] : 0;
const only = shard ? [] : process.argv.slice(2).filter((a, i, all) => a !== '--from' && all[i - 1] !== '--from');
const previous = only.length || from ? require('./levels.json') : [];
const kept = (spec) => from && /^\d+$/.test(spec.id) && +spec.id < from;
// Cache finished levels by their spec so reruns only redo what changed (levels.cache.json, not shipped).
const mainCache = path.join(__dirname, 'levels.cache.json');
const cacheFile = shard ? path.join(__dirname, `levels.cache.shard${shard[0]}.json`) : mainCache;
let cache = {};
try { cache = JSON.parse(fs.readFileSync(mainCache, 'utf8')); } catch {}
{ // merge shard caches: for each level keep the entry that matches its current spec
  const want = new Map([...PACK, ...EXPERIMENTS].map((sp) => [sp.id, JSON.stringify(sp)]));
  for (const f of fs.readdirSync(__dirname).filter((f) => /^levels\.cache\.shard\d+\.json$/.test(f))) {
    let c = {}; try { c = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')); } catch {}
    for (const [id, e] of Object.entries(c)) if (e.sig === want.get(id) || !cache[id]) cache[id] = e;
  }
}
const failed = [], mine = {};
const build = (spec) => {
  if (kept(spec)) return shard ? null : previous.find((l) => l.id === spec.id);
  const sig = JSON.stringify(spec);
  if (!only.length && cache[spec.id] && cache[spec.id].sig === sig) { console.log(`${spec.id.padEnd(4)} (cached)`); return cache[spec.id].level; }
  if (only.length && !only.includes(spec.id)) return previous.find((l) => l.id === spec.id);
  if (shard && (PACK.indexOf(spec) < 0 || PACK.indexOf(spec) % shard[1] !== shard[0])) return null;
  const t0 = Date.now();
  let lvl;
  try { lvl = generate(spec); } catch (e) { failed.push(spec.id); console.log(`${spec.id.padEnd(4)} FAILED: ${e.message}`); return null; }
  cache[spec.id] = { sig, level: lvl };
  if (shard) (mine[spec.id] = cache[spec.id], fs.writeFileSync(cacheFile, JSON.stringify(mine)));
  else fs.writeFileSync(cacheFile, JSON.stringify(cache));
  const s = lvl.stats;
  console.log(`${lvl.id.padEnd(4)} ${lvl.title.padEnd(16)} optimal=${String(s.optimal).padStart(2)} (target ${s.target})  branching=${s.branching}  casual stuck=${s.casualStuckPct}% (cap ${spec.casualCap ?? STUCK_CAP[lvl.tier]}%)${s.carelessFatJarLosesPct != null ? `  careless fat-jar pour loses=${s.carelessFatJarLosesPct}%` : ''}  random stuck=${s.randomPlayStuckPct}%  [${Date.now() - t0}ms]`);
  return lvl;
};
const levels = PACK.map(build);
if (shard) { console.log(`shard ${shard.join('/')} done; failed: ${failed.join(', ') || 'none'}`); process.exit(0); }
const experiments = EXPERIMENTS.map(build);
// fold any shard caches into the main one
fs.writeFileSync(mainCache, JSON.stringify(cache));
for (const f of fs.readdirSync(__dirname).filter((f) => /^levels\.cache\.shard\d+\.json$/.test(f))) fs.unlinkSync(path.join(__dirname, f));

if (failed.length) { console.log(`\n${failed.length} level(s) failed: ${failed.join(', ')}. Finished levels are cached; adjust the specs and rerun.`); process.exit(1); }
const gaps = coverage(levels);
if (gaps.length) { console.log('\nCoverage gaps:\n  ' + gaps.join('\n  ')); process.exit(1); }
const out = path.join(__dirname, 'levels');
fs.writeFileSync(out + '.json', JSON.stringify(levels, null, 2) + '\n');
fs.writeFileSync(path.join(__dirname, 'experiments.json'), JSON.stringify(experiments, null, 2) + '\n');
fs.writeFileSync(out + '.js', '// Generated by generate.js — do not edit.\nwindow.LEVELS = ' + JSON.stringify(levels) + ';\nwindow.EXPERIMENTS = ' + JSON.stringify(experiments) + ';\n');
console.log(`\nWrote ${levels.length} levels + ${experiments.length} experiments to levels.json / experiments.json / levels.js`);
