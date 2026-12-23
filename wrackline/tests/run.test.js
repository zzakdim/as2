const test = require('node:test'), assert = require('node:assert');
const S = require('../game/sim.js'), Run = require('../game/run.js'), R = S.run;
const secs = (s, n) => { for (let i = 0; i < n * 30; i++) S.step(s); };
/* A run standing on an empty beach, mid-fight, with these charms. */
const fight = (mine = {}, theirs = {}, seed = 5) => { const s = R.create(seed); while (s.run.phase === 'pick') R.choose(s, 0); s.run.mods = [mine, theirs]; s.run.foe.mods = theirs; s.run.foe.grit = 1; for (const k in s.run.ranks[0]) s.run.ranks[0][k] = 1; R.ready(s); s.units = []; s.tide.left = 999; return s; };
const put = (s, side, type, x, y) => { const u = S.add(s, side, type, x, y); R.outfit(s, u); u.hp = u.max; return u; };
/* Takes the first of everything on offer and walks past the stall. */
const settle = s => { while (s.run.phase === 'pick') R.choose(s, 0); R.leave(s); };
const beat = s => { s.sides[1].hp = 0; S.step(s); assert.equal(s.over.winner, 0); assert.ok(R.advance(s)); };

test('a run repeats from its seed, also through a save', () => {
  const go = save => { let s = R.create(11), me = S.brain({ think: 0.6, smart: 1, greed: 0.3 }), foe = null;
    for (let i = 0; i < 30 * 500; i++) {
      if (s.over) { if (s.over.winner) break; R.advance(s); }
      if (s.run.phase === 'pick') { R.choose(s, i % s.run.offer.cards.length); continue; }
      if (R.leave(s)) continue; if (s.run.phase === 'vs') { foe = S.brain(s.run.foe); R.ready(s); }
      if (i % 700 === 0) R.chest(s);
      S.think(s, 0, me); S.think(s, 1, foe); S.step(s); s.ev.length = 0; if (save && i % 600 === 0) [s, me, foe] = JSON.parse(JSON.stringify([s, me, foe])); }
    return JSON.stringify(s); };
  assert.equal(go(false), go(true));
});
test('a run opens with a pick, then shows the opponent, and the beach waits for both', () => {
  const s = R.create(3); assert.equal(s.run.phase, 'pick'); assert.equal(s.run.offer.cards.length, 3); S.step(s); assert.equal(s.t, 0);
  assert.ok(R.reroll(s)); assert.equal(s.run.rerolls, 1); R.choose(s, 1); assert.equal(s.run.hand.length, 2); assert.equal(s.run.offer.kind, 'charm'); R.choose(s, 0); assert.equal(s.run.phase, 'vs'); S.step(s); assert.equal(s.t, 0); assert.ok(R.ready(s)); S.step(s); assert.ok(s.t > 0);
});
test('winning moves on to a harder, different opponent and keeps castle damage', () => {
  const s = fight(); s.sides[0].hp = 100; const old = s.run.foe; beat(s);
  assert.equal(s.run.level, 2); assert.equal(R.beaten(s), 1); assert.equal(s.sides[0].hp, 100 + Math.round(s.sides[0].max * 0.35)); assert.ok(s.run.foe.hp > old.hp && s.run.foe.mult > old.mult); assert.notEqual(s.run.foe.style, old.style);
  assert.deepEqual(s.run.picks, ['unit', 'charm']); assert.equal(s.units.length, 0); assert.equal(s.over, null);
});
test('every fourth level is a boss, and beating one gives a storm charm and a taller castle', () => {
  const s = fight(); for (let l = 1; l < 13; l++) { assert.equal(!!s.run.foe.boss, l % 4 === 0); assert.equal(!!s.boss, l % 4 === 0); settle(s); R.ready(s); const max = s.sides[0].max; beat(s); if (l % 4 === 0) { assert.equal(s.run.picks[1], 'storm'); assert.equal(s.sides[0].max, max + 80); } }
  assert.equal(s.run.tier, 3);
});
test('opponents bring legal decks and charms at any level', () => {
  for (let seed = 1; seed < 40; seed++) for (const level of [1, 3, 8, 14, 30]) { const f = R.opponent(R.create(seed), level);
    assert.ok(f.hand.length >= 2 && f.hand.length <= 5 && f.hand.every(k => S.UNITS[k] && f.ranks[k] >= 1 && f.ranks[k] <= 3)); assert.ok(!f.mods.patch);
    for (const k in f.mods) assert.ok(f.mods[k] <= Run.CHARMS[k].max, k); if (level < 6) assert.ok(Object.keys(f.mods).every(k => Run.CHARMS[k].tier < 3)); }
});
test('picks never offer what is full, and a very long run still deals', () => {
  const s = fight(); for (let l = 0; l < 70; l++) { while (s.run.phase === 'pick') { const o = s.run.offer; assert.equal(new Set(o.cards).size, o.cards.length); for (const k of o.cards) if (o.kind === 'charm') assert.ok((s.run.mods[0][k] || 0) < Run.CHARMS[k].max); else assert.ok((s.run.ranks[0][k] || 0) < 3); R.choose(s, 0); } R.leave(s); R.ready(s); beat(s); }
  assert.equal(s.run.hand.length, R.DECK);
});
test('one charm a level can be bought mid-fight, and the fight resumes', () => {
  const s = fight(); s.sides[0].shells = 59; assert.ok(!R.chest(s)); s.sides[0].shells = 200; const u = put(s, 0, 'nipper', 90, 200); assert.ok(R.chest(s)); assert.equal(s.sides[0].shells, 140); assert.equal(s.run.phase, 'pick'); R.choose(s, 0);
  assert.equal(s.run.phase, 'fight'); assert.ok(s.units.includes(u)); s.sides[0].shells = 500; assert.ok(!R.chest(s));
});
test('charms work for whichever side owns them', () => {
  for (const side of [0, 1]) { const mods = m => (side ? [{}, m] : [m, {}]);
    let s = fight(...mods({ shells: 2, claws: 1 })); let a = put(s, side, 'nipper', 90, 140), b = put(s, 1 - side, 'nipper', 90, 160); assert.ok(a.max > b.max * 1.3 - 1 && a.pw > b.pw);
    s = fight(...mods({ buddy: 1, king: 1 })); s.sides[side].hand = ['nipper']; s.sides[side].line = []; s.sides[side].shells = 900; for (let i = 0; i < 3; i++) { s.sides[side].cds = {}; S.send(s, side, 'nipper'); } assert.equal(S.count(s, side), 8); // three with a friend each, and two escorts for the giant
    assert.equal(s.units.filter(u => u.giant).length, 1);
    s = fight(...mods({ sale: 1 })); assert.equal(S.cost(s, 'oldclaw', side), 131); assert.equal(S.cost(s, 'oldclaw', 1 - side), 145);
    s = fight(...mods({ sticky: 1 })); const y = S.MID + S.home(side) * 40; a = put(s, 1 - side, 'nipper', 90, y); secs(s, 1); const slow = Math.abs(a.y - y); s = fight(); a = put(s, 1 - side, 'nipper', 90, y); secs(s, 1); assert.ok(slow < Math.abs(a.y - y) * 0.8);
    s = fight(...mods({ bolt: 1 })); a = put(s, 1 - side, 'limpet', 90, 140); b = put(s, side, 'limpet', 40, 140); s.tide.level = 60; R.onHigh(s); assert.ok(a.hp < a.max && b.hp === b.max);
    s = fight(...mods({ gull: 1 })); put(s, 1 - side, 'urchin', 60, 140 + S.home(1 - side) * 60); s.run.gulls[side].wait = 0.1; secs(s, 2.5); assert.equal(S.count(s, 1 - side), 0);
  }
});
test('legs swim, flood holds, and never-say-die returns only once', () => {
  let s = fight({ legs: 1 }); let u = put(s, 0, 'nipper', 90, 170); s.tide.phase = 'hold'; s.tide.left = 5; s.tide.reach = s.tide.level = 60; secs(s, 1); assert.equal(u.st, 'swim');
  s = fight({ flood: 1 }); u = put(s, 0, 'nipper', 90, 170); s.tide.phase = 'hold'; s.tide.left = 5; s.tide.reach = s.tide.level = 60; secs(s, 1); assert.notEqual(u.st, 'swept');
  s = fight({ never: 1 }); let back = 0; for (let i = 0; i < 60; i++) { const v = put(s, 0, 'nipper', 90, 200); if (R.onDeath(s, v)) { back++; assert.equal(v.type, 'bare'); assert.ok(!R.onDeath(s, v)); } } assert.ok(back > 15 && back < 45);
});
test('between bosses you choose an ordinary opponent or a tougher one with a prize', () => {
  for (let seed = 1; seed < 30; seed++) { const s = fight({}, {}, seed); beat(s); settle(s);
    const [easy, hard] = s.run.rivals; assert.ok(hard.hp > easy.hp && !easy.prize && Run.PRIZES[hard.prize]); assert.ok(R.path(s, 1)); assert.equal(s.sides[1].hp, hard.hp); assert.equal(s.run.foe, hard); assert.ok(R.path(s, 0) && R.path(s, 1));
    R.ready(s); assert.ok(!R.path(s, 0)); s.sides[0].hp = 100; const max = s.sides[0].max; beat(s); if (hard.prize === 'stall') assert.ok(s.run.stall); else if (hard.prize === 'mend') assert.ok(s.sides[0].hp > max * 0.85); else assert.equal(s.run.picks[2], hard.prize); }
  const s = fight(); beat(s); settle(s); R.ready(s); beat(s); settle(s); R.ready(s); beat(s); assert.equal(s.run.rivals.length, 1); assert.ok(s.run.foe.boss);
});
test('from level 3 a castle that loses a third of its health calls three creatures, once', () => {
  for (const side of [0, 1]) for (const level of [2, 3]) {
    const s = fight(); s.run.phase = 'vs'; s.run.level = level; R.path(s, 0); R.ready(s); const p = s.sides[side], n = () => S.count(s, side); secs(s, 0.1); assert.equal(n(), 0);
    p.hp -= p.max * 0.4; secs(s, 0.1); assert.equal(n(), level < 3 ? 0 : 3); p.hp -= p.max * 0.1; secs(s, 0.1); assert.equal(n(), level < 3 ? 0 : 3);
  }
});
test('a run saved by an older version is brought up to date', () => {
  const s = fight(); s.run.level = 5; for (const k of ['guard', 'beach', 'captain', 'cash', 'cuts']) delete s.run[k]; for (const p of s.sides) { delete p.line; delete p.bucket; }
  R.adopt(s); assert.equal(s.run.beach, 'pail'); assert.equal(s.run.guard.length, 2); s.sides[1].hp = 5; secs(s, 0.2); assert.equal(S.count(s, 1), 3); beat(s); settle(s); assert.equal(s.run.phase, 'vs');
});
test('a stall opens after levels 2 and 6, sells, and lets cards go', () => {
  const s = fight(), open = []; for (let l = 1; l < 9; l++) { while (s.run.phase === 'pick') R.choose(s, 0); if (s.run.phase === 'stall') open.push(l); R.leave(s); if (l < 9) { R.ready(s); beat(s); } } assert.deepEqual(open, [3, 7]);
  const q = fight(); beat(q); settle(q); R.ready(q); beat(q); while (q.run.phase === 'pick') R.choose(q, 0); assert.equal(q.run.phase, 'stall'); assert.equal(q.run.cash, 6); assert.ok(!R.ready(q));
  q.run.cash = 50; const i = q.run.stock.findIndex(c => c.kind === 'unit' && !q.run.hand.includes(c.id)), n = q.run.hand.length, id = q.run.stock[i].id; assert.ok(R.buy(q, i)); assert.ok(!R.buy(q, i)); assert.equal(q.run.hand.length, n + 1); assert.equal(q.run.cash, 46);
  assert.equal(R.cutCost(q), 2); assert.ok(R.cut(q, id)); assert.equal(R.cutCost(q), 4); assert.ok(!q.run.hand.includes(id) && !q.sides[0].hand.includes(id)); while (R.cut(q, q.run.hand[0])); assert.equal(q.run.hand.length, 2);
  assert.ok(R.leave(q)); assert.equal(q.run.phase, 'vs'); q.run.cash = 0; assert.ok(!R.canBuy(q, 0));
});
test('a creature can be turned down for sand dollars', () => {
  const s = R.create(3); assert.ok(!R.canSkip(s)); R.choose(s, 0); assert.ok(!R.skip(s)); R.choose(s, 0); R.ready(s); beat(s); const n = s.run.hand.length, c = s.run.cash; assert.ok(R.skip(s)); assert.equal(s.run.hand.length, n); assert.equal(s.run.cash, c + 2); assert.equal(s.run.offer.kind, 'charm');
});
test('a deck past five cards takes turns', () => {
  const s = fight(); s.run.hand = ['nipper', 'squirt', 'limpet', 'eel', 'urchin', 'star', 'hermit']; for (const k of s.run.hand) s.run.ranks[0][k] = 1; s.run.phase = 'vs'; R.path(s, 0); R.ready(s);
  const q = s.sides[0]; assert.equal(q.line.length, 2); q.shells = 900; const k = q.hand[1], next = q.line[0]; assert.ok(S.send(s, 0, k)); assert.equal(q.hand[1], next); assert.equal(q.line[1], k); assert.equal(S.whyNot(s, 0, k), 'locked');
});
test('charm pairs join, for either side', () => {
  for (const side of [0, 1]) { const mods = m => (side ? [{}, m] : [m, {}]), at = (s, t, x, y) => put(s, 1 - side, t, x, y);
    let s = fight(...mods({ ice: 1, bolt: 1 })), a = at(s, 'turtle', 90, 140), b = at(s, 'turtle', 90, 140 + S.home(side) * 70); s.tide.phase = 'hold'; s.tide.left = 9; s.tide.reach = s.tide.level = 40; R.onHigh(s); assert.ok(a.froze > 0 && !b.froze); const y = a.y; secs(s, 1); assert.equal(a.y, y);
    s = fight(...mods({ cannon: 1, barrel: 1 })); at(s, 'turtle', 60, 140); at(s, 'turtle', 120, 140); s.run.cannon[side] = 0.01; S.step(s); assert.equal(s.shots.filter(q => q.kind === 'pebble').length, 2);
    s = fight(...mods({ never: 1, gasp: 1 })); for (let i = 0; i < 20; i++) assert.ok(R.onDeath(s, put(s, side, 'nipper', 90, 200)));
    s = fight(...mods({ pail: 1, brigade: 1 })); s.sides[side].bucket = 0; S.splash(s, side, 90, 140); assert.equal(s.shots.length, 3);
    s = fight(...mods({ magnet: 1, shock: 1 })); const l = [60, 90, 120].map(x => at(s, 'limpet', x, 140)); R.onPick(s, side, { x: 90, y: 150 }); assert.ok(l.every(u => u.hp < u.max));
  }
  assert.deepEqual(R.fusions({ ice: 1, bolt: 1, king: 1 }), ['flash']);
});
test('each captain bends a rule for the whole run', () => {
  const go = c => { const s = R.create(8, 'pail', c); settle(s); R.ready(s); s.tide.left = 999; return s; };
  assert.equal(R.create(8, 'pail', 'pip').run.rerolls, 4); let s = go('pip'); beat(s); assert.equal(s.run.rerolls, 5);
  s = go('bea'); s.sides[0].bucket = 0; assert.ok(S.splash(s, 0, 90, 140)); assert.ok(S.splash(s, 0, 90, 140)); assert.ok(!S.splash(s, 0, 90, 140)); put(s, 0, 'limpet', 90, 180); s.sides[0].shells = 500; assert.equal(S.whyNot(s, 0, 'breakwater'), 'locked');
  s = go('shelly'); assert.ok(s.units[0].type === 'turtle' && !s.units[0].giant && !s.units[0].side); for (let i = 0; i < 12; i++) { assert.ok(!s.run.hand.includes('nipper')); if (i) settle(s), R.ready(s); beat(s); }
  s = go('mo'); const plain = go(null); assert.equal(R.income(s, 0) * 2, R.income(plain, 0) + 0); assert.equal(R.lootMult(s, 0), 3); assert.equal(R.lootMult(s, 1), 1);
  s = R.create(8, 'pail', 'gus'); assert.equal(s.sides[0].hp, 310); assert.equal(s.run.offer.tier, 3); assert.equal(R.create(8, 'pail', 'nobody').run.captain, null);
});
test('bucket charms widen, quicken and chill', () => {
  for (const side of [0, 1]) { const mods = m => (side ? [{}, m] : [m, {}]), s = fight(...mods({ brigade: 1, ice: 1, pail: 1 })), u = put(s, 1 - side, 'turtle', 90, 140), before = u.hp; s.sides[side].bucket = 0; assert.ok(S.splash(s, side, 90, 140)); assert.equal(s.sides[side].bucket, S.BUCKET.cd / 2); secs(s, 1); assert.ok(before - u.hp > S.BUCKET.dmg * 1.9); assert.ok(u.chill > 2.5); }
});
test('score ranks levels first, then the quicker run', () => {
  const s = fight(); s.t = 100; const slow = R.score(s); s.t = 50; assert.ok(R.score(s) > slow); s.run.level = 2; s.t = 9e5; assert.ok(R.score(s) > slow);
});
test('quick match players vary, and the stronger ones play better', () => {
  const d = { rng: 4 }, all = Array.from({ length: 200 }, () => Run.player(() => S.rnd(d)));
  assert.ok(new Set(all.map(p => p.name)).size > 180); assert.ok(all.every(p => p.name.length <= 16 && p.id === 'bot')); const lv = all.map(p => p.level); assert.ok(Math.min(...lv) < 0.2 && Math.max(...lv) > 0.8);
  const wins = level => { let n = 0; for (let i = 0; i < 24; i++) { const r = { ...all.reduce((a, b) => (Math.abs(b.level - level) < Math.abs(a.level - level) ? b : a)), picks: [] }, s = S.create(i, { mult1: r.mult }), me = S.brain({ think: 0.9, smart: 0.6, greed: 0.45 }), f = S.brain(r, r.picks); while (!s.over) { S.think(s, 0, me); S.think(s, 1, f); S.step(s); s.ev.length = 0; } n += s.over.winner; } return n; };
  assert.ok(wins(0.9) > wins(0.2) + 6);
});
test('a bottle survives being sent as text, and nonsense does not', () => {
  const b = { name: 'salty_crab', levels: 12, beach: 'gull', captain: 'mo', hand: ['nipper', 'fiddler', 'turtle'], ranks: { nipper: 3, fiddler: 2, turtle: 1 }, mods: { shells: 2, ice: 1, tight: 1 } }, code = Run.pack(b);
  assert.deepEqual(Run.unpack(`Open this!\n${code} have fun`), b); assert.equal(Run.unpack(code.replace('~12~', '~99~')), null); assert.equal(Run.unpack('hello'), null); assert.ok(code.length < 80);
  assert.equal(Run.bottle({ ...b, name: 'visit my site' }).name, 'someone'); assert.deepEqual(Run.bottle({ ...b, mods: { shells: 99, nope: 1 }, ranks: { nipper: 50 } }).mods, {}); assert.equal(Run.bottle({ ...b, hand: ['cat'] }), null);
  assert.deepEqual([...Run.UNIT_KEYS].sort(), Object.keys(S.UNITS).filter(k => k !== 'breakwater' && k !== 'bare').sort()); assert.deepEqual([...Run.CHARM_KEYS].sort(), Object.keys(Run.CHARMS).sort());
  const d = { rng: 3 }; for (let i = 0; i < 500; i++) { const n = Run.handle(() => S.rnd(d)); assert.equal(Run.bottle({ ...b, name: n }).name, n); }
});
test('a bottled castle meets you as the tougher opponent, cut to the level, once a run', () => {
  const b = { name: 'BigClam', levels: 20, beach: 'pail', captain: 'gus', hand: ['oldclaw', 'fiddler', 'turtle', 'eel', 'star', 'nipper'], ranks: { oldclaw: 3, fiddler: 3, turtle: 3, eel: 3, star: 1, nipper: 1 }, mods: { golden: 1, ice: 1, shells: 3, claws: 3, feet: 3 }, friend: true };
  const s = fight(); let met = 0; for (let l = 1; l < 12; l++) { s.sides[1].hp = 0; S.step(s); R.advance(s, [b]); const f = s.run.rivals[1]; if (f && f.bottle) { met++; assert.equal(s.run.level, 3); assert.equal(f.name, 'BigClam'); assert.ok(f.hand.length <= 3 && f.prize && Object.keys(f.mods).every(k => Run.CHARMS[k].tier < 3)); assert.ok(Object.values(f.ranks).reduce((a, r) => a + r - 1, 0) <= 1); assert.equal(f.hp, Math.round(f.hp)); settle(s); R.path(s, 1); assert.deepEqual(s.sides[1].hand, f.hand); } else settle(s); R.ready(s); } assert.equal(met, 1);
});
test('opponents keep few charms, and their creatures grow by the shown boost instead', () => {
  const s = fight(); assert.equal(R.boost(1), 1); for (let l = 2; l < 40; l++) assert.ok(R.boost(l) > R.boost(l - 1)); assert.ok(R.boost(4) < 1.25 && R.boost(12) > 3);
  const f = R.opponent(s, 9), n = Object.values(f.mods).reduce((a, b) => a + b, 0); assert.ok(n <= 5); assert.equal(f.grit, R.boost(9));
  s.run.foe.grit = 1.5; s.run.ranks[1].nipper = 1; assert.equal(put(s, 1, 'nipper', 90, 100).max, Math.round(S.UNITS.nipper.hp * 1.5));
});
test('every charm bought mid-fight makes the next one dearer', () => {
  const s = fight(), c = R.chestCost(s); s.sides[0].shells = 500; assert.ok(R.chest(s)); assert.equal(R.chestCost(s), c + 30);
  const old = fight(); delete old.run.bought; delete old.run.heat; assert.equal(R.chestCost(old), c); assert.ok(!R.mutant(old, 'early'));
});
test('a crowd of raised Nippers brings out an Urchin', () => {
  const s = fight(), met = rank => { s.run.ranks[0] = { nipper: rank }; let n = 0; for (let i = 0; i < 200; i++) { const f = R.opponent(s, 6); assert.ok(f.hand.every(k => f.ranks[k] >= 1) && new Set(f.hand).size === f.hand.length); if (f.hand.includes('urchin')) n++; } return n; };
  assert.ok(met(2) > met(1) + 70);
});
test('mutations add up, and each one changes a rule', () => {
  const go = heat => { const s = R.create(5, 'pail', null, heat); const n = s.run.offer.cards.length; while (s.run.phase === 'pick') R.choose(s, 0); R.ready(s); return { s, n }; };
  assert.equal(S.count(go(4).s, 1), 0); assert.equal(S.count(go(5).s, 1), 2); assert.equal(R.bucket(go(0).s, 1).cd, 1); assert.equal(R.bucket(go(1).s, 1).cd, 0.5); assert.equal(R.bucket(go(5).s, 0).cd, 1);
  assert.equal(go(2).n, 3); assert.equal(go(3).n, 2); assert.ok(go(3).s.rules.low > 15); assert.equal(go(4).s.rules.low, 15); assert.equal(go(4).s.run.foe.grit, R.boost(2));
  for (const heat of [3, 4]) for (const side of [0, 1]) assert.equal(R.tideOf(go(heat).s, { type: 'nipper', side }), heat > 3 && side ? 'holds' : 'swept');
  for (const [heat, part] of [[1, 0.35], [2, 0.175]]) { const { s } = go(heat); s.sides[0].hp = 100; beat(s); assert.equal(s.run.hp, Math.round(100 + s.run.max * part)); }
  assert.ok(R.score(Object.assign(go(2).s, {})) >= 0); for (const bad of [-1, 9, 'x', 1.5]) assert.equal(R.create(5, 'pail', null, bad).run.heat, 0);
  assert.ok(!Run.opens(0, 3) && Run.opens(0, 4) && !Run.opens(1, 4) && Run.opens(1, 8) && !Run.opens(5, 12));
});
