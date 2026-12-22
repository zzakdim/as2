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
  const s = S.create(1); s.sides[0].shells = 80; assert.ok(S.grow(s, 0, 1));
  assert.deepEqual(s.sides[0].hand, ['nipper', 'squirt', 'runner']); assert.equal(s.sides[0].hp, S.CASTLE.hp + S.CASTLE.perTier);
});
test('the sea leaves shells, and king tides always end a stalemate', () => {
  const s = S.create(1); let loot = 0;
  for (let i = 0; i < 30 * 900 && !s.over; i++) { S.step(s); loot = Math.max(loot, s.loot.length); }
  assert.ok(loot >= 7); assert.ok(s.over && s.t < 600, 'over at ' + s.t);
});
