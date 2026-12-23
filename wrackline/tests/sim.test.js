const test = require('node:test'), assert = require('node:assert');
const S = require('../game/sim.js');
const run = (s, sec) => { for (let i = 0; i < sec * 30; i++) S.step(s); };
const tideNow = (s, reach) => { s.tide.phase = 'rise'; s.tide.left = 0.01; s.tide.reach = reach; };

test('same seed and orders give the same match, also through a save', () => {
  const go = save => { let s = S.create(7), a = S.brain(S.RIVALS[1]), b = S.brain(S.RIVALS[2]);
    for (let i = 0; i < 30 * 400 && !s.over; i++) { S.think(s, 0, a); S.think(s, 1, b); S.step(s); s.ev.length = 0;
      if (save && i % 900 === 0) [s, a, b] = JSON.parse(JSON.stringify([s, a, b])); }
    return JSON.stringify(s); };
  assert.equal(go(false), go(true));
});
test('high water sweeps light creatures home, heavy ones hold', () => {
  const s = S.create(1), crab = S.add(s, 0, 'nipper', 60, 120), wall = S.add(s, 0, 'limpet', 120, 120);
  tideNow(s, 80); run(s, 3);
  assert.ok(crab.y > 170, 'crab dragged toward its own castle'); assert.ok(wall.y < 121, 'limpet kept its ground');
});
test('a breakwater shelters what is behind it, not what is ahead', () => {
  const s = S.create(1); s.sides[0].shells = 500;
  const front = S.add(s, 0, 'nipper', 60, 140); assert.ok(S.send(s, 0, 'breakwater'));
  const ahead = S.add(s, 0, 'nipper', 120, 100);
  assert.ok(S.sheltered(s, front)); assert.ok(!S.sheltered(s, ahead));
});
test('eels cross faster in water', () => {
  const go = wet => { const s = S.create(1), e = S.add(s, 0, 'eel', 90, 180); if (wet) tideNow(s, 84); run(s, 3); return 180 - e.y; };
  assert.ok(go(true) > go(false) * 1.7);
});
test('orders are refused when they should be', () => {
  const s = S.create(1);
  assert.equal(S.whyNot(s, 0, 'eel'), 'locked'); assert.equal(S.whyNot(s, 0, 'breakwater'), 'empty');
  assert.ok(S.send(s, 0, 'nipper')); assert.equal(S.whyNot(s, 0, 'nipper'), 'wait');
  s.sides[0].shells = 0; assert.equal(S.whyNot(s, 0, 'squirt'), 'shells'); assert.ok(!S.grow(s, 0, 0));
});
test('growing adds the chosen creature and castle health', () => {
  const s = S.create(1); s.sides[0].shells = 80; const k = S.options(s, 0)[1]; assert.ok(S.grow(s, 0, 1));
  assert.deepEqual(s.sides[0].hand, ['nipper', 'squirt', k]); assert.equal(s.sides[0].hp, S.CASTLE.hp + S.CASTLE.perTier);
});
test('the sea leaves shells, and king tides always end a stalemate', () => {
  const s = S.create(1); let loot = 0;
  for (let i = 0; i < 30 * 900 && !s.over; i++) { S.step(s); loot = Math.max(loot, s.loot.length); }
  assert.ok(loot >= 7); assert.ok(s.over && s.t < 600, 'over at ' + s.t);
});
test('a hermit loses its shell before it dies', () => {
  const s = S.create(1), u = S.add(s, 0, 'hermit', 90, 200); u.hp = 0; S.step(s);
  assert.equal(s.units[0].type, 'bare'); assert.equal(s.loot.length, 0); u.hp = 0; S.step(s); assert.equal(s.units.length, 0);
});
test('a starfish heals friends, a turtle shelters them', () => {
  const s = S.create(1); S.add(s, 0, 'star', 90, 200); const c = S.add(s, 0, 'limpet', 100, 200); c.hp = 100; run(s, 3); assert.ok(c.hp > 105);
  const q = S.create(1); S.add(q, 0, 'turtle', 90, 140); const n = S.add(q, 0, 'nipper', 100, 150); assert.ok(S.sheltered(q, n)); n.y = 200; assert.ok(!S.sheltered(q, n));
});
test('a riptide drags both sides the same way, then turns', () => {
  const s = S.create(1, { rules: { rip: true } }), a = S.add(s, 0, 'nipper', 60, 150), b = S.add(s, 1, 'nipper', 120, 150), dir = s.tide.rip;
  s.tide.phase = 'hold'; s.tide.left = 5; s.tide.reach = s.tide.level = 80; run(s, 1);
  assert.ok((a.y - 150) * dir > 20 && (b.y - 150) * dir > 20); run(s, 8); assert.equal(s.tide.rip, -dir);
});
test('a gull only ever takes small creatures', () => {
  const s = S.create(3, { rules: { gull: true } }); S.add(s, 0, 'limpet', 90, 140).hp = 9999; run(s, 17); assert.equal(s.units.length, 1);
  const q = S.create(3, { rules: { gull: true } }); S.add(q, 0, 'nipper', 90, 175); q.units[0].hp = 9999; let took = false; for (let i = 0; i < 900 && !took; i++) { for (const u of q.units) u.y = 150; S.step(q); took = q.ev.some(e => e.k === 'snatch' && e.type); q.ev.length = 0; } assert.ok(took);
});
test('a fiddler stands still and holds fire in deep water, unless a breakwater shelters it', () => {
  const go = (wet, wall) => { const s = S.create(1), f = S.add(s, 0, 'fiddler', 90, 160); S.add(s, 1, 'limpet', 90, 110).hp = 9999; if (wall) S.add(s, 0, 'breakwater', 90, 150); if (wet) { s.tide.phase = 'hold'; s.tide.left = 9; s.tide.reach = s.tide.level = 80; } run(s, 3); return [s.units[1].hp < 9999, f.y]; };
  assert.ok(go(false)[0]); assert.deepEqual(go(true), [false, 160]); assert.ok(go(true, true)[0]);
});
test('a sponge crab shrugs off shots and minds bites', () => {
  const lost = (foe, y) => { const s = S.create(1), u = S.add(s, 0, 'sponge', 90, 150), v = S.add(s, 0, 'nipper', 90, 230); v.hp = 1; u.hp = u.max = 900; S.add(s, 1, foe, 90, y).hp = 9999; run(s, 4); return 900 - u.hp; };
  const d = S.UNITS.squirt.dmg; assert.ok(lost('squirt', 112) > 0 && Math.abs(lost('squirt', 112) / (d * 0.35) - Math.round(lost('squirt', 112) / (d * 0.35))) < 0.01); assert.ok(lost('nipper', 136) >= S.UNITS.nipper.dmg * 1.35 * 3);
});
test('a fiddler can only pinch what has reached it', () => {
  const hit = y => { const s = S.create(1); S.add(s, 0, 'fiddler', 90, 160); const e = S.add(s, 1, 'limpet', 90, y); e.hp = e.max = 9999; for (let i = 0; i < 60 && e.hp === 9999; i++) { e.y = y; S.step(s); } return 9999 - e.hp; };
  assert.ok(Math.abs(hit(140) - S.UNITS.fiddler.dmg * 0.35) < 0.01); assert.equal(hit(110), S.UNITS.fiddler.dmg);
});
test('a boxer shoves its target back, a big one less', () => {
  const go = foe => { const s = S.create(1); S.add(s, 0, 'boxer', 90, 150); const e = S.add(s, 1, foe, 90, 136); e.hp = e.max = S.UNITS[foe].hp; let far = 0; for (let i = 0; i < 40; i++) { const y = e.y; S.step(s); far = Math.max(far, y - e.y); } return far; };
  assert.ok(go('hermit') > 8); assert.ok(go('oldclaw') > 2 && go('oldclaw') < 6);
});
test('a decorator walks past fighters and starts with a shooter, hard', () => {
  const s = S.create(1), d = S.add(s, 0, 'decor', 90, 190), wall = S.add(s, 1, 'limpet', 90, 170), gun = S.add(s, 1, 'fiddler', 90, 100); s.tide.left = 999; gun.hp = gun.max = 9999; wall.hp = 9999;
  assert.ok(S.hidden(d)); let saw = 0; for (let i = 0; i < 30 * 12 && !d.seen; i++) { gun.y = 100; S.step(s); if (d.y < 165 && d.hp === d.max) saw = 1; } assert.ok(saw && d.seen); assert.equal(9999 - gun.hp, S.UNITS.decor.dmg * 3);
});
test('there are two beaches, and stars are earned separately', () => {
  assert.deepEqual(S.BEACHES.map(b => b.id), ['pail', 'gull']); assert.equal(S.beachOf('gone').id, 'pail'); assert.ok(!S.twistsFor('gull').some(t => ['gull', 'loot'].includes(t.id)));
  const s = S.create(1); for (let i = 0; i < 40; i++) assert.equal(new Set(S.options(S.create(i), 0)).size, 3); assert.equal(new Set(Array.from({ length: 40 }, (_, i) => S.options(S.create(i), 0)).flat()).size, 5);
  s.over = { winner: 0 }; s.t = 9999; assert.equal(S.starsFor(s, 190), 3); s.sides[0].hp = 10; s.t = 10; assert.equal(S.starsFor(s, 190), 5); s.over.winner = 1; assert.equal(S.starsFor(s, 190), 0);
});
test('bosses warn first, then act on the player only', () => {
  for (const kind of ['mudge', 'brack', 'gale']) {
    const s = S.create(1, { boss: kind }), a = S.add(s, 0, 'nipper', 60, 175), b = S.add(s, 0, 'nipper', 120, 175), foe = S.add(s, 1, 'limpet', 90, 60); for (const u of s.units) u.hp = u.max = 5000;
    const seen = []; for (let i = 0; i < 30 * 19; i++) { foe.y = 60; S.step(s); for (const e of s.ev) if (e.k === 'tell' || e.k === 'boss') seen.push(e.k); s.ev.length = 0; }
    assert.deepEqual(seen.slice(0, 2), ['tell', 'boss'], kind); if (kind === 'brack') { assert.ok(a.hp + b.hp < 10000); }
  }
});
test('a breakwater stops the gust', () => {
  const push = wall => { const s = S.create(1, { boss: 'gale' }), u = S.add(s, 0, 'squirt', 90, 170); if (wall) S.add(s, 0, 'breakwater', 90, 160); s.boss.last = 1; const y = u.y; run(s, 0.5); return u.y - y; };
  assert.ok(push(false) > 5); assert.ok(push(true) < 0);
});
test('the Daily Tide depends on the date alone', () => {
  assert.deepEqual(S.daily('2026-12-22'), S.daily('2026-12-22')); assert.equal(JSON.stringify(S.dailyMatch('2027-01-05').s), JSON.stringify(S.dailyMatch('2027-01-05').s));
  const days = Array.from({ length: 60 }, (_, i) => S.daily('2027-01-' + i)); assert.ok(new Set(days.map(d => d.twists.join())).size > 25); for (const d of days) assert.notEqual(d.twists[0], d.twists[1]);
});
test('the bucket soaks a crowd where it lands, pushes small ones back, and needs a rest', () => {
  for (const side of [0, 1]) { const s = S.create(3), h = S.home(1 - side); s.tide.left = 99; s.sides[side].bucket = 0; const a = S.add(s, 1 - side, 'nipper', 80, 140), b = S.add(s, 1 - side, 'limpet', 96, 140), far = S.add(s, 1 - side, 'limpet', 90, 140 + h * 60), mine = S.add(s, side, 'limpet', 40, 140 - h * 60);
    assert.ok(S.splash(s, side, 88, 140)); assert.ok(!S.splash(s, side, 88, 140)); run(s, 0.6); assert.equal(a.hp, a.max); const y = a.y; run(s, 0.25);
    assert.equal(b.max - b.hp, S.BUCKET.dmg); assert.ok(a.hp < a.max && (a.y - y) * h > 0); assert.equal(far.hp, far.max); assert.equal(mine.hp, mine.max); }
});
test('the bucket cannot reach the rival doorstep or fly after the match', () => {
  const s = S.create(3); s.sides[0].bucket = 0; assert.equal(S.noBucket(s, 0, S.frontY(1)), 'far'); assert.equal(S.noBucket(s, 0, S.frontY(1) + 10), null); s.over = { winner: 0 }; assert.equal(S.noBucket(s, 0, 140), 'over');
});
test('a rival aims at a crowd it can reach, not a bigger one on the doorstep', () => {
  const s = S.create(3), b = S.brain({ think: 0.01, smart: 1, greed: 0 }); for (let i = 0; i < 6; i++) S.add(s, 0, 'nipper', 60 + i * 6, S.frontY(0) + 8); for (let i = 0; i < 3; i++) S.add(s, 0, 'limpet', 84 + i * 6, 150);
  s.sides[1].bucket = 0; s.sides[1].shells = 0; for (let i = 0; i < 60 && !s.shots.length; i++) { b.wait = 0; S.think(s, 1, b); } assert.equal(s.shots[0].kind, 'bucket'); assert.ok(Math.abs(s.shots[0].ty - 150) < 20);
});
