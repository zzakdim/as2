/* Wrackline battle rules. No drawing, no clock, no Math.random: the same seed and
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
   swept = dragged home and cannot fight, holds = stands firm, swims = faster and stronger, flies = ignores it */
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
  oldclaw: { name: 'Old Claw', hp: 600, dmg: 40, rate: 1.4, range: 9,  speed: 12, cost: 145, cd: 12,  r: 12, tide: 'holds', siege: 1.8,
             blurb: 'Giant lobster. Breaks castles.' },
  pelican: { name: 'Pelican',  hp: 125, dmg: 28, rate: 2.2, range: 74, speed: 15, cost: 132, cd: 10,  r: 9,  tide: 'flies', splash: 20, shot: 'pebble',
             blurb: 'Lobs pebbles at a whole group from afar.' },
  hermit:  { name: 'Hermit',   hp: 155, dmg: 9,  rate: 0.9, range: 6,  speed: 17, cost: 50,  cd: 4,   r: 7,  tide: 'holds', becomes: 'bare',
             blurb: 'Loses its shell and keeps on fighting.' },
  star:    { name: 'Starfish', hp: 130, dmg: 0,  rate: 1.0, range: 20, speed: 17, cost: 68,  cd: 8,   r: 6,  tide: 'holds', heal: 6,
             blurb: 'Heals the three most hurt friends nearby.' },
  turtle:  { name: 'Old Shellback', hp: 640, dmg: 24, rate: 1.5, range: 8, speed: 10, cost: 145, cd: 13, r: 12, tide: 'holds', shelter: 36,
             blurb: 'Friends beside it are safe from the tide.' },
  bare:    { name: 'Bare Hermit', hp: 48, dmg: 9, rate: 0.7, range: 6, speed: 30, cost: 20,  cd: 9,   r: 5,  tide: 'swept', hidden: true,
             blurb: 'No shell, no fear.' },
  breakwater: { name: 'Breakwater', hp: 260, dmg: 0, rate: 9, range: 0, speed: 0, cost: 45, cd: 26, r: 14, tide: 'holds', life: 30,
             blurb: 'Driftwood wall. Creatures behind it are safe from the tide.' }
};
const START = ['nipper', 'squirt'];
const GROW = [
  { name: 'Shell Fort',      cost: 80,  pick: ['limpet', 'runner', 'hermit'] },
  { name: 'Driftwood Keep',  cost: 140, pick: ['urchin', 'eel', 'star'] },
  { name: 'Pearl Citadel',   cost: 200, pick: ['oldclaw', 'pelican', 'turtle'] }
];
const CASTLE = { hp: 620, perTier: 160, range: 60, dmg: 18, splash: 22, dmgTier: 3, rate: 0.9 };
const INCOME = { base: 4.3, tier: 1.3 };
const TIDE = { first: 22, low: 25, warn: 8, rise: 3, hold: 5, ebb: 3,
               reach: [42, 60, 80, 54, 84, 68], king: 5, kingReach: 118, kingDps: 26, sweep: 2 };
const SHELTER = 58;                      // how far a breakwater's lee stretches

/* The bucket: each side can lob one at any spot. It lands after `fly` seconds, so aim ahead of whatever is walking. */
const BUCKET = { cd: 10, fly: 0.75, dmg: 26, r: 25, push: 16, first: 5 };
const GULL = { every: 13, hover: 2.2, speed: 30, grab: 13 };
const BASIC = ['limpet', 'runner', 'urchin', 'eel', 'oldclaw', 'pelican'];
/* What a beach may change. Everything here applies to both sides alike. */
const RULES = { low: TIDE.low, first: TIDE.first, reach: TIDE.reach, king: TIDE.king, loot: 1, shells: 55, half: null, fog: false, gull: false, rip: false, night: false, pool: BASIC };

/* Keepsakes: five shelves, one choice on each, opened by stars. Kept mild so skill still decides. */
const SHELVES = [
  { need: 3,  pick: [{ id: 'pockets', name: 'Deep Pockets', text: 'Start every match with 15 more shells.' }, { id: 'thick', name: 'Thick Sand', text: 'Your castle has 70 more health.' }] },
  { need: 8,  pick: [{ id: 'cork', name: 'Cork Bundle', text: 'Breakwaters cost 12 fewer shells.' }, { id: 'boots', name: 'Weed Boots', text: 'The tide drags your creatures 40% slower and never hurts them.' }] },
  { need: 15, pick: [{ id: 'nose', name: 'Shell Nose', text: 'Shells left by the tide are worth 1 more.' }, { id: 'spout', name: 'Brass Spout', text: 'Your castle sprays 9 harder.' }] },
  { need: 24, pick: [{ id: 'trowel', name: 'Good Trowel', text: 'Growing your castle costs 10% less.' }, { id: 'drum', name: 'Tide Drum', text: 'Creatures are ready again 15% sooner.' }] },
  { need: 34, pick: [{ id: 'mend', name: 'Spare Bucket', text: 'Once a match, your castle mends 110 when it is nearly gone.' }, { id: 'friend', name: 'Old Friend', text: 'A Limpet joins you at the start of every match.' }] }
];
/* Boss moves. Each is announced first, so there is a moment to answer it. */
const BOSS = {
  mudge: { first: 14, every: 21, tell: 1.6, name: 'Mudslide',  last: 7, half: 20, slow: 0.4 },
  brack: { first: 16, every: 21, tell: 1.9, name: 'Broadside', dmg: 28, r: 17, balls: 3 },
  gale:  { first: 15, every: 20, tell: 1.5, name: 'Big Gust',  last: 1.5, push: 34, heavy: 14 }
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
  const side = mult => ({ perks: [], shells: R.shells, tier: 0, hand: START.slice(), hp: CASTLE.hp, max: CASTLE.hp, cds: {}, squirt: 0, bucket: BUCKET.first,
    mult: mult || 1, stats: { sent: 0, lost: 0, loot: 0, swept: 0 } });
  const s = { v: 2, rules: R, rng: seed | 0, t: 0, id: 1, sides: [side(opts.mult0), side(opts.mult1)], units: [], loot: [], shots: [],
    tide: { phase: 'low', left: R.first, level: -10, reach: R.reach[0], n: 0, mark: 0, rip: R.rip ? -1 : 0 }, gull: R.gull ? { wait: GULL.every, hover: 0, x: 0, y: 0, to: 0 } : null, over: null, ev: [] };
  if (opts.boss) s.boss = { kind: opts.boss, wait: BOSS[opts.boss].first, tell: 0, last: 0, at: [] };
  if (opts.perks) { const p = s.sides[0]; p.perks = opts.perks.slice(); if (has(p, 'pockets')) p.shells += 15; if (has(p, 'thick')) { p.hp += 70; p.max += 70; } if (has(p, 'friend')) add(s, 0, 'limpet', LANE.cx, frontY(0) - 6); }
  return s;
}

/* What a side's Tide Run charms are worth here. Always 0 outside a run. */
const charm = (s, side, id) => s.run ? run.has(s, side, id) : 0;
const isKing = s => s.tide.n >= s.rules.king;
const has = (p, id) => !!p.perks && p.perks.includes(id);
const cost = (s, type, side) => s.run && type !== 'breakwater' ? Math.max(5, Math.round(price(s, type, side) * run.costMult(s, side || 0))) : price(s, type, side);
const price = (s, type, side) => (s.rules.half === type ? Math.round(UNITS[type].cost / 2) : UNITS[type].cost) - (type === 'breakwater' && has(s.sides[side || 0], 'cork') ? 12 : 0);
const growCost = (s, side) => { const p = s.sides[side]; return p.tier > 2 ? 0 : Math.round(GROW[p.tier].cost * (has(p, 'trowel') ? 0.9 : 1)); };
const options = (s, tier) => GROW[tier].pick.filter(k => s.rules.pool.includes(k));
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
  if (type !== 'breakwater' && !p.hand.includes(type)) return 'locked';
  if ((p.cds[type] || 0) > 0) return 'wait';
  if (p.shells < cost(s, type, side)) return 'shells';
  if (type === 'breakwater') return leader(s, side) ? null : 'empty';
  return count(s, side) >= CAP ? 'full' : null;
}
/* the breakwater goes up just ahead of the front creature, but never on the rival's doorstep */
function leader(s, side) {
  let best = null;
  for (const u of s.units) if (u.side === side && u.type !== 'breakwater' && u.type !== 'pelican')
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
  p.shells -= cost(s, type, side); p.cds[type] = d.cd * (type !== 'breakwater' && has(p, 'drum') ? 0.85 : 1) * (type === 'breakwater' ? 1 : Math.pow(0.8, charm(s, side, 'drum')));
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
    p.stats.sent++; if (s.run) run.onSend(s, u);
  }
  s.ev.push({ k: 'send', side, type });
  return true;
}
/* why: null when the bucket can fly there */
const noBucket = (s, side, y) => s.over || (s.run && s.run.phase !== 'fight') ? 'over' : s.sides[side].bucket > 0 ? 'wait' : (y - frontY(1 - side)) * home(side) < 6 || (y - frontY(side)) * home(side) > 20 ? 'far' : null;
function splash(s, side, x, y) {
  if (noBucket(s, side, y)) return false; x = Math.max(LANE.x0, Math.min(LANE.x1, x)); s.sides[side].bucket = BUCKET.cd * (s.run ? run.bucket(s, side).cd : 1); s.sides[side].stats.thrown = (s.sides[side].stats.thrown || 0) + 1;
  s.shots.push({ kind: 'bucket', side, type: null, dmg: BUCKET.dmg, x: LANE.cx, y: frontY(side), sx: LANE.cx, sy: frontY(side), tx: x, ty: y, to: 0, k: 0, dur: BUCKET.fly }); s.ev.push({ k: 'throw', side }); return true;
}
function soak(s, q) {
  const h = home(1 - q.side), B = s.run ? run.bucket(s, q.side) : { dmg: 1, r: 1, chill: 0 }; let n = 0;
  for (const u of s.units) if (u.side !== q.side && Math.hypot(u.x - q.tx, u.y - q.ty) < BUCKET.r * B.r + UNITS[u.type].r * 0.5) { hurt(s, u, q.dmg * B.dmg); n++; if (B.chill) u.chill = B.chill; if (UNITS[u.type].tide === 'swept') { const lim = frontY(u.side); u.y += h * BUCKET.push; if ((u.y - lim) * h > 0) u.y = lim; } }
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
    if (isKing(s)) {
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
    t.n++; t.phase = 'low'; t.left = s.rules.low; t.rip = -t.rip;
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
  if (b.last > 0) {
    b.last -= DT;
    if (b.kind === 'gale') for (const u of mine) if (!sheltered(s, u)) u.y = Math.min(frontY(0) + 4, u.y + (UNITS[u.type].tide === 'holds' ? d.heavy : d.push) * DT);
    return;
  }
  if (b.tell > 0) {
    b.tell -= DT; if (b.tell > 0) return;
    b.wait = d.every;
    if (b.kind === 'brack') { for (const q of b.at) { for (const u of s.units) if (u.side === 0 && Math.hypot(u.x - q.x, u.y - q.y) < d.r + UNITS[u.type].r * 0.5) hurt(s, u, d.dmg); s.ev.push({ k: 'boom', x: q.x, y: q.y, type: 'pelican' }); } b.at = []; }
    else b.last = d.last;
    s.ev.push({ k: 'boss', kind: b.kind }); return;
  }
  b.wait -= DT; if (b.wait > 0) return;
  if (mine.length < 2) { b.wait = 2; return; }
  b.tell = d.tell; mine.sort((p, q) => p.y - q.y || p.id - q.id);
  if (b.kind === 'mudge') b.at = [{ x: LANE.cx, y: Math.min(frontY(0) - 30, mine[mine.length >> 1].y - 20) }];
  if (b.kind === 'brack') b.at = Array.from({ length: d.balls }, (_, i) => { const u = i ? mine[Math.floor(rnd(s) * mine.length)] : mine[0]; return { x: u.x + (rnd(s) - 0.5) * 14, y: u.y - 4 - (u.st === 'walk' ? UNITS[u.type].speed * d.tell * 0.6 : 0) }; });
  s.ev.push({ k: 'tell', kind: b.kind });
}
const inMud = (s, u) => !!s.boss && s.boss.kind === 'mudge' && s.boss.last > 0 && u.side === 0 && UNITS[u.type].tide !== 'flies' && Math.abs(u.y - s.boss.at[0].y) < BOSS.mudge.half;
const ease = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

function hurt(s, u, dmg) { u.hp -= dmg; u.hurt = 0.14; }

function land(s, side, type, dmg, x, y, target) {
  const d = UNITS[type];
  if (d.splash) {
    for (const e of s.units) if (e.side !== side && Math.hypot(e.x - x, e.y - y) < d.splash + UNITS[e.type].r) hurt(s, e, dmg);
    s.ev.push({ k: 'boom', x, y, type });
  } else if (target) { hurt(s, target, dmg); s.ev.push({ k: 'hit', x: target.x, y: target.y, type }); }
}

function step(s) {
  if (s.over || (s.run && s.run.phase !== 'fight')) return;
  s.t += DT; if (s.run) run.step(s);
  stepTide(s); if (s.gull) stepGull(s); if (s.boss) stepBoss(s);
  for (let i = 0; i < 2; i++) {
    const p = s.sides[i];
    p.shells = Math.min(999, p.shells + (s.run ? run.income(s, i) : INCOME.base + INCOME.tier * p.tier) * p.mult * DT);
    for (const k in p.cds) if (p.cds[k] > 0) p.cds[k] -= DT;
    p.squirt -= DT; if (p.bucket > -9) p.bucket -= DT;
    if (p.squirt <= 0) {
      const far = u => Math.abs(u.y - frontY(i)), reach = CASTLE.range + charm(s, i, 'spout') * 8, near = s.units.filter(u => u.side !== i && far(u) < reach).sort((a, b) => far(a) - far(b));
      for (const best of near.slice(0, charm(s, i, 'barrel') ? 2 : 1)) {
        p.squirt = CASTLE.rate;
        s.shots.push({ kind: 'jet', side: i, type: null, dmg: CASTLE.dmg + CASTLE.dmgTier * p.tier + (has(p, 'spout') ? 9 : 0) + charm(s, i, 'spout') * 10, x: LANE.cx, y: frontY(i) + home(i) * 24, sx: LANE.cx, sy: frontY(i) + home(i) * 24, tx: best.x, ty: best.y, to: best.id, k: 0, dur: 0.35 });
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
    if (u.type === 'breakwater') { u.hp -= u.max / d.life * DT; u.st = 'idle'; continue; }
    const wet = flooded(s, u.y);
    const tide = s.run ? run.tideOf(s, u) : d.tide;
    if (wet && tide === 'swept' && !sheltered(s, u)) {
      if (u.st !== 'swept') { u.st = 'swept'; s.sides[u.side].stats.swept++; s.ev.push({ k: 'swept', x: u.x, y: u.y, side: u.side }); }
      const dir = s.tide.rip || h; u.y += dir * (has(s.sides[u.side], 'boots') ? 18 : 30) * DT; if (!has(s.sides[u.side], 'boots')) u.hp -= TIDE.sweep * DT;
      const stop = frontY(u.side) - h * 2; if ((u.y - stop) * h > 0) u.y = stop;
      const far = frontY(1 - u.side) + h * (d.r + 1); if ((u.y - far) * h < 0) u.y = far;
      continue;
    }
    let speed = d.speed * (u.sp || 1), power = u.pw || 1; const rate = d.rate * (u.rt || 1);
    if (charm(s, 1 - u.side, 'sticky') && (u.y - MID) * h < 0) speed *= 0.7;
    if (wet && charm(s, u.side, 'flood')) power *= 1.3;
    if (wet && tide === 'holds') speed *= 0.5;
    if (wet && tide === 'swims') { speed *= d.tide === 'swims' ? 2.6 : 1.6; power *= 1.5; }

    if (u.chill > 0) { u.chill -= DT; speed *= 0.4; }
    if (inMud(s, u)) speed *= BOSS.mudge.slow;

    let target = null, bd = Math.max(d.range + 16, 36);
    for (const e of s.units) if (e.side !== u.side && e.hp > 0) {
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
        u.cd = rate; u.act = 0.28; if (charm(s, u.side, 'leech')) u.hp = Math.min(u.max, u.hp + d.dmg * power * 0.25);
        const dmg = d.dmg * power;
        if (hitWall) {
          const w = dmg * (d.siege || 1);
          if (d.shot) s.shots.push({ kind: d.shot, side: u.side, type: u.type, dmg: w, x: u.x, y: u.y, sx: u.x, sy: u.y - 6, tx: u.x, ty: frontY(1 - u.side) - h * 10, to: -1, k: 0, dur: 0.5 });
          else hitCastle(s, 1 - u.side, w, u.x);
        } else if (d.shot) {
          for (let i = 0; i < (charm(s, u.side, 'twin') ? 2 : 1); i++) s.shots.push({ kind: d.shot, side: u.side, type: u.type, dmg, x: u.x, y: u.y, sx: u.x, sy: u.y - 6, tx: target.x + i * 7, ty: target.y, to: target.id, k: -i * 0.35, dur: d.shot === 'pebble' ? 0.8 : 0.4 });
        } else {
          land(s, u.side, u.type, dmg, d.splash ? u.x : target.x, d.splash ? u.y - h * 6 : target.y, target);
          const th = (UNITS[target.type].thorns || 0) + charm(s, target.side, 'thorns') * 6; if (th) hurt(s, u, th);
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
      else if (q.type) land(s, q.side, q.type, q.dmg, q.tx, q.ty, e && e.hp > 0 ? e : null);
      else if (e && e.hp > 0) { // the castle's jet soaks a small group
        for (const n of s.units) if (n.side !== q.side && n !== e && Math.hypot(n.x - e.x, n.y - e.y) < CASTLE.splash) hurt(s, n, q.dmg * 0.6);
        hurt(s, e, q.dmg); s.ev.push({ k: 'hit', x: e.x, y: e.y, type: 'jet' }); }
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
      s.ev.push({ k: 'die', x: u.x, y: u.y, type: u.type, side: u.side });
    }
  }
  s.units = s.units.filter(u => u.hp > 0);

  for (const l of s.loot) {
    l.age += DT;
    let best = null, bd = 11;
    for (const u of s.units) if (u.type !== 'breakwater' && u.st !== 'swept') { const k = Math.hypot(u.x - l.x, u.y - l.y); if (k < bd) { bd = k; best = u; } }
    if (best) {
      const p = s.sides[best.side], v = l.val * (UNITS[best.type].loot || 1) + (l.sea && has(p, 'nose') ? 1 : 0);
      p.shells = Math.min(999, p.shells + v); p.stats.loot += v; l.gone = true; if (s.run) run.onPick(s, best.side, l);
      s.ev.push({ k: 'pick', x: l.x, y: l.y, side: best.side, val: v });
    }
  }
  s.loot = s.loot.filter(l => !l.gone && l.age < 60);

  for (const p of s.sides) if (has(p, 'mend') && !p.mended && p.hp > 0 && p.hp < p.max * 0.25) { p.mended = true; p.hp += 110; s.ev.push({ k: 'mend' }); }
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
  let mine = 0, theirs = 0, danger = 0, front = 0, back = 0, healers = 0;
  for (const u of s.units) {
    if (u.type === 'breakwater') continue;
    const v = UNITS[u.type].cost * (0.4 + 0.6 * u.hp / u.max);
    if (u.side === side) { mine += v; if (UNITS[u.type].range > 20) back++; else front++; if (UNITS[u.type].heal) healers++; }
    else { theirs += v; if (Math.abs(u.y - frontY(side)) < 75) danger += v; }
  }
  // Throw the bucket at a crowd, leading it a little.
  if (b.smart && !(p.bucket > 0) && rnd(s) < 0.25 + b.smart * 0.5) {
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

/* ---------- the coast ----------
   Twelve beaches and three bosses, played in order. Each has one twist, or two near the end. par is the time for the third star. */
const COAST = [
  { id: 'pail',   name: 'Pail Cove',        foe: 'mudge', mult: 0.6,  par: 190, twist: 'Small tides. A good place to learn.', rules: { reach: [34, 42, 50, 58], first: 26 } },
  { id: 'cockle', name: 'Cockle Flats',     foe: 'mudge', mult: 0.78, par: 200, twist: 'Every shell on the sand is worth double.', rules: { loot: 2 }, unlock: 'hermit' },
  { id: 'season', name: 'Nipper Season',    foe: 'mudge', mult: 0.8,  par: 220, twist: 'Nippers cost half for both sides.', rules: { half: 'nipper' } },
  { id: 'fog',    name: 'Fogbank',          foe: 'brack', mult: 0.8,  par: 220, twist: 'Fog hides whatever is past your front line.', rules: { fog: true } },
  { id: 'bmudge', name: 'Mudge at Home',   foe: 'mudge', boss: 'mudge', mult: 0.9, par: 230, twist: 'Mudge comes out to fight. Mudslides slow anyone who stands in them.', rules: {} },
  { id: 'quick',  name: 'Quick Waters',     foe: 'brack', mult: 0.85, par: 210, twist: 'The tide comes back twice as fast.', rules: { low: 12, first: 14, king: 9 }, unlock: 'star' },
  { id: 'gull',   name: 'Gull Point',       foe: 'brack', mult: 0.88, par: 230, twist: 'Hungry gulls snatch small creatures. Watch for the shadow.', rules: { gull: true } },
  { id: 'spit',   name: 'Treasure Spit',    foe: 'brack', mult: 1.0,  par: 240, twist: 'Both sides start with a full purse.', rules: { shells: 230 } },
  { id: 'rip',    name: 'Riptide Narrows',  foe: 'brack', mult: 0.84, par: 230, twist: 'The current drags everyone one way, then the other. Ride it.', rules: { rip: true }, unlock: 'turtle' },
  { id: 'bbrack', name: 'The Black Pincer', foe: 'brack', boss: 'brack', mult: 0.84, par: 250, twist: 'Captain Brack fires three cannonballs at a time. Keep moving and keep healing.', rules: {} },
  { id: 'long',   name: 'Long Low',         foe: 'gale',  mult: 0.84, par: 300, twist: 'Long dry spells, then a very big tide.', rules: { low: 42, first: 34, reach: [86], king: 3 } },
  { id: 'moon',   name: 'Moonlit Gulls',    foe: 'gale',  mult: 1.04, par: 230, twist: 'Night gulls, and shells worth double.', rules: { night: true, gull: true, loot: 2 } },
  { id: 'blind',  name: 'Blind Current',    foe: 'gale',  mult: 0.88, par: 240, twist: 'Fog and a riptide together.', rules: { fog: true, rip: true } },
  { id: 'wrack',  name: 'The Wrack Line',   foe: 'gale',  mult: 1.03, par: 280, twist: 'King tides start early and keep growing.', rules: { night: true, king: 2 } },
  { id: 'bgale',  name: "Auntie Gale's Perch", foe: 'gale', boss: 'gale', mult: 1.06, par: 280, twist: 'Her gusts blow your side back. A Breakwater or Old Shellback stops the wind.', rules: { night: true } }
];
/* Creatures a player has after winning these beaches. */
const poolFor = won => BASIC.concat(COAST.filter(c => c.unlock && won.includes(c.id)).map(c => c.unlock));
function beachMatch(i, seed, pool, perks) {
  const c = COAST[i], foe = RIVALS.find(r => r.id === c.foe);
  return { s: create(seed, { mult1: c.mult, boss: c.boss, perks, rules: Object.assign({ pool }, c.rules) }), foe };
}
/* ---------- the Daily Tide ----------
   One beach a day, worked out from the date alone, so everyone gets the same one with every creature and no keepsakes. */
const TWISTS = [
  { id: 'loot', name: 'Double shells', rules: { loot: 2 } }, { id: 'nip', name: 'Half-price Nippers', rules: { half: 'nipper' } }, { id: 'fog', name: 'Fog', rules: { fog: true } },
  { id: 'fast', name: 'Fast tides', rules: { low: 13, first: 15, king: 8 } }, { id: 'gull', name: 'Hungry gulls', rules: { gull: true } }, { id: 'full', name: 'Full purses', rules: { shells: 200 } },
  { id: 'rip', name: 'Riptide', rules: { rip: true } }, { id: 'big', name: 'Big tides', rules: { reach: [80, 86, 76] } }, { id: 'king', name: 'Early king tide', rules: { king: 3 } }
];
const DAYNAMES = [['Salty', 'Windy', 'Drowsy', 'Golden', 'Crooked', 'Lucky', 'Pebbly', 'Foamy', 'Quiet', 'Rusty', 'Sunken'], ['Cove', 'Spit', 'Strand', 'Shallows', 'Bank', 'Point', 'Sands', 'Inlet', 'Bar']];
function daily(key) {                                            // key is a date such as 2026-12-22
  let h = 7; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const r = { rng: h | 0 }, any = n => Math.floor(rnd(r) * n); any(2);
  const a = any(TWISTS.length); let b = any(TWISTS.length - 1); if (b >= a) b++;
  const foe = RIVALS[1 + any(2)], picks = [TWISTS[a], TWISTS[b]];
  return { key, seed: any(2 ** 30), name: DAYNAMES[0][any(DAYNAMES[0].length)] + ' ' + DAYNAMES[1][any(DAYNAMES[1].length)], foe, twists: picks.map(t => t.name), par: 250,
    rules: Object.assign({ night: any(4) === 0 }, picks[0].rules, picks[1].rules, { pool: GROW.flatMap(g => g.pick) }) };
}
const dailyMatch = key => { const d = daily(key); return { s: create(d.seed, { mult1: d.foe.id === 'gale' ? 0.88 : 0.9, rules: d.rules }), foe: d.foe }; };

/* Three separate stars: 1 win, 2 castle at least half standing, 4 inside par. */
function stars(s, i) { return starsFor(s, COAST[i].par); }
function starsFor(s, par) { if (!s.over || s.over.winner !== 0) return 0; const p = s.sides[0]; return 1 | (p.hp >= p.max / 2 ? 2 : 0) | (s.t <= par ? 4 : 0); }

root.Sim = { SHELVES, BOSS, TWISTS, daily, dailyMatch, starsFor, growCost, inMud, has, COAST, BASIC, RULES, GULL, poolFor, beachMatch, stars, cost, options, drift, DT, MID, FRONT, LANE, CAP, UNITS, START, GROW, CASTLE, INCOME, TIDE, SHELTER, RIVALS,
  BUCKET, splash, noBucket, create, step, send, grow, canGrow, whyNot, think, brain, flooded, sheltered, isKing, frontY, home, rnd, leader, count, add };
const run = RunKit.make(root.Sim); root.Sim.run = run;
if (typeof module !== 'undefined') module.exports = root.Sim;
})(typeof window !== 'undefined' ? window : globalThis);
