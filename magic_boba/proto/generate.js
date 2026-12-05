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
function buildSort(spec, r) {
  const cap = spec.cap || 4, tokens = [];
  for (const c of spec.colors) tokens.push(...c.repeat(cap));
  let cups, caps;
  if (spec.jars) {
    caps = spec.colors.map(() => cap).concat(spec.jars);
    cups = dealCaps(tokens, caps, r);
  } else {
    cups = deal(tokens, spec.colors.length, cap, r, true);
    caps = cups.map(() => cap);
  }
  for (let i = 0; i < spec.empty; i++) { cups.push(''); caps.push(cap); }
  // Reject deals where a cup is already finished.
  if (cups.some((c, i) => c.length === cap && caps[i] >= cap && Boba.topRun(c) === c.length)) return null;
  return addSpecials({ mode: 'sort', cap, cups, caps }, spec, r);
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
  const dealt = cups.map((c, i) => i).filter((i) => cups[i].length && caps[i] >= lvl.cap && !lock[i]);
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
// ---- Linear campaign: numbered levels, each a little harder than the last ------------------
// Ramp: shelf size grows (up to ~12 cups, the screen scrolls) and one new idea arrives at a time.
// Difficulty floor (random-play dead ends) and frustration cap (casual bot) both rise with the level.
const FLAV = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];
const cols = (n) => FLAV.slice(0, n);
let N = 0;
const L = (kind, title, note, a, b, extra = {}) => {
  N++;
  const id = String(N);
  const ramp = { minTrap: N <= 6 ? 0 : Math.min(28, Math.round(N * 0.45)), tier: N <= 3 ? 'easy' : N <= 30 ? 'normal' : 'tough' };
  if (N % 10 === 0) ramp.tier = 'hard';                              // every 10th level is a boss
  return kind === 'S' ? S(id, title, note, a, b.empty, b.target, { ...ramp, ...b, ...extra }) : O(id, title, note, a, b.target, { ...ramp, ...b, ...extra });
};
const PACK = [
  // 1–10: pouring, customers, tall jars
  L('S', 'First Pour', 'Tap a cup, then tap where to pour.', cols(3), { empty: 2, target: 5, tutorial: 'basics' }),
  L('S', 'Warm Up', 'Same flavour on same flavour.', cols(4), { empty: 2, target: 8 }),
  L('S', 'Five Teas', 'Five flavours, two spare cups.', cols(5), { empty: 2, target: 11 }),
  L('O', 'First Customers', 'Make the drink a customer wants. They take the jar!', ['TTTT', 'MMMM', 'GGGG'], { empty: 2, target: 6, tutorial: 'counter', tier: 'easy', minTrap: 0 }),
  L('S', 'Tall Order', 'A tall jar holds six.', cols(5), { empty: 1, tall: 1, target: 12, tutorial: 'tall' }),
  L('S', 'Six Teas', 'Six flavours. Plan ahead.', cols(6), { empty: 2, target: 14 }),
  L('O', 'Busy Counter', 'Four regulars, one spare cup.', ['TTTT', 'MMMM', 'GGGG', 'SSSS'], { empty: 1, target: 9 }),
  L('S', 'Tight Shelf', 'One spare cup and a tall jar.', cols(6), { empty: 1, tall: 1, target: 15 }),
  L('S', 'Big Shelf', 'Seven flavours.', cols(7), { empty: 2, target: 17, tries: 40 }),
  L('S', 'One Spare Cup', 'Only one empty cup.', cols(5), { empty: 1, target: 13, tutorial: 'vial' }),
  // 11–20: pearls, half jars, locked cups (customers and tall jars keep coming)
  L('S', 'Sinking Feeling', 'Pearls sink under any drink.', ['P', ...cols(3)], { empty: 2, target: 7, tutorial: 'pearls', tier: 'easy', minTrap: 0 }),
  L('S', 'Half Jar', 'A half jar holds two. Empty it to finish.', ['P', ...cols(4)], { empty: 1, jars: [2], target: 12, tutorial: 'jars' }),
  L('O', 'Pearl Milk Tea', 'Pearls go in first.', ['PTTT', 'PMMM', 'GGGG', 'SSSS'], { empty: 2, target: 11 }),
  L('S', 'Locked Cup', 'The locked cup opens after you finish a cup.', cols(6), { empty: 1, lockEmpty: [1], target: 14, tutorial: 'locked' }),
  L('S', 'Pearl Diver', 'Dig the pearls out, with a tall jar to help.', ['P', ...cols(5)], { empty: 1, tall: 1, target: 14 }),
  L('S', 'The Vault', 'A cup of drinks stays locked until two cups are done.', ['P', ...cols(5)], { empty: 2, lockDealt: [2], target: 14 }),
  L('O', 'Tapioca Time', 'A queue of pearl lovers.', ['PTTT', 'PMMM', 'GGGG', 'PSSS', 'BBBB'], { empty: 2, jars: [1], target: 14, tries: 40 }),
  L('S', 'Tiny Jars', 'A half jar and a single jar.', ['P', ...cols(5)], { empty: 1, jars: [2, 1], target: 15 }),
  L('O', 'Moon Milk Tea', 'Pour moon milk onto black tea for the customer.', ['KKWW', 'KKKK', 'WWWW', 'PTTT', 'MMMM'], { empty: 1, tall: 1, target: 13, tries: 40, tier: 'tough' }),
  L('S', 'Pearl Boss', 'A single jar and a locked helper.', ['P', ...cols(6)], { empty: 1, jars: [1], lockEmpty: [2], target: 18, tries: 40 }),
  // 21–30: soda and cracked cups, mixed with everything from 1–20
  L('S', 'Fizzy Hello', 'Sparkle soda floats to the top.', ['F', ...cols(3)], { empty: 2, target: 8, tutorial: 'soda', tier: 'easy', minTrap: 0 }),
  L('S', 'Float On', 'Drinks slide under the soda.', ['F', 'P', ...cols(3)], { empty: 1, jars: [2], target: 12 }),
  L('S', 'Cracked Cup', 'The cracked cup only takes a few more pours.', cols(6), { empty: 2, cracked: [4], target: 15, tutorial: 'cracked' }),
  L('O', 'Soda Toppers', 'Soda goes on last.', ['TTTF', 'MMFF', 'PGGG', 'SSSS'], { empty: 1, target: 11 }),
  L('S', 'Eight Teas', 'Eight flavours and a locked helper: scroll if you need to.', cols(8), { empty: 2, lockEmpty: [2], target: 21, fast: true, tries: 25 }),
  L('S', 'Sink & Float', 'Pearls sink, soda floats, and a tall jar.', ['F', 'P', ...cols(4)], { empty: 1, tall: 1, target: 15, fast: true, tries: 30 }),
  L('O', 'Party Order', 'Pearls, tea, fizz and a cracked cup.', ['PTTF', 'PMMF', 'SSSS', 'GGGF', 'BBBB'], { empty: 2, cracked: [8], target: 15, tries: 80, tier: 'tough' }),
  L('S', 'Brittle Glass', 'Pearls, a cracked spare and a vault.', ['P', ...cols(6)], { empty: 2, cracked: [5], lockDealt: [2], target: 19, fast: true, tries: 25 }),
  L('S', 'Grand Brew', 'Pearls, soda and four teas.', ['F', 'P', ...cols(4)], { empty: 1, jars: [2], target: 16, fast: true, tries: 30 }),
  L('O', 'Grand Opening', 'The whole town is here.', ['PTTF', 'MMMF', 'PGGF', 'SSSS', 'BBBB', 'RRRR'], { empty: 2, jars: [1], target: 18, fast: true, tries: 25 }),
  // 31–40: fog, over everything you already know
  L('S', 'Into the Fog', 'Lower layers hide in the fog until you uncover them.', cols(4), { empty: 2, fog: true, target: 9, tutorial: 'fog', tier: 'easy', minTrap: 0 }),
  L('S', 'Misty Morning', 'Pearls in the fog.', ['P', ...cols(4)], { empty: 2, fog: true, target: 12 }),
  L('O', 'Fog Counter', 'Customers in the fog.', ['PTTT', 'MMFF', 'SSSS', 'BBBB'], { empty: 2, fog: true, target: 10 }),
  L('S', 'Hidden Fizz', 'Soda and a half jar, hidden.', ['F', ...cols(5)], { empty: 2, jars: [2], fog: true, target: 15 }),
  L('S', 'Tall Mist', 'A tall jar in the fog.', ['P', ...cols(5)], { empty: 1, tall: 1, fog: true, target: 16 }),
  L('S', 'Locked Mist', 'A locked helper opens after two cups.', cols(7), { empty: 1, lockEmpty: [2], fog: true, target: 19, fast: true, tries: 25 }),
  L('O', 'Night Tea', 'Layered tea in the fog.', ['KKWW', 'PKKK', 'WWWW', 'TTTT', 'MMMM'], { empty: 2, jars: [1], fog: true, target: 13, tries: 30 }),
  L('S', 'Cracked Mist', 'Pearls, soda and a cracked cup in the fog.', ['P', 'F', ...cols(4)], { empty: 2, cracked: [4], fog: true, target: 15, fast: true, tries: 30 }),
  L('S', 'Foggy Vault', 'Eight flavours, a vault, all hidden.', cols(8), { empty: 2, lockDealt: [2], fog: true, target: 21, fast: true, tries: 25 }),
  L('S', 'Fog Boss', 'Pearls, fog and a half jar.', ['P', ...cols(6)], { empty: 1, jars: [2], fog: true, target: 20, fast: true, tries: 25 }),
];
// 41–80: everything, rotating through mixes so no two neighbours share a setup, shelves growing.
const ORDER_SETS = [
  ['PTTT', 'MMFF', 'SSSS', 'PGGG', 'BBBB'], ['KKWW', 'PKKK', 'WWWF', 'TTTT', 'MMMM'], ['PTTF', 'PMMF', 'PGGF', 'SSSS', 'BBBB', 'RRRR'],
  ['TTTT', 'MMMM', 'GGGG', 'SSSS', 'BBBB', 'RRRR'], ['PKKK', 'KKWW', 'WWWW', 'PTTT', 'GGGF', 'SSSS'],
];
const MIXES = [
  (n, k) => L('S', 'Night Market', `Pearls and ${n - 1} flavours.`, ['P', ...cols(n - 1)], { empty: 2, target: n * 3, fast: true, tries: 25 }),
  (n, k) => L('S', 'Moon & Fizz', 'Pearls, soda and tight jars.', ['P', 'F', ...cols(Math.min(n - 2, 5))], { empty: 1, jars: [2], target: n * 3, fast: true, tries: 25 }),
  (n, k) => L('O', 'Lantern Line', 'A long queue tonight.', ORDER_SETS[k % ORDER_SETS.length], { empty: 2, jars: k % 2 ? [1] : undefined, target: 16, fast: true, tries: 20 }),
  (n, k) => L('S', 'Locked Pantry', 'A half jar and a locked helper.', cols(n), { empty: 1, jars: [2], lockEmpty: [2], target: n * 3, fast: n > 6, tries: 25 }),
  (n, k) => L('S', 'Moonlit Fog', 'Soda and a tall jar in the fog.', ['F', ...cols(n - 1)], { empty: 1, tall: 1, fog: true, target: n * 3, fast: true, tries: 25 }),
  (n, k) => L('S', 'Starlit Shelf', 'A cracked cup and a single jar.', cols(n), { empty: 2, cracked: [5], jars: [1], target: n * 3, fast: n > 6, tries: 25 }),
  (n, k) => L('S', 'Pearl Market', 'Pearls, a tall jar and a vault.', ['P', ...cols(n - 1)], { empty: 1, tall: 1, lockDealt: [2], target: n * 3, fast: true, tries: 25 }),
  (n, k) => L('O', 'Midnight Rush', 'Customers in the fog.', ORDER_SETS[(k + 2) % ORDER_SETS.length], { empty: 2, fog: true, target: 16, fast: true, tries: 20 }),
];
for (let k = 0; N < 80; k++) {
  const n = Math.min(9, 6 + Math.floor((N - 40) / 10));   // 6 → 9 flavours over levels 41–80
  if ((N + 1) % 10 === 0) { PACK.push(L('S', ['Boss Night', 'Boss Moon', 'Boss Stars', 'Grand Finale'][Math.floor((N - 40) / 10)], `Pearls, ${n} flavours, a half jar and a locked helper.`, ['P', ...cols(n)], { empty: 1, jars: [2], lockEmpty: [2], target: (n + 1) * 3, fast: true, tries: 20 })); continue; }
  const lvl = MIXES[k % MIXES.length](n, k);
  const round = Math.floor(k / MIXES.length);
  if (round) lvl.title += ' ' + ['II', 'III', 'IV', 'V', 'VI'][round - 1];      // Night Market II, III…
  PACK.push(lvl);
}

const { coverage } = require('./concepts');
// ---- Experiments: try-out levels for new ideas (Settings ▸ Developer mode ▸ level map) ---------
const EXPERIMENTS = [
  S('X1', 'Fat Jar: pairs', 'Experimental: the fat jar only takes and gives two layers at a time.', cols(4), 1, 12, { fat: [{ cap: 6, rule: 'pairs' }], tries: 60 }),
  S('X2', 'Fat Jar: one-way', 'Experimental: whatever goes into the fat jar stays there.', cols(5), 1, 13, { fat: [{ cap: 4, rule: 'oneway' }], tier: 'tough', minTrap: 20, tries: 80 }),
  S('X3', 'Fat Jar: pairs+', 'Experimental: pairs, with pearls and a half jar.', ['P', ...cols(4)], 1, 14, { fat: [{ cap: 6, rule: 'pairs' }], jars: [2], tries: 60 }),
];

function generate(spec) {
  // If no deal reaches the difficulty floor, relax it (half, then none) rather than failing.
  const floors = spec.minTrap ? [spec.minTrap, Math.floor(spec.minTrap / 2), 0] : [0];
  for (const floor of floors) {
    try { const lvl = generateWith({ ...spec, minTrap: floor }); if (floor !== (spec.minTrap || 0)) lvl.stats.floorRelaxedTo = floor; return lvl; }
    catch (e) { if (floor !== 0) continue; }
  }
  // Still nothing fair and solvable: give the shelf one more spare cup and try once more.
  const lvl = generateWith({ ...spec, minTrap: 0, empty: (spec.empty || 0) + 1 });
  lvl.stats.extraSpareCup = true;
  return lvl;
}

function generateWith(spec) {
  let best = null;
  const tier = spec.tier || 'normal';
  const cap = STUCK_CAP[tier];
  for (let seed = 1; seed <= (spec.tries || 120); seed++) {
    const r = rng(seed * 7919 + [...spec.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 17)); // whole id, any length
    const lvl = spec.kind === 'sort' ? buildSort(spec, r) : buildOrders(spec, r);
    if (!lvl) continue;
    const casual = Boba.casualStuckRate(lvl, 150, rng(seed));
    if (casual > cap) continue; // too punishing without an ad
    if (spec.minTrap && Boba.trapRate(lvl, 150, rng(seed + 99)) < spec.minTrap) continue; // too forgiving for this point in the game
    let sol = lvl.cups.length <= 8 && !spec.fast ? Boba.solve(lvl, 250000) : { solvable: null };
    if (sol.solvable === null) sol = Boba.solveAny(lvl, 400000); // proves solvable; par = its move count
    if (!sol.solvable || sol.optimal < 3) continue;
    const score = Math.abs(sol.optimal - spec.target);
    if (!best || score < best.score) best = { score, seed, lvl, sol };
    if (score <= (sol.exact === false ? 2 : 0)) break;
  }
  if (!best) throw new Error(`No deal for ${spec.id} with casual stuck ≤ ${cap}% and random dead-ends ≥ ${spec.minTrap || 0}%`);
  const trap = Boba.trapRate(best.lvl, 300, rng(best.seed));
  const casual = Boba.casualStuckRate(best.lvl, 400, rng(best.seed + 1));
  const { kind, colors, empty, extraCups, tries, target, jars, minTrap, tall, cracked, lockEmpty, lockDealt, fog, fat, fast, ...meta } = spec;
  return {
    ...meta,
    tier,
    ...best.lvl,
    stats: { optimal: best.sol.optimal, target, branching: best.sol.branching, statesSearched: best.sol.states, casualStuckPct: casual, randomPlayStuckPct: trap, seed: best.seed },
    solution: best.sol.path,
  };
}

const only = process.argv.slice(2);
const previous = only.length ? require('./levels.json') : [];
// Cache finished levels by their spec so reruns only redo what changed (levels.cache.json, not shipped).
const cacheFile = path.join(__dirname, 'levels.cache.json');
let cache = {};
try { cache = JSON.parse(fs.readFileSync(cacheFile, 'utf8')); } catch {}
const failed = [];
const build = (spec) => {
  const sig = JSON.stringify(spec);
  if (!only.length && cache[spec.id] && cache[spec.id].sig === sig) { console.log(`${spec.id.padEnd(4)} (cached)`); return cache[spec.id].level; }
  if (only.length && !only.includes(spec.id)) return previous.find((l) => l.id === spec.id);
  const t0 = Date.now();
  let lvl;
  try { lvl = generate(spec); } catch (e) { failed.push(spec.id); console.log(`${spec.id.padEnd(4)} FAILED: ${e.message}`); return null; }
  cache[spec.id] = { sig, level: lvl };
  fs.writeFileSync(cacheFile, JSON.stringify(cache));
  const s = lvl.stats;
  console.log(`${lvl.id.padEnd(4)} ${lvl.title.padEnd(16)} optimal=${String(s.optimal).padStart(2)} (target ${s.target})  branching=${s.branching}  casual stuck=${s.casualStuckPct}% (cap ${STUCK_CAP[lvl.tier]}%)  random stuck=${s.randomPlayStuckPct}%  [${Date.now() - t0}ms]`);
  return lvl;
};
const levels = PACK.map(build);
const experiments = EXPERIMENTS.map(build);

const gaps = coverage(levels);
if (gaps.length) { console.log('\nCoverage gaps:\n  ' + gaps.join('\n  ')); process.exit(1); }
if (failed.length) { console.log(`\n${failed.length} level(s) failed: ${failed.join(', ')}. Finished levels are cached; adjust the specs and rerun.`); process.exit(1); }
const out = path.join(__dirname, 'levels');
fs.writeFileSync(out + '.json', JSON.stringify(levels, null, 2) + '\n');
fs.writeFileSync(path.join(__dirname, 'experiments.json'), JSON.stringify(experiments, null, 2) + '\n');
fs.writeFileSync(out + '.js', '// Generated by generate.js — do not edit.\nwindow.LEVELS = ' + JSON.stringify(levels) + ';\nwindow.EXPERIMENTS = ' + JSON.stringify(experiments) + ';\n');
console.log(`\nWrote ${levels.length} levels + ${experiments.length} experiments to levels.json / experiments.json / levels.js`);
