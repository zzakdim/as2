'use strict';
const test = require('node:test'), assert = require('node:assert'), D = require('../game/data.js'), R = require('../game/rules.js'), Run = require('../game/run.js'), { play } = require('../tools/bot.js');
let id = 0; const T = (ks, fin) => ks.map(k => ({ id: ++id, k, fin: fin || '' }));
const C = (on = [], o = {}) => ({ on: { _wind: 27, ...Object.fromEntries(on.map(x => [x, 1])) }, order: on.map(x => ({ id: x, fin: '' })), dem: {}, cups: 3, level: {}, paid: {}, moon: 1.2, owl: 1, photo: 1, first: false, last: false, ready: 0, ...o });
const best = (ks, on, o) => R.best({ rack: T(ks), laid: [] }, C(on, o)), FULL = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 31, 31];
/* Adding up the show, step by step, must give the same total. */
const check = (st, c) => { const v = R.best(st, c), e = R.explain(v, c); let p = 0, f = 1; for (const q of e) { p += q.p || 0; f += q.f || 0; f *= q.x || 1; } assert.strictEqual(p, v.p); assert.ok(Math.abs(f - v.f) < 1e-6); if (!v.dead) assert.strictEqual(Math.round(p * f), v.total); return v; };
const start = (o, seed) => { const s = Run.create(seed || 3, o); Run.enter(s); return s; };
const rack = (s, ks) => { s.n.rack = ks.map(k => { const t = { id: ++s.id, k, fin: '', chop: '' }; s.wall.push(t); return t; }); s.n.laid = []; s.n.dealt = false; };
const win = s => { s.n.rent = 1; rack(s, FULL); Run.pay(s); };

test('a full hand is four sets and a pair, and its points and fan add up', () => {
  const v = best(FULL); assert.ok(v.full); assert.deepStrictEqual(v.pats.sort(), ['quiet', 'runs']); assert.strictEqual(v.p, 16 + 25 + 25 + 34 + 20 + 40); assert.strictEqual(v.f, 1 + 4 + 3 + 3 + 2); assert.strictEqual(v.loose.length, 0);
});
test('unfinished hands still pay, but far less', () => { const v = best([0, 1, 2, 5, 9, 13, 17, 31, 31, 32, 33, 7, 11, 16]); assert.ok(!v.full && v.total > 0); assert.ok(best(FULL).total > v.total * 10); });
test('patterns and legends', () => {
  const has = (ks, p, o) => { const v = best(ks, [], o); assert.ok(v.pats.includes(p), p + ' in ' + v.pats); };
  has([0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 11, 11, 14, 14], 'straight'); has([0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 4, 4], 'pure'); has([0, 0, 0, 5, 5, 5, 12, 12, 12, 16, 16, 16, 31, 31], 'threes'); has([0, 0, 0, 5, 5, 5, 8, 8, 8, 32, 32, 32, 31, 31], 'mixed');
  has([31, 31, 31, 32, 32, 32, 33, 33, 0, 1, 2, 12, 13, 14], 'dragons'); has([27, 27, 27, 28, 28, 28, 29, 29, 29, 31, 31, 31, 33, 33], 'honors'); has([1, 2, 3, 4, 5, 6, 12, 13, 14, 11, 11, 11, 15, 15], 'simple'); has([0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 33, 33], 'pairs'); has([...R.ORPHANS, 33], 'orphans');
  has([1, 2, 3, 1, 2, 3, 12, 13, 14, 31, 31, 31, 8, 8], 'twins'); has([1, 2, 3, 10, 11, 12, 19, 20, 21, 31, 31, 31, 8, 8], 'echoes'); has([0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 4], 'gates'); has([10, 11, 12, 10, 11, 12, 14, 14, 14, 16, 16, 16, 32, 32], 'green'); has([27, 27, 27, 28, 28, 28, 29, 29, 29, 30, 30, 30, 5, 5], 'winds'); has(FULL, 'heaven', { dealt: true });
});
test('recipes raise a pattern', () => { assert.strictEqual(best(FULL, [], { level: { runs: 2 } }).f, best(FULL).f + 4); });
test('the round’s wind pays extra', () => { const h = [27, 27, 27, 5]; assert.ok(best(h).total > best(h, [], { on: { _wind: 28 } }).total); });
test('charms that bend what a set is', () => {
  const sets = (ks, on) => best(ks, on).sets.length; assert.strictEqual(sets([1, 3, 5]), 0); assert.strictEqual(sets([1, 3, 5], ['stones']), 1); assert.strictEqual(sets([7, 8, 0], ['bridge']), 1); assert.strictEqual(sets([8, 9, 10], ['bridge']), 0, 'suits do not join up');
  assert.strictEqual(sets([0, 10, 20], ['rug']), 1); assert.strictEqual(sets([0, 10, 20]), 0); assert.strictEqual(sets([5, 5, 8], ['topsy']), 1); assert.strictEqual(sets([4, 4, 33], ['slate']), 1); assert.strictEqual(R.best({ rack: [...T([1, 2]), ...T([12], 'glass')], laid: [] }, C()).sets.length, 1);
});
const rnd = (() => { let r = 7; return n => { r = (r * 1103515245 + 12345) & 0x7fffffff; return Math.floor(r / 0x7fffffff * n) % n; }; })();
test('the counting show always adds up to what the hand pays, whatever the charms', () => {
  const all = Object.keys(D.CHARMS), fins = ['', '', '', ...Object.keys(D.FINS)], dem = Object.keys(D.LANDLORDS);
  for (let i = 0; i < 500; i++) { const n = rnd(3), kinds = [18, 27, 34][rnd(3)], laid = []; for (let j = 0; j < n; j++) { const k = rnd(9) + 9 * rnd(2); laid.push({ type: 'three', as: [k, k, k], tiles: T([k, k, k]), grabbed: !!rnd(2) }); }
    const hand = Array.from({ length: 14 - n * 3 }, () => T([rnd(kinds)], fins[rnd(fins.length)])[0]), on = [...new Set(Array.from({ length: 6 }, () => all[rnd(all.length)]))]; const c = C(on, { cups: rnd(4), dem: rnd(2) ? { [dem[rnd(16)]]: 1, [dem[rnd(16)]]: 1 } : {}, level: { runs: rnd(3) }, ready: rnd(4) ? 0 : 2, ghost: !rnd(5), first: !!rnd(2), last: !!rnd(2) }); if (rnd(2)) c.order[0].fin = 'shiny'; if (rnd(2)) c.on[on[0]] = 2; check({ rack: hand, laid }, c); }
});
test('left to right: adding before doubling pays more than after', () => { assert.ok(best([0, 1, 2], ['bowl', 'cracker']).total > best([0, 1, 2], ['cracker', 'bowl']).total); });
test('every scoring charm changes what some hand pays', () => {
  const other = new Set(['kettle', 'warm', 'sleeves', 'cat', 'tips', 'stool', 'ears', 'magpie', 'license', 'stones', 'bridge', 'rug', 'topsy', 'slate', 'fortune', 'stick', 'puppet', 'mask', 'cage', 'umbrella', 'kite']);   // tested below or above
  const cases = [[{ rack: T(FULL), laid: [] }, {}], [{ rack: T([0, 1, 2, 3, 4, 5]), laid: [] }, {}], [{ rack: T([0, 0, 0, 9, 9, 9, 20, 20, 20, 31, 31, 31, 27, 27]), laid: [] }, {}], [{ rack: T([0, 1, 2, 5]), laid: [] }, { first: true, last: true }], [{ rack: T(FULL), laid: [], finish: true }, { cups: 0 }], [{ rack: T([0, 1, 2, 0, 1, 2]), laid: [{ type: 'four', as: [9, 9, 9, 9], tiles: T([9, 9, 9, 9]), grabbed: true }] }, {}]];
  for (const c of Object.keys(D.CHARMS)) if (!other.has(c)) assert.ok(cases.some(([st, o]) => { const a = R.best(st, C([], o)), b = R.best(st, C([c], o)); return a.total !== b.total || a.coins !== b.coins; }), c + ' does nothing');
});
test('spotting a full hand quickly agrees with the full reading', () => {
  for (let i = 0; i < 300; i++) { const bend = [[], ['stones'], ['bridge'], ['topsy'], ['rug']][rnd(5)], ks = []; for (let j = 0; j < 4; j++) { const s = 9 * rnd(3), k = rnd(7); ks.push(...(rnd(2) ? [s + k, s + k + 1, s + k + 2] : [s + k, s + k, s + k])); } const p = rnd(34); ks.push(p, p); if (rnd(2)) ks[rnd(14)] = rnd(34); const t = T(ks), c = C(bend); if (R.best({ rack: t, laid: [] }, c).full) assert.ok(R.complete(t, 4, c.on), ks.join()); else assert.ok(!R.complete(t, 4, c.on), 'not full ' + ks.join()); }
});
test('bending charms never hide a full hand', () => {
  assert.ok(best([4, 15, 5, 0, 33, 10, 0, 32, 32, 17, 3, 6, 7, 33], ['slate', 'rug']).full);
  for (let i = 0; i < 300; i++) { const on = [['slate', 'rug'], ['slate'], ['slate', 'rug', 'stones'], ['slate', 'bridge', 'topsy']][i % 4], ks = []; for (let j = 0; j < 4; j++) { const k = rnd(7), s = 9 * rnd(3); ks.push(...(rnd(3) ? [0, 1, 2].map(d => (on.includes('rug') ? 9 * rnd(3) : s) + k + d) : [s + k, s + k, s + k])); } const p = rnd(34); ks.push(p, p); for (let j = rnd(5); j--;) ks[rnd(14)] = 33; const c = C(on), t = T(ks); if (R.complete(t, 4, c.on)) assert.ok(R.best({ rack: t, laid: [] }, c).full, on + ': ' + ks.join()); }
});
test('landlords', () => {
  const d = (x, ks, on) => best(ks || FULL, on || [], { dem: { [x]: 1 } }).total, plain = best(FULL).total; for (const x of ['dots', 'bamboo', 'ash', 'ruler']) assert.ok(d(x) < plain, x); assert.strictEqual(d('full', [0, 1, 2, 31, 31]), 0); assert.ok(best(FULL, [], { dem: { echo: 1 }, once: { runs: 1 } }).total < plain);
  const g = { rack: T(FULL, 'jade'), laid: [] }; assert.ok(R.best(g, C([], { dem: { soot: 1 } })).total < R.best(g, C()).total);
  const s = Run.create(9); s.t = 2; s.boss = ['frost']; s.door = { t: 2, rent: 900, dem: ['frost'] }; Run.enter(s); assert.strictEqual(s.n.hid.length, 7); Run.toss(s, [s.n.rack.find(t => !s.n.hid.includes(t.id)).id]); assert.strictEqual(s.n.hid.length, 5);
});
test('grabbing: runs only from the left seat, threes from anyone, any guest can finish a hand', () => {
  const s = start(); const set = (ks, k) => { rack(s, ks); s.n.offers = [0, 1].map(seat => ({ seat, guest: 'regular', k, n: 1, id: 90000 + seat, gone: false })); };
  set([1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17], 3); assert.ok(Run.options(s, 0).some(q => q.type === 'run')); assert.strictEqual(Run.options(s, 1).length, 0); set([1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17], 9); assert.deepStrictEqual(Run.options(s, 1).map(q => q.type), ['three']);
  set([0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 6], 17); const q = Run.options(s, 1); assert.strictEqual(q[0].type, 'finish'); Run.grab(s, 1, q[0]); assert.ok(Run.view(s).full); assert.ok(s.n.finish);
});
test('a grab leaves one tile too many, and the next throw draws one fewer', () => { const s = start(); rack(s, [1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 7, 11, 0, 17]); s.n.offers = [{ seat: 0, guest: 'regular', k: 9, n: 1, id: 90001, gone: false }]; Run.grab(s, 0, Run.options(s, 0)[0]); assert.strictEqual(Run.held(s.n), 15); assert.strictEqual(Run.toss(s, s.n.rack.slice(0, 3).map(t => t.id)).length, 2); assert.strictEqual(Run.held(s.n), 14); });
test('four of a kind draws a tile to replace the fourth', () => { const s = start(); rack(s, [4, 4, 4, 4, 9, 11, 13, 15, 17, 0, 2, 31, 32, 33]); Run.layFour(s, 4); assert.strictEqual(Run.held(s.n), 15); assert.strictEqual(s.n.rack.length, 11); });
test('Ready: one tile away, it lands and pays more, or loses the hand', () => {
  let won = 0, lost = 0; for (let i = 0; i < 40; i++) { const s = start('garden', i + 1); rack(s, [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 9]); assert.strictEqual(Run.waits({ ...s, n: { ...s.n, cups: 0 } }), null); const w = Run.waits(s); assert.ok(w.kinds.includes(17) && w.kinds.includes(14)); s.n.cups = 2; const hands = s.n.hands; Run.callReady(s, w); assert.ok(!Run.canThrow(s, [s.n.rack[0].id])); let q; do q = Run.readyDraw(s); while (q.landed === null && !q.lost); if (q.lost) { lost++; assert.strictEqual(s.n.hands, hands - 1); assert.strictEqual(s.n.paid, 0); } else { won++; const v = Run.view(s); assert.ok(v.full); assert.strictEqual(Run.ctx(s).ready, 1.5); assert.ok(Run.pay(s).total > 0); } } assert.ok(won > 5 && lost > 5, `${won} ${lost}`);
  const s = start('garden', 5); Run.addCharm(s, 'stick'); rack(s, [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 9]); s.n.pile = s.n.pile.filter(t => ![11, 14, 17].includes(t.k)); s.guests = ['dancer', 'dancer', 'dancer', 'regular']; s.n.cups = 1; const h = s.n.hands; Run.callReady(s); let q; do q = Run.readyDraw(s); while (!q.lost && q.landed === null); assert.ok(q.lost && q.back); assert.strictEqual(s.n.hands, h);
});
test('sticks change tiles, on the rack and in the market', () => {
  const s = start(); rack(s, FULL); const use = (id, i, ...r) => { s.sticks = [id]; return Run.useStick(s, 0, i.map(q => s.n.rack[q].id), ...r); };
  const a = s.n.rack[0]; assert.ok(use('grove', [0])); assert.strictEqual(a.k, 9); assert.ok(!use('grove', [s.n.rack.indexOf(a)]), 'already bamboo'); assert.ok(use('jade', [0])); assert.ok(s.n.rack.some(t => t.fin === 'jade')); const n = s.wall.length; assert.ok(use('clean', [0, 1])); assert.strictEqual(s.wall.length, n - 2); assert.strictEqual(Run.held(s.n), 14);
  const m = s.n.rack.slice(0, 2); assert.ok(use('mirror', [0, 1])); assert.strictEqual(m[0].k, m[1].k); assert.ok(!use('mirror', [0])); const c = s.n.cups; use('pot', []); assert.strictEqual(s.n.cups, c + 3); assert.ok(use('nudge', [], 1, 4)); assert.strictEqual(s.n.offers[1].k, 4); const w = JSON.stringify(s.level); use('bowls', []); assert.notStrictEqual(JSON.stringify(s.level), w);
  win(s); Run.toMarket(s); s.sticks = ['door']; Run.useStick(s, 0, []); assert.strictEqual(s.phase, 'pick'); Run.doPick(s, [s.pick.tiles[0]]); assert.strictEqual(s.phase, 'market'); assert.strictEqual(s.wall.filter(t => t.fin === 'lacquer').length, 1);
});
test('glazes and chops: porcelain breaks, paper and gold pay, blue pours, red comes first, purple copies', () => {
  const s = start(); s.n.hands = 9; s.n.rent = 1e9; rack(s, FULL); const t = s.n.rack[0]; t.fin = 'china'; for (let i = 0; i < 3; i++) { rack(s, FULL.slice(1)); s.n.rack.unshift(t); assert.ok(s.wall.includes(t)); Run.pay(s); } assert.ok(!s.wall.includes(t));
  s.n.rack[0].fin = 'paper'; let c = s.coins; Run.toss(s, [s.n.rack[0].id]); assert.strictEqual(s.coins, c + 2); s.n.pile[s.n.pile.length - 1].chop = 'blue'; c = s.n.cups; Run.toss(s, [s.n.rack[0].id]); assert.strictEqual(s.n.cups, c);
  const q = Run.create(8); q.wall[5].chop = 'red'; Run.enter(q); assert.ok(q.n.rack.includes(q.wall[5])); rack(q, [0, 1, 2, 9, 20]); q.n.rack[0].chop = 'purple'; const l = q.n.rack.slice(3); q.n.rent = 1e9; Run.pay(q); assert.ok(l.some(x => x.k === 0));
});
test('charms outside the count: tea, hands, seats, marionette, fortune cup', () => {
  const mk = (...c) => { const s = Run.create(4); c.forEach(x => Run.addCharm(s, x)); Run.enter(s); return s; }; assert.strictEqual(mk('kettle').n.cups, 12); assert.strictEqual(mk('cracker').n.cups, 7); assert.strictEqual(mk('license').n.hands, 4); assert.strictEqual(Run.seats(mk('stool')).length, 4); assert.strictEqual(Run.limit(mk('sleeves')), 7);
  let s = mk('warm'); Run.toss(s, [s.n.rack[0].id]); assert.strictEqual(s.n.cups, 9); s = mk('puppet'); assert.ok(Run.pullString(s, 0, 5)); assert.ok(!Run.pullString(s, 0, 5)); s = mk('fortune'); win(s); assert.strictEqual(s.sticks.length, 1);
});
test('some charms grow for good', () => {
  const s = start(); for (const c of ['cage', 'magpie', 'kite', 'umbrella']) Run.addCharm(s, c); const g = () => s.charms.map(c => c.g || 0); s.n.rent = 1e9; rack(s, [4, 4, 4, 9, 9, 9, 0, 1, 2]); Run.pay(s); assert.deepStrictEqual(g(), [3, 0, 2, 0]);
  rack(s, [5, 6, 9, 9, 13, 16]); s.n.offers = [{ seat: 0, guest: 'regular', k: 7, n: 1, id: 90001, gone: false }]; const was = Run.view(s).f; assert.ok(Run.grab(s, 0, Run.options(s, 0)[0])); assert.strictEqual(g()[1], 1); assert.ok(Run.view(s).f > was); Run.pay(s); assert.strictEqual(g()[0], 3);
  assert.ok(best([0, 1, 2, 3, 4, 5], ['broom']).f === best([0, 1, 2, 3, 4, 5]).f * 2 && best([0, 1, 2, 12, 13, 14], ['broom']).f === best([0, 1, 2, 12, 13, 14]).f);
});
test('a save from before some charms were cut still opens', () => { const s = start(); s.charms.push({ u: 9999, id: 'susan', fin: '', extra: 0 }); const t = Run.wake(JSON.parse(JSON.stringify(s))); assert.ok(!t.charms.some(c => c.id === 'susan')); Run.view(t); Run.helping(t, Run.view(t)); });
test('the market, tins, bargains, upgrades and favours all keep their word', () => {
  const s = Run.create(21); s.coins = 500; Run.enter(s); win(s); Run.toMarket(s); assert.ok(Run.buyCharm(s, 0)); assert.ok(!Run.buyCharm(s, 0)); assert.ok(Run.buyGuest(s, 1));
  for (let i = 0; i < 400; i++) { if (s.phase === 'open') { if (!Run.take(s, rnd(s.open.items.length)) && s.phase === 'open') { if (s.open.kind === 'charm' && s.charms.length) Run.sell(s, s.charms[0].u); if (!Run.take(s, 0) && s.phase === 'open') Run.shut(s); } } else if (s.phase === 'pick') Run.doPick(s, s.pick.tiles.slice(0, s.pick.n)); else if (s.phase === 'market') { s.coins += 60; const g = rnd(5); if (!(g === 0 ? Run.buyTin(s, rnd(2)) : g === 1 ? Run.buyCraft(s, rnd(2)) : g === 2 ? Run.buyUpgrade(s) : g === 3 ? s.sticks.length && Run.useStick(s, 0, []) : Run.reroll(s)) || !rnd(4)) if (s.phase === 'market') Run.leave(s); } else if (s.phase === 'door') { if (rnd(3) || !Run.closeEarly(s)) { if (s.phase === 'door') { Run.enter(s); win(s); } } } else if (s.phase === 'bill') Run.toMarket(s); assert.ok(s.coins >= 0 && s.wall.length > 20 && Run.room(s) >= 0, `step ${i} ${s.phase}`); }
});
test('same seed, same run; a saved run carries on the same', () => {
  const a = play(42, 'casual', 8), b = play(42, 'casual', 8); assert.deepStrictEqual(a.s, b.s); const s = start('garden', 9); Run.toss(s, s.n.rack.slice(0, 2).map(x => x.id)); const t = Run.wake(JSON.parse(JSON.stringify(s))); for (const q of [s, t]) { Run.toss(q, q.n.rack.slice(0, 4).map(x => x.id)); q.sticks = ['jade']; Run.useStick(q, 0, [q.n.rack[0].id]); Run.pay(q); } assert.deepStrictEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(t))); assert.strictEqual(t.wall.filter(x => x.fin === 'jade').length, 1);
});
test('nothing is offered that the case cannot use, and a first run starts simple', () => { for (let i = 0; i < 60; i++) { const s = start({ box: 'garden', gentle: true }, i); win(s); Run.toMarket(s); for (const c of s.market.charms) assert.ok(!['brush'].includes(c.id) && !c.fin); assert.ok(!['scribe', 'sailor'].includes(s.market.guest.id)); for (const q of s.market.tins) assert.ok(['tile', 'recipe', 'charm'].includes(q.kind)); } });
test('the rent always climbs', () => { const s = Run.create(1); for (let r = 0; r < 16; r++) { assert.ok(Run.rentFor(s, r, 1) > Run.rentFor(s, r, 0)); assert.ok(Run.rentFor(s, r, 2) > Run.rentFor(s, r, 1)); assert.ok(Run.rentFor(s, r + 1, 0) > Run.rentFor(s, r, 0)); } });
test('the Owner waits at the last table with two rules', () => { const s = Run.create(5); for (let g = 0; g < 200 && !(s.phase === 'door' && Run.last(s)); g++) { if (s.phase === 'door') { Run.enter(s); win(s); } else if (s.phase === 'bill') Run.toMarket(s); else if (s.phase === 'knock') Run.answer(s, 'no'); else if (s.phase === 'market') Run.leave(s); } assert.strictEqual(s.door.dem.length, 2); assert.notStrictEqual(s.door.dem[0], s.door.dem[1]); Run.enter(s); win(s); assert.ok(s.won); });
test('bots finish runs in every case, lantern and house rule without breaking a rule', () => {
  const ok = o => { let far = 0; for (let i = 0; i < 5; i++) { const { s } = play(i * 31 + 1, i % 2 ? 'sharp' : 'casual', 24, o); assert.ok(new Set(s.charms.map(c => c.id)).size === s.charms.length && s.coins >= 0 && Run.room(s) >= 0, JSON.stringify(o)); far = Math.max(far, s.stats.tables); } assert.ok(far > 0, JSON.stringify(o)); };
  for (const box of Object.keys(D.CASES)) ok({ box, lamp: 3 }); for (const rule of Object.keys(D.HOUSERULES)) ok({ box: 'garden', rule });
});

test('the guided first table always plays out the same way', () => {
  for (const seed of [1, 5, 99, 4242]) {
    const s = Run.create(seed, { box: 'garden', gentle: true, know: 0 }); assert.ok(Run.enterGuided(s)); const v = () => Run.view(s), total = [v().total];
    Run.toss(s, Run.advice(s, v())); total.push(v().total); assert.ok([1, 2].every(i => !Run.options(s, i, v()).length)); Run.grab(s, 0, Run.options(s, 0, v())[0]); total.push(v().total); assert.ok(!v().full && v().total < s.n.rent);
    Run.toss(s, Run.advice(s, v())); assert.ok(v().full && v().total > s.n.rent); assert.ok(total[0] < total[1] && total[1] < total[2]); Run.pay(s); Run.toMarket(s);
    assert.strictEqual(s.know, 1); assert.deepStrictEqual([s.market.charms.length, s.market.tins.length, s.market.crafts.length, s.market.guest], [3, 0, 0, null]); assert.ok(!Run.knows(s, 'ready'));
  }
});
test('every charm on the shelf says if it helps this hand, or why not', () => {
  const s = Run.create(3, { box: 'garden' }); Run.enter(s); s.n.rack.splice(0, 14, ...[0, 1, 2, 9, 9, 13, 16, 31, 32, 33, 6, 8, 11, 17].map((k, i) => ({ id: 900 + i, k, fin: '', chop: '' }))); for (const id of ['lantern', 'lion', 'kettle']) Run.addCharm(s, id);
  const h = Run.helping(s, Run.view(s)), [a, b, c] = s.charms.map(q => h[q.u]); assert.strictEqual(a.f, 2); assert.strictEqual(b.why[0], 'no three'); assert.ok(c.always); assert.ok(Run.create(3, { box: 'garden' }).know > 9, 'an ordinary run has everything');
});
test('a drawn fourth tile joins the three that was grabbed', () => {
  const s = start(); rack(s, [4, 9, 11, 13, 15, 17, 0, 2, 31, 32, 33]); s.n.laid = [{ type: 'three', as: [4, 4, 4], tiles: [901, 902, 903].map(id => ({ id, k: 4, fin: '', chop: '' })), grabbed: true }];
  assert.equal(Run.fours(s)[0].add, s.n.laid[0]); assert.ok(!Run.advice(s, Run.view(s)).includes(s.n.rack.find(t => t.k === 4).id)); Run.layFour(s, 4); assert.equal(s.n.laid.length, 1); assert.equal(s.n.laid[0].type, 'four'); assert.equal(s.n.laid[0].tiles.length, 4); assert.equal(Run.held(s.n), Run.size(s.n));
});
test('giving up on Ready loses the hand and keeps the tea', () => {
  const s = start(); rack(s, [1, 2, 3, 3, 4, 5, 6, 7, 8, 10, 10, 12, 13, 31]); s.n.pile = s.n.pile.filter(t => ![11, 14].includes(t.k)); s.n.dem = { hush: 1 }; const w = Run.waits(s), o = Run.readyOdds(s, w); assert.ok(o.odds >= 0 && o.odds < 1);
  Run.callReady(s, w); assert.ok(!Run.canFold(s)); Run.readyDraw(s); const cups = s.n.cups, hands = s.n.hands; assert.ok(Run.foldReady(s)); assert.equal(s.n.hands, hands - 1); assert.equal(s.n.cups, cups + 4); assert.ok(!s.n.ready); assert.equal(s.phase, 'play');
});
test('tea left at the end of a table earns coins', () => { const s = start(); s.n.cups = 7; const c = s.coins; win(s); const b = s.n.bill.find(q => /^Tea left/.test(q[0])); assert.deepStrictEqual(b, ['Tea left: 7', 2]); assert.strictEqual(s.coins, c + s.n.bill.reduce((a, q) => a + q[1], 0)); });
test('a first run starts softer, and still climbs', () => {
  const l = [{ gentle: true, know: 1 }, {}].map(o => { const s = Run.create(4, o); return Array.from({ length: 6 }, (_, i) => Run.rentFor(s, Math.floor(i / 3), i % 3)); });
  for (const q of l) for (let i = 1; i < q.length; i++) assert.ok(q[i] > q[i - 1], q.join()); assert.ok(l[0].every((x, i) => x < l[1][i]));
});
test('the odds for Ready only count tiles that can still be drawn', () => {
  const s = start(); rack(s, [1, 2, 3, 3, 4, 5, 6, 7, 8, 10, 10, 12, 13, 31]); s.n.dem = { hush: 1 }; s.n.took = 1; s.n.cups = 4; const all = s.n.pile, wait = t => [11, 14].includes(t.k); s.n.pile = all.filter(t => !wait(t)); s.n.thrown = all.filter(wait);
  assert.strictEqual(Run.readyOdds(s, Run.waits(s)).odds, 0); s.n.pile = s.n.pile.slice(0, 2); assert.ok(Run.readyOdds(s, Run.waits(s)).odds > 0.5); s.n.pile = all.filter(t => !wait(t)).slice(0, 3); s.n.thrown = all.filter(wait).slice(0, 1); assert.ok(Math.abs(Run.readyOdds(s, Run.waits(s)).odds - 1 / 5) < 1e-9);
  s.n.pile = all.filter(wait).slice(0, 1); assert.strictEqual(Run.readyOdds(s, Run.waits(s)).odds, 1);
});
test('a guest’s card lists the thrown tiles that would help', () => {
  const s = start(); rack(s, [5, 6, 10, 10, 13, 17, 1, 1, 3, 15, 31, 32, 33, 0]); s.guests = ['pearl', 'regular', 'regular']; const l = Run.hopes(s, 0), r = Run.hopes(s, 1), before = JSON.stringify(s);
  assert.strictEqual(l.pool, 9); assert.ok(l.kinds.includes(1) && l.kinds.includes(4) && l.kinds.includes(7) && l.kinds.every(k => k < 9)); assert.ok(r.kinds.includes(10) && !r.kinds.includes(4)); assert.strictEqual(JSON.stringify(s), before);
});
test('Grandma’s card counts your pairs, even when a house rule narrows what guests throw', () => {
  const s = start(); rack(s, [5, 6, 10, 10, 13, 17, 1, 1, 3, 15, 31, 32, 33, 0]); s.rule = 'storm'; s.guests = ['grandma', 'regular', 'regular']; const g = Run.hopes(s, 0);
  assert.strictEqual(g.pool, 6); assert.ok(g.kinds.includes(1) && g.kinds.includes(10)); assert.strictEqual(Run.hopes(s, 1).pool, 4);
});
test('tiles a landlord makes worthless pay nothing, in a set or loose in the soup', () => {
  const pays = (ks, dem, on = []) => R.best({ rack: T(ks), laid: [] }, C(on, { dem })).p; assert.strictEqual(pays([0, 1, 2], { dots: 1 }), 0); assert.strictEqual(pays([10, 10, 0, 4, 8], { dots: 1 }, ['soup']), 4); assert.strictEqual(pays([10, 10, 0, 4, 8, 13], { dots: 1 }, ['soup']), 9);
  assert.strictEqual(pays([0, 1, 2, 10, 10], { dots: 1 }, ['soup']), 4); assert.strictEqual(pays([10, 10, 27, 32], { ash: 1 }, ['soup']), 4); assert.ok(pays([10, 10, 0, 4, 8], {}, ['soup']) > 4);
});
test('a landlord’s rule counts at the third table and nowhere else', () => { for (let i = 0; i < 12; i++) { const s = Run.create(i + 1); for (let t = 0; t < 6; t++) { Run.enter(s); assert.deepStrictEqual(Object.keys(s.n.dem), t % 3 === 2 ? s.boss : []); s.n.rent = 0; Run.pay(s); Run.toMarket(s); if (s.phase === 'knock') Run.answer(s, 'no'); Run.leave(s); } } });

/* ---------- the plum on the roof ---------- */
const seated = (ks, o = {}) => { const s = Run.create(5, { box: 'garden', ...o }); Run.enter(s); const n = s.n, all = n.pile.concat(n.rack); n.rack = ks.map(k => all.splice(all.findIndex(t => t.k === k), 1)[0]); n.pile = all; return s; };
test('four of a kind brings the plum down, once a table, and it can be any tile', () => {
  const s = seated([4, 4, 4, 4, 9, 10, 11, 13, 14, 15, 31, 31, 31, 17]), case0 = s.wall.length; assert.ok(s.n.plum && !Run.view(s).full); const [id] = Run.layFour(s, 4), t = s.n.rack.find(x => x.id === id);
  assert.ok(t.fin === 'plum' && !s.n.plum && s.wall.length === case0); const v = Run.view(s); assert.ok(v.full && v.pats.includes('plum') && Run.title(v) === 'Plum on the Roof'); assert.ok(v.pair.tiles.some(x => x.id === id), 'it stands in for the missing 9 of Bamboo');
  assert.strictEqual(R.explain(v, Run.ctx(s)).filter(q => q.id === 'pat:plum').length, 1); s.n.rent = 1e9; Run.pay(s); assert.ok(!s.n.rack.concat(s.n.pile, s.n.thrown).some(x => x.fin === 'plum') && s.n.pile.length + s.n.thrown.length + 14 === s.wall.length, 'it leaves with the hand');
});
test('a second four draws from the pile, and the plum cannot be laid down, glazed or kept', () => {
  const s = seated([4, 4, 4, 4, 10, 10, 10, 10, 13, 14, 15, 31, 31, 17]); const [id] = Run.layFour(s, 4), pile = s.n.pile.length, [two] = Run.layFour(s, 10); assert.ok(s.n.pile.length === pile - 1 && s.n.rack.find(t => t.id === two).fin !== 'plum');
  s.sticks = ['jade']; assert.ok(!Run.useStick(s, 0, [id])); assert.ok(!Run.advice(s, Run.view(s)).includes(id)); const w = Run.wake(JSON.parse(JSON.stringify(s))); assert.ok(w.n.rack.some(t => t.fin === 'plum')); Run.toss(s, [id]); assert.ok(!s.n.thrown.some(t => t.id === id), 'swapped away, it is gone');
});
test('three real tiles and the plum are not a four, and the plum arrives after two tables', () => {
  const s = seated([4, 4, 4, 9, 10, 11, 13, 14, 15, 31, 31, 31, 17, 17]); s.n.rack[13] = { id: 9999, k: 4, fin: 'plum', chop: '' }; assert.strictEqual(Run.fours(s).length, 0);
  const g = know => { const q = Run.create(3, { box: 'garden', gentle: true, know }); Run.enter(q); return q.n.plum; }; assert.ok(!g(1) && g(2));
});

/* ---------- bugs found by the December playtests ---------- */
const give = (s, ...ids) => { for (const id of ids) s.charms.push({ id, fin: '', u: ++s.id }); };
const mk = (s, k, fin = '', chop = '') => { const t = { id: ++s.id, k, fin, chop }; s.wall.push(t); return t; };
test('“Ready!” lands on every tile it listed, even when an unfinished reading pays more', () => {
  const s = start({ box: 'garden' }); give(s, 'fish', 'lion'); rack(s, [15, 15, 15, 6, 7, 8, 4, 4, 4, 31, 15, 8, 8, 16]); const n = s.n; n.cups = 1; n.offers = []; n.pile.push(mk(s, 17));
  const w = Run.waits(s); assert.ok(w && w.kinds.includes(17)); assert.ok(Run.callReady(s, w)); Run.readyDraw(s); assert.ok(s.n.landed && Run.view(s).full);
});
test('a Big Stick cup lets you choose tiles for the first stick and still gives the second', () => {
  const s = start(); win(s); Run.toMarket(s); s.phase = 'open'; s.open = { kind: 'stick', items: ['jade', 'gold', 'door'], picks: 2, back: 'market', got: [] }; s.sticks = ['pot', 'pot', 'pot'];
  assert.ok(Run.takeAndUse(s, 0)); assert.strictEqual(s.phase, 'pick'); Run.doPick(s, [s.pick.tiles[0]]); assert.strictEqual(s.phase, 'open'); assert.ok(Run.takeAndUse(s, 1)); Run.doPick(s, [s.pick.tiles[0]]); assert.strictEqual(s.phase, 'market');
});
test('a run grabbed from The Twins takes one of the two tiles, whatever bent tile helps', () => {
  const s = start({ box: 'garden' }); give(s, 'topsy'); rack(s, [6, 5, 1, 2, 3, 9, 9, 13, 14, 15, 31, 31, 32, 33]); const n = s.n, count = n.rack.length + n.laid.length * 3; s.guests[0] = 'twins'; n.offers = [{ seat: 0, guest: 'twins', k: 7, n: 2, id: ++s.id }];
  for (const [i, q] of Run.options(s, 0).entries()) { const c = Run.wake(JSON.parse(JSON.stringify(s))); assert.ok(Run.grab(c, 0, Run.options(c, 0)[i])); const have = c.n.rack.length + c.n.laid.reduce((a, l) => a + l.tiles.length, 0), own = new Set(c.n.rack.concat(...c.n.laid.map(l => l.tiles)).map(t => t.id)); assert.ok(n.rack.every(t => own.has(t.id)), q.type + ' keeps every tile of yours'); assert.ok(have > count); }
});
test('a charm is never sold twice, and the market offers nothing that would do nothing', () => {
  for (let i = 1; i < 60; i++) {
    const s = Run.create(i, { box: 'garden', rule: i % 4 ? null : 'paper' }); Run.enter(s); win(s); Run.toMarket(s); const m = s.market; s.coins = 99;
    for (const c of m.crafts) if (c.id === 'paint') assert.ok(s.wall.some(t => t.k < 27 && R.suit(t.k) !== c.suit)); else if (D.CRAFTS[c.id].fin) assert.ok(s.wall.some(t => !t.fin), 'a glaze needs a bare tile');
    for (const c of m.charms) { if (Run.has(s, c.id)) { const q = s.coins; assert.ok(!Run.buyCharm(s, m.charms.indexOf(c)) && s.coins === q); } }
  }
});
test('Thimble, Red Thread and Wind Chime count in seven pairs, and the show adds up', () => {
  const ks = [0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 32, 32], a = best(ks), b = best(ks, ['thimble']), c = best(ks, ['thread']), d = best(ks, ['chime']);
  assert.ok(a.pats.includes('pairs')); assert.strictEqual(b.p - a.p, 105); assert.strictEqual(c.f - a.f, 7); assert.strictEqual(d.f - a.f, 12); for (const on of [['thimble'], ['thread'], ['chime'], ['thread', 'thimble', 'chime']]) check({ rack: T(ks), laid: [] }, C(on));
});
test('charms sell for what they cost, haggling included, so buying and selling never earns', () => {
  const s = start(); win(s); Run.toMarket(s); s.house = { shelf: 1, haggle: 2 }; s.coins = 50; const c = s.market.charms.find(q => !q.sold), i = s.market.charms.indexOf(c); s.market.rerolls = 0; const was = s.coins; c.cost = Math.max(1, D.PRICE[D.CHARMS[c.id].tier] + (c.fin ? D.POLISH[c.fin].cost : 0) - 2); assert.ok(Run.buyCharm(s, i)); Run.sell(s, s.charms.length - 1); assert.ok(s.coins <= was);
});
test('Judge Marrow’s unpaid hands do not wear anything out or grow the kite', () => {
  const s = start(); give(s, 'kite'); s.n.dem = { full: 1 }; s.n.rent = 1e9; rack(s, [4, 4, 4, 9, 10, 13, 15, 17, 0, 2, 31, 32, 33, 7]); const t = s.n.rack[0]; t.fin = 'china'; t.hits = 0; Run.pay(s); assert.ok(!t.hits && !(s.charms[0].grow || 0));
});
test('a blue chop pours once a table, and every four brings the plum', () => {
  const s = start({ box: 'garden' }); rack(s, [4, 4, 4, 9, 10, 11, 13, 14, 15, 31, 31, 31, 17, 17]); const n = s.n; s.guests[0] = 'regular'; n.offers = [{ seat: 0, guest: 'regular', k: 4, n: 1, id: ++s.id }]; n.plum = true;
  assert.ok(Run.grab(s, 0, Run.options(s, 0).find(q => q.type === 'four'))); assert.ok(!n.plum && n.rack.some(t => t.fin === 'plum')); assert.strictEqual(n.rack.length, 12);
  const c = start({ box: 'garden' }), b = mk(c, 2, '', 'blue'); rack(c, FULL); c.n.cups = 5; c.n.pile.push(b); Run.toss(c, [c.n.rack[0].id]); assert.ok(c.n.rack.includes(b) && c.n.cups === 5, 'a cup for a cup');
  c.n.rack = c.n.rack.filter(t => t !== b).concat(mk(c, 5)); c.n.pile.push(b); Run.toss(c, [c.n.rack[0].id]); assert.ok(c.n.rack.includes(b) && c.n.cups === 4, 'and no second one');
});
test('sleeping charms earn nothing when the table closes, and a skipped table is not stamped as paid', () => {
  const s = start(); give(s, 'tips'); s.n.nap = s.charms[0].u; win(s); assert.ok(!s.n.bill.some(b => b[0] === 'Tip Jar')); const q = Run.create(4, { box: 'garden' }); q.door.favour = 'fish'; Run.closeEarly(q); assert.deepStrictEqual(q.shut, ['0.0']);
});
test('“Ready!” odds count Grandma’s habit', () => {
  const s = start({ box: 'garden' }); rack(s, [0, 1, 2, 3, 4, 5, 9, 10, 11, 14, 14, 16, 16, 31]); s.n.offers = []; s.guests = ['regular', 'regular', 'regular']; const w = Run.waits(s), a = Run.readyOdds(s, w).odds; s.guests[1] = 'grandma'; assert.ok(w.kinds.includes(14) && Run.readyOdds(s, w).odds > a);
});
test('Colonel Frost’s hidden tiles give nothing away', () => { const s = start(); rack(s, [4, 4, 4, 4, 9, 10, 11, 13, 14, 15, 31, 31, 31, 17]); s.n.hid = [s.n.rack[0].id]; assert.strictEqual(Run.fours(s).length, 0); assert.ok(!Run.waits(s)); });
test('the count finds the good reading with Clean Slate and Patchwork Rug together', () => { assert.ok(best([4, 5, 6, 8, 14, 33, 13, 33, 15, 1, 28, 1, 12, 3], ['slate', 'rug']).total >= 678); });

/* ---------- tables of two or three hands (Lin's pick, 2026-12-28) ---------- */
test('a hand that leaves rent to pay is followed by 4 more teas, and the one that covers it is not', () => {
  const s = start(); s.n.rent = 1e9; const cups = s.n.cups; rack(s, FULL); Run.pay(s); assert.strictEqual(s.n.cups, cups + 4); s.n.rent = 1; rack(s, FULL); Run.pay(s); assert.strictEqual(s.phase, 'bill'); assert.strictEqual(s.n.cups, cups + 4);
  const d = start({ rule: 'drought' }), c = d.n.cups; d.n.rent = 1e9; rack(d, FULL); Run.pay(d); assert.strictEqual(d.n.cups, c + 1);
});
test('“Ready!” pays by risk, and offers a narrow wait next to a wide one', () => {
  assert.deepStrictEqual([1, 2, 3, 9].map(k => Run.readyPays(k)), [3, 2, 1.5, 1.5]); assert.strictEqual(Run.readyPays(1, 1), 6);
  const s = start({ box: 'garden' }); rack(s, [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 31]); s.n.cups = 4; const l = Run.calls(s); assert.ok(l.length > 1); for (let i = 1; i < l.length; i++) assert.ok(l[i].pays > l[i - 1].pays && l[i].odds < l[i - 1].odds);
  for (const o of l) { const q = Run.wake(JSON.parse(JSON.stringify(s))); q.n.cups = 40; assert.ok(Run.callReady(q, o)); let r; do r = Run.readyDraw(q); while (r.landed === null && !r.lost); if (r.landed !== null) { assert.strictEqual(Run.ctx(q).ready, o.pays); assert.ok(Run.view(q).full); } }
});
test('Burn the Case takes 12 tiles of one suit', () => {
  const s = start({ box: 'garden' }); win(s); Run.toMarket(s); const was = Run.suits(s).slice(), rent = Run.rentFor(s, 3, 0); s.phase = 'open'; s.open = { kind: 'midnight', items: [{ id: 'burn', suit: 0 }], picks: 1, back: 'market', got: [] }; assert.ok(Run.take(s, 0)); assert.deepStrictEqual(Run.suits(s).slice(0, 2), [was[0] - 12, was[1]]); assert.ok(Run.rentFor(s, 3, 0) > rent);
});

/* ---------- a charm passed on, and why a run ended (2026-12-30) ---------- */
test('a charm passed on starts the next run, and is paid for with the first coins', () => {
  const s = Run.create(5, { box: 'garden', heir: 'loom' }); assert.deepStrictEqual(s.charms.map(c => c.id), ['loom']); assert.strictEqual(Run.passCost('loom'), 12); assert.strictEqual(s.coins, 0); assert.strictEqual(s.owed, 8);
  const p = Run.create(5, { box: 'garden' }); for (const q of [s, p]) { Run.enter(q); win(q); } assert.strictEqual(p.coins - s.coins, 12); assert.strictEqual(s.owed, 0); assert.ok(s.n.bill.some(b => b[0] === 'For Silk Loom' && b[1] === -8)); assert.ok(!p.n.bill.some(b => /^For/.test(b[0])));
  const m = Run.create(5, { box: 'trade', heir: 'lantern' }); assert.strictEqual(m.coins, 13); assert.strictEqual(m.owed, 0);
  for (const [box, id, rule] of [['garden', 'brush'], ['garden', 'nothing'], ['harbor', 'pearls'], ['garden', 'lantern', 'heir']]) { const q = Run.create(5, { box, heir: id, rule }), r = Run.create(5, { box, rule }); if (rule) assert.ok(!Run.canInherit(q, id) || q.heir); else { assert.ok(!q.heir && !q.charms.length); assert.strictEqual(q.coins, r.coins); } }
});
test('the last table is remembered hand by hand, with what the landlord’s rule took', () => {
  const s = start({ box: 'garden' }); s.t = 2; s.n.rent = 1e9; s.n.dem = { dots: 1 }; rack(s, FULL); const paid = Run.view(s).total; s.n.dem = {}; const free = Run.view(s).total; s.n.dem = { dots: 1 }; Run.pay(s); assert.ok(free > paid);
  assert.deepStrictEqual([s.n.log[0].t, s.n.log[0].free, s.n.log[0].full], [paid, free, true]); s.n.dem = { frost: 1 }; s.n.hid = []; Run.pay(s); assert.strictEqual(s.n.log[1].free, undefined); s.n.dem = {}; s.n.hid = [];
  rack(s, [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 31, 31, 31]); s.n.cups = 1; const o = Run.calls(s)[0]; s.n.pile = [mk(s, 32)]; s.guests = ['dancer', 'dancer', 'dancer', 'dancer']; assert.ok(Run.callReady(s, o)); let r; do r = Run.readyDraw(s); while (!r.lost && r.landed === null); assert.ok(r.lost && s.n.log[2].miss && s.over);
});
test('the charm that did the least is found, and every landlord has a tip', () => {
  const s = start({ box: 'garden' }); give(s, 'lantern'); give(s, 'lion'); assert.strictEqual(Run.weakest(s), null); s.n.rent = 1e9; rack(s, FULL); Run.pay(s); const w = Run.weakest(s); assert.strictEqual(w.id, 'lion'); assert.strictEqual(Math.round(w.share * 100), 0);
  for (const k in D.LANDLORDS) assert.ok(D.LANDLORDS[k].tip.length > 20 && D.LANDLORDS[k].tip.length < 85, k);
});

/* ---------- a landlord comes back with an offer (2026-12-30) ---------- */
const visited = (id, o = {}, coins = 30) => { const s = Run.create(5, { box: 'full', ...o }); s.r = 1; s.beat = id; give(s, 'lantern', 'lion'); s.paid = { runs: 3, quiet: 1 }; if (id === 'soot') s.wall.slice(0, 3).forEach(t => { t.fin = 'gold'; }); if (id === 'echo') s.r = 2; Run.enter(s); win(s); s.beat = id; Run.toMarket(s); s.coins = coins; return s; };
test('the landlord of the last round knocks before the second table, and can be sent away', () => {
  const s = Run.create(5, { box: 'garden' }); let knocks = []; for (let i = 0; i < 9; i++) { Run.enter(s); const boss = Run.boss(s) && s.boss[0]; win(s); if (boss) knocks.push(boss); Run.toMarket(s); if (s.phase === 'knock') { assert.strictEqual(s.t, 1); assert.strictEqual(s.knock.id, knocks[knocks.length - 1]); const was = s.coins; assert.ok(!Run.leave(s)); assert.ok(Run.answer(s, 'no')); assert.strictEqual(s.coins, was); knocks.push('seen'); } Run.leave(s); }
  assert.strictEqual(knocks.filter(k => k === 'seen').length, 2); const f = Run.create(5, { box: 'garden', gentle: true, know: 3 }); f.r = 1; f.beat = 'ash'; Run.enter(f); win(f); Run.toMarket(f); assert.strictEqual(f.phase, 'market', 'not while other things are still new');
});
test('a dare puts the rule on the second table, and winning it brings three strong charms', () => {
  const s = visited('ash'); assert.ok(s.knock.dare && Run.answer(s, 'dare')); assert.strictEqual(s.phase, 'market'); Run.leave(s); assert.deepStrictEqual(s.door.dem, ['ash']); assert.strictEqual(s.door.favour, null); assert.ok(!Run.closeEarly(s)); Run.enter(s); assert.ok(s.n.dem.ash); win(s); Run.toMarket(s);
  assert.strictEqual(s.phase, 'open'); assert.strictEqual(s.open.items.length, 3); assert.ok(s.open.items.every(c => D.CHARMS[c.id].tier > 1)); assert.strictEqual(s.dare, null); Run.take(s, 0); assert.strictEqual(s.phase, 'market'); Run.leave(s); assert.deepStrictEqual(s.door.dem, s.boss);
});
test('every landlord’s own offer does what it says, for its price', () => {
  assert.deepStrictEqual(Object.keys(D.KNOCKS), Object.keys(D.LANDLORDS)); const after = {
    trim: (s, w) => assert.strictEqual(w.wall.length - s.wall.length, 8), sticks: s => assert.strictEqual(s.sticks.length, Run.sleeve(s)), tea: s => { Run.leave(s); const c = s.fewercups; assert.strictEqual(c, -1); Run.enter(s); assert.strictEqual(s.n.cups, 9 + 6 + 1); }, fin: (s, w, K) => assert.strictEqual(s.charms[0].fin, K.fin),
    buyout: s => assert.deepStrictEqual(s.charms.map(c => c.id), ['lion']), recipe: s => assert.deepStrictEqual(s.level, { runs: 2 }), jade: s => assert.strictEqual(s.wall.filter(t => t.fin === 'jade' && t.k > 26).length, 4), tiles: (s, w) => { assert.strictEqual(s.open.items.length, 4); Run.take(s, 0); Run.take(s, 1); assert.strictEqual(s.wall.length, w.wall.length + 6); },
    glaze: (s, w) => assert.strictEqual(s.wall.filter(t => t.fin).length - w.wall.filter(t => t.fin).length, 6), lease: s => assert.strictEqual(s.dear, 0.95), chop: s => { assert.strictEqual(s.phase, 'pick'); Run.doPick(s, s.pick.tiles.slice(0, 4)); assert.strictEqual(s.wall.filter(t => t.chop === 'red').length, 4); }, trade: s => { assert.deepStrictEqual(s.charms.map(c => c.id), ['lion']); assert.ok(s.open.items.length === 3 && s.open.items.every(c => D.CHARMS[c.id].tier === 2)); Run.take(s, 0); } };
  for (const id in D.KNOCKS) { const K = D.KNOCKS[id], s = visited(id); assert.strictEqual(s.phase, 'knock', id); const w = JSON.parse(JSON.stringify(s)); if (K.cost) { s.coins = K.cost - 1; assert.ok(!Run.answer(s, 'deal', s.charms[0].u), id); s.coins = 30; } assert.ok(Run.answer(s, 'deal', s.charms[0].u), id); assert.strictEqual(s.coins, 30 - K.cost + (K.do === 'buyout' ? 15 : 0), id); after[K.do](s, w, K); if (!s.n) assert.strictEqual(s.phase, 'market', id); }
});
