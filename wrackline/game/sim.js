/* Age of Crab battle rules. No drawing, no clock, no Math.random: the same seed and
   the same orders always give the same match. State is plain JSON so it can be saved.
   Side 0 is the player (bottom, marches up). Side 1 is the rival (top, marches down). */
(function (root) {
'use strict';

const RunKit = root.Run || require('./run.js');

const DT = 1 / 30;
const MID = 140, FRONT = 94;            // castle fronts sit 94 px either side of the middle
const LANE = { x0: 34, x1: 146, cx: 90 };
const CAP = 14;                          // most creatures a side can field at once

/* tide: what high water does to a creature.
   swept = dragged home and cannot fight, holds = stands firm, swims = faster and stronger.
   wary creatures stand still and stop attacking while they are in deep water
   near: a shooter this close to an enemy can only pinch, for a third of its damage
   knock: how far a hit shoves whoever it lands on
   sneak: walks past everyone unnoticed, going for shooters and the castle, until its first pinch
   far and bite: how much of the damage from shots and from close fighting gets through */
const UNITS = {
  nipper:  { name: 'Nipper',   hp: 62,  dmg: 9,  rate: 0.8, range: 6,  speed: 22, cost: 20,  cd: 1.4, r: 6,  tide: 'swept',
             blurb: 'Cheap little crab. Good in a crowd.' },
  squirt:  { name: 'Squirt',   hp: 36,  dmg: 11, rate: 1.3, range: 50, speed: 18, cost: 32,  cd: 2.2, r: 5,  tide: 'swept', shot: 'drop',
             blurb: 'Spits water from behind the line.' },
  limpet:  { name: 'Limpet',   hp: 280, dmg: 10,  rate: 1.1, range: 6,  speed: 13, cost: 52,  cd: 5,   r: 8,  tide: 'holds',
             blurb: 'A stubborn wall. The tide cannot move it.' },
  runner:  { name: 'Sanderling', hp:  72, dmg: 8, rate: 0.55, range: 7, speed: 44, cost: 40,  cd: 3,   r: 6,  tide: 'swept', loot: 2,
             blurb: 'Very fast. Shells it grabs count double.' },
  urchin:  { name: 'Urchin',   hp: 190, dmg: 19, rate: 1.3, range: 8,  speed: 15, cost: 76,  cd: 6,   r: 8,  tide: 'holds', splash: 18, thorns: 3,
             blurb: 'Hits everyone near it. Hurts to bite.' },
  eel:     { name: 'Eel',      hp: 142, dmg: 17, rate: 0.8, range: 9,  speed: 17, cost: 64,  cd: 5,   r: 7,  tide: 'swims',
             blurb: 'Slow on sand. Fast and fierce in water.' },
  oldclaw: { name: 'Old Claw', hp: 570, dmg: 40, rate: 1.4, range: 9,  speed: 12, cost: 145, cd: 12,  r: 12, tide: 'holds', siege: 1.5,
             blurb: 'Giant lobster. Breaks castles.' },
  fiddler: { name: 'Fiddler',  hp: 130, dmg: 30, rate: 2.2, range: 74, speed: 15, cost: 122, cd: 9,  r: 9,  tide: 'holds', wary: true, near: 11, splash: 20, shot: 'pebble',
             blurb: 'Slings pebbles at a whole group. Helpless up close or in deep water.' },
  sponge:  { name: 'Sponge Crab', hp: 190, dmg: 11, rate: 1, range: 6, speed: 17, cost: 48, cd: 4, r: 8, tide: 'holds', far: 0.35, bite: 1.35,
             blurb: 'Soaks up shots, spray and buckets. Weak to bites.' },
  boxer:   { name: 'Boxer Crab', hp: 170, dmg: 16, rate: 1, range: 7, speed: 19, cost: 54, cd: 4, r: 7, tide: 'swept', knock: 11,
             blurb: 'Every punch knocks its target back.' },
  mantis:  { name: 'Mantis Shrimp', hp: 145, dmg: 98, rate: 2.7, range: 8, speed: 19, cost: 86, cd: 7, r: 7, tide: 'swims',
             blurb: 'Rare but enormous punches. Fells big creatures.' },
  decor:   { name: 'Decorator', hp: 95, dmg: 14, rate: 0.9, range: 6, speed: 20, cost: 50, cd: 5, r: 6, tide: 'holds', sneak: true,
             blurb: 'Dressed as seaweed. Slips past to pinch shooters and castles.' },
  hermit:  { name: 'Hermit',   hp: 155, dmg: 9,  rate: 0.9, range: 6,  speed: 17, cost: 50,  cd: 4,   r: 7,  tide: 'holds', becomes: 'bare',
             blurb: 'Loses its shell and keeps on fighting.' },
  star:    { name: 'Starfish', hp: 130, dmg: 0,  rate: 1.0, range: 20, speed: 17, cost: 68,  cd: 8,   r: 6,  tide: 'holds', heal: 6,
             blurb: 'Heals the three most hurt friends nearby.' },
  turtle:  { name: 'Old Turtle', hp: 640, dmg: 24, rate: 1.5, range: 8, speed: 10, cost: 145, cd: 13, r: 12, tide: 'holds', shelter: 36,
             blurb: 'Friends beside it are safe from the tide.' },
  /* Bosses come down to the sand themselves once their castle is half gone. */
  bmudge:  { name: 'Mudge',         hp: 760, dmg: 26, rate: 1.5, range: 9,  speed: 9,  cost: 300, cd: 99, r: 14, tide: 'holds', boss: true, blurb: 'A wall with a temper.' },
  bbrack:  { name: 'Captain Brack', hp: 600, dmg: 46, rate: 1.4, range: 10, speed: 12, cost: 300, cd: 99, r: 14, tide: 'holds', boss: true, siege: 1.3, blurb: 'Leads the charge.' },
  bgale:   { name: 'Auntie Gale',   hp: 470, dmg: 34, rate: 1,   range: 9,  speed: 21, cost: 300, cd: 99, r: 12, tide: 'holds', boss: true, blurb: 'Fast, and furious.' },
  bocta:   { name: 'Queen Octavia', hp: 880, dmg: 36, rate: 1.1, range: 13, speed: 11, cost: 300, cd: 99, r: 15, tide: 'swims', boss: true, siege: 1.2, blurb: 'Eight arms and no patience.' },
  bare:    { name: 'Bare Hermit', hp: 48, dmg: 9, rate: 0.7, range: 6, speed: 30, cost: 20,  cd: 9,   r: 5,  tide: 'swept', hidden: true,
             blurb: 'No shell, no fear.' },
  breakwater: { name: 'Breakwater', hp: 260, dmg: 0, rate: 9, range: 0, speed: 0, cost: 45, cd: 26, r: 14, tide: 'holds', life: 30,
             blurb: 'Driftwood wall. Creatures behind it are safe from the tide.' }
};
const START = ['nipper', 'squirt'];
const GROW = [
  { name: 'Shell Fort',      cost: 80,  pick: ['limpet', 'runner', 'hermit', 'sponge', 'boxer'] },
  { name: 'Driftwood Keep',  cost: 140, pick: ['urchin', 'eel', 'star', 'mantis', 'decor'] },
  { name: 'Pearl Citadel',   cost: 200, pick: ['oldclaw', 'fiddler', 'turtle'] }
];
const CASTLE = { hp: 620, perTier: 160, range: 60, dmg: 18, splash: 22, dmgTier: 3, rate: 0.9 };
const INCOME = { base: 4.3, tier: 1.3 };
const TIDE = { first: 22, low: 25, warn: 8, rise: 3, hold: 5, ebb: 3,
               reach: [42, 60, 80, 54, 84, 68], king: 5, kingReach: 118, kingDps: 26, sweep: 2 };
const SHELTER = 58;                      // how far a breakwater's lee stretches

/* The bucket: each side can lob one at any spot. It lands after `fly` seconds, so aim ahead of whatever is walking. */
const BUCKET = { cd: 10, fly: 0.75, dmg: 26, r: 25, push: 16, first: 5 };
const GULL = { every: 13, hover: 2.2, speed: 30, grab: 13 };
/* What a beach may change. Everything here applies to both sides alike. */
const RULES = { low: TIDE.low, first: TIDE.first, reach: TIDE.reach, king: TIDE.king, loot: 1, shells: 55, half: null, fog: false, gull: false, rip: false, night: false };

/* The two beaches. Tide Runs and quick matches are played on whichever one is picked; `skip` lists twists that would say nothing new there. */
const BEACHES = [
  { id: 'pail', name: 'Pail Cove', text: 'Sunny sand and ordinary tides.', rules: {}, skip: [] },
  { id: 'gull', name: 'Gull Point', text: 'Gulls snatch small creatures. Shells pay double.', rules: { night: true, gull: true, loot: 2 }, skip: ['gull', 'loot'] }
];
const beachOf = id => BEACHES.find(b => b.id === id) || BEACHES[0];
const twistsFor = id => TWISTS.filter(t => !beachOf(id).skip.includes(t.id));
/* Boss moves. Each is announced first, so there is a moment to answer it. */
const BOSS = {
  mudge: { first: 9, every: 21, tell: 1.6, name: 'Mudslide',  text: 'Creatures in the mud slow down.', last: 7, half: 20, slow: 0.4 },
  brack: { first: 11, every: 21, tell: 1.9, name: 'Broadside', text: 'Cannonballs land in the circles.', dmg: 28, r: 17, balls: 3 },
  gale:  { first: 11, every: 20, tell: 1.5, name: 'Big Gust',  text: 'It blows creatures back. A Breakwater shelters them.', last: 1.5, push: 34, heavy: 14 },
  octa:  { first: 10, every: 19, tell: 2, name: 'Long Arms', text: 'They toss your biggest creatures home. A Breakwater shelters them.', dmg: 22, toss: 78, arms: 3 }
};

const home = side => (side === 0 ? 1 : -1);
const frontY = side => MID + home(side) * FRONT;

function rnd(s) {                        // mulberry32
  s.rng = (s.rng + 0x6D2B79F5) | 0;
  let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function create(seed, opts) {
  opts = opts || {};
  const R = Object.assign({}, RULES, opts.rules);
  const side = mult => ({ shells: R.shells, tier: 0, hand: START.slice(), hp: CASTLE.hp, max: CASTLE.hp, cds: {}, squirt: 0, bucket: BUCKET.first,
    mult: mult || 1, stats: { sent: 0, lost: 0, loot: 0, swept: 0 } });
  const s = { v: 2, rules: R, rng: seed | 0, t: 0, id: 1, sides: [side(opts.mult0), side(opts.mult1)], units: [], loot: [], shots: [], balls: [], snacks: [],
    tide: { phase: 'low', left: R.first, level: -10, reach: R.reach[0], n: 0, mark: 0, rip: R.rip ? -1 : 0 }, gull: R.gull ? { wait: GULL.every, hover: 0, x: 0, y: 0, to: 0 } : null, over: null, ev: [] };
  // Each growth offers three of its creatures, the same three to both sides, drawn apart from the match's own dice.
  const draw = { rng: (seed | 0) ^ 0x5bd1e995 }; s.deal = GROW.map(g => { const l = g.pick.slice(); while (l.length > 3) l.splice(Math.floor(rnd(draw) * l.length), 1); return l; });
  if (opts.boss) s.boss = { kind: opts.boss, wait: BOSS[opts.boss].first, tell: 0, last: 0, at: [] };
  return s;
}

/* What a side's Tide Run charms are worth here. Always 0 outside a run. */
const charm = (s, side, id) => s.run ? run.has(s, side, id) : 0;
const isKing = s => s.tide.n >= s.rules.king;
const cost = (s, type, side) => s.run && type !== 'breakwater' ? Math.max(5, Math.round(price(s, type) * run.costMult(s, side || 0, type))) : price(s, type);
const price = (s, type) => (s.rules.half === type ? Math.round(UNITS[type].cost / 2) : UNITS[type].cost);
const growCost = (s, side) => { const p = s.sides[side]; return p.tier > 2 ? 0 : GROW[p.tier].cost; };
const options = (s, tier) => (s.deal ? s.deal[tier] : GROW[tier].pick);
/* +1 when the current carries this side toward the rival, -1 when it carries it home */
const drift = (s, side) => (s.tide.rip ? s.tide.rip * -home(side) : -1);
const flooded = (s, y) => Math.abs(y - MID) < s.tide.level;

function sheltered(s, u) {
  for (const b of s.units) if (b.type === 'breakwater' && b.side === u.side) {
    const d = (u.y - b.y) * home(u.side);
    if (d > -6 && d < SHELTER) return true;
  } else if (b.type === 'turtle' && b.side === u.side && Math.hypot(b.x - u.x, b.y - u.y) < UNITS.turtle.shelter) return true;
  return false;
}

/* ---------- orders ---------- */
function count(s, side) { let n = 0; for (const u of s.units) if (u.side === side && u.type !== 'breakwater') n++; return n; }

function whyNot(s, side, type) {
  const p = s.sides[side], d = UNITS[type];
  if (s.over) return 'over';
  if (type === 'breakwater' ? s.run && run.noWall(s, side) : !p.hand.includes(type)) return 'locked';
  if ((p.cds[type] || 0) > 0) return 'wait';
  if (p.shells < cost(s, type, side)) return 'shells';
  if (type === 'breakwater') return leader(s, side) ? null : 'empty';
  return count(s, side) >= CAP ? 'full' : null;
}
/* the breakwater goes up just ahead of the front creature, but never on the rival's doorstep */
function leader(s, side) {
  let best = null;
  for (const u of s.units) if (u.side === side && u.type !== 'breakwater')
    if (!best || (u.y - best.y) * home(side) < 0) best = u;
  return best;
}
function add(s, side, type, x, y) {
  const d = UNITS[type];
  const u = { id: s.id++, side, type, x, y, lx: x, hp: d.hp, max: d.hp, cd: 0.3, hurt: 0, act: 0, st: 'walk', face: side ? 1 : -1, age: 0 };
  s.units.push(u);
  return u;
}
function send(s, side, type) {
  if (whyNot(s, side, type)) return false;
  const p = s.sides[side], d = UNITS[type];
  p.shells -= cost(s, type, side); p.cds[type] = d.cd * (type === 'breakwater' ? 1 : Math.pow(0.7, charm(s, side, 'drum')));
  if (type === 'breakwater') {
    const l = leader(s, side), h = home(side);
    let y = l.y - h * 12;
    const lim = frontY(1 - side) + h * 34;                       // keep clear of the rival castle
    if ((y - lim) * h < 0) y = lim;
    const mine = frontY(side) - h * 14;
    if ((y - mine) * h > 0) y = mine;
    add(s, side, type, LANE.cx, y);
  } else {
    const u = add(s, side, type, LANE.x0 + 14 + rnd(s) * (LANE.x1 - LANE.x0 - 28), frontY(side) + home(side) * 8);
    p.stats.sent++; if (s.run) run.onSend(s, u, true);
  }
  s.ev.push({ k: 'send', side, type });
  return true;
}
/* Seconds of rest a side may owe and still throw again: Captain Bea keeps a second bucket ready. */
const spare = (s, side) => (s.run ? run.spare(s, side) : 0);
/* why: null when the bucket can fly there */
const noBucket = (s, side, y) => s.over || (s.run && s.run.phase !== 'fight') ? 'over' : s.sides[side].bucket > spare(s, side) ? 'wait' : (y - frontY(1 - side)) * home(side) < 6 || (y - frontY(side)) * home(side) > 20 ? 'far' : null;
/* Which power a side has: the bucket, unless its Tide Run picked another. p.bucket is the rest it still owes, whichever it is. */
const powerOf = (s, side) => (s.run ? run.powerOf(s, side) : 'bucket');
const rest = (s, side) => run.POWERS[powerOf(s, side)].cd * (s.run ? run.bucket(s, side).cd : 1);
/* why: null when the power would do something there */
function noPower(s, side, y) {
  const id = powerOf(s, side), why = noBucket(s, side, id === 'bucket' || id === 'snack' ? y : MID); if (why) return why;
  if (id === 'whistle' && !count(s, side)) return 'empty'; return id === 'moon' && s.tide.phase !== 'low' ? 'tide' : null;
}
function power(s, side, x, y) {
  const id = powerOf(s, side), p = s.sides[side]; if (id === 'bucket') return splash(s, side, x, y); if (noPower(s, side, y)) return false;
  s.balls = s.balls || []; s.snacks = s.snacks || []; p.bucket = Math.max(0, p.bucket) + rest(s, side); p.stats.thrown = (p.stats.thrown || 0) + 1; s.ev.push({ k: 'power', id, side, x, y }); run.act(s, side, id, Math.max(LANE.x0, Math.min(LANE.x1, x)), y); return true;
}
/* Where a side's power does most right now: {x, y, n}, n being how many creatures it would touch. Null when it would do nothing. */
function aim(s, side) {
  const id = powerOf(s, side), foes = s.units.filter(u => u.side !== side && u.type !== 'breakwater' && !hidden(u)), mine = s.units.filter(u => u.side === side && u.type !== 'breakwater');
  if (id === 'whistle') return mine.length ? { x: LANE.cx, y: MID, n: mine.filter(u => u.st === 'fight').length } : null;
  if (id === 'moon') { const n = foes.filter(u => run.tideOf(s, u) === 'swept' && Math.abs(u.y - MID) < Math.max(s.tide.reach, 60) - 4 && !sheltered(s, u)).length; return s.tide.phase === 'low' && n ? { x: LANE.cx, y: MID, n } : null; }
  let best = null, top = 0; for (const u of foes) { if ((id === 'bucket' || id === 'snack') && noBucket(s, side, u.y) === 'far') continue; const r = id === 'snack' ? 44 : BUCKET.r, n = foes.filter(e => (id === 'ball' ? Math.abs(e.x - u.x) < 20 : Math.hypot(e.x - u.x, e.y - u.y) < r)).length, w = n + Math.abs(u.y - frontY(1 - side)) / 200; if (w > top) { top = w; best = { x: u.x, y: u.y, n }; } }
  return best;
}
function stepPowers(s) {
  for (const b of s.balls || []) {
    b.y -= home(b.side) * 78 * DT; const far = frontY(1 - b.side);
    for (const u of s.units) if (u.side !== b.side && !b.hit.includes(u.id) && Math.hypot(u.x - b.x, u.y - b.y) < b.r + UNITS[u.type].r * 0.6) {
      const h = home(u.side), wood = u.type === 'breakwater', dmg = b.dmg * (wood ? 4 : 1); b.hit.push(u.id); hurt(s, u, dmg, true); s.ev.push({ k: 'num', x: u.x, y: u.y, val: Math.round(dmg) }, { k: 'hit', x: u.x, y: u.y, type: 'ball' });
      if (wood) continue; u.y += h * (u.max > 260 ? 14 : 30); if ((u.y - frontY(u.side)) * h > 0) u.y = frontY(u.side); if (b.ice) u.chill = 4; if (b.freeze && flooded(s, u.y)) u.froze = 3;
    }
    if ((b.y - far) * home(b.side) <= 4) { b.gone = true; hitCastle(s, 1 - b.side, b.dmg, b.x); }
  }
  if (s.balls && s.balls.length) s.balls = s.balls.filter(b => !b.gone);
  for (const c of s.snacks || []) if ((c.left -= DT) <= 0 && c.ice) for (const u of s.units) if (u.side !== c.side && u.type !== 'breakwater' && Math.hypot(u.x - c.x, u.y - c.y) < c.r) u.chill = 4;
  if (s.snacks && s.snacks.length) s.snacks = s.snacks.filter(c => c.left > 0);
}
const treat = (s, u) => (s.snacks && s.snacks.length ? s.snacks.find(c => c.side !== u.side && Math.hypot(u.x - c.x, u.y - c.y) < c.r) : null);
function splash(s, side, x, y) {
  if (powerOf(s, side) !== 'bucket') return power(s, side, x, y);
  if (noBucket(s, side, y)) return false; x = Math.max(LANE.x0, Math.min(LANE.x1, x)); const B = s.run ? run.bucket(s, side) : { cd: 1 }; s.sides[side].bucket = Math.max(0, s.sides[side].bucket) + BUCKET.cd * B.cd; s.sides[side].stats.thrown = (s.sides[side].stats.thrown || 0) + 1;
  for (const [off, k] of B.storm ? [[0, 1], [-34, 0.6], [34, 0.6]] : [[0, 1]]) s.shots.push({ kind: 'bucket', side, type: null, dmg: BUCKET.dmg * k, x: LANE.cx, y: frontY(side), sx: LANE.cx, sy: frontY(side), tx: x + off, ty: y, to: 0, k: 0, dur: BUCKET.fly + (off ? 0.12 : 0) }); s.ev.push({ k: 'throw', side }); return true;
}
function soak(s, q) {
  const h = home(1 - q.side), B = s.run ? run.bucket(s, q.side) : { dmg: 1, r: 1, chill: 0 }; let n = 0;
  for (const u of s.units) if (u.side !== q.side && Math.hypot(u.x - q.tx, u.y - q.ty) < BUCKET.r * B.r + UNITS[u.type].r * 0.5) { const had = u.hp; hurt(s, u, q.dmg * B.dmg, true); s.ev.push({ k: 'num', x: u.x, y: u.y, val: Math.round(had - u.hp) }); n++; if (B.chill) u.chill = B.chill; if (B.freeze && flooded(s, u.y) && u.type !== 'breakwater') u.froze = 3; if (UNITS[u.type].tide === 'swept') { const lim = frontY(u.side); u.y += h * BUCKET.push; if ((u.y - lim) * h > 0) u.y = lim; } }
  if (B.wake) for (const u of s.units) if (u.side === q.side && u.type !== 'breakwater' && Math.hypot(u.x - q.tx, u.y - q.ty) < BUCKET.r * B.r + 6) { u.pep = B.wake; if (B.heal) u.hp = Math.min(u.max, u.hp + u.max / 3); }
  s.ev.push({ k: 'soak', x: q.tx, y: q.ty, side: q.side, n, big: B.r, ice: !!B.chill });
}
function canGrow(s, side) { const p = s.sides[side]; return !s.over && !s.run && p.tier < 3 && p.shells >= growCost(s, side); }
function grow(s, side, which) {
  if (!canGrow(s, side)) return false;
  const p = s.sides[side], type = options(s, p.tier)[which];
  if (!type) return false;
  p.shells -= growCost(s, side); p.hand.push(type); p.tier++;
  p.max += CASTLE.perTier; p.hp += CASTLE.perTier;
  s.ev.push({ k: 'grow', side, type });
  return true;
}

/* ---------- one step ---------- */
function dropLoot(s, x, y, val, pearl, sea) { s.loot.push({ sea: !!sea, id: s.id++, x, y, val, pearl: !!pearl, look: s.id % 3, age: 0 }); }

function stepTide(s) {
  const t = s.tide;
  t.left -= DT;
  if (t.phase === 'low') { t.level = -10; }
  else if (t.phase === 'rise') t.level = -10 + (t.reach + 10) * ease(1 - t.left / TIDE.rise);
  else if (t.phase === 'hold') {
    t.level = t.reach + Math.sin(s.t * 3) * 1.5;
    if (isKing(s) && !t.called) {
      const dps = TIDE.kingDps * (1 + (t.n - TIDE.king) * 0.8);
      for (const p of s.sides) p.hp -= dps * DT;
    }
  }
  else t.level = -10 + (t.reach + 10) * ease(t.left / TIDE.ebb);
  if (t.left > 0) return;
  if (t.phase === 'low') { t.phase = 'rise'; t.left = TIDE.rise; s.ev.push({ k: 'rise', king: isKing(s) }); }
  else if (t.phase === 'rise') { t.phase = 'hold'; t.left = TIDE.hold; if (s.run) run.onHigh(s); }
  else if (t.phase === 'hold') { t.phase = 'ebb'; t.left = TIDE.ebb; s.ev.push({ k: 'ebb' }); }
  else {
    // The sea leaves shells between the two wrack lines, mirrored so neither side is favoured.
    t.mark = Math.min(t.reach, FRONT - 8);
    const pairs = 3 + Math.round(t.reach / 22), span = Math.min(t.reach, 86) - 8;
    for (let i = 0; i < pairs; i++) {
      const v = Math.round(5 * s.rules.loot), dx = (rnd(s) - 0.5) * 100, dy = 8 + rnd(s) * span;
      dropLoot(s, LANE.cx + dx, MID + dy, v, false, true); dropLoot(s, LANE.cx - dx, MID - dy, v, false, true);
    }
    dropLoot(s, LANE.cx + (rnd(s) - 0.5) * 50, MID, Math.round(20 * s.rules.loot), true, true);
    if (t.called) t.called = 0; else t.n++; t.phase = 'low'; t.left = s.rules.low; t.rip = -t.rip;
    t.reach = isKing(s) ? TIDE.kingReach : s.rules.reach[t.n % s.rules.reach.length];
    s.ev.push({ k: 'loot' });
  }
}
/* A gull circles over a small creature and snatches whatever small thing is under it. It has no favourites. */
function stepGull(s) {
  const g = s.gull, small = u => UNITS[u.type].tide === 'swept';
  if (g.hover <= 0) {
    g.wait -= DT; if (g.wait > 0) return;
    const prey = s.units.filter(u => small(u) && Math.abs(u.y - MID) < 78); if (!prey.length) { g.wait = 2; return; }
    const u = prey[Math.floor(rnd(s) * prey.length)]; g.to = u.id; g.x = u.x + (rnd(s) - 0.5) * 50; g.y = u.y + (rnd(s) - 0.5) * 30; g.hover = GULL.hover; s.ev.push({ k: 'gull' }); return;
  }
  g.hover -= DT; const u = s.units.find(e => e.id === g.to);
  if (u) { const dx = u.x - g.x, dy = u.y - g.y, k = Math.hypot(dx, dy) || 1, m = Math.min(k, GULL.speed * DT); g.x += dx / k * m; g.y += dy / k * m; }
  if (g.hover > 0) return;
  g.wait = GULL.every; let best = null, bd = GULL.grab;
  for (const e of s.units) if (small(e)) { const k = Math.hypot(e.x - g.x, e.y - g.y); if (k < bd) { bd = k; best = e; } }
  if (best) { s.units.splice(s.units.indexOf(best), 1); s.sides[best.side].stats.lost++; }
  s.ev.push({ k: 'snatch', x: g.x, y: g.y, type: best && best.type, side: best && best.side });
}
/* The boss across the beach. Its move only ever troubles the player's side. */
function stepBoss(s) {
  const b = s.boss, d = BOSS[b.kind], mine = s.units.filter(u => u.side === 0 && u.type !== 'breakwater');
  if (s.run && !b.out && s.sides[1].hp <= s.sides[1].max / 2) {
    b.out = true; b.tell = b.last = 0; b.at = []; const u = add(s, 1, 'b' + b.kind, LANE.cx, frontY(1) + 6); run.outfit(s, u); u.hp = u.max; s.ev.push({ k: 'boss-in', kind: b.kind, x: u.x, y: u.y });
  }
  if (b.out) return;
  if (b.last > 0) {
    b.last -= DT;
    if (b.kind === 'gale') for (const u of mine) if (!sheltered(s, u)) u.y = Math.min(frontY(0) + 4, u.y + (UNITS[u.type].tide === 'holds' ? d.heavy : d.push) * DT);
    return;
  }
  if (b.tell > 0) {
    b.tell -= DT; if (b.kind === 'octa') b.at = b.at.map(q => { const u = s.units.find(e => e.id === q.id); return u ? { id: u.id, x: u.x, y: u.y } : q; }); // the arms follow whoever they are after
    if (b.tell > 0) return;
    b.wait = d.every;
    if (b.kind === 'brack') { for (const q of b.at) { for (const u of s.units) if (u.side === 0 && Math.hypot(u.x - q.x, u.y - q.y) < d.r + UNITS[u.type].r * 0.5) hurt(s, u, d.dmg, true); s.ev.push({ k: 'boom', x: q.x, y: q.y, type: 'fiddler' }); } b.at = []; }
    else if (b.kind === 'octa') { for (const q of b.at) { const u = s.units.find(e => e.id === q.id); if (!u || sheltered(s, u)) continue; hurt(s, u, d.dmg); u.y = Math.min(frontY(0) + 4, u.y + d.toss); s.ev.push({ k: 'tossed', x: q.x, y: q.y }); } b.at = []; }
    else b.last = d.last;
    s.ev.push({ k: 'boss', kind: b.kind }); return;
  }
  b.wait -= DT; if (b.wait > 0) return;
  if (mine.length < 2) { b.wait = 2; return; }
  b.tell = d.tell; mine.sort((p, q) => p.y - q.y || p.id - q.id);
  if (b.kind === 'mudge') b.at = [{ x: LANE.cx, y: Math.min(frontY(0) - 30, mine[mine.length >> 1].y - 20) }];
  if (b.kind === 'brack') b.at = Array.from({ length: d.balls }, (_, i) => { const u = i ? mine[Math.floor(rnd(s) * mine.length)] : mine[0]; return { x: u.x + (rnd(s) - 0.5) * 14, y: u.y - 4 - (u.st === 'walk' ? UNITS[u.type].speed * d.tell * 0.6 : 0) }; });
  if (b.kind === 'octa') b.at = mine.filter(u => !sheltered(s, u)).sort((p, q) => q.hp - p.hp || p.id - q.id).slice(0, d.arms).map(u => ({ id: u.id, x: u.x, y: u.y }));
  s.ev.push({ k: 'tell', kind: b.kind });
}
const inMud = (s, u) => !!s.boss && s.boss.kind === 'mudge' && s.boss.last > 0 && u.side === 0 && Math.abs(u.y - s.boss.at[0].y) < BOSS.mudge.half;
const hidden = u => !!UNITS[u.type].sneak && !u.seen;
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

function hurt(s, u, dmg, far) { const d = UNITS[u.type]; if (s.run && far && d.far) run.soaked(s, u, dmg * (1 - d.far)); u.hp -= dmg * (far === undefined ? 1 : (far ? d.far : d.bite) || 1); u.hurt = 0.14; }

function land(s, side, type, dmg, x, y, target, far) {
  const d = UNITS[type];
  if (d.splash) {
    for (const e of s.units) if (e.side !== side && Math.hypot(e.x - x, e.y - y) < d.splash + UNITS[e.type].r) hurt(s, e, dmg, far);
    s.ev.push({ k: 'boom', x, y, type });
  } else if (target) { hurt(s, target, dmg, far); s.ev.push({ k: 'hit', x: target.x, y: target.y, type }); }
}

function step(s) {
  if (s.over || (s.run && s.run.phase !== 'fight')) return;
  s.t += DT; if (s.run) run.step(s);
  stepTide(s); if (s.gull) stepGull(s); if (s.boss) stepBoss(s); stepPowers(s);
  for (let i = 0; i < 2; i++) {
    const p = s.sides[i];
    p.shells = Math.min(999, p.shells + (s.run ? run.income(s, i) : INCOME.base + INCOME.tier * p.tier) * p.mult * DT);
    for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] -= DT;
    p.squirt -= DT; if (p.bucket > -9) p.bucket -= DT;
    if (p.squirt <= 0) {
      const far = u => Math.abs(u.y - frontY(i)), reach = CASTLE.range + charm(s, i, 'spout') * 8, near = s.units.filter(u => u.side !== i && far(u) < reach && !hidden(u)).sort((a, b) => far(a) - far(b));
      for (const best of near.slice(0, charm(s, i, 'barrel') ? 2 : 1)) {
        p.squirt = CASTLE.rate;
        s.shots.push({ kind: 'jet', side: i, type: null, dmg: CASTLE.dmg + CASTLE.dmgTier * p.tier + charm(s, i, 'spout') * 10, x: LANE.cx, y: frontY(i) + home(i) * 24, sx: LANE.cx, sy: frontY(i) + home(i) * 24, tx: best.x, ty: best.y, to: best.id, k: 0, dur: 0.35 });
      }
    }
  }

  const byId = new Map(); for (const u of s.units) byId.set(u.id, u);
  // Alternate who acts first so neither side gains from list order.
  const order = Math.round(s.t / DT) % 2 ? s.units.slice().reverse() : s.units.slice();
  for (const u of order) {
    if (u.hp <= 0) continue;
    const d = UNITS[u.type], h = home(u.side);
    u.age += DT; if (u.hurt > 0) u.hurt -= DT; if (u.act > 0) u.act -= DT; if (u.cd > 0) u.cd -= DT;
    if (u.type === 'breakwater') { u.hp -= u.max / d.life * DT * (s.run ? run.lasting(s, u.side) : 1); if (s.run) run.lookout(s, u); u.st = 'idle'; continue; }
    if (u.froze > 0) { u.froze -= DT; u.st = 'wait'; continue; }
    const wet = flooded(s, u.y);
    const tide = s.run ? run.tideOf(s, u) : d.tide;
    if (wet && tide === 'swept' && !sheltered(s, u)) {
      if (u.st !== 'swept') { u.st = 'swept'; s.sides[u.side].stats.swept++; s.ev.push({ k: 'swept', x: u.x, y: u.y, side: u.side }); }
      const dir = s.tide.rip || h; u.y += dir * 30 * DT; u.hp -= TIDE.sweep * DT;
      const stop = frontY(u.side) - h * 2; if ((u.y - stop) * h > 0) u.y = stop;
      const far = frontY(1 - u.side) + h * (d.r + 1); if ((u.y - far) * h < 0) u.y = far;
      continue;
    }
    if (u.st === 'swept' && charm(s, u.side, 'surf')) u.pep = 12;
    if (d.wary && wet && tide !== 'swims' && !charm(s, u.side, 'flood') && !sheltered(s, u)) { u.st = 'wait'; continue; }
    let speed = d.speed * (u.sp || 1), power = u.pw || 1; const rate = d.rate * (u.rt || 1);
    if (charm(s, 1 - u.side, 'sticky') && (u.y - MID) * h < 0) speed *= 0.7;
    if (wet && charm(s, u.side, 'flood')) power *= 1.3;
    if (wet && tide === 'holds') speed *= 0.5;
    if (wet && tide === 'swims') { speed *= d.tide === 'swims' ? 2.6 : 1.6; power *= 1.5; }

    if (s.run) power *= run.nerve(s, u.side);
    if (u.pep > 0) { u.pep -= DT; speed *= 1.7; power *= 1.25; if (u.cd > 0) u.cd -= DT * 0.6; }
    if (u.chill > 0) { u.chill -= DT; speed *= 0.4; }
    if (inMud(s, u)) speed *= BOSS.mudge.slow;

    const bait = treat(s, u);
    if (bait) { // nothing else matters while there is ice cream
      const dx = bait.x - u.x, dy = bait.y - u.y, k = Math.hypot(dx, dy); u.st = k > 11 ? 'walk' : 'wait';
      if (k > 11) { u.x += dx / k * speed * 1.5 * DT; u.y += dy / k * speed * 1.5 * DT; if (Math.abs(dx) > 3) u.face = dx < 0 ? -1 : 1; } continue;
    }
    let target = null, bd = Math.max(d.range + 16, 36);
    for (const e of s.units) if (e.side !== u.side && e.hp > 0 && !hidden(e) && !(hidden(u) && !UNITS[e.type].shot)) {
      const gap = Math.hypot(e.x - u.x, e.y - u.y) - d.r - UNITS[e.type].r;
      if (gap < bd) { bd = gap; target = e; }
    }
    // Small creatures stop at the water's edge instead of wading in.
    const edge = tide === 'swept' && !wet && drift(s, u.side) < 0 && s.tide.level > 0 && flooded(s, u.y - h * 7) && !sheltered(s, { side: u.side, y: u.y - h * 7 });
    const wall = Math.abs(u.y - frontY(1 - u.side)) - d.r;
    const hitWall = wall <= d.range && !(target && bd <= d.range);
    if (d.heal) {                                                // healers hang back and mend instead of fighting
      if (u.cd <= 0) {
        const hurtOnes = s.units.filter(e => e.side === u.side && e !== u && e.type !== 'breakwater' && e.hp > 0 && e.hp < e.max && Math.hypot(e.x - u.x, e.y - u.y) < 38).sort((a, b) => a.hp / a.max - b.hp / b.max || a.id - b.id).slice(0, 3);
        if (hurtOnes.length) { u.cd = rate; u.act = 0.28; for (const e of hurtOnes) { e.hp = Math.min(e.max, e.hp + d.heal * power); s.ev.push({ k: 'heal', x: e.x, y: e.y }); } }
      }
      if (target || wall < 40) { u.st = 'wait'; continue; }
    }
    if ((target && bd <= d.range) || hitWall) {
      u.st = 'fight';
      if (target && !hitWall) u.face = target.x < u.x ? -1 : 1;
      if (u.cd <= 0) {
        const first = hidden(u); u.seen = 1;
        u.cd = rate; u.act = 0.28; if (charm(s, u.side, 'leech')) u.hp = Math.min(u.max, u.hp + d.dmg * power * 0.25);
        const dmg = d.dmg * power * (first ? 3 : 1);
        if (hitWall) {
          const w = dmg * (d.siege || 1);
          if (d.shot) s.shots.push({ kind: d.shot, side: u.side, type: u.type, dmg: w, x: u.x, y: u.y, sx: u.x, sy: u.y - 6, tx: u.x, ty: frontY(1 - u.side) - h * 10, to: -1, k: 0, dur: 0.5 });
          else hitCastle(s, 1 - u.side, w, u.x);
        } else if (d.near && bd < d.near) {
          hurt(s, target, dmg * 0.35, false); s.ev.push({ k: 'hit', x: target.x, y: target.y, type: 'nipper' });
        } else if (d.shot) {
          for (let i = 0; i < (charm(s, u.side, 'twin') ? 2 : 1); i++) s.shots.push({ kind: d.shot, side: u.side, type: u.type, dmg, x: u.x, y: u.y, sx: u.x, sy: u.y - 6, tx: target.x + i * 7, ty: target.y, to: target.id, k: -i * 0.35, dur: d.shot === 'pebble' ? 0.8 : 0.4 });
        } else {
          land(s, u.side, u.type, dmg, d.splash ? u.x : target.x, d.splash ? u.y - h * 6 : target.y, target, false);
          if (d.knock && target.type !== 'breakwater') { const lim = frontY(target.side) - home(target.side) * 2; target.y -= h * d.knock * (s.run ? run.knock(s, u.side) : 1) / (target.max > 260 ? 3 : 1); if ((target.y - lim) * home(target.side) > 0) target.y = lim; if (s.run) run.crash(s, u, target, dmg); }
          const th = (UNITS[target.type].thorns || 0) + charm(s, target.side, 'thorns') * 6; if (th) hurt(s, u, th); if (s.run && target.hp <= 0) run.onFell(s, u);
        }
      }
    } else if (edge) {
      u.st = 'wait'; if (Math.abs(u.y - MID) < s.tide.level + 4 && s.tide.phase === 'rise') u.y += h * speed * DT;
    } else {
      u.st = wet && tide === 'swims' ? 'swim' : 'walk';
      let gx = u.lx, gy = u.y - h * 40;
      if (target) { gx = target.x; gy = target.y; }
      else {
        let ld = 34;
        for (const l of s.loot) { const k = Math.hypot(l.x - u.x, l.y - u.y); if (k < ld && (l.y - u.y) * h < 10) { ld = k; gx = l.x; gy = l.y; } }
      }
      const a = Math.atan2(gy - u.y, gx - u.x);
      u.x += Math.cos(a) * speed * DT; u.y += Math.sin(a) * speed * DT;
      if (Math.abs(gx - u.x) > 3) u.face = gx < u.x ? -1 : 1;
    }
    const lim = frontY(1 - u.side) + h * (d.r + 1);
    if ((u.y - lim) * h < 0) u.y = lim;
  }

  // Give allies elbow room.
  for (let i = 0; i < s.units.length; i++) for (let j = i + 1; j < s.units.length; j++) {
    const a = s.units[i], b = s.units[j];
    if (a.side !== b.side || a.type === 'breakwater' || b.type === 'breakwater') continue;
    let dx = b.x - a.x, dy = b.y - a.y; const need = UNITS[a.type].r + UNITS[b.type].r, dist = Math.hypot(dx * 0.7, dy) || 0.01; // wider than deep, so a crowd forms a line
    if (dist < need) {
      if (Math.abs(dx) < 0.5) dx = (a.id % 2 ? 0.5 : -0.5);
      const push = (need - dist) * 0.14;
      a.x -= dx / dist * push; b.x += dx / dist * push; a.y -= dy / dist * push * 0.5; b.y += dy / dist * push * 0.5;
    }
  }

  for (const q of s.shots) {
    const e = byId.get(q.to); if (e && e.hp > 0 && q.kind !== 'pebble') { q.tx = e.x; q.ty = e.y; }
    q.k += DT / q.dur;
    q.x = q.sx + (q.tx - q.sx) * q.k; q.y = q.sy + (q.ty - q.sy) * q.k;
    if (q.k >= 1) {
      if (q.kind === 'bucket') soak(s, q);
      else if (q.to === -1) hitCastle(s, 1 - q.side, q.dmg, q.tx);
      else if (q.type) land(s, q.side, q.type, q.dmg, q.tx, q.ty, e && e.hp > 0 ? e : null, true);
      else if (e && e.hp > 0) { // the castle's jet soaks a small group
        for (const n of s.units) if (n.side !== q.side && n !== e && Math.hypot(n.x - e.x, n.y - e.y) < CASTLE.splash) hurt(s, n, q.dmg * 0.6, true);
        hurt(s, e, q.dmg, true); s.ev.push({ k: 'hit', x: e.x, y: e.y, type: 'jet' }); }
    }
  }
  s.shots = s.shots.filter(q => q.k < 1);

  for (const u of s.units) {
    u.x = Math.max(LANE.x0, Math.min(LANE.x1, u.x));
    if (u.hp <= 0 && UNITS[u.type].becomes) {
      u.type = UNITS[u.type].becomes; u.hp = u.max = UNITS[u.type].hp; if (s.run) { run.outfit(s, u); u.hp = u.max; } u.cd = 0.5; s.ev.push({ k: 'crack', x: u.x, y: u.y, side: u.side });
    } else if (u.hp <= 0 && !(s.run && run.onDeath(s, u))) {
      if (u.type !== 'breakwater') {
        s.sides[u.side].stats.lost++;
        dropLoot(s, u.x, u.y, Math.max(2, Math.round(UNITS[u.type].cost * 0.12)));
      }
      s.ev.push({ k: 'die', x: u.x, y: u.y, type: u.type, side: u.side, big: u.big });
    }
  }
  s.units = s.units.filter(u => u.hp > 0);

  for (const l of s.loot) {
    l.age += DT;
    let best = null, bd = 11;
    for (const u of s.units) if (u.type !== 'breakwater' && u.st !== 'swept') { const k = Math.hypot(u.x - l.x, u.y - l.y); if (k < bd) { bd = k; best = u; } }
    if (best && s.run && run.moveIn(s, best)) l.gone = true;
    else if (best) {
      const p = s.sides[best.side], v = l.val * (UNITS[best.type].loot || 1) * (s.run ? run.lootMult(s, best.side) : 1);
      p.shells = Math.min(999, p.shells + v); p.stats.loot += v; l.gone = true; if (s.run) run.onPick(s, best.side, l);
      s.ev.push({ k: 'pick', x: l.x, y: l.y, side: best.side, val: v });
    }
  }
  s.loot = s.loot.filter(l => !l.gone && l.age < 60);

  const [a, b] = s.sides;
  if (a.hp <= 0 || b.hp <= 0) {
    s.over = { winner: a.hp >= b.hp ? 0 : 1, t: s.t };
    a.hp = Math.max(0, a.hp); b.hp = Math.max(0, b.hp);
    s.ev.push({ k: 'over', winner: s.over.winner });
  }
}
function hitCastle(s, side, dmg, x) { s.sides[side].hp -= dmg; s.ev.push({ k: 'wall', side, x, y: frontY(side), dmg }); }

/* ---------- rivals ----------
   They follow the player's rules exactly; only their income (mult) and wits differ. */
const RIVALS = [
  { id: 'mudge',  name: 'Mudge',         mood: 'Calm water',  mult: 0.72, think: 2.0, smart: 0,   greed: 0.25 },
  { id: 'brack',  name: 'Captain Brack', mood: 'Choppy',      mult: 1.0, think: 0.9, smart: 0.6, greed: 0.45 },
  { id: 'gale',   name: 'Auntie Gale',   mood: 'Storm',       mult: 1.1,  think: 0.5,      smart: 1,   greed: 0.6 }
];
function brain(r, picks) { return { wait: 1, want: null, saving: false, smart: r.smart, greed: r.greed, think: r.think, picks: picks || [] }; }

function think(s, side, b) {
  b.wait -= DT; if (b.wait > 0 || s.over) return;
  b.wait = b.think * (0.7 + rnd(s) * 0.6);
  const p = s.sides[side], h = home(side);
  let mine = 0, theirs = 0, danger = 0, front = 0, back = 0, healers = 0, shooters = 0, sponges = 0;
  for (const u of s.units) {
    if (u.type === 'breakwater') continue;
    const v = UNITS[u.type].cost * (0.4 + 0.6 * u.hp / u.max);
    if (u.side === side) { mine += v; if (UNITS[u.type].range > 20) back++; else front++; if (UNITS[u.type].heal) healers++; }
    else { theirs += v; if (UNITS[u.type].shot) shooters += v; if (UNITS[u.type].far) sponges += v; if (Math.abs(u.y - frontY(side)) < 75) danger += v; }
  }
  // Use the power on a crowd. The bucket flies a while, so it leads its target a little.
  if (b.smart && powerOf(s, side) !== 'bucket') { if (!(p.bucket > spare(s, side)) && rnd(s) < 0.25 + b.smart * 0.5) { const a = aim(s, side); if (a && a.n > (danger > 40 ? 0 : 1) && power(s, side, a.x, a.y)) return; } }
  else if (b.smart && !(p.bucket > 0) && rnd(s) < 0.25 + b.smart * 0.5) {
    let best = null, most = danger > 40 ? 1 : 2; for (const u of s.units) if (u.side !== side && u.type !== 'breakwater' && !noBucket(s, side, u.y)) { let n = 0; for (const e of s.units) if (e.side !== side && e.type !== 'breakwater' && Math.hypot(e.x - u.x, e.y - u.y) < BUCKET.r) n++; if (n > most) { most = n; best = u; } }
    if (best && splash(s, side, best.x + (rnd(s) - 0.5) * 24 * (1 - b.smart), best.y + (best.st === 'walk' ? h * UNITS[best.type].speed * BUCKET.fly * b.smart : 0))) return;
  }
  // Shelter a crowd that the coming tide would sweep away.
  if (b.smart && drift(s, side) < 0 && (s.tide.phase === 'rise' || (s.tide.phase === 'low' && s.tide.left < 2.5)) && rnd(s) < b.smart) {
    let light = mine < theirs * 0.7 ? -9 : 0; for (const u of s.units) if (u.side === side && UNITS[u.type].tide === 'swept' && Math.abs(u.y - MID) < s.tide.reach - 6) light++;
    if (light >= 3 && send(s, side, 'breakwater')) return;
  }
  // Grow when the beach is quiet enough.
  if (p.tier < 3 && !s.run) {
    if (canGrow(s, side) && danger < 60 && mine >= theirs * 0.6) { const o = options(s, p.tier); grow(s, side, Math.max(0, typeof b.picks[p.tier] === 'string' ? o.indexOf(b.picks[p.tier]) : Math.floor(rnd(s) * o.length))); b.saving = false; b.want = null; return; }
    if (!b.saving && danger < 30 && mine >= theirs * 0.95 && rnd(s) < b.greed * 0.5) b.saving = true;
    if (b.saving && (danger > 60 || mine < theirs * 0.85)) b.saving = false;
    if (b.saving) return;
  }
  if (!b.want || !p.hand.includes(b.want)) {
    const soon = drift(s, side) < 0 && (s.tide.phase === 'rise' || (s.tide.phase === 'low' && s.tide.left < 7));
    const behind = mine < theirs * 0.85;                         // outnumbered: field whatever we can right now
    let best = -9;
    for (const k of p.hand) {
      const d = UNITS[k];
      let w = 0.35 + rnd(s) * 0.8 + d.cost / 260;
      if (d.heal) w += front > 3 && !healers ? 0.3 : -3;
      if (d.far && shooters) w += (shooters > theirs * 0.25 ? 0.9 : 0.3) * b.smart;     // answer shooters with a sponge, and don't shoot at sponges
      if (d.shot && sponges > theirs * 0.35) w -= 0.6 * b.smart;
      if (d.range > 20) w += front > back * 1.5 ? 0.35 : -0.6;
      if (b.smart && soon && d.tide === 'swept') w -= 0.5 * b.smart;
      if (b.smart && soon && d.tide === 'swims') w += 0.6 * b.smart;
      if ((behind || danger > 40) && cost(s, k, side) > p.shells + 5) w -= 2;
      if (behind && (p.cds[k] || 0) > 0) w -= 2;
      if (w > best) { best = w; b.want = k; }
    }
  }
  const no = whyNot(s, side, b.want);
  if (!no) { send(s, side, b.want); b.want = null; }
  else if (no === 'wait' || no === 'full') b.want = null;
}

/* ---------- the Daily Tide ----------
   One beach a day, worked out from the date alone, so everyone gets the same one with every creature. */
const TWISTS = [
  { id: 'loot', name: 'Double shells', text: 'The tide leaves twice as many.', rules: { loot: 2 } }, { id: 'nip', name: 'Half-price Nippers', text: 'For both sides.', rules: { half: 'nipper' } }, { id: 'fog', name: 'Fog', text: 'You cannot see far up the beach.', rules: { fog: true } },
  { id: 'fast', name: 'Fast tides', text: 'High water comes far more often.', rules: { low: 13, first: 15, king: 8 } }, { id: 'gull', name: 'Hungry gulls', text: 'They snatch small creatures.', rules: { gull: true } }, { id: 'full', name: 'Full purses', text: 'Everyone starts with 200 shells.', rules: { shells: 200 } },
  { id: 'rip', name: 'Riptide', text: 'The tide drags everyone one way, then the other.', rules: { rip: true } }, { id: 'big', name: 'Big tides', text: 'The water comes much further in.', rules: { reach: [80, 86, 76] } }, { id: 'king', name: 'Early king tide', text: 'It batters both castles sooner than usual.', rules: { king: 3 } }
];
const DAYNAMES = [['Salty', 'Windy', 'Drowsy', 'Golden', 'Crooked', 'Lucky', 'Pebbly', 'Foamy', 'Quiet', 'Rusty', 'Sunken'], ['Cove', 'Spit', 'Strand', 'Shallows', 'Bank', 'Point', 'Sands', 'Inlet', 'Bar']];
function daily(key) {                                            // key is a date such as 2026-12-22
  let h = 7; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = { rng: h | 0 }, any = n => Math.floor(rnd(r) * n); any(2);
  const a = any(TWISTS.length); let b = any(TWISTS.length - 1); if (b >= a) b++;
  const foe = RIVALS[1 + any(2)], picks = [TWISTS[a], TWISTS[b]];
  return { key, seed: any(2 ** 30), name: DAYNAMES[0][any(DAYNAMES[0].length)] + ' ' + DAYNAMES[1][any(DAYNAMES[1].length)], foe, twists: picks.map(t => t.name), par: 250,
    rules: Object.assign({ night: any(4) === 0 }, picks[0].rules, picks[1].rules) };
}
const dailyMatch = key => { const d = daily(key); return { s: create(d.seed, { mult1: d.foe.id === 'gale' ? 0.88 : 0.9, rules: d.rules }), foe: d.foe }; };

/* Three separate stars: 1 win, 2 castle at least half standing, 4 inside par. */
function starsFor(s, par) { if (!s.over || s.over.winner !== 0) return 0; const p = s.sides[0]; return 1 | (p.hp >= p.max / 2 ? 2 : 0) | (s.t <= par ? 4 : 0); }

root.Sim = { hidden, spare, BEACHES, beachOf, twistsFor, BOSS, TWISTS, daily, dailyMatch, starsFor, growCost, inMud, RULES, GULL, cost, options, drift, DT, MID, FRONT, LANE, CAP, UNITS, START, GROW, CASTLE, INCOME, TIDE, SHELTER, RIVALS,
  BUCKET, powerOf, rest, noPower, power, aim, treat, splash, noBucket, create, step, send, grow, canGrow, whyNot, think, brain, flooded, sheltered, isKing, frontY, home, rnd, leader, count, add };
const run = RunKit.make(root.Sim); root.Sim.run = run;
if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
