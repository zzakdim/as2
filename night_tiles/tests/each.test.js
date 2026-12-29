/* Every charm, glaze, chop, landlord, guest, stick, craft, bargain, upgrade, favour and house rule, one by one, against what its own
   text says. The last test in each block fails when something new has no test here. Run with: node --test tests/*.test.js */
'use strict';
const test = require('node:test'), assert = require('node:assert'), D = require('../game/data.js'), R = require('../game/rules.js'), Run = require('../game/run.js');
const eq = assert.strictEqual, ok = assert.ok;
/* a table with a hand of our own. o: charms (id or [id, polish]), cups, hands, dem, offers: what each guest threw, and anything for Run.create */
function table(ks, o = {}) {
  const s = Run.create(o.seed || 11, { box: 'full', ...o }); for (const c of o.charms || []) Run.addCharm(s, ...[].concat(c)); if (o.before) o.before(s); if (o.dem) s.door.dem = o.dem;
  Run.enter(s); const n = s.n; n.rent = o.rent || 1e9; if (o.hands) n.hands = o.hands; if (o.cups !== undefined) n.cups = o.cups; if (ks) hand(s, ks); n.dealt = false; n.plum = !!o.plum; if (o.offers) throws(s, o.offers); return s;
}
function hand(s, ks) { const n = s.n, all = n.pile.concat(n.rack, n.thrown); n.dealt = false; n.laid = []; n.thrown = []; n.rack = ks.map(k => { const i = all.findIndex(t => t.k === k); return i < 0 ? extra(s, k) : all.splice(i, 1)[0]; }); n.pile = all; }
const extra = (s, k, fin = '', chop = '') => { const t = { id: ++s.id, k, fin, chop }; s.wall.push(t); return t; };
const throws = (s, ks) => { s.n.offers = ks.map((k, seat) => ({ seat, guest: s.guests[seat], k, n: D.GUESTS[s.guests[seat]].two ? 2 : 1, id: ++s.id, gone: false })); };
const V = s => Run.view(s), grab = (s, i, type) => { const q = Run.options(s, i).find(x => !type || x.type === type); ok(q, 'nothing to grab'); ok(Run.grab(s, i, q)); return q; };
/* what the charm adds to the same hand: [points, fan, times] */
const adds = (id, ks, o = {}) => { const a = V(table(ks, o)), b = V(table(ks, { ...o, charms: [id].concat(o.charms || []) })); return { p: b.p - a.p, f: Math.round((b.f - a.f) * 100) / 100, x: Math.round(b.f / a.f * 1000) / 1000, coins: b.coins - a.coins }; };
const plus = (id, ks, want, o) => { const g = adds(id, ks, o); for (const k in want) eq(g[k], want[k], `${id} ${k} on ${ks}`); };
const RUN = [0, 1, 2], BAM = [9, 10, 11], CHR = [18, 19, 20], THREE = [3, 3, 3], JUNK = [22, 25, 28, 30], FULL = [0, 1, 2, 3, 4, 5, 12, 13, 14, 15, 16, 17, 31, 31];
const win = s => { s.n.rent = 1; ok(Run.pay(s)); eq(s.phase, 'bill'); }, market = s => { win(s); ok(Run.toMarket(s)); return s; };
const bill = (s, r) => (s.n.bill.find(b => r.test(b[0])) || [])[1];

const CHARM = {
  chime() { plus('chime', [27, 27, 27, 32, 32], { f: 12, p: 0 }); plus('chime', RUN, { f: 0 }); },
  cage() { const s = table([...RUN, 9], { charms: ['cage'] }); eq(V(s).f, 2); Run.pay(s); eq(s.charms[0].g, 3); hand(s, [...RUN, 9]); eq(V(s).f, 5); hand(s, [3, 4, 22, 25]); throws(s, [5]); grab(s, 0); Run.pay(s); eq(s.charms[0].g, 3, 'not after a grab'); },
  magpie() { const s = table([3, 4, 9, 9, 22], { charms: ['magpie'], offers: [5, 9] }); grab(s, 0); grab(s, 1); eq(s.charms[0].g, 2); eq(V(s).f, 1 + 1 + 2 + 2); },
  kite() { const s = table([3, 3, 3, 3, 9, 9, 9, 22, 25, 28], { charms: ['kite'], cups: 2 }); ok(Run.layFour(s, 3)); eq(s.n.cups, 4); Run.pay(s); ok(s.charms[0].g >= 2); const q = table([3, 3, 3, 22, 25], { charms: ['kite'], cups: 2, offers: [22, 3] }); grab(q, 1, 'four'); eq(q.n.cups, 4); },
  umbrella() { const s = ready(['umbrella']); eq(s.charms[0].g, 6); ok(R.explain(V(s), Run.ctx(s)).some(q => q.id === 'umbrella' && q.f === 6)); },
  jade() { plus('jade', [27, 27, 27, 31, 31, 31, 32, 32], { x: 4 }); plus('jade', [27, 27, ...RUN], { x: 1 }); },
  broom() { plus('broom', [...RUN, 3, 4, 5, 22], { x: 2 }); plus('broom', [...RUN, ...BAM], { x: 1 }); plus('broom', RUN, { x: 1 }); },
  rug() { const v = V(table([0, 10, 20, 28], { charms: ['rug'] })); eq(v.sets.length, 1); eq(V(table([0, 10, 20, 28])).sets.length, 0); used('rug', [0, 10, 20], RUN); },
  slate() { eq(V(table([3, 4, 33, 28], { charms: ['slate'] })).sets.length, 1); ok(V(table([...FULL.slice(0, 13), 33], { charms: ['slate'] })).full); used('slate', [3, 4, 33], [33, 33, 33]); },
  kettle() { eq(table(null, { charms: ['kettle'] }).n.cups - table(null).n.cups, 3); },
  warm() { const s = table([...FULL], { charms: ['warm'], cups: 3 }); for (let hand = 0; hand < 2; hand++) { const c = s.n.cups; Run.toss(s, [s.n.rack[0].id]); eq(s.n.cups, c, 'the first is free'); Run.toss(s, [s.n.rack[0].id]); eq(s.n.cups, c - 1); Run.pay(s); } },
  lantern() { plus('lantern', [...RUN, ...BAM, ...THREE], { f: 4, p: 0 }); plus('lantern', THREE, { f: 0 }); },
  lion() { plus('lion', [...THREE, 9, 9, 9, ...RUN], { f: 8 }); const s = table([3, 3, 3, 3, 9, 22, 25], { charms: ['lion'] }); const f = V(s).f; Run.layFour(s, 3); eq(V(s).laid[0].f, 10); ok(f); },
  pearls() { plus('pearls', [...RUN, ...THREE, ...BAM, 6, 6], { p: 70, f: 0 }); plus('pearls', BAM, { p: 0 }); },
  whisk() { plus('whisk', [...BAM, 14, 14, 14, ...RUN], { f: 8, p: 0 }); plus('whisk', RUN, { f: 0 }); },
  brush() { plus('brush', [...CHR, 23, 23, 23, ...RUN], { p: 50, coins: 2 }); const s = table(CHR, { charms: ['brush'] }), c = s.coins; Run.pay(s); eq(s.coins, c + 1); },
  slippers() { plus('slippers', RUN, { f: 8 }); const s = table([3, 4, 22, 22], { charms: ['slippers'], offers: [5] }); ok(!helps(s, 'slippers').why); grab(s, 0); eq(V(s).f, 2); ok(helps(s, 'slippers').why); },
  radio() { const s = table([3, 4, 9, 9, 22], { charms: ['radio'], offers: [5, 9] }); grab(s, 0); eq(V(s).f, 2 + 7); grab(s, 1); eq(V(s).f, 4 + 14); const q = table([...FULL.slice(0, 11), 31, 31, 28], { charms: ['radio'], offers: [28, 17] }), a = Run.options(q, 1)[0]; eq(a.type, 'finish'); const f = a.view.f; Run.grab(q, 1, a); eq(V(q).f, f); ok(R.explain(V(q), Run.ctx(q)).some(x => x.id === 'radio'), 'the set a guest’s tile finishes was grabbed too'); eq(V(table(RUN, { charms: ['radio'] })).f, 2); },
  sleeves() { const s = table(FULL, { charms: ['sleeves'] }), ids = s.n.rack.map(t => t.id); ok(!Run.canThrow(s, ids.slice(0, 8))); ok(Run.toss(s, ids.slice(0, 7))); eq(Run.held(s.n), 14); ok(!Run.canThrow(table(FULL), ids.slice(0, 6))); },
  buns() { plus('buns', RUN, { p: 48 }, { cups: 4 }); plus('buns', RUN, { p: 0 }, { cups: 0 }); },
  abacus() { plus('abacus', [6, 7, 8, ...THREE], { p: 3, f: 0 }); },
  cat() { const s = table([3, 4, 9, 9, 22], { charms: ['cat'], offers: [5, 9] }), c = s.coins; grab(s, 0); grab(s, 1); eq(s.coins, c + 4); },
  tips() { for (const [rent, want] of [[V(table(FULL)).total, undefined], [Math.floor(V(table(FULL)).total / 2), 6]]) { const s = table(FULL, { charms: ['tips'], rent }); Run.pay(s); eq(s.phase, 'bill'); eq(bill(s, /Tip Jar/), want); } },
  bowl() { plus('bowl', RUN, { f: 6 }); plus('bowl', FULL, { f: 0 }); },
  match() { const s = table(RUN, { charms: ['match'] }); eq(V(s).f, 8); Run.pay(s); hand(s, RUN); eq(V(s).f, 2); const l = ready(['match'], true); hand(l, RUN); eq(V(l).f, 2, 'a hand lost to “Ready!” was the first'); },
  thimble() { plus('thimble', [7, 7, ...RUN], { p: 15 }); plus('thimble', RUN, { p: 0 }); },
  cap() { plus('cap', [...RUN, 17, 17], { p: 60 }); plus('cap', THREE, { p: 0 }); plus('cap', [...R.ORPHANS, 0], { p: 140 }); },
  jar() { plus('jar', [3, 4, 5, 13, 13], { f: 5 }); plus('jar', RUN, { f: 0 }); },
  soup() { plus('soup', [...RUN, 24, 28], { p: 17 }); plus('soup', FULL, { p: 0 }); },
  thread() { plus('thread', [8, 8], { f: 9 }); plus('thread', [31, 31], { f: 5 }); plus('thread', RUN, { f: 0 }); },
  stones() {
    for (const s of [0, 9, 18]) for (let r = 0; r < 5; r++) { const ks = [s + r, s + r + 2, s + r + 4], v = V(table(ks, { charms: ['stones'] })); eq(v.sets.length, 1, ks.join()); eq(v.total, (10 + 3 * r + 9) * 2); eq(V(table(ks)).sets.length, 0); }
    eq(V(table([1, 3, 14], { charms: ['stones'] })).sets.length, 0, 'one suit'); eq(V(table([5, 7, 0], { charms: ['stones'] })).sets.length, 0, 'not around the end');
    const s = table([1, 3, 22, 25], { charms: ['stones'], offers: [5, 5] }); eq(Run.options(s, 1).length, 0); eq(helps(s, 'stones').why[0], 'not yet'); grab(s, 0); eq(helps(s, 'stones').used, 1); eq(V(s).laid.length, 1); eq(Run.without(s, 'stones'), 0, 'a grabbed run needs it as well');
    const w = Run.waits(table([1, 3, 9, 10, 11, 12, 13, 14, 15, 16, 17, 31, 31, 28], { charms: ['stones'], cups: 3 })); ok(w.kinds.includes(5) && w.kinds.includes(2), '“Ready!” waits for them too');
    has(['stones'], [0, 2, 4, 1, 3, 5, 6, 7, 8, 12, 12, 12, 31, 31], 'straight'); has(['stones'], [1, 3, 5, 10, 12, 14, 19, 21, 23, 31, 31, 31, 8, 8], 'echoes'); has(['stones'], [1, 3, 5, 1, 3, 5, 9, 10, 11, 14, 15, 16, 31, 31], 'twins', 'runs'); used('stones', [1, 3, 5], [1, 2, 3]);
    plus('lantern', [1, 3, 5], { f: 2 }, { charms: ['stones'] }); plus('abacus', [1, 3, 5], { p: 6 }, { charms: ['stones'] });
  },
  bridge() { for (const ks of [[7, 8, 0], [8, 0, 1], [16, 17, 9]]) { eq(V(table(ks, { charms: ['bridge'] })).sets.length, 1); eq(V(table(ks)).sets.length, 0); } has(['bridge'], [7, 8, 0, 16, 17, 9, 25, 26, 18, 31, 31, 31, 4, 4], 'echoes'); used('bridge', [7, 8, 0], RUN); },
  topsy() { const t = { charms: ['topsy'] }; eq(V(table([6, 7, 5], t)).sets.length, 1); eq(V(table([8, 8, 5], t)).sets[0].as[0], 8); eq(V(table([3, 4, 8], t)).sets.length, 1); used('topsy', [3, 4, 8], [3, 4, 5]); has(['topsy'], [0, 0, 3, 3, 5, 8, 12, 12, 15, 15, 31, 31, 32, 32], 'pairs'); },
  stool() { const s = table(FULL, { charms: ['stool'] }); eq(Run.seats(s).length, 4); Run.toss(s, [s.n.rack[0].id]); eq(s.n.offers.length, 4); eq(Run.seats(table(FULL)).length, 3); },
  ears() { for (const [charms, want] of [[['ears'], 1], [[], 0]]) { const s = table([3, 4, 22, 25], { charms, offers: [28, 28, 5] }); eq(Run.options(s, 2).filter(q => q.type === 'run').length, want); } },
  stamps() { const s = table(FULL, { charms: ['stamps'] }), n = V(s).pats.length; plus('stamps', FULL, { f: 3 * n }); s.paid = {}; Run.pay(s); hand(s, RUN); eq(V(s).f, 2 + 3 * n); },
  gong() { const s = table([...FULL.slice(0, 11), 31, 31, 28], { charms: ['gong'], offers: [17] }), q = table([...FULL.slice(0, 11), 31, 31, 28], { offers: [17] }); for (const x of [s, q]) grab(x, 0); eq(V(s).f, V(q).f * 2); plus('gong', FULL, { x: 1 }); },
  cracker() { plus('cracker', RUN, { x: 2 }); eq(table(null, { charms: ['cracker'] }).n.cups, table(null).n.cups - 2); },
  envelope() { const s = table([31, 31, 31, 32, 32], { charms: ['envelope'] }), c = s.coins; Run.pay(s); eq(s.coins, c + 10); plus('envelope', [27, 27], { coins: 0 }); },
  license() { eq(table(null, { charms: ['license'] }).n.hands, 4); },
  fortune() { for (const [hands, want] of [[2, 1], [1, 0]]) { const s = table(FULL, { charms: ['fortune'], hands }); win(s); eq(s.sticks.length, want); } },
  owl() { const s = Run.create(4, { box: 'garden' }); Run.addCharm(s, 'owl'); for (let t = 0; t < 4; t++) { Run.enter(s); hand(s, RUN); s.n.dem = {}; s.n.dealt = false; eq(V(s).f, 2 + [0, 4, 8, 0][t]); market(s); while (s.phase === 'open') Run.shut(s); Run.leave(s); } },
  gostones() { plus('gostones', [...RUN, ...BAM], { f: 10 }); plus('gostones', RUN, { f: 0 }); plus('gostones', [...RUN, ...BAM, ...CHR, 3, 4, 5, 31, 31], { f: 0 }); plus('gostones', [...RUN, 9, 9], { f: 10 }); },
  stick() { const s = ready(['stick'], true, 1); eq(s.n.hands, 3, 'the hand comes back'); eq(s.drew, 3); const again = ready(['stick'], true, 1, s); eq(again.n.hands, 2, 'once a table'); },
  puppet() { const s = table(FULL, { charms: ['puppet'] }); ok(Run.pullString(s, 1, 7)); eq(s.n.offers[1].k, 7); ok(!Run.pullString(s, 1, 8)); eq(helps(s, 'puppet').why[0], 'used'); },
  fish() { plus('fish', THREE, { p: 32, f: 2 }); plus('fish', RUN, { p: 0 }); const s = table([3, 3, 3, 3, 9, 22, 25], { charms: ['fish'] }); Run.layFour(s, 3); eq(V(s).laid[0].p, 2 * (60 + 16)); },
  loom() { plus('loom', [...RUN, ...BAM, ...CHR], { x: 2 }); plus('loom', FULL, { x: 3 }); plus('loom', [...RUN, ...BAM], { x: 1 }); },
  empty() { plus('empty', RUN, { x: 3 }, { cups: 0 }); plus('empty', RUN, { x: 1 }, { cups: 1 }); },
  moon() { const s = table(RUN, { charms: ['moon'] }); ok(Math.abs(V(s).f - 2.4) < 1e-9); Run.pay(s); eq(s.moon, 1.2); hand(s, FULL); Run.pay(s); eq(s.moon, 1.4); },
  bowls() { plus('bowls', [0, 0, 1, 1, 2, 2], { x: 3 }); plus('bowls', [0, 0, 1, 1, 2, 2, 9, 9, 10, 10, 11, 11], { x: 9 }); plus('bowls', [...RUN, ...BAM], { x: 1 }); },
  mask() { const a = ready([]), b = ready(['mask']); eq(b.rate, a.rate * 2); eq(Math.round(V(b).f / V(a).f * 100) / 100, 2); },
  train() { plus('train', RUN, { x: 3 }, { hands: 1 }); plus('train', RUN, { x: 1 }, { hands: 2 }); }
};
const helps = (s, id) => Run.helping(s, V(s))[s.charms.find(c => c.id === id).u];
/* the box says “in use” only when the hand needs it */
const used = (id, yes, no) => { const a = table([...yes, 28], { charms: [id] }), b = table([...no, 28], { charms: [id] }); ok(helps(a, id).used, id + ' is in use'); ok(helps(b, id).why, id + ' is not in use'); ok(R.explain(V(a), Run.ctx(a)).some(q => q.by && q.by.includes(id))); ok(Run.without(a, id) < V(a).total); };
const has = (charms, ks, ...pats) => { const v = V(table(ks, { charms })); ok(v.full, ks.join()); for (const p of pats) ok(v.pats.includes(p), `${p} in ${v.pats}`); };
/* call “Ready!” one tile away; miss: nothing that helps can come */
function ready(charms, miss, cups = 2, s) {
  if (!s) s = table(null, { charms }); hand(s, [...FULL.slice(0, 11), 31, 31, 28]); s.n.cups = cups; s.n.dem = { hush: 1 }; s.n.took = 1; const l = Run.calls(s, V(s)), w = l[0]; ok(w); s.rate = w.pays; ok(Run.callReady(s, w)); s.n.pile = s.n.pile.filter(t => !w.kinds.includes(t.k)); if (!miss) s.n.pile.push(extra(s, w.kinds[0]));
  s.drew = 0; let o; do { o = Run.readyDraw(s); s.drew++; } while (o && o.landed === null && !o.lost); eq(!!o.lost, !!miss); s.n.dem = {}; return s;
}
for (const id in CHARM) test('charm: ' + D.CHARMS[id].name, CHARM[id]);
test('no charm is missing here', () => assert.deepStrictEqual(Object.keys(D.CHARMS).filter(c => !CHARM[c]), []));

test('a charm works again after it slept, and not while it sleeps', () => {
  for (const id of Object.keys(D.CHARMS)) { const s = table([1, 3, 5, 9, 9, 9, 31, 31], { charms: [id] }); s.n.nap = s.charms[0].u; const t = V(s).total; eq(t, V(table([1, 3, 5, 9, 9, 9, 31, 31], { charms: [], cups: s.n.cups })).total, id); eq(helps(s, id).why[0], 'asleep'); }
});

const FIN = {
  jade: s => eq(V(s('jade')).f, 5), gold: s => { const q = s('gold'), c = q.coins; Run.pay(q); eq(q.coins, c + 2); }, lacquer: s => eq(V(s('lacquer')).p, V(s('')).p + 30),
  glass() { const s = table([0, 1, 11, 28]); s.n.rack[2].fin = 'glass'; eq(V(s).sets.length, 1); const p = table([0, 0, 3, 3, 5, 14, 12, 12, 15, 15, 31, 31, 32, 32]); ok(!V(p).full); p.n.rack[5].fin = 'glass'; ok(V(p).pats.includes('pairs'), 'in seven pairs too'); },
  china(mk) { const s = mk('china'), t = s.n.rack[0]; eq(V(s).f, 4); s.n.hands = 9; for (let i = 0; i < 3; i++) { ok(s.wall.includes(t)); s.n.pile = s.n.pile.filter(x => x !== t); s.n.thrown = s.n.thrown.filter(x => x !== t); s.n.rack = [t, extra(s, 1), extra(s, 2)]; Run.pay(s); } ok(!s.wall.includes(t)); },
  paper(mk) { const s = mk('paper'), c = s.coins; Run.toss(s, [s.n.rack[0].id]); eq(s.coins, c + 2); }
};
for (const id in FIN) test('glaze: ' + D.FINS[id].name, () => FIN[id](fin => { const s = table([...RUN, 28]); s.n.rack[0].fin = fin; return s; }));
test('no glaze is missing here', () => assert.deepStrictEqual(Object.keys(D.FINS).filter(c => !FIN[c]), []));

const CHOP = {
  red() { for (let i = 1; i < 6; i++) { const s = Run.create(i, { box: 'full' }), t = s.wall[40]; t.chop = 'red'; Run.enter(s); ok(s.n.rack.includes(t)); } },
  gold() { const s = table([...RUN, 28]); s.n.pile.push(extra(s, 5, '', 'gold')); const c = s.coins; Run.toss(s, [s.n.rack[3].id]); eq(s.coins, c + 1); },
  blue() { const s = table([...FULL], { cups: 5 }), t = extra(s, 5, '', 'blue'); s.n.pile.push(t); Run.toss(s, [s.n.rack[0].id]); eq(s.n.cups, 5); },
  purple() { const s = table([...RUN, 28]), l = s.n.rack[3]; s.n.rack[0].chop = 'purple'; Run.pay(s); eq(l.k, 0); }
};
for (const id in CHOP) test('chop: ' + D.CHOPS[id].name, CHOP[id]);
test('no chop is missing here', () => assert.deepStrictEqual(Object.keys(D.CHOPS).filter(c => !CHOP[c]), []));

const POLISHED = {
  shiny() { eq(V(table(RUN, { charms: [['kettle', 'shiny']] })).p - V(table(RUN)).p, 40); },
  gilded() { const s = table(FULL, { charms: [['kettle', 'gilded']] }), c = s.charms[0], was = Run.sellPrice(s, c); win(s); eq(Run.sellPrice(s, c), was + 2); },
  blessed() { for (let i = 1; i < 12; i++) { const s = table(null, { seed: i, dem: ['nap'], charms: [['kettle', 'blessed'], 'lion'] }); eq(s.n.nap, s.charms[1].u); } for (let i = 1; i < 12; i++) eq(table(null, { seed: i, dem: ['movers'], charms: ['lion', ['kettle', 'blessed'], 'cat', 'cap'] }).n.out.length, 1); },
  light() { const s = Run.create(1); const r = Run.room(s); Run.addCharm(s, 'cat', 'light'); eq(Run.room(s), r); ok(Run.fitsShelf(s, 'light')); }
};
for (const id in POLISHED) test('polish: ' + D.POLISH[id].name, POLISHED[id]);
test('no polish is missing here', () => assert.deepStrictEqual(Object.keys(D.POLISH).filter(c => !POLISHED[c]), []));

const nothing = (d, ks) => { eq(V(table(ks, { dem: [d] })).total, 0); ok(V(table(ks)).total > 0); };
const LORD = {
  dots() { nothing('dots', RUN); nothing('dots', [3, 3]); ok(V(table(BAM, { dem: ['dots'] })).total); }, bamboo() { nothing('bamboo', BAM); }, chars() { nothing('chars', CHR); }, ash() { nothing('ash', [27, 27, 27, 31, 31]); },
  hush() { const s = table([3, 4, 9, 9, 22], { dem: ['hush'], offers: [5, 9] }); grab(s, 0); eq(Run.options(s, 1).length, 0, 'one grab a hand'); Run.pay(s); hand(s, [9, 9, 22]); throws(s, [28, 9]); grab(s, 1); }, dry() { eq(table(null, { dem: ['dry'] }).n.cups, table(null).n.cups - 3); },
  short() { const s = table(FULL, { dem: ['short'] }), ids = s.n.rack.map(t => t.id); ok(!Run.canThrow(s, ids.slice(0, 2))); ok(Run.canThrow(s, ids.slice(0, 1))); }, toll() { const s = table(FULL, { dem: ['toll'], cups: 6 }); s.coins = 1; Run.toss(s, [s.n.rack[0].id]); eq(s.coins, 0); eq(s.n.cups, 5); Run.toss(s, [s.n.rack[0].id]); eq(s.n.cups, 3); s.n.cups = 1; Run.toss(s, [s.n.rack[0].id]); eq(s.n.cups, 0); },
  full() { nothing('full', RUN); ok(V(table(FULL, { dem: ['full'] })).total > 0); }, nap() { const s = table(RUN, { dem: ['nap'], charms: ['lantern'] }); eq(s.n.nap, s.charms[0].u); eq(V(s).f, 2); },
  ruler() { const a = V(table(RUN)), b = V(table(RUN, { dem: ['ruler'] })); eq(b.p, Math.ceil(a.p / 2)); }, echo() { const s = table(FULL, { dem: ['echo'] }), f = V(s).f, v = Run.pay(s); hand(s, FULL); eq(V(s).f, f - v.pats.reduce((a, p) => a + R.patFan(p, {}), 0)); },
  soot() { const s = table([...RUN, 28], { dem: ['soot'] }); for (const f of ['jade', 'gold', 'lacquer', 'china']) { s.n.rack[0].fin = f; eq(V(s).total, V(table([...RUN, 28])).total); } s.n.rack[0].fin = 'glass'; s.n.rack[0].k = 9; eq(V(s).sets.length, 0); },
  creep() { const s = table(RUN, { dem: ['creep'], rent: 1000 }); Run.pay(s); eq(s.n.rent, 1000); Run.toss(s, [s.n.rack[0].id]); eq(s.n.rent, 1050); },
  frost() { const s = table(null, { dem: ['frost'] }), n = s.n; eq(n.hid.length, 7); const up = () => n.rack.find(t => !n.hid.includes(t.id)).id; for (const want of [5, 3, 1, 0]) { Run.toss(s, [up()]); eq(n.hid.length, want); } const q = table([3, 4, 22, 28], { dem: ['frost'] }); q.n.hid = [q.n.rack[0].id]; throws(q, [5]); eq(Run.options(q, 0).length, 0, 'a hidden tile cannot help a grab'); },
  movers() { const s = table(RUN, { dem: ['movers'], charms: ['lion', 'cat', 'cap', ['kettle', 'blessed']] }), gone = () => s.charms.filter(c => Run.down(s.n, c)).length; eq(gone(), 1); eq(Run.helping(s, V(s))[s.n.out[0]].why[0], 'gone'); Run.pay(s); eq(gone(), 2); Run.pay(s); eq(gone(), 3); ok(!Run.down(s.n, s.charms[3])); const q = table(FULL, { dem: ['movers'], charms: ['cat'] }); win(q); Run.toMarket(q); ok(Run.awake(q, 'cat'), 'back after the table'); }
};
for (const id in LORD) test('landlord: ' + D.LANDLORDS[id].name, LORD[id]);
test('no landlord is missing here', () => assert.deepStrictEqual(Object.keys(D.LANDLORDS).filter(c => !LORD[c]), []));

const seen = (id, o = {}) => { const l = []; for (let i = 1; i < 60; i++) { const s = table(FULL, { seed: i, before: q => { q.guests[1] = id; }, ...o }); Run.toss(s, [s.n.rack[i % 14].id]); l.push(s.n.offers[1]); } return l; };
test('guests throw what their card says', () => {
  for (const id in D.GUESTS) { const G = D.GUESTS[id], l = seen(id); if (G.pool) { ok(l.every(o => G.pool.includes(o.k)), id); ok(new Set(l.map(o => o.k)).size >= Math.min(3, G.pool.length), id); } else ok(new Set(l.map(o => o.k)).size > 15, id); eq(l[0].n, id === 'twins' ? 2 : 1); }
  const want = { pearl: k => k < 9, bo: k => k > 8 && k < 18, scribe: k => k > 17 && k < 27, sailor: k => k > 26 && k < 31, dancer: k => k > 30, student: k => k < 27 && k % 9 > 2 && k % 9 < 6, watchman: k => k < 27 && k % 9 % 8 === 0 }; for (const id in want) ok(D.GUESTS[id].pool.every(want[id]), id);
});
test('guests pay what their card says', () => {
  const g = id => { const s = table([3, 3, 22, 25], { before: q => { q.guests[1] = id; }, offers: [28, 3], cups: 2 }), was = [s.coins, s.n.cups]; grab(s, 1, id === 'twins' ? 'four' : 'three'); return [s.coins - was[0], s.n.cups - was[1], s.n.laid[0].tiles.length]; };
  assert.deepStrictEqual(g('broker'), [3, 0, 3]); assert.deepStrictEqual(g('cook'), [0, 1, 3]); assert.deepStrictEqual(g('regular'), [0, 0, 3]); assert.deepStrictEqual(g('twins'), [0, 0, 4]);
  const one = table([3, 22, 25], { before: q => { q.guests[1] = 'twins'; }, offers: [28, 3] }); grab(one, 1, 'three'); eq(one.n.laid[0].tiles.length, 3);
  let hit = 0; for (let i = 1; i <= 400; i++) { const s = table([3, 3, 9, 12, 15, 18, 21, 24, 27, 28, 29, 30, 31, 32], { seed: i, before: q => { q.guests[1] = 'grandma'; } }); s.n.pile.push(extra(s, 33)); Run.toss(s, [s.n.rack[13].id]); if (s.n.offers[1].k === 3) hit++; } ok(hit > 170 && hit < 250, 'about half the time: ' + hit);
});

const use = (id, ks, picks, ...r) => { const s = table(ks, { before: q => { q.sticks = [id]; } }), t = picks.map(i => s.n.rack[i]); ok(Run.useStick(s, 0, t.map(x => x.id), ...r), id); eq(s.sticks.length, 0); return { s, t }; };
const STICK = {
  pond: () => eq(use('pond', [9, 12, 22, 28], [0, 1, 2]).t.map(x => x.k).join(), '0,3,4'), grove: () => eq(use('grove', [0, 3, 22], [0, 1, 2]).t.map(x => x.k).join(), '9,12,13'), letter: () => eq(use('letter', [0, 12], [0, 1]).t.map(x => x.k).join(), '18,21'),
  wind: () => eq(use('wind', [0, 32], [0, 1]).t.map(x => x.k).join(), '27,27'), ladder() { eq(use('ladder', [0, 12, 22], [0, 1, 2]).t.map(x => x.k).join(), '1,13,23'); const s = table([8, 27], { before: q => { q.sticks = ['ladder']; } }); ok(!Run.useStick(s, 0, [s.n.rack[0].id])); },
  mirror() { const s = table([0, 12], { before: q => { q.sticks = ['mirror']; } }), [a, b] = s.n.rack; b.fin = 'jade'; ok(!Run.useStick(s, 0, [a.id])); ok(Run.useStick(s, 0, [a.id, b.id])); eq(a.k + a.fin, '12jade'); eq(b.k, 12); },
  clean() { const { s, t } = use('clean', FULL, [0, 1]); ok(t.every(x => !s.wall.includes(x) && !s.n.rack.includes(x))); eq(Run.held(s.n), 14); },
  jade: () => eq(use('jade', [0], [0]).t[0].fin, 'jade'), gold: () => eq(use('gold', [0], [0]).t[0].fin, 'gold'), door: () => eq(use('door', [0], [0]).t[0].fin, 'lacquer'), window: () => eq(use('window', [0], [0]).t[0].fin, 'glass'),
  purse() { for (const [c, want] of [[6, 12], [40, 55]]) { const s = table(RUN, { before: q => { q.sticks = ['purse']; } }); s.coins = c; Run.useStick(s, 0, []); eq(s.coins, want); } },
  friend() { const { s } = use('friend', RUN, []); eq(D.CHARMS[s.charms[0].id].tier, 1); }, pot() { const s = table(RUN, { cups: 1, before: q => { q.sticks = ['pot']; } }); Run.useStick(s, 0, []); eq(s.n.cups, 4); },
  nudge() { const { s } = use('nudge', RUN, [], 2, 5); eq(s.n.offers[2].k, 5); }, bowls() { const { s } = use('bowls', RUN, []); eq(Object.values(s.level).reduce((a, b) => a + b, 0), 2); }
};
for (const id in STICK) test('stick: ' + D.STICKS[id].name, STICK[id]);
test('no stick is missing here, and in the market each opens a tray or works at once', () => {
  assert.deepStrictEqual(Object.keys(D.STICKS).filter(c => !STICK[c]), []);
  for (const id in D.STICKS) { const s = market(table(FULL)); while (s.phase === 'open') Run.shut(s); s.sticks = [id]; const S = D.STICKS[id], did = Run.useStick(s, 0, []); eq(!!did, !S.play, id); if (S.n) { eq(s.phase, 'pick'); ok(s.pick.tiles.length >= 5); const l = s.pick.tiles.slice(0, S.n), was = JSON.stringify(s.wall); ok(Run.doPick(s, l), id); ok(JSON.stringify(s.wall) !== was, id); eq(s.phase, 'market'); } }
});

const craft = id => { const s = market(table(FULL)); while (s.phase === 'open') Run.shut(s); s.coins = 50; s.market.crafts = [{ id, sold: false, suit: 1 }]; const n = s.wall.length; ok(Run.buyCraft(s, 0), id); eq(s.coins, 50 - D.CRAFTS[id].cost); const l = s.pick.tiles.slice(0, D.CRAFTS[id].n), t = l.map(q => s.wall.find(x => x.id === q)), ks = t.map(x => x.k); ok(!Run.doPick(s, s.pick.tiles.slice(0, D.CRAFTS[id].n + 1))); ok(Run.doPick(s, l), id); return { s, t, ks, grew: s.wall.length - n }; };
test('the carver does what each card says', () => {
  for (const id in D.CRAFTS) { const C = D.CRAFTS[id], { s, t, ks, grew } = craft(id); eq(t.length, C.n);
    if (id === 'chisel') { eq(grew, -5); ok(t.every(x => !s.wall.includes(x))); } else if (id === 'mold') { eq(grew, 2); eq(s.wall.slice(-2).map(x => x.k).join(), [ks[0], ks[0]].join()); } else if (id === 'paint') ok(t.every((x, i) => x.k === 9 + ks[i] % 9)); else if (C.fin) ok(t.every(x => x.fin === C.fin)); else { ok(C.chop); ok(t.every(x => x.chop === C.chop)); } }
});

const deal = (id, o = {}, before) => { const s = market(table(FULL, o)); while (s.phase === 'open') Run.shut(s); if (before) before(s); s.phase = 'open'; s.open = { kind: 'midnight', items: [{ id, suit: 0 }], picks: 1, back: 'market', got: [] }; ok(Run.take(s, 0)); while (s.phase === 'open') Run.shut(s); return s; }, next = s => { if (s.phase === 'market') Run.leave(s); Run.enter(s); return s; };
const BARGAIN = {
  shelf() { const s = deal('shelf', { charms: ['cat', 'cap'] }); eq(s.charms.length, 2); ok(s.charms.every(c => D.CHARMS[c.id].tier === 3)); }, tooth() { const s = deal('tooth', {}, q => { q.sticks = ['pot', 'jade']; }); eq(s.sticks.length, 1); eq(Run.sleeve(s), 1); ok(Object.keys(D.PATTERNS).every(p => s.level[p] === 1)); },
  burn() { const s = deal('burn'); eq(Run.suits(s)[0], 24); const p = market(table(FULL)); ok(Math.abs(Run.rentFor(s, 3, 1) / Run.rentFor(p, 3, 1) - 1.25) < 0.03); },
  ghost() { const s = next(deal('ghost')); eq(Run.seats(s).filter(x => x === null).length, 1); hand(s, [3, 4, 22, 25]); throws(s, [5]); s.n.dealt = false; grab(s, 0); eq(V(s).laid[0].p, 2 * (10 + 15)); eq(V(s).f, 1 + 2); },
  moon() { const s = Run.create(5, { box: 'full' }); const was = Run.rentFor(s, 0, 2); s.redmoon = true; eq(Run.rentFor(s, 0, 2), was * 2); s.t = 2; Run.enter(s) || 0; ok(D.BARGAINS.moon); const q = Run.create(5, { box: 'full' }); q.redmoon = true; for (let t = 0; t < 3; t++) { Run.enter(q); hand(q, FULL); q.n.dem = {}; market(q); if (t < 2) { while (q.phase === 'open') Run.shut(q); Run.leave(q); } } eq(q.phase, 'open'); ok(q.open.items.every(c => D.CHARMS[c.id].tier === 3 && c.fin)); ok(!q.redmoon); },
  cup() { const s = next(deal('cup')), p = next(market(table(FULL))); eq(s.n.hands, p.n.hands + 1); eq(s.n.cups, p.n.cups - 2); }, debt() { const s = deal('debt', {}, q => { q.coins = 5; }); eq(s.coins, 35); eq(Run.savings(s), 0); },
  blank() { const s = deal('blank'); eq(s.wall.filter(t => t.k === R.WHITE).length, 12); }
};
for (const id in BARGAIN) test('bargain: ' + D.BARGAINS[id].name, BARGAIN[id]);
test('no bargain is missing here', () => assert.deepStrictEqual(Object.keys(D.BARGAINS).filter(c => !BARGAIN[c]), []));

test('house upgrades do what they say', () => {
  const at = (id, n) => { const s = Run.create(6, { box: 'full' }); if (n) s.house[id] = n; return s; }, cups = n => { const s = at('stove', n); Run.enter(s); return s.n.cups; }, shop = (id, n) => { const s = at(id, n); Run.enter(s); hand(s, FULL); s.coins = 30; return market(s); };
  eq(cups(1), cups(0) + 1); eq(cups(2), cups(0) + 3); eq(Run.sleeve(at('sleeve', 1)), 3); ok(shop('sleeve', 2).market.stick && !shop('sleeve', 1).market.stick); const tin = n => shop('haggle', n).market.tins.find(t => !t.gift).cost; eq(tin(1), tin(0) - 1); eq(tin(2), tin(0) - 2);
  eq(shop('counter', 1).market.charms.length, 4); let fin = 0; for (let i = 1; i < 60; i++) { const s = Run.create(i, { box: 'full' }); s.house.counter = 2; Run.enter(s); hand(s, FULL); market(s); fin += s.market.charms.filter(c => c.fin).length; } ok(fin > 60 && fin < 130, 'often finished: ' + fin);
  const rich = n => { const s = at('safe', n); s.coins = 99; return Run.savings(s); }; assert.deepStrictEqual([0, 1, 2].map(rich), [5, 7, 14]);
  const tray = n => { const s = shop('carver', n); s.market.crafts = [{ id: 'jade', sold: false }, { id: 'gold', sold: false }]; const c = s.coins; Run.buyCraft(s, 0); const l = [s.pick.tiles.length, c - s.coins]; Run.doPick(s, []); l.push(Run.craftCost(s, 1)); return l; }; assert.deepStrictEqual([0, 1, 2].map(tray), [[10, 4, 3], [13, 4, 3], [13, 0, 3]]);
  const l = at('lawyer', 2), b = l.boss[0]; ok(Run.swapBoss(l)); ok(l.boss[0] !== b); ok(!Run.swapBoss(l)); ok(!Run.swapBoss(at('lawyer', 1)));
  const s = at('shelf', 1); Run.addCharm(s, 'lion'); eq(Run.sellPrice(s, s.charms[0]), D.PRICE[1]); eq(Run.room(at('shelf', 2)), Run.room(at('shelf', 1)) + 1); assert.deepStrictEqual(Object.keys(D.HOUSE).sort(), ['carver', 'counter', 'haggle', 'lawyer', 'safe', 'shelf', 'sleeve', 'stove']);
});
test('favours do what they say', () => {
  const f = (id, g) => { const s = Run.create(6, { box: 'full' }); if (g) g(s); s.door.favour = id; const c = s.coins; ok(Run.closeEarly(s)); s.got = s.coins - c; return s; }, done = new Set(), F = (id, g) => { done.add(id); return f(id, g); }; const plain = Run.create(6, { box: 'full' }); Run.enter(plain);
  let s = F('baker'); Run.enter(s); eq(s.n.cups, plain.n.cups + 3); eq(F('fish').got, 8); s = F('tailor'); eq(s.sticks.length, 2); eq(F('potter').wall.filter(t => t.fin).length, 3); s = F('chef', q => { q.paid = { runs: 5, quiet: 2 }; }); eq(s.level.runs, 2);
  s = F('lender'); eq(s.got, 15); for (const want of [-5, -5, undefined]) { Run.enter(s); hand(s, FULL); s.n.dem = {}; win(s); eq(bill(s, /Moneylender/), want); Run.toMarket(s); while (s.phase === 'open') Run.shut(s); Run.leave(s); }
  s = F('postman'); eq(s.phase, 'open'); eq(s.open.items.length, 3); const pick = s.open.items[2]; Run.take(s, 2); eq(s.boss[0], pick); eq(s.phase, 'door');
  s = F('match'); Run.enter(s); hand(s, FULL); market(s); eq(Run.guestCost(s, 'grandma'), 0); s.market.guest = { id: 'grandma', sold: false }; ok(Run.buyGuest(s, 0)); ok(Run.guestCost(s, 'pearl') > 0); s = F('carpenter'); Run.enter(s); hand(s, FULL); market(s); eq(Run.upgradeCost(s), 5); s.coins = 20; ok(Run.buyUpgrade(s)); eq(Run.upgradeCost(s), 10);
  s = F('clock'); Run.enter(s); eq(s.n.hands, 3); hand(s, FULL); market(s); while (s.phase === 'open') Run.shut(s); Run.leave(s); ok(Run.boss(s)); Run.enter(s); eq(s.n.hands, 4); assert.deepStrictEqual(Object.keys(D.FAVOURS).filter(x => !done.has(x)), []);
});
test('house rules, cases and lanterns do what they say', () => {
  const c = o => Run.create(8, { box: 'full', ...o }), e = o => { const s = c(o); Run.enter(s); return s; }, rent = o => Run.rentFor(c(o), 3, 1), part = (a, b) => ok(Math.abs(a / rent() - b) < 0.03, a / rent() + ' is not ' + b);
  let s = e({ rule: 'silent' }); throws(s, [5]); hand(s, [3, 4, 22]); eq(Run.options(s, 0).length, 0); s = e({ rule: 'drought' }); eq(s.n.cups, 3 + D.CASES.full.cups); eq(Run.refill(s), 1); eq(s.n.hands, 6); part(rent({ rule: 'drought' }), 0.75);
  s = e({ rule: 'crowd' }); eq(Run.seats(s).length, 4); eq(Run.room(s), 3); s = e({ rule: 'window' }); hand(s, FULL); market(s); eq(s.market.charms.length, 0); s = e({ rule: 'storm', box: 'garden' }); eq(Run.suits(s)[3], 16); ok(Run.seats(s).every(g => Run.poolOf(s, g).every(k => k > 26 && k < 31)));
  s = e({ rule: 'rush' }); eq(s.n.hands, 1); part(rent({ rule: 'rush' }), 1 / 6); s = c({ rule: 'heir' }); eq(s.charms.length, 5); ok(s.charms.every(q => D.CHARMS[q.id].tier === 3 && !Run.canSell(s, q))); eq(Run.rentFor(s, 0, 0), 4 * Run.rentFor(c(), 0, 0)); s = c({ rule: 'paper' }); ok(s.wall.every(t => t.fin === 'paper')); eq(Run.savings({ ...s, coins: 50 }), 0);
  eq(Object.keys(D.HOUSERULES).length, 8); const n = b => { const q = c({ box: b }); Run.enter(q); return [q.wall.length, q.coins, q.n.cups, q.sticks.length, Run.suits(q).map(x => (x ? 1 : 0)).join('')]; };
  assert.deepStrictEqual(Object.keys(D.CASES).map(n), [[84, 4, 9, 0, '11001'], [88, 4, 9, 0, '01110'], [84, 4, 8, 2, '10101'], [108, 20, 11, 0, '11100'], [84, 4, 9, 0, '11101'], [136, 4, 15, 0, '11111']]);
  ok(rent({ lamp: 1 }) > rent()); eq(e({ lamp: 2 }).n.cups, e().n.cups - 1); const m = c({ lamp: 3 }); m.t = 0; Run.enter(m); hand(m, FULL); market(m); Run.leave(m); eq(m.door.dem.length, 1);
});

test('three times the rent brings a free box to the market, and less does not', () => {
  const total = V(table(FULL)).total; for (const [rent, want] of [[Math.floor(total / 3), 1], [Math.ceil(total / 2.9), 0]]) { const s = table(FULL, { rent }); s.t = 0; Run.pay(s); eq(!!s.n.gift, !!want); Run.toMarket(s); const l = s.market.tins.filter(t => t.gift); eq(l.length, want); eq(s.market.tins.length, 2 + want); if (want) { const c = s.coins; s.coins = 0; ok(Run.buyTin(s, 0)); eq(s.phase, 'open'); eq(s.coins, 0); ok(c >= 0); } }
});
test('the market weighs a charm against your last five hands', () => {
  const s = table(FULL, { charms: ['cat'] }); s.n.hands = 9; for (let i = 0; i < 7; i++) { hand(s, i % 2 ? RUN : THREE); Run.pay(s); } eq(s.memos.length, 5); const l = Run.withCharm(s, 'lantern'), f = Run.withCharm(s, 'lion'), k = Run.withCharm(s, 'chime'); eq(l.n, 5); eq(l.now - l.was, 2 * (16 * 2)); eq(f.now - f.was, 3 * (32 * 4)); eq(k.now, k.was); eq(Run.withCharm(s, 'cat'), null);
});

/* ---------- patterns with bent and wild tiles ---------- */
test('every pattern pays on a hand that fits its text', () => {
  const H = { quiet: FULL, simple: [1, 2, 3, 4, 5, 6, 12, 13, 14, 11, 11, 11, 15, 15], runs: FULL, twins: [1, 2, 3, 1, 2, 3, 12, 13, 14, 31, 31, 31, 8, 8], straight: [0, 1, 2, 3, 4, 5, 6, 7, 8, 11, 11, 11, 14, 14], mixed: [0, 0, 0, 5, 5, 5, 8, 8, 8, 32, 32, 32, 31, 31], echoes: [1, 2, 3, 10, 11, 12, 19, 20, 21, 31, 31, 31, 8, 8], pairs: [0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 33, 33],
    threes: [0, 0, 0, 5, 5, 5, 12, 12, 12, 16, 16, 16, 31, 31], dragons: [31, 31, 31, 32, 32, 32, 33, 33, 0, 1, 2, 12, 13, 14], pure: [0, 1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 4, 4], honors: [27, 27, 27, 28, 28, 28, 29, 29, 29, 31, 31, 31, 33, 33], orphans: [...R.ORPHANS, 33], green: [10, 11, 12, 10, 11, 12, 14, 14, 14, 16, 16, 16, 32, 32], gates: [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, 4], winds: [27, 27, 27, 28, 28, 28, 29, 29, 29, 30, 30, 30, 5, 5] };
  for (const p in H) has([], H[p], p); assert.deepStrictEqual(Object.keys({ ...D.PATTERNS, ...D.LEGENDS }).filter(p => !H[p]), ['plum', 'heaven']);   // both have tests of their own
  const s = table(FULL); s.n.dealt = true; ok(V(s).pats.includes('heaven')); has(['slate'], [27, 27, 27, 27, 27, 33, 28, 28, 28, 29, 29, 29, 5, 5], 'quiet'); ok(!V(table([27, 27, 27, 27, 27, 33, 28, 28, 28, 29, 29, 29, 5, 5], { charms: ['slate'] })).pats.includes('winds'), 'the same wind twice is not every wind');
});
test('wild and bent tiles fill gaps in Seven pairs and Thirteen Orphans, and “Ready!” knows it', () => {
  has(['slate'], [0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 7, 33], 'pairs'); has(['slate'], [...R.ORPHANS.filter(k => k !== 8), 33, 33], 'orphans'); has(['topsy'], [...R.ORPHANS.filter(k => k !== 8), 5, 31], 'orphans'); ok(!V(table([0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 31, 31, 7, 33])).full);
  const w = Run.waits(table([0, 0, 3, 3, 5, 5, 12, 12, 15, 15, 33, 7, 21, 28], { charms: ['slate'], cups: 3 })); ok(w && w.kinds.length >= 1);
});
