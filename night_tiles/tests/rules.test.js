'use strict';
const test = require('node:test'), assert = require('node:assert'), R = require('../game/rules.js'), Run = require('../game/run.js'), { play } = require('../tools/bot.js');
let id = 0; const T = (ks, fin) => ks.map(k => ({ id: ++id, k, fin: fin || '' })), C = (on = [], o = {}) => Object.assign({ on: Object.fromEntries(on.map(x => [x, true])), cups: 3, special: {}, moon: 1.2, demand: null }, o), best = (ks, on, o) => R.best({ rack: Array.isArray(ks[0]) ? ks.flat() : T(ks), laid: [] }, C(on, o));
const FULL = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 31, 31];
const check = (st, c) => { const v = R.best(st, c), e = R.explain(v, c); let p = 0, f = 1, x = 1; for (const q of e) { p += q.p || 0; f += q.f || 0; x *= q.x || 1; } assert.strictEqual(p, v.p); assert.strictEqual(f, v.f); assert.ok(Math.abs(x - v.x) < 1e-9); if (!v.dead) assert.strictEqual(Math.round(p * f * x), v.total); return v; };

test('a full hand is four sets and a pair, and its points and fan add up', () => {
  const v = best(FULL); assert.ok(v.full); assert.deepStrictEqual(v.pats.sort(), ['quiet', 'runs']); assert.strictEqual(v.p, 16 + 25 + 25 + 34 + 20 + 40); assert.strictEqual(v.f, 1 + 4 + 3 + 3 + 2); assert.strictEqual(v.loose.length, 0);
});
test('unfinished hands still pay, but far less', () => { const v = best([0, 1, 2, 5, 9, 13, 17, 31, 31, 32, 33, 7, 11, 16]); assert.ok(!v.full && v.total > 0); assert.ok(best(FULL).total > v.total * 10); });
test('patterns', () => {
  const has = (ks, p) => assert.ok(best(ks).pats.includes(p), p + ' in ' + best(ks).pats);
  has([0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 11, 11, 14, 14], 'straight'); has([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 4, 4], 'pure'); has([0, 0, 0, 5, 5, 5, 12, 12, 12, 16, 16, 16, 31, 31], 'threes'); has([0, 0, 0, 5, 5, 5, 8, 8, 8, 32, 32, 32, 31, 31], 'mixed');
  has([31, 31, 31, 32, 32, 32, 33, 33, 0, 1, 2, 12, 13, 14], 'dragons'); has([27, 27, 27, 28, 28, 28, 29, 29, 29, 31, 31, 31, 33, 33], 'honors'); has([1, 2, 3, 4, 5, 6, 12, 13, 14, 11, 11, 11, 15, 15], 'simple'); has([0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 33, 33], 'pairs'); has([...R.ORPHANS, 33], 'orphans');
});
test('charms that bend what a set is', () => {
  const sets = (ks, on) => { const v = best(ks, on); return v.sets.length; }; assert.strictEqual(sets([1, 3, 5]), 0); assert.strictEqual(sets([1, 3, 5], ['stones']), 1); assert.strictEqual(sets([7, 8, 0], ['bridge']), 1); assert.strictEqual(sets([8, 9, 10], ['bridge']), 0, 'suits do not join up');
  assert.strictEqual(sets([0, 10, 20], ['rug']), 1); assert.strictEqual(sets([0, 10, 20]), 0); assert.strictEqual(sets([5, 5, 8], ['topsy']), 1); assert.strictEqual(sets([4, 4, 33], ['slate']), 1); assert.strictEqual(R.best({ rack: [...T([1, 2]), ...T([12], 'glass')], laid: [] }, C()).sets.length, 1);
});
test('the counting show always adds up to what the hand pays, whatever the charms', () => {
  let r = 7; const rnd = n => { r = (r * 1103515245 + 12345) & 0x7fffffff; return Math.floor(r / 0x7fffffff * n); }, all = Object.keys(R.CHARMS), fins = ['', '', '', 'jade', 'gold', 'lacquer', 'glass'], dem = [null, null, ...Object.keys(R.DEMANDS)];
  for (let i = 0; i < 400; i++) { const n = rnd(3), kinds = [18, 27, 34][rnd(3)], laid = []; for (let j = 0; j < n; j++) { const k = rnd(9) + 9 * rnd(2); laid.push({ type: 'three', as: [k, k, k], tiles: T([k, k, k]), grabbed: !!rnd(2) }); } const rack = Array.from({ length: 14 - n * 3 }, () => T([rnd(kinds)], fins[rnd(7)])[0]); check({ rack, laid }, C(Array.from({ length: 5 }, () => all[rnd(all.length)]), { cups: rnd(4), demand: dem[rnd(dem.length)], special: { runs: rnd(3) } })); }
});
test('every charm changes something', () => {
  const live = { kettle: 1, warm: 1, sleeves: 1, cat: 1, tips: 1, stool: 1, ears: 1, magpie: 1, license: 1, stones: 1, bridge: 1, rug: 1, topsy: 1, slate: 1 };   // tested on their own or in run.js
  const cases = [[{ rack: T(FULL), laid: [] }, {}], [{ rack: T([0, 0, 0, 9, 9, 9, 20, 20, 20, 31, 31, 31, 27, 27]), laid: [] }, {}], [{ rack: T([0, 1, 2, 5]), laid: [] }, {}], [{ rack: T(FULL), laid: [], finish: true }, { cups: 0 }], [{ rack: T([0, 1, 2]), laid: [{ type: 'four', as: [9, 9, 9, 9], tiles: T([9, 9, 9, 9]), grabbed: true }] }, {}]];
  for (const c of Object.keys(R.CHARMS)) if (!live[c]) assert.ok(cases.some(([st, o]) => { const a = R.best(st, C([], o)), b = R.best(st, C([c], o)); return a.total !== b.total || a.coins !== b.coins; }), c + ' does nothing');
});
test('demands', () => { assert.ok(best(FULL, [], { demand: 'dots' }).total < best(FULL).total); assert.strictEqual(best([0, 1, 2, 31, 31], [], { demand: 'full' }).total, 0); });
test('grabbing: runs only from the left seat, threes from anyone, any guest can finish a hand', () => {
  const s = Run.create(3); Run.enter(s, 0); const set = (rack, k) => { s.n.rack = T(rack); s.n.laid = []; s.n.offers = [0, 1].map(seat => ({ seat, guest: 'regular', k, n: 1, id: 900 + seat, gone: false })); };
  set([1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17], 3); assert.ok(Run.options(s, 0).some(q => q.type === 'run')); assert.strictEqual(Run.options(s, 1).length, 0); set([1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17], 9); assert.deepStrictEqual(Run.options(s, 1).map(q => q.type), ['three']);
  set([0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 6], 17); const q = Run.options(s, 1); assert.strictEqual(q[0].type, 'finish'); Run.grab(s, 1, q[0]); assert.ok(Run.view(s).full); assert.ok(s.n.finish);
});
test('a grab leaves one tile too many, and the next throw draws one fewer', () => { const s = Run.create(3); Run.enter(s, 0); s.n.rack = T([1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17]); s.n.offers = [{ seat: 0, guest: 'regular', k: 9, n: 1, id: 901, gone: false }]; Run.grab(s, 0, Run.options(s, 0)[0]); assert.strictEqual(Run.held(s.n), 15); const got = Run.toss(s, s.n.rack.slice(0, 3).map(t => t.id)); assert.strictEqual(got.length, 2); assert.strictEqual(Run.held(s.n), 14); });
test('four of a kind draws a tile to replace the fourth', () => { const s = Run.create(5); Run.enter(s, 0); s.n.rack = T([4, 4, 4, 4, 9, 11, 13, 15, 17, 0, 2, 31, 32, 33]); Run.layFour(s, 4); assert.strictEqual(Run.held(s.n), 15); assert.strictEqual(s.n.rack.length, 11); });
test('same seed, same run; a saved run carries on the same', () => {
  const a = play(42, 'casual', 8), b = play(42, 'casual', 8); assert.deepStrictEqual(a.s, b.s); const s = Run.create(9), t = JSON.parse(JSON.stringify(s)); for (const q of [s, t]) { Run.enter(q, 0); Run.toss(q, q.n.rack.slice(0, 4).map(x => x.id)); Run.pay(q); } assert.deepStrictEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(t)));
});
test('nothing is offered that the wall cannot use', () => { for (let i = 0; i < 60; i++) { const s = Run.create(i, 'garden'); Run.enter(s, 0); s.n.rent = 1; s.n.rack = T(FULL); Run.pay(s); Run.toMarket(s); assert.strictEqual(s.phase, 'market'); for (const c of s.market.charms) assert.ok(!['brush', 'chime'].includes(c.id)); assert.ok(!['scribe', 'sailor'].includes(s.market.guest.id)); } });
test('the rent always climbs', () => { for (let n = 1; n < 30; n++) assert.ok(Run.rentFor(n + 1) > Run.rentFor(n)); });
test('bots finish runs in every case without breaking a rule', () => { for (const box of Object.keys(Run.CASES)) for (let i = 0; i < 12; i++) { const { s } = play(i * 31 + 1, i % 2 ? 'sharp' : 'casual', 20, box); assert.ok(s.charms.length <= 5 && new Set(s.charms).size === s.charms.length && s.coins >= 0); } });
