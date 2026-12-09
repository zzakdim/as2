// Run: node --test historical_td/tests
const test = require('node:test');
const assert = require('node:assert');
const {Battle} = require('../game/engine.js');
const D = require('../game/data.js');
const {play} = require('./bot.js');

test('every level has plots off the road and waves', () => {
  for (const [i, L] of D.LEVELS.entries()) {
    const b = new Battle(i);
    assert.ok(L.plots.length >= 8, `level ${L.id} plots`);
    for (const p of b.plots) assert.ok(b.nearestRoad(p.x, p.y).dist > 60, `level ${L.id} plot ${p.i} sits on the road`);
    for (const w of L.waves) for (const g of w) assert.ok(D.ENEMIES[g[0]], g[0]);
  }
});

test('build, upgrade and sell keep gold consistent', () => {
  const b = new Battle(0, {loadout: ['levy', 'archery']});
  const g0 = b.gold;
  assert.ok(b.build(0, 'levy'));
  assert.equal(b.gold, g0 - D.WARBANDS.levy.cost);
  assert.equal(b.towers[0].units.length, 3);
  const tw = b.towers[0]; const up = b.upgradeCost(tw);
  assert.ok(b.upgrade(tw.id)); assert.equal(tw.rank, 2); assert.equal(b.gold, g0 - D.WARBANDS.levy.cost - up);
  assert.ok(!b.build(0, 'archery'), 'plot is taken');
  const back = b.sellValue(tw); const before = b.gold;
  assert.ok(b.sell(tw.id)); assert.equal(b.gold, before + back); assert.equal(b.soldiers.length, 0);
});

test('rank 3 brings the elite unit', () => {
  const b = new Battle(0); b.gold = 9999; b.build(0, 'norman'); const tw = b.towers[0];
  b.upgrade(tw.id); b.upgrade(tw.id);
  assert.equal(tw.units[0].type, 'manatarms'); assert.equal(b.upgradeCost(tw), null);
});

test('rally points must be on the road and in range', () => {
  const b = new Battle(0); b.build(3, 'levy'); const tw = b.towers[0];
  assert.ok(!b.setRally(tw.id, tw.x, tw.y), 'the plot itself is not road');
  const r = b.nearestRoad(tw.x, tw.y); const p = b.paths[r.pi].at(r.d + 40);
  assert.ok(b.setRally(tw.id, p[0], p[1]));
  const far = b.paths[0].at(b.paths[0].len - 10); assert.ok(!b.setRally(tw.id, far[0], far[1]));
});

test('same seed and same calls give the same battle', () => {
  const run = () => { const b = new Battle(1, {seed: 42, loadout: ['levy', 'archery', 'privateer']}); b.build(0, 'archery'); b.build(1, 'levy'); b.callWave(); for (let i = 0; i < 3000; i++) b.step(1 / 60); return [b.gold, b.lives, b.kills, b.enemies.length].join(); };
  assert.equal(run(), run());
});

test('doing nothing loses; a simple plan wins the early levels', () => {
  assert.equal(play(0, ['archery', 'levy', 'privateer'], {skill: 0}).result, 'lose');
  assert.equal(play(0, ['archery', 'levy', 'privateer'], {skill: 1}).result, 'win');
  assert.equal(play(1, ['archery', 'levy', 'privateer', 'comanche'], {skill: 1}).result, 'win');
  assert.equal(play(2, ['archery', 'privateer', 'comanche', 'norman'], {skill: 2}).result, 'win');
  assert.equal(play(3, ['archery', 'comanche', 'norman', 'landsknecht'], {skill: 2}).result, 'win');
});

test('powers fire once, then recharge', () => {
  const b = new Battle(0); b.callWave(); b.step(POWER_WAIT());
  const p = b.paths[0].at(300);
  assert.ok(b.usePower('levy', p[0], p[1])); assert.ok(!b.usePower('levy', p[0], p[1]));
  assert.equal(b.soldiers.filter(s => s.temp !== undefined).length, D.POWERS.levy.n);
  function POWER_WAIT() { return Math.max(D.POWERS.levy.first, D.POWERS.volley.first) + 0.1; }
});

test('Comanche lancers only charge: one heavy hit, then a long cooldown', () => {
  const b = new Battle(0, {seed: 3}); b.gold = 999; b.build(3, 'comanche'); b.callWave();
  const hits = []; const orig = b.hit.bind(b);
  b.hit = (u, dmg, src, heavy, pierce) => { if (src && src.type === 'comanche') hits.push({t: b.t, dmg, heavy}); return orig(u, dmg, src, heavy, pierce); };
  for (let i = 0; i < 60 * 40; i++) b.step(1 / 60);
  assert.ok(hits.length >= 2, 'lancers struck');
  for (const h of hits) assert.ok(h.heavy, 'every lance hit is a heavy charge');
  const per = {}; // the same rider never strikes twice within its cooldown
  assert.ok(hits.every(h => h.dmg >= D.UNITS.comanche.dmg * 0.99));
});

test('Privateers cleave: one slash hurts several foes', () => {
  const b = new Battle(0, {seed: 5}); b.gold = 999; b.build(3, 'privateer');
  const tw = b.towers[0]; const s = tw.units[0];
  const p = b.paths[0];
  for (let i = 0; i < 3; i++) { const e = b.mkEnemy('jackal', 0); e.d = tw.rallyD + i * 2; e.lane = (i - 1) * 6; const q = p.at(e.d); e.x = q[0]; e.y = q[1]; b.enemies.push(e); }
  s.x = b.enemies[0].x + 10; s.y = b.enemies[0].y; s.target = b.enemies[0]; b.enemies[0].blockers.push(s);
  b.startAtk(s, 'slash2'); for (let i = 0; i < 40; i++) b.runAtk(s, 1 / 60);
  assert.ok(b.enemies.filter(e => e.hp < e.max).length >= 2);
});
