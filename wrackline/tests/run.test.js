const test = require('node:test'), assert = require('node:assert');
const S = require('../game/sim.js'), Run = require('../game/run.js'), R = S.run;
const secs = (s, n) => { for (let i = 0; i < n * 30; i++) S.step(s); };
/* A run standing on an empty beach, mid-fight, with these charms. */
const fight = (mine = {}, theirs = {}, seed = 5) => { const s = R.create(seed); while (s.run.phase === 'pick') R.choose(s, 0); s.run.mods = [mine, theirs]; s.run.foe.mods = theirs; s.run.foe.grit = 1; for (const k in s.run.ranks[0]) s.run.ranks[0][k] = 1; R.ready(s); s.units = []; s.tide.left = 999; return s; };
const put = (s, side, type, x, y) => { const u = S.add(s, side, type, x, y); R.outfit(s, u); u.hp = u.max; return u; };
const beat = s => { s.sides[1].hp = 0; S.step(s); assert.equal(s.over.winner, 0); assert.ok(R.advance(s)); };

test('a run repeats from its seed, also through a save', () => {
  const go = save => { let s = R.create(11), me = S.brain({ think: 0.6, smart: 1, greed: 0.3 }), foe = null;
    for (let i = 0; i < 30 * 500; i++) {
      if (s.over) { if (s.over.winner) break; R.advance(s); }
      if (s.run.phase === 'pick') { R.choose(s, i % s.run.offer.cards.length); continue; }
      if (s.run.phase === 'vs') { foe = S.brain(s.run.foe); R.ready(s); }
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
  const s = fight(); for (let l = 1; l < 13; l++) { assert.equal(!!s.run.foe.boss, l % 4 === 0); assert.equal(!!s.boss, l % 4 === 0); while (s.run.phase === 'pick') R.choose(s, 0); R.ready(s); const max = s.sides[0].max; beat(s); if (l % 4 === 0) { assert.equal(s.run.picks[1], 'storm'); assert.equal(s.sides[0].max, max + 80); } }
  assert.equal(s.run.tier, 3);
});
test('opponents bring legal decks and charms at any level', () => {
  for (let seed = 1; seed < 40; seed++) for (const level of [1, 3, 8, 14, 30]) { const f = R.opponent(R.create(seed), level);
    assert.ok(f.hand.length >= 2 && f.hand.length <= 5 && f.hand.every(k => S.UNITS[k] && f.ranks[k] >= 1 && f.ranks[k] <= 3)); assert.ok(!f.mods.patch);
    for (const k in f.mods) assert.ok(f.mods[k] <= Run.CHARMS[k].max, k); if (level < 6) assert.ok(Object.keys(f.mods).every(k => Run.CHARMS[k].tier < 3)); }
});
test('picks never offer what is full, and a very long run still deals', () => {
  const s = fight(); for (let l = 0; l < 70; l++) { while (s.run.phase === 'pick') { const o = s.run.offer; assert.equal(new Set(o.cards).size, o.cards.length); for (const k of o.cards) if (o.kind === 'charm') assert.ok((s.run.mods[0][k] || 0) < Run.CHARMS[k].max); else assert.ok((s.run.ranks[0][k] || 0) < 3); R.choose(s, 0); } R.ready(s); beat(s); }
  assert.ok(s.run.hand.length === 5);
});
test('one charm a level can be bought mid-fight, and the fight resumes', () => {
  const s = fight(); s.sides[0].shells = 59; assert.ok(!R.chest(s)); s.sides[0].shells = 200; const u = put(s, 0, 'nipper', 90, 200); assert.ok(R.chest(s)); assert.equal(s.sides[0].shells, 140); assert.equal(s.run.phase, 'pick'); R.choose(s, 0);
  assert.equal(s.run.phase, 'fight'); assert.ok(s.units.includes(u)); s.sides[0].shells = 500; assert.ok(!R.chest(s));
});
test('charms work for whichever side owns them', () => {
  for (const side of [0, 1]) { const mods = m => (side ? [{}, m] : [m, {}]);
    let s = fight(...mods({ shells: 2, claws: 1 })); let a = put(s, side, 'nipper', 90, 140), b = put(s, 1 - side, 'nipper', 90, 160); assert.ok(a.max > b.max * 1.3 - 1 && a.pw > b.pw);
    s = fight(...mods({ buddy: 1, king: 1 })); s.sides[side].hand = ['nipper']; s.sides[side].shells = 900; for (let i = 0; i < 4; i++) { s.sides[side].cds = {}; S.send(s, side, 'nipper'); } assert.equal(S.count(s, side), 8); assert.equal(s.units.filter(u => u.giant).length, 1);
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
  for (let seed = 1; seed < 30; seed++) { const s = fight({}, {}, seed); beat(s); while (s.run.phase === 'pick') R.choose(s, 0);
    const [easy, hard] = s.run.rivals; assert.ok(hard.hp > easy.hp && !easy.prize && Run.PRIZES[hard.prize]); assert.ok(R.path(s, 1)); assert.equal(s.sides[1].hp, hard.hp); assert.equal(s.run.foe, hard); assert.ok(R.path(s, 0) && R.path(s, 1));
    R.ready(s); assert.ok(!R.path(s, 0)); s.sides[0].hp = 100; const max = s.sides[0].max; beat(s); if (hard.prize === 'mend') assert.ok(s.sides[0].hp > max * 0.85); else assert.equal(s.run.picks[2], hard.prize); }
  const s = fight(); beat(s); while (s.run.phase === 'pick') R.choose(s, 0); R.ready(s); beat(s); while (s.run.phase === 'pick') R.choose(s, 0); R.ready(s); beat(s); assert.equal(s.run.rivals.length, 1); assert.ok(s.run.foe.boss);
});
test('from level 3 a castle that loses a third of its health calls three creatures, once', () => {
  for (const side of [0, 1]) for (const level of [2, 3]) {
    const s = fight(); s.run.phase = 'vs'; s.run.level = level; R.path(s, 0); R.ready(s); const p = s.sides[side], n = () => S.count(s, side); secs(s, 0.1); assert.equal(n(), 0);
    p.hp -= p.max * 0.4; secs(s, 0.1); assert.equal(n(), level < 3 ? 0 : 3); p.hp -= p.max * 0.1; secs(s, 0.1); assert.equal(n(), level < 3 ? 0 : 3);
  }
});
test('a run saved before rallies still plays', () => { const s = fight(); delete s.run.guard; s.sides[1].hp = 5; secs(s, 0.2); assert.equal(S.count(s, 1), 0); });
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
