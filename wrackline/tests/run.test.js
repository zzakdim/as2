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
  const q = fight(); beat(q); settle(q); R.ready(q); beat(q); while (q.run.phase === 'pick') R.choose(q, 0); assert.equal(q.run.phase, 'stall'); assert.equal(q.run.cash, 12, 'two wins, neither with a charm bought'); assert.ok(!R.ready(q));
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
  s = go('mo'); const plain = go(null); assert.ok(Math.abs(R.income(s, 0) * 1.5 - R.income(plain, 0)) < 1e-9); assert.equal(R.lootMult(s, 0), 3); assert.equal(R.lootMult(s, 1), 1);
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
  assert.deepEqual([...Run.UNIT_KEYS].sort(), Object.keys(S.UNITS).filter(k => k !== 'breakwater' && k !== 'bare' && !S.UNITS[k].boss).sort()); assert.deepEqual([...Run.CHARM_KEYS].sort(), Object.keys(Run.CHARMS).sort());
  const rare = { ...b, mods: Object.fromEntries(Run.CHARM_KEYS.slice(-9).map(k => [k, 1])) }; assert.deepEqual(Run.unpack(Run.pack(rare)), Run.bottle(rare));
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

/* ---------- charms that bend a rule ---------- */
const both = f => { for (const side of [0, 1]) f(side, m => (side ? [{}, m] : [m, {}]), S.home(side)); };
test('the Crab of Destiny grows near falling enemies, keeps half its size, and starts small again when it falls', () => {
  both((side, mods) => {
    const s = fight(...mods({ destiny: 1 })), p = s.sides[side]; p.hand = ['nipper']; p.line = []; p.shells = 900; S.send(s, side, 'nipper'); p.cds = {}; S.send(s, side, 'nipper');
    const [u, v] = s.units, was = u.max; assert.equal(u.fate, 2); assert.ok(!v.fate && u.max > v.max * 1.4 && u.big > 1);
    const far = put(s, 1 - side, 'nipper', u.x, u.y + 90); far.hp = 0; R.onDeath(s, far); assert.equal(u.fate, 2);
    for (let i = 0; i < 40; i++) { const e = put(s, 1 - side, 'nipper', u.x, u.y + 9); s.units.pop(); R.onDeath(s, e); } assert.equal(u.fate, 12); assert.ok(u.max > was * 2 && u.big <= 2.6);
    if (!side) { s.sides[1].hp = 0; S.step(s); R.advance(s); assert.equal(s.run.fate[0], 6); settle(s); R.ready(s); s.sides[0].hand = ['nipper']; s.sides[0].line = []; s.sides[0].shells = 500; S.send(s, 0, 'nipper'); assert.equal(s.units[0].fate, 6); }
    const w = s.units[0], q = s.sides[side]; R.onDeath(s, w); s.units = []; q.cds = {}; q.shells = 500; q.hand = ['nipper']; q.line = []; S.send(s, side, 'nipper'); assert.equal(s.units[0].fate, 2);
  });
  let s = R.create(8, 'pail', 'shelly'); assert.equal(R.heir(s, 0), 'hermit'); assert.ok(R.suits(s, 0, 'destiny', ['hermit'], {}) && !R.suits(s, 0, 'destiny', ['nipper'], {}));
  s = fight({ destiny: 1, never: 1 }); const u = put(s, 0, 'nipper', 90, 200); u.fate = 9; assert.ok(R.onDeath(s, u)); assert.equal(u.fate, 4); assert.equal(u.type, 'nipper'); assert.ok(R.onDeath(s, u)); assert.equal(u.fate, 2);
});
test('charms for one creature are only offered to a side that has it', () => {
  for (let seed = 1; seed < 60; seed++) { const s = fight({}, {}, seed); for (let l = 0; l < 12; l++) { while (s.run.phase === 'pick') { const o = s.run.offer; if (o.kind === 'charm') for (const k of o.cards) assert.ok(R.suits(s, 0, k, s.run.hand, s.run.mods[0]), k); R.choose(s, seed % o.cards.length); }
    if (s.run.phase === 'stall') { for (const c of s.run.stock) if (c.kind === 'charm') assert.ok(R.suits(s, 0, c.id, s.run.hand, s.run.mods[0])); R.leave(s); }
    for (const f of s.run.rivals) for (const k in f.mods) if (Run.CHARMS[k].needs && k !== 'home') assert.ok(Run.CHARMS[k].needs.some(n => f.hand.includes(n)), k); R.ready(s); beat(s); } }
});
test('Two by Two sends pairs at a price, and only for creatures that were paid for', () => {
  both((side, mods) => { const s = fight(...mods({ pairs: 1 })), p = s.sides[side]; p.hand = ['limpet']; p.line = []; p.shells = 200; assert.equal(S.cost(s, 'limpet', side), Math.round(S.UNITS.limpet.cost * 1.8)); S.send(s, side, 'limpet'); assert.equal(S.count(s, side), 2); R.onSend(s, S.add(s, side, 'limpet', 90, 140)); assert.equal(S.count(s, side), 3); });
});
test('Backs to the Wall hits harder as the castle crumbles', () => {
  both((side, mods) => { const s = fight(...mods({ brink: 1 })); assert.equal(R.nerve(s, side), 1); s.sides[side].hp = s.sides[side].max / 2; assert.ok(Math.abs(R.nerve(s, side) - 1.4) < 0.01); assert.equal(R.nerve(s, 1 - side), 1); });
});
test('One-Two readies the next punch, and Costume Change hides the Decorator again', () => {
  both((side, mods, h) => {
    const go = (m, type) => { const s = fight(...mods(m)), u = put(s, side, type, 90, 140), e = put(s, 1 - side, 'squirt', 90, 140 - h * 14); e.hp = 1; u.cd = 0; S.step(s); assert.ok(!s.units.includes(e)); return u; };
    assert.ok(go({}, 'mantis').cd > 2); assert.ok(go({ combo: 1 }, 'mantis').cd <= 0.3); assert.ok(!S.hidden(go({}, 'decor'))); assert.ok(S.hidden(go({ vanish: 1 }, 'decor')));
  });
});
test('Bowling hurts whoever stands behind, and Strike reaches further', () => {
  both((side, mods, h) => { const go = (m, gap) => { const s = fight(...mods(m)), u = put(s, side, 'boxer', 90, 140), a = put(s, 1 - side, 'limpet', 90, 140 - h * 16), b = put(s, 1 - side, 'limpet', 90 + gap, 140 - h * 22); u.cd = 0; S.step(s); return b.max - b.hp; };
    assert.equal(go({}, 14), 0); assert.ok(go({ bowl: 1 }, 14) > 5); assert.equal(go({ bowl: 1 }, 27), 0); assert.ok(go({ bowl: 1, feet: 1 }, 27) > 5); });
});
test('a Full Sponge bursts with what it soaked up, within limits', () => {
  both((side, mods) => { const s = fight(...mods({ full: 1 })), u = put(s, side, 'sponge', 90, 140), e = put(s, 1 - side, 'turtle', 90, 150); R.soaked(s, u, 30); R.soaked(s, u, 9999); assert.equal(u.held, 48); R.onDeath(s, u); assert.equal(e.max - e.hp, 48); });
});
test('a Bare Hermit moves into a shell it finds, as a giant with a Crab King', () => {
  both((side, mods) => { for (const king of [0, 1]) { const s = fight(...mods({ home: 1, ...(king && { king: 1 }) })), u = put(s, side, 'bare', 90, 140), coins = s.sides[side].stats.loot; s.loot.push({ id: 99, x: 90, y: 140, val: 5, age: 1, look: 0 }); S.step(s); assert.equal(u.type, 'hermit'); assert.equal(!!u.giant, !!king); assert.equal(s.loot.length, 0); assert.equal(s.sides[side].stats.loot, coins); } });
});
test('swept creatures come back in a hurry with Catch a Wave, and a Cold Shower wakes your own', () => {
  both((side, mods, h) => {
    let s = fight(...mods({ surf: 1 })), u = put(s, side, 'nipper', 90, 140); s.tide.phase = 'hold'; s.tide.left = 0.2; s.tide.reach = s.tide.level = 30; secs(s, 0.15); assert.equal(u.st, 'swept'); secs(s, 3.4); assert.ok(u.pep > 0);
    for (const spa of [0, 1]) { s = fight(...mods({ shower: 1, ...(spa && { leech: 1 }) })); u = put(s, side, 'limpet', 90, 140); u.hp = 10; s.sides[side].bucket = 0; S.splash(s, side, 90, 140); secs(s, 0.9); assert.ok(u.pep > 4); assert.equal(u.hp > u.max / 3, !!spa); }
  });
});
test('a Lookout Post spits, and a Sea Fort lasts', () => {
  const left = m => { const s = fight(m), b = S.add(s, 0, 'breakwater', 90, 150), e = put(s, 1, 'limpet', 90, 105); s.run.foe.grit = 1; e.froze = 99; secs(s, 3); return [e.max - e.hp, b.hp]; };
  const [a, x] = left({}), [b] = left({ nest: 1 }), [c, z] = left({ nest: 1, spout: 1 }); assert.equal(a, 0); assert.ok(b > 20 && c > b && z > x); const s = R.create(4, 'pail', 'bea'); assert.ok(!R.suits(s, 0, 'nest', [], {}));
});

/* ---------- powers ---------- */
const armed = (id, mods = {}, seed = 5) => { const s = fight(mods, {}, seed); s.run.power = id; s.sides[0].bucket = 0; return s; };
test('a run keeps the power it was given, old saves get the bucket, and opponents always have the bucket', () => {
  for (const id of Object.keys(Run.POWERS)) { const s = R.create(4, 'pail', null, 0, id); assert.equal(S.powerOf(s, 0), id); assert.equal(S.powerOf(s, 1), 'bucket'); }
  assert.equal(R.create(4, 'pail', null, 0, 'laser').run.power, 'bucket'); const s = fight(); delete s.run.power; delete s.balls; delete s.snacks; R.adopt(s); assert.equal(s.run.power, 'bucket'); secs(s, 0.2); s.sides[0].bucket = 0; assert.ok(S.power(s, 0, 90, 140)); assert.equal(s.shots[0].kind, 'bucket');
});
test('every power rests after use, twice as briefly with the brigade charm, and Bea may use hers twice', () => {
  for (const id of Object.keys(Run.POWERS)) for (const half of [0, 1]) { const s = armed(id, half ? { brigade: 1 } : {}); put(s, 0, 'limpet', 90, 200); assert.ok(S.power(s, 0, 90, 140), id); assert.equal(s.sides[0].bucket, Run.POWERS[id].cd / (half ? 2 : 1)); assert.ok(!S.power(s, 0, 90, 140)); }
  const s = armed('ball'); s.run.captain = 'bea'; assert.ok(S.power(s, 0, 90, 140) && S.power(s, 0, 90, 140) && !S.power(s, 0, 90, 140));
});
test('the Beach Ball hits each enemy in its way once, knocks it back, and ends at the castle', () => {
  const s = armed('ball'), a = put(s, 1, 'limpet', 90, 150), b = put(s, 1, 'limpet', 140, 150), mine = put(s, 0, 'limpet', 92, 215), hp = s.sides[1].hp; for (const u of [a, b, mine]) u.froze = 99; S.power(s, 0, 90, 140); secs(s, 1.2); const once = a.max - a.hp; assert.ok(once > 20 && a.y < 145); assert.equal(b.hp, b.max); assert.equal(mine.hp, mine.max); secs(s, 2); assert.equal(a.max - a.hp, once); assert.ok(s.sides[1].hp < hp); assert.equal(s.balls.length, 0);
  const t = armed('ball', { pail: 1, brigade: 1, ice: 1 }), c = put(t, 1, 'turtle', 90, 150); S.power(t, 0, 90, 140); assert.equal(t.balls.length, 3); secs(t, 1); assert.ok(c.chill > 0);
});
test('the Whistle needs creatures, and makes them charge', () => {
  const s = armed('whistle'); assert.equal(S.noPower(s, 0, 140), 'empty'); const u = put(s, 0, 'limpet', 90, 200), y = u.y; assert.ok(S.power(s, 0, 90, 140)); secs(s, 1); const fast = y - u.y; const t = armed('whistle'), v = put(t, 0, 'limpet', 90, 200); secs(t, 1); assert.ok(fast > (200 - v.y) * 1.5);
  assert.ok(!R.suits(s, 0, 'ice', [], {}) && !R.suits(s, 0, 'shower', [], {}) && R.suits(armed('bucket'), 0, 'shower', [], {})); const w = armed('whistle', { pail: 1, brigade: 1 }); put(w, 0, 'limpet', 90, 200); S.power(w, 0, 90, 140); assert.equal(S.count(w, 0), 3);
});
test('enemies near an Ice Cream walk to it and do not fight until it is gone', () => {
  const s = armed('snack', { ice: 1 }), e = put(s, 1, 'limpet', 90, 130), far = put(s, 1, 'limpet', 40, 60), u = put(s, 0, 'limpet', 90, 150); assert.ok(S.power(s, 0, 110, 140)); secs(s, 3); assert.equal(u.hp, u.max); assert.ok(Math.hypot(e.x - 110, e.y - 140) < 20 && e.hp < e.max); assert.ok(!S.treat(s, far)); secs(s, 1.2); assert.equal(s.snacks.length, 0); assert.ok(e.chill > 0); secs(s, 4); assert.ok(u.hp < u.max);
});
test('the Moon Call brings the tide in at once, sweeps only their side, and is not counted towards the king tide', () => {
  const s = armed('moon'), u = put(s, 0, 'nipper', 60, 150), e = put(s, 1, 'nipper', 120, 130); assert.ok(S.power(s, 0, 90, 140)); assert.equal(s.tide.phase, 'rise'); s.sides[0].bucket = 0; assert.equal(S.noPower(s, 0, 140), 'tide'); let swept = false; for (let i = 0; i < 240; i++) { S.step(s); assert.notEqual(u.st, 'swept'); swept = swept || e.st === 'swept'; } assert.ok(swept); secs(s, 4); assert.equal(s.tide.phase, 'low'); assert.equal(s.tide.n, 0); assert.ok(!s.tide.called);
});
test('the button knows where a power is useful', () => {
  for (const id of Object.keys(Run.POWERS)) { const s = armed(id); assert.equal(S.aim(s, 0), null, id); for (const x of [80, 90, 100]) put(s, 1, 'nipper', x, 130); put(s, 0, 'nipper', 90, 150).st = 'fight'; put(s, 0, 'nipper', 80, 150).st = 'fight'; const a = S.aim(s, 0); assert.ok(a.n > 1, id); assert.ok(S.power(s, 0, a.x, a.y), id); }
  for (const id of Object.keys(Run.POWERS)) for (const k in Run.POWERS[id].charms) assert.ok(Run.CHARMS[k]); for (const id of Object.keys(Run.POWERS)) for (const k in Run.POWERS[id].joined) assert.ok(Run.FUSIONS[k]);
});
test('the first run is a guided one: one pick, then a breakwater, then charms mid-fight and a choice of opponents', () => {
  const s = R.create(9, 'pail', 'pip', 0, 'bucket', true), rich = () => { s.sides[0].shells = 500; }; assert.equal(s.run.offer.kind, 'unit'); R.choose(s, 0); assert.equal(s.run.phase, 'vs');
  assert.ok(R.ready(s)); rich(); assert.deepEqual([R.shows(s, 'wall'), R.shows(s, 'chest'), R.canChest(s)], [false, false, false]); beat(s);
  assert.equal(s.run.rivals.length, 1); settle(s); R.ready(s); rich(); assert.deepEqual([R.shows(s, 'wall'), R.canChest(s)], [true, false]); beat(s);
  assert.equal(s.run.rivals.length, 2); settle(s); R.ready(s); rich(); assert.ok(R.canChest(s));
  const t = R.create(9); assert.ok(R.shows(t, 'wall') && R.shows(t, 'chest')); assert.ok(R.shows(S.create(1), 'wall'));
});
test('every opponent and every twist says in plain words what to expect', () => {
  for (let i = 1; i < 60; i++) { const f = R.opponent(R.create(i), 1 + i % 12); assert.ok(R.tipOf(f), f.style); } for (const t of S.TWISTS) assert.ok(t.text, t.id); assert.equal(R.tipOf({ style: 'Castle in a bottle' }), '');
});
test('a boss comes down to the sand once its castle is half gone, and stays down when beaten', () => {
  for (const kind of ['mudge', 'brack', 'gale', 'octa']) {
    const s = fight(); s.boss = { kind, wait: 99, tell: 0, last: 0, at: [] }; secs(s, 0.2); assert.ok(!s.boss.out); s.sides[1].hp = s.sides[1].max * 0.49; secs(s, 0.2);
    const b = s.units.filter(u => u.type === 'b' + kind); assert.equal(b.length, 1, kind); assert.equal(b[0].side, 1); b[0].hp = 0; secs(s, 0.5); assert.equal(s.units.filter(u => u.type === 'b' + kind).length, 0); assert.ok(s.boss.out);
  }
});
test('winning without the mid-fight charm pays sand dollars, and mending is no prize for a whole castle', () => {
  const go = buy => { const s = fight(); if (buy) { s.sides[0].shells = 500; assert.ok(R.chest(s)); R.choose(s, 0); } const c = s.run.cash; beat(s); return s.run.cash - c; }; assert.equal(go(false), go(true) + R.PAY.thrift);
  for (let i = 1; i < 60; i++) { const s = R.create(i); assert.notEqual(R.opponent(s, 5, { style: '' }).prize, 'mend'); }
});
test('a raised Nipper costs a little more to send, other ranks do not', () => {
  const s = fight(), r = s.run.ranks[0]; r.nipper = 1; r.squirt = 3; const c = S.cost(s, 'nipper', 0), q = S.cost(s, 'squirt', 0); r.nipper = 3; r.squirt = 1; assert.equal(c, 20); assert.equal(S.cost(s, 'nipper', 0), 28); assert.equal(S.cost(s, 'squirt', 0), q);
});
test('bosses: Mudge, then Brack or Gale, then the queen on the crown level, then everyone in turn', () => {
  const at = (l, i = 1) => R.opponent(R.create(i), l).boss, second = new Set(); for (let i = 1; i < 40; i++) { assert.equal(at(4, i), 'mudge'); second.add(at(8, i)); assert.equal(at(12, i), 'octa'); } assert.deepEqual([...second].sort(), ['brack', 'gale']);
  assert.equal(Run.CROWN, 12); assert.equal(new Set([16, 20, 24, 28].map(l => at(l))).size, 4);
  const s = fight(); s.run.level = 12; assert.ok(!R.crowned(s)); s.sides[1].hp = 0; S.step(s); assert.ok(R.crowned(s)); R.advance(s); assert.equal(s.run.level, 13); assert.ok(!R.crowned(s));
});
test('the queen tosses the biggest creatures home, but not from behind a Breakwater', () => {
  const s = fight(); s.boss = { kind: 'octa', wait: 0, tell: 0, last: 0, at: [] }; const big = [1, 2, 3].map(i => put(s, 0, 'oldclaw', 50 + i * 20, 130)), small = put(s, 0, 'nipper', 60, 135); S.step(s); assert.deepEqual(s.boss.at.map(q => q.id).sort(), big.map(u => u.id).sort());
  const was = big[0].y, hp = big[0].hp; let near = small.y; for (let i = 0; i < 90 && s.boss.tell > 0; i++) { near = small.y; S.step(s); } assert.ok(big[0].y > was + 30 && big[0].hp < hp); assert.ok(small.y < near + 10);
  const q = fight(); q.boss = { kind: 'octa', wait: 0, tell: 0, last: 0, at: [] }; put(q, 0, 'breakwater', S.LANE.cx, 120); put(q, 0, 'oldclaw', S.LANE.cx, 132); put(q, 0, 'oldclaw', S.LANE.cx, 134); S.step(q); assert.equal(q.boss.at.length, 0);
});
test('the first two castles of a guided run are smaller, and only those', () => {
  const foe = guide => { const s = R.create(77, 'pail', 'pip', 0, 'bucket', guide); return s.sides[1].max / s.run.foe.hp; };
  assert.ok(Math.abs(foe(true) - 0.7) < 0.01); assert.equal(foe(false), 1);
});
test('a guided first run forgives one lost fight, once', () => {
  const s = R.create(4, 'pail', 'pip', 0, 'bucket', true); while (s.run.phase === 'pick') R.choose(s, 0); R.ready(s); const foe = s.run.foe; assert.ok(!R.canRetry(s)); s.sides[0].hp = 0; S.step(s); assert.ok(R.retry(s));
  assert.equal(s.run.phase, 'vs'); assert.equal(s.run.level, 1); assert.equal(s.run.foe, foe); assert.equal(s.sides[0].hp, s.sides[0].max); assert.ok(!s.over); R.ready(s); s.sides[0].hp = 0; S.step(s); assert.ok(!R.canRetry(s) && !R.retry(s));
  const t = fight(); t.sides[0].hp = 0; S.step(t); assert.ok(!R.canRetry(t));
});
/* Plays a day badly or well, picks included, up to castle `n`, and lists everything it was shown. */
const dayLog = (key, n, how) => { const s = R.daily(key), log = [], see = x => log.push(JSON.stringify(x)); for (;;) {
  see([s.run.foe.name, s.run.foe.hand, s.run.foe.mods, s.run.foe.hp, s.run.foe.twist]);
  while (s.run.phase === 'pick') { see(s.run.offer); R.choose(s, how); }
  if (s.run.phase === 'stall') { see(s.run.stock.map(c => c.id)); R.leave(s); } R.ready(s); for (let i = 0; i < 90 * (how + 1); i++) { if (how) S.think(s, 0, dayLog.me = dayLog.me || S.brain({ think: 0.5, smart: 1, greed: 0 })); S.step(s); }
  s.sides[1].hp = 0; S.step(s); if (--n < 1 || !R.advance(s)) return { s, log }; } };
test('the Daily Tide is the same for everyone, whatever happens in the fights', () => {
  assert.equal(JSON.stringify(R.daily('2027-01-05')), JSON.stringify(R.daily('2027-01-05')));
  for (let d = 1; d <= 28; d++) { const key = '2027-02-' + String(d).padStart(2, '0'), a = dayLog(key, 4, 0), again = dayLog(key, 4, 0), b = dayLog(key, 4, 2); assert.deepEqual(a.log, again.log);
    const foes = l => l.filter(x => x.startsWith('["')&& x.includes('{')); assert.deepEqual(foes(a.log), foes(b.log)); assert.deepEqual(a.log.slice(0, 2), b.log.slice(0, 2));
    // different picks may only change the cards that one of the two cannot take
    const offers = l => l.filter(x => x.startsWith('{')).map(JSON.parse), x = offers(a.log), y = offers(b.log); assert.equal(x.length, y.length); let same = 0, all = 0; x.forEach((o, i) => { all += o.cards.length; same += o.cards.filter(k => y[i].cards.includes(k)).length; }); assert.ok(same > all * 0.6, `${key} ${same}/${all}`); }
});
test('a day is four castles, ends with a boss, and has a deck that works', () => {
  const caps = new Set(), pows = new Set(), pairs = new Set(); for (let d = 0; d < 200; d++) { const s = R.daily(new Date(Date.UTC(2027, 0, d)).toISOString().slice(0, 10)), r = s.run; caps.add(r.captain); pows.add(r.power); R.fusions(r.mods[0]).forEach(f => pairs.add(f));
    assert.equal(r.foes.length, 4); assert.deepEqual(r.foes.map(f => !!f.boss), [false, false, false, true]); assert.equal(r.hand.length, 4); assert.equal(new Set(r.hand).size, 4); assert.ok(R.fusions(r.mods[0]).length); assert.equal(R.beaten(s), 0);
    for (const k of Object.keys(r.mods[0])) assert.ok(R.suits(s, 0, k, r.hand, r.mods[0]), `${r.daily} ${k}`); if (r.captain === 'shelly') assert.ok(!r.hand.includes('nipper') && !r.mods[0].buddy); }
  assert.equal(caps.size, 5); assert.equal(pows.size, 5); assert.ok(pairs.size > 8);
  const { s } = dayLog('2027-01-05', 9, 0); assert.ok(R.swept(s)); assert.equal(R.beaten(s), 4); assert.equal(R.advance(s), false); assert.equal(R.crowned(s), false); assert.equal(s.run.rivals.length, 1);
});
