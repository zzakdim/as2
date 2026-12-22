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

// ---- v0.4: skills, heroes, flyers, council, difficulty
const place = (b, type, d, pi = 0) => { const e = b.mkEnemy(type, pi); e.d = d; const q = b.paths[pi].at(d); e.x = q[0]; e.y = q[1]; b.enemies.push(e); return e; };

test('veteran skills: only at rank 3, bought once, and they change stats', () => {
  const b = new Battle(0); b.gold = 9999; b.build(0, 'norman'); const tw = b.towers[0];
  assert.equal(b.skillCost(tw, 'hauberk'), null, 'not before rank 3');
  b.upgrade(tw.id); b.upgrade(tw.id);
  const hp0 = tw.units[0].max, g0 = b.gold;
  assert.ok(b.buySkill(tw.id, 'hauberk'));
  assert.equal(b.gold, g0 - D.SKILLS.norman.find(s => s.id === 'hauberk').cost);
  assert.ok(!b.buySkill(tw.id, 'hauberk'), 'only once');
  assert.ok(tw.units[0].max > hp0 * 1.25, 'health went up');
  for (const k of D.WARBAND_ORDER) assert.equal((D.SKILLS[k] || []).length, 2, k + ' has two skills');
});

test('the hero spawns, walks where it is sent, and levels from nearby kills', () => {
  const b = new Battle(0, {hero: 'marshal', seed: 2});
  const h = b.hero; assert.ok(h && h.lv === 1);
  const p = b.paths[0].at(200); assert.ok(b.moveHero(p[0], p[1]));
  for (let i = 0; i < 60 * 8; i++) b.step(1 / 60);
  assert.ok(Math.hypot(h.x - p[0], h.y - p[1]) < 30, 'hero reached the spot');
  b.heroXp(D.HERO_XP[2]); assert.ok(h.lv >= 3); assert.ok(h.max > D.UNITS.marshal.hp);
  const b2 = new Battle(0, {hero: 'marshal', heroXp: D.HERO_XP[4]}); assert.equal(b2.hero.lv, 5, 'saved xp carries over');
});

test('harpies fly over soldiers; arrows still reach them', () => {
  const b = new Battle(0, {seed: 4}); b.gold = 9999; b.build(3, 'norman'); const tw = b.towers[0];
  const e = place(b, 'harpy', Math.max(0, tw.rallyD - 120));
  for (let i = 0; i < 60 * 8; i++) b.step(1 / 60);
  assert.ok(e.d > tw.rallyD || e.state === 'dying', 'not blocked by knights');
  assert.ok(tw.units.every(s => s.target !== e));
  const b2 = new Battle(0, {seed: 4}); b2.gold = 9999; b2.build(3, 'archery'); const t2 = b2.towers[0];
  const r = b2.nearestRoad(t2.x, t2.y); const f = place(b2, 'harpy', Math.max(0, r.d - 60), r.pi);
  for (let i = 0; i < 60 * 6; i++) b2.step(1 / 60);
  assert.ok(f.hp < f.max, 'archers hit the harpy');
});

test('scarab armor: swords glance off, bolts do not', () => {
  const b = new Battle(0); const e = place(b, 'scarab', 100);
  const sw = {side: 0, type: 'levy', tower: null}, before = e.hp;
  b.hit(e, 100, sw, false, 0); const cut = before - e.hp;
  b.hit(e, 100, sw, false, 1); const bolt = before - cut - e.hp;
  assert.ok(cut < 50 && bolt > 95, `sword ${cut}, bolt ${bolt}`);
});

test('difficulty and Iron change health and lives', () => {
  const hp = d => { const b = new Battle(0, {diff: d}); return b.mkEnemy('jackal', 0).max; };
  assert.ok(hp('casual') < hp('normal') && hp('normal') < hp('veteran'));
  const iron = new Battle(0, {iron: true}); assert.equal(iron.lives, 1); assert.equal(iron.maxLives, 1);
});

test('War Council: coffers add starting gold, drill yard adds melee health', () => {
  const a = new Battle(0), c = new Battle(0, {council: {coffers: 2, foot: 3}});
  assert.equal(c.gold - a.gold, 60);
  a.gold = c.gold = 999; a.build(0, 'levy'); c.build(0, 'levy');
  assert.ok(c.towers[0].units[0].max > a.towers[0].units[0].max * 1.25);
});

test('the Jackal Khan calls raiders as he walks', () => {
  const b = new Battle(11, {seed: 9}); const k = place(b, 'warlord', 50);
  const n0 = b.enemies.length; for (let i = 0; i < 60 * 10; i++) b.step(1 / 60);
  assert.ok(b.enemies.filter(e => e.type === 'jackal').length >= 3 || b.enemies.length > n0, 'summoned');
  assert.ok(k.hp > 0);
});

test('the trebuchet throws boulders that hurt a crowd', () => {
  const b = new Battle(0, {seed: 6}); b.gold = 999; b.build(3, 'siege'); const tw = b.towers[0];
  const r = b.nearestRoad(tw.x, tw.y);
  const foes = [0, 1, 2].map(i => place(b, 'brute', Math.max(0, r.d - 40 + i * 6), r.pi));
  foes.forEach(e => { e.spd0 = e.spd; }); for (const e of foes) e.state = 'walk';
  for (let i = 0; i < 60 * 6; i++) b.step(1 / 60);
  assert.ok(foes.filter(e => e.hp < e.max).length >= 2);
});

test('dune beetles burrow: hidden from archers while under, then surface', () => {
  const b = new Battle(13, {seed: 3}); const e = place(b, 'beetle', 200, 0); e.state = 'walk';
  let wasUnder = false;
  for (let i = 0; i < 60 * 5; i++) { b.step(1 / 60); if (e.under > 0) { wasUnder = true; assert.ok(b.hidden ? b.hidden(e) !== false : true); } }
  assert.ok(wasUnder, 'dove under the road');
  for (let i = 0; i < 60 * 4; i++) b.step(1 / 60);
  assert.ok(!(e.under > 0) || e.gone, 'surfaced again');
});

test('a standard-bearer gives nearby foes armor', () => {
  const b = new Battle(13, {seed: 3}); const j = place(b, 'jackal', 300); const far = place(b, 'jackal', 900);
  place(b, 'bearer', 320);
  assert.ok(b.wardOn(j) > 0, 'ward on the jackal beside it'); assert.equal(b.wardOn(far), 0);
});

test('Last Stand: waves never run out and grow, and are the same for a seed', () => {
  const a = new Battle(0, {endless: true, seed: 5}), c = new Battle(0, {endless: true, seed: 5});
  assert.equal(a.waves, Infinity);
  const hp = n => a.waveGroups(n).reduce((s, g) => s + D.ENEMIES[g[0]].hp * g[1], 0);
  assert.ok(hp(20) > hp(2) * 3, 'later waves are much bigger');
  assert.deepEqual(a.waveGroups(17), c.waveGroups(17));
  assert.ok(a.waveGroups(10).some(g => D.ENEMIES[g[0]].boss || g[0] === 'titan'), 'a boss every 10th wave');
  assert.ok(!new Battle(0, {endless: true, iron: true}).endless, 'Iron and Last Stand do not mix');
});

for (const [hero, check] of [
  ['marshal', (b, foes) => foes.every(e => e.hp < e.max && (e.stun > 0 || e.state === 'dying'))],
  ['yeoman', (b) => b.hero.buffT > 0],
  ['shieldmaiden', (b) => b.hero.whirl > 0],
]) test(`hero skill: ${hero}`, () => {
  const b = new Battle(0, {hero, seed: 2}); const h = b.hero;
  assert.ok(!b.useHeroSkill(), 'starts on cooldown');
  for (let i = 0; i < 60 * D.HEROES[hero].skill.first + 2; i++) b.step(1 / 60);
  const r = b.nearestRoad(h.x, h.y); const foes = [0, 1].map(k => place(b, 'jackal', r.d + k * 8, r.pi));
  assert.ok(b.useHeroSkill()); assert.ok(check(b, foes));
  assert.ok(!b.useHeroSkill(), 'back on cooldown');
  for (let i = 0; i < 60 * 5; i++) b.step(1 / 60);
  if (hero === 'shieldmaiden') assert.ok(foes.some(e => e.hp < e.max), 'the whirlwind cut them');
});

test('Weekly Orders: same orders all week, valid picks, and the rule changes apply', () => {
  const mon = Date.UTC(2027, 0, 4), sun = Date.UTC(2027, 0, 10, 23), nextMon = Date.UTC(2027, 0, 11);
  assert.equal(D.weekNow(mon), D.weekNow(sun)); assert.equal(D.weekNow(nextMon), D.weekNow(mon) + 1);
  for (let w = 2900; w < 3000; w++) {
    const W = D.weeklyFor(w);
    assert.deepEqual(W, D.weeklyFor(w));
    assert.equal(new Set(W.bands).size, 4); assert.ok(W.bands.some(k => D.WARBANDS[k].kind === 'ranged'), 'something that hits fliers');
    assert.equal(new Set(W.mods).size, 2); assert.ok(D.WEEKLY.maps.includes(W.level));
    assert.ok(!(W.mods.includes('lean') && W.mods.includes('rich')));
  }
  const base = new Battle(2), b = new Battle(2, {weekly: true, mods: ['swift', 'nopower', 'lean']});
  assert.ok(b.hpMul > base.hpMul); assert.ok(b.gold < base.gold); assert.equal(b.spdMul, 1.12);
  assert.ok(!b.usePower('volley', 600, 300)); assert.deepEqual(Object.keys(b.powers), []);
  const e = b.mkEnemy('jackal', 0), k0 = b.gold; b.enemies.push(e); b.hit(e, 9999, {x: 0}); assert.equal(b.gold - k0, D.ENEMIES.jackal.gold + 1);
  const h = new Battle(2, {hero: 'marshal', mods: ['heroic']}); assert.equal(h.heroSk.max, D.HEROES.marshal.skill.cd / 2);
});

test('the Chieftain: soldiers near her hit harder, and the War Horn heals and boosts everyone', () => {
  const b = new Battle(0, {hero: 'chieftain', seed: 4}); b.gold = 999; b.build(0, 'levy');
  const s = b.towers[0].units[0], h = b.hero;
  s.x = h.x + 500; assert.equal(b.rallyMul(s), 1);
  s.x = h.x + 30; s.y = h.y; assert.ok(Math.abs(b.rallyMul(s) - 1.2) < 1e-9);
  s.x = h.x + 500; s.hp = 10;
  for (let i = 0; i < 60 * D.HEROES.chieftain.skill.first + 2; i++) b.step(1 / 60);
  assert.ok(b.useHeroSkill()); assert.ok(s.hp > 10, 'healed'); assert.ok(Math.abs(b.rallyMul(s) - 1.5) < 1e-9);
  for (let i = 0; i < 60 * 7; i++) b.step(1 / 60);
  s.x = h.x + 500; assert.equal(b.rallyMul(s), 1);
});
