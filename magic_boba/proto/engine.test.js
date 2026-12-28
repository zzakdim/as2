// Run: node magic_boba/proto/engine.test.js
const assert = require('assert');
const B = require('./engine');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const lvl = (cups, extra = {}) => ({ cups, cap: 4, mode: 'sort', ...extra });
const move = (cups, m) => B.applyMove(B.initState(lvl(cups)), m).cups;

t('liquid pours onto same liquid', () => assert.deepStrictEqual(move(['TT', 'T'], [0, 1]), ['', 'TTT']));
t('liquid refused on different liquid', () => assert.ok(!B.legalMoves(B.initState(lvl(['T', 'M']))).some(([a, b]) => a === 0 && b === 1)));
t('pearls sink under liquid', () => assert.deepStrictEqual(move(['P', 'MM'], [0, 1]), ['', 'PMM']));
t('soda floats onto anything', () => assert.deepStrictEqual(move(['F', 'TM'], [0, 1]), ['', 'TMF']));
t('liquid slides under soda onto matching liquid', () => assert.deepStrictEqual(move(['M', 'TMF'], [0, 1]), ['', 'TMMF']));
t('liquid refused when the layer under the soda differs', () =>
  assert.ok(!B.legalMoves(B.initState(lvl(['T', 'MF']))).some(([a, b]) => a === 0 && b === 1)));
t('liquid onto soda-only cup goes to the bottom', () => assert.deepStrictEqual(move(['T', 'FF'], [0, 1]), ['', 'TFF']));
t('pearls sink below liquid and soda', () => assert.deepStrictEqual(move(['P', 'TF'], [0, 1]), ['', 'PTF']));
t('pour amount limited by space', () => assert.deepStrictEqual(move(['TTT', 'TT'], [0, 1]), ['T', 'TTTT']));
t('landIndex: liquid under soda', () => assert.strictEqual(B.landIndex('PTF', 'T'), 2));
t('small vial leftovers do not win', () => assert.ok(!B.isWon({ cups: ['TTTT', 'MM', 'MM'], caps: [4, 4, 2], cap: 4, mode: 'sort' })));
t('orders: a customer takes the matching jar and it leaves the shelf', () => {
  const s = B.initState({ cups: ['TTT', 'MT', ''], cap: 4, mode: 'orders', orders: ['TTTT', 'MMMM'], slots: 1 });
  const n = B.applyMove(s, [1, 0]); // pour the T onto TTT -> TTTT -> served
  assert.deepStrictEqual(n.cups, ['', 'M', ''], 'the served jar leaves an empty slot; nothing shifts');
  assert.strictEqual(n.caps[0], 0, 'the slot takes nothing');
  assert.ok(!B.legalMoves(n).some(([a, b]) => b === 0));
  assert.deepStrictEqual(n.open.map((o) => o.i), [1]);
});
t('orders: no pouring into customers any more', () => {
  const s = B.initState({ cups: ['TT', 'TT'], cap: 4, mode: 'orders', orders: ['TTTT'], slots: 1 });
  assert.ok(B.legalMoves(s).every(([, b]) => typeof b === 'number'));
});
t('orders: a newly arrived customer takes a ready jar at once', () => {
  const s = B.initState({ cups: ['TTT', 'T', 'MMMM'], cap: 4, mode: 'orders', orders: ['TTTT', 'MMMM'], slots: 1 });
  const n = B.applyMove(s, [1, 0]);
  assert.deepStrictEqual(n.cups, ['', '', '']);
  assert.ok(B.isWon(n));
});
t('orders: layered recipe must match exactly', () => {
  const s = B.initState({ cups: ['P', 'TTT', ''], cap: 4, mode: 'orders', orders: ['PTTT'], slots: 1 });
  const n = B.applyMove(s, [0, 1]); // pearls sink under the taro -> PTTT
  assert.ok(B.isWon(n));
});
t('orders: a layered drink can be built for a waiting customer (milk onto tea)', () => {
  const s = B.initState({ cups: ['KK', 'WW', ''], cap: 4, mode: 'orders', orders: ['KKWW'], slots: 1 });
  assert.ok(B.legalMoves(s).some(([a, b]) => a === 1 && b === 0), 'milk onto tea allowed: it starts the order');
  assert.ok(B.isWon(B.applyMove(s, [1, 0])));
});
t('orders: mixing that builds no order is still refused', () => {
  const s = B.initState({ cups: ['KK', 'TT', ''], cap: 4, mode: 'orders', orders: ['KKWW'], slots: 1 });
  assert.ok(!B.legalMoves(s).some(([a, b]) => a === 1 && b === 0));
});
t('odd jars: half and single jars must end empty', () => {
  assert.ok(!B.isWon({ cups: ['TTTT', 'MM', 'MM'], caps: [4, 2, 2], cap: 4, mode: 'sort' }));
  assert.ok(B.isWon({ cups: ['TTTT', 'MMMM', '', ''], caps: [4, 4, 2, 1], cap: 4, mode: 'sort' }));
});
t('long flavours: six layers fill the tall jar, or a cup plus a half jar; five need the single jar', () => {
  const S = (cups, caps) => ({ cups, caps, cap: 4, mode: 'sort' });
  assert.ok(B.isWon(S(['TTTTTT', 'MMMM', ''], [6, 4, 4])), 'six in the tall jar');
  assert.ok(!B.isWon(S(['MMMM', 'TTTT', 'TT'], [6, 4, 4])), 'not four in a cup and two loose');
  assert.ok(!B.isWon(S(['MMMM', 'TTTT', ''], [6, 4, 4])), 'four in the tall jar is not done any more');
  assert.ok(B.isWon(S(['TTTT', 'TT', 'MMMM'], [4, 2, 4])), 'cup + half jar');
  assert.ok(B.isWon(S(['TTTT', 'T', 'MMMM'], [4, 1, 4])), 'cup + single jar');
});
t('a cup only counts as done (and stays put) once its whole flavour is finished', () => {
  const s = B.initState({ cups: ['TTTT', 'TT', 'MMMM', ''], caps: [4, 4, 4, 6], cap: 4, mode: 'sort' });
  assert.deepStrictEqual(B.finished(s), [false, false, true, false]);
  assert.ok(B.legalMoves(s).some(([a, b]) => a === 0 && b === 3), 'four of six can still move to the tall jar');
  assert.strictEqual(B.progress(s), 1);
});
t('cracked cup: each pour in or out uses one; at 0 it is spent', () => {
  let s = B.initState({ cups: ['TT', 'T', '', ''], cap: 4, mode: 'sort', uses: [-1, -1, 2, -1] });
  s = B.applyMove(s, [0, 2]);                       // in: 2 -> 1
  assert.strictEqual(s.uses[2], 1);
  s = B.applyMove(s, [1, 2]);                       // in: 1 -> 0
  assert.strictEqual(s.uses[2], 0);
  assert.ok(!B.legalMoves(s).some(([a, b]) => a === 2 || b === 2), 'spent cup is out of play');
});
t('locked cup opens after enough cups are finished', () => {
  const s = B.initState({ cups: ['TTT', 'T', 'GM', ''], cap: 4, mode: 'sort', lock: [0, 0, 0, 1] });
  assert.ok(B.isLocked(s, 3));
  assert.ok(!B.legalMoves(s).some(([a, b]) => b === 3), 'locked: nothing goes in');
  const n = B.applyMove(s, [1, 0]);                 // finish TTTT
  assert.strictEqual(B.progress(n), 1);
  assert.ok(!B.isLocked(n, 3) && B.legalMoves(n).some(([a, b]) => a === 2 && b === 3));
});
t('locked cup opens after a customer is served', () => {
  let s = B.initState({ cups: ['TTT', 'T', 'MM', 'MM'], cap: 4, mode: 'orders', orders: ['TTTT', 'MMMM'], slots: 1, lock: [0, 0, 0, 1] });
  assert.ok(!B.legalMoves(s).some(([a, b]) => a === 3 || b === 3));
  s = B.applyMove(s, [1, 0]);                       // serve the taro
  assert.ok(B.legalMoves(s).some(([a, b]) => a === 3 && b === 2), 'unlocked after the first serve');
});
t('locks and uses are part of the solver key (cups with different limits are not the same)', () => {
  const a = B.initState({ cups: ['T', 'T'], cap: 4, mode: 'sort', uses: [1, -1] });
  const b = B.initState({ cups: ['T', 'T'], cap: 4, mode: 'sort', uses: [-1, -1] });
  assert.notStrictEqual(B.key(a), B.key(b));
});
t('fat jar (pairs): pours in and out move exactly 2', () => {
  const s = B.initState({ cups: ['TTT', 'M', ''], caps: [4, 4, 6], cap: 4, mode: 'sort', kind: ['', '', 'pairs'] });
  assert.ok(!B.legalMoves(s).some(([a, b]) => a === 1 && b === 2), 'a single layer cannot go in');
  const n = B.applyMove(s, [0, 2]);
  assert.deepStrictEqual(n.cups, ['T', 'M', 'TT'], 'exactly two moved');
  assert.strictEqual(B.pourAmount(n, 2, 0), 2);
});
t('fat jar (pairs): a lone layer on top is stuck until paired', () => {
  const s = B.initState({ cups: ['TT', 'M', 'TTM'], caps: [4, 4, 6], cap: 4, mode: 'sort', kind: ['', '', 'pairs'] });
  assert.ok(!B.legalMoves(s).some(([a]) => a === 2), 'top run of 1: nothing can leave');
});
t('fat jar (one-way): in yes, out never', () => {
  const s = B.initState({ cups: ['TT', 'M', 'GG'], caps: [4, 4, 6], cap: 4, mode: 'sort', kind: ['', '', 'oneway'] });
  assert.ok(B.legalMoves(s).some(([a, b]) => a === 0 && b === 2) === false, 'T onto G refused by the normal rule');
  const t2 = B.initState({ cups: ['GG', 'M', 'GG'], caps: [4, 4, 6], cap: 4, mode: 'sort', kind: ['', '', 'oneway'] });
  assert.ok(B.legalMoves(t2).some(([a, b]) => a === 0 && b === 2));
  assert.ok(!B.legalMoves(t2).some(([a]) => a === 2));
});
t('fast solver finds a solution on a big shelf the exact solver gives up on', () => {
  const lvl = { cups: ['TMGS', 'BRLK', 'MGSB', 'RLKT', 'GSBR', 'LKTM', 'SBRL', 'KTMG', '', ''], cap: 4, mode: 'sort' };
  const fast = B.solveAny(lvl, 300000);
  assert.ok(fast.solvable, 'fast solver proves it');
  let st = B.initState(lvl); for (const m of fast.path) st = B.applyMove(st, m);
  assert.ok(B.isWon(st), 'and its path really wins');
});
t('solver solves a soda level', () => {
  const r = B.solve(lvl(['TTFF', 'MTFF', 'MMT', 'M']));
  assert.ok(r.solvable);
});
t('endless: fair deliveries (everything an opened customer needs has arrived), no lost layers, deterministic', () => {
  const E = require('./endless.js');
  for (let seed = 1; seed <= 40; seed++) {
    const { level, run } = E.start(seed);
    let s = B.initState(level);
    assert.strictEqual(E.servedOf(s), 0, 'nothing is served before the first pour');
    let r = seed; const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let step = 0; step < 600; step++) {
      const moves = B.legalMoves(s);
      if (!moves.length) break;
      const before = E.servedOf(s);
      s = B.applyMove(s, moves[Math.floor(rnd() * moves.length)]);
      const served = E.servedOf(s) - before;
      if (served) {
        s = E.deliver(run, s).state;
        assert.ok(!s.caps.includes(0), 'every emptied spot gets a cup');
        for (let k = 0; k <= s.next; k++) assert.strictEqual((run.owed[k] || []).length, 0, `customer ${k}'s layers all delivered before they step up`);
        // layers on the shelf = everything delivered for customers not yet served (nothing lost or duplicated)
        const want = {}, have = {};
        for (let k = 0; k < run.orders.length; k++) {
          if (k < s.next && !s.open.some((o) => o.i === k)) continue; // already served (customers can be served in any order)
          const got = run.orders[k].split(''); for (const c of run.owed[k] || []) got.splice(got.indexOf(c), 1);
          for (const c of got) want[c] = (want[c] || 0) + 1;
        }
        for (const c of s.cups.join('')) have[c] = (have[c] || 0) + 1;
        assert.deepStrictEqual(have, want, 'seed ' + seed + ' step ' + step);
      }
    }
  }
  assert.deepStrictEqual(E.start(7).level.cups, E.start(7).level.cups, 'same seed, same run');
  assert.ok(E.stage(0).spare === 3 && E.stage(60).spare === 2 && E.stage(100).spare === 1, 'spare room shrinks');
  assert.ok(E.stage(0).horizon === 1 && E.stage(40).horizon === 8, 'deliveries reach further ahead');
});
const L = require('./levels.json');
t(`all ${L.length} shipped solutions replay to a win`, () => {
  for (const l of L) { let s = B.initState(l); for (const m of l.solution) s = B.applyMove(s, m); assert.ok(B.isWon(s), l.id); }
});
t('fat-jar experiments replay to a win', () => {
  const X = JSON.parse(require('fs').readFileSync(__dirname + '/experiments.json', 'utf8'));
  for (const l of X) { let s = B.initState(l); for (const m of l.solution) s = B.applyMove(s, m); assert.ok(B.isWon(s), l.id); }
});
t('a year of Daily Brews: every one replays to a win, varies, and is stable per date', () => {
  const D = require('./daily.js');
  const seen = new Set();
  for (let k = 0; k < 366; k++) {
    const date = D.today(new Date(2027, 0, 1 + k));
    const l = D.brew(L, date);
    let s = B.initState(l); for (const m of l.solution) s = B.applyMove(s, m); assert.ok(B.isWon(s), date);
    seen.add(l.baseId + l.cups.join());
    assert.deepStrictEqual(D.brew(L, date), l, 'same date, same brew');
  }
  assert.ok(seen.size > 300, 'days differ: ' + seen.size);
});
t('the Hint fallback (fast search) finds a way on every Daily Brew start, even where the exact search runs out', () => {
  const D = require('./daily.js');
  for (let k = 0; k < 60; k++) {
    const l = D.brew(L, D.today(new Date(2026, 11, 1 + k)));
    const r = B.solveAny(l, 300000, B.initState(l));
    assert.ok(r.solvable === true && r.path.length > 0, l.date);
  }
});
t('Winter Café: 12 brews a season, distinct winter colours, every proven solution still wins', () => {
  const W = require('./winter.js');
  assert.strictEqual(W.season('2026-11-30'), null);
  assert.strictEqual(W.season('2026-12-01'), '2026');
  assert.strictEqual(W.season('2027-01-18'), '2026');
  assert.strictEqual(W.season('2027-01-19'), null);
  assert.strictEqual(W.daysLeft('2027-01-18'), 1);
  assert.strictEqual(W.daysLeft('2026-12-17'), 33);
  for (const s of ['2026', '2027', '2028']) {
    const ls = W.levels(L, s);
    assert.strictEqual(ls.length, W.COUNT);
    assert.deepStrictEqual(W.levels(L, s), ls, 'same season, same brews');
    for (const l of ls) {
      const liquids = new Set([...l.cups.join(''), ...(l.orders || []).join('')].filter((c) => c !== 'P' && c !== 'F'));
      for (const c of liquids) assert.ok(W.WINTER.includes(c) && B.FLAVORS[c], `${l.id}: ${c} is a winter flavour`);
      let st = B.initState(l); for (const m of l.solution) st = B.applyMove(st, m); assert.ok(B.isWon(st), l.id);
    }
    for (let k = 1; k < ls.length; k++) assert.ok(+ls[k].baseId > +ls[k - 1].baseId, 'brews climb');
  }
});
t('Sweetheart Café: 1-21 Feb, never overlaps winter, 12 brews in its own six colours, every proven solution still wins', () => {
  const { hearts: H, BobaEvents: E } = require('./winter.js');
  assert.strictEqual(H.season('2027-01-31'), null);
  assert.strictEqual(H.season('2027-02-01'), '2027');
  assert.strictEqual(H.season('2027-02-21'), '2027');
  assert.strictEqual(H.season('2027-02-22'), null);
  assert.strictEqual(H.daysLeft('2027-02-14'), 8);
  assert.strictEqual(H.key('2027'), 'hearts-2027');
  for (let d = Date.UTC(2026, 0, 1); d < Date.UTC(2028, 0, 1); d += 864e5) {
    const day = new Date(d).toISOString().slice(0, 10), on = E.list.filter((e) => e.season(day));
    assert.ok(on.length <= 1, day + ': at most one event');
  }
  assert.strictEqual(E.current('2027-02-14'), H); assert.strictEqual(E.current('2026-12-25').id, 'winter'); assert.strictEqual(E.current('2027-03-01'), null);
  const all = new Set();
  for (const e of E.list) for (const c of e.CODES) { assert.ok(B.FLAVORS[c], c); assert.ok(!all.has(c), c + ' is in one event only'); all.add(c); }
  for (const s of ['2027', '2028']) {
    const ls = H.levels(L, s);
    assert.strictEqual(ls.length, H.COUNT);
    assert.ok(ls.every((l) => l.id.startsWith('hearts-' + s + '-') && l.event === 'hearts'));
    for (const l of ls) {
      const liquids = new Set([...l.cups.join(''), ...(l.orders || []).join('')].filter((c) => c !== 'P' && c !== 'F'));
      for (const c of liquids) assert.ok(H.CODES.includes(c), `${l.id}: ${c} is a sweetheart flavour`);
      let st = B.initState(l); for (const m of l.solution) st = B.applyMove(st, m); assert.ok(B.isWon(st), l.id);
    }
  }
});
t('every mechanic, once introduced, comes back within 8 levels, all the way to the end', () => {
  assert.deepStrictEqual(require('./concepts').coverage(L), []);
});
t('recipe book: 36 café recipes + 6 winter + 6 sweetheart, unique names, every Endless order and event brew is collectable', () => {
  const R = require('./recipes.js'), E = require('./endless.js'), W = require('./winter.js');
  assert.strictEqual(R.ALL.length, 48);
  assert.strictEqual(new Set(R.ALL.map((r) => r.name)).size, 48, 'names are unique');
  for (const r of R.ALL) assert.strictEqual(R.classify(R.drinkOf(r)), r, `${r.id}: its picture is itself`);
  assert.strictEqual(R.classify('PPPP'), null); assert.strictEqual(R.classify('FFFF'), null); assert.strictEqual(R.classify('TT'), null);
  assert.strictEqual(R.classify('TTTTTT').id, 'classic:T', 'a full tall jar is a plain drink');
  assert.strictEqual(R.classify('TTMF'), null, 'a mix is not in the book');
  // Endless serves every style of every café flavour; a long run's orders are all in the book.
  const seen = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const { level, run } = E.start(seed);
    let s = B.initState(level), r = seed; const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let step = 0; step < 400; step++) { const ms = B.legalMoves(s); if (!ms.length) break; s = B.applyMove(s, ms[Math.floor(rnd() * ms.length)]); E.deliver(run, s); }
    for (const o of run.orders) { const x = R.classify(o); assert.ok(x, 'endless order ' + o); seen.add(x.id); }
  }
  const ws = new Set();
  for (const l of W.levels(L, 2026)) {
    let st = B.initState(l); for (const m of l.solution) st = B.applyMove(st, m);
    const f = B.finished(st); st.cups.forEach((c, i) => f[i] && R.classify(c) && ws.add(R.classify(c).id));
  }
  assert.deepStrictEqual([...ws].sort(), R.WINTER.map((f) => 'classic:' + f).sort(), 'the winter brews fill the winter page');
  const hs = new Set();
  for (const l of W.hearts.levels(L, '2027')) {
    let st = B.initState(l); for (const m of l.solution) st = B.applyMove(st, m);
    const f = B.finished(st); st.cups.forEach((c, i) => f[i] && R.classify(c) && hs.add(R.classify(c).id));
  }
  assert.deepStrictEqual([...hs].sort(), R.HEARTS.map((f) => 'classic:' + f).sort(), 'the sweetheart brews fill the sweetheart page');
});
t('one-way jar: after the lesson, choosing what goes in the jar matters (only 1-2 flavours win in most levels)', () => {
  const ow = L.filter((l) => (l.kind || []).includes('oneway') && !l.tutorial);
  const tight = ow.filter((l) => l.stats.jarFlavoursThatWin <= 2);
  assert.ok(tight.length >= ow.length - 3, `${tight.length} of ${ow.length} jar levels are a real choice`);
  for (const l of tight) assert.ok(!l.cups.some((c, i) => !c && l.kind[i] !== 'oneway' && !(l.lock && l.lock[i]) && !(l.uses && l.uses[i] >= 0)), `${l.id}: the jar is the only free spare`);
});
t('hard badges: only measured levels past the lessons, ~1 in 5 Hard and a few Super Hard, harder in both player models', () => {
  const G = require('./badges.js'), byId = Object.fromEntries(L.map((l) => [l.id, l]));
  const ids = Object.keys(G).filter((k) => k !== 'BONUS');
  for (const id of ids) {
    const l = byId[id];
    assert.ok(l && !l.tutorial && +id >= 20 && ['hard', 'super'].includes(G[id]), `${id}: a badge only on a real non-lesson level from 20 on`);
  }
  const hard = ids.filter((id) => G[id] === 'hard').length, sup = ids.length - hard;
  assert.ok(hard >= 20 && hard <= 45 && sup >= 5 && sup <= 20, `${hard} Hard, ${sup} Super Hard`);
  // the badge is backed by a second, independent model too: random play dead-ends more often
  const avg = (ls) => ls.reduce((s, l) => s + l.stats.randomPlayStuckPct, 0) / ls.length;
  const late = L.filter((l) => +l.id >= 60 && !l.tutorial);
  const plain = late.filter((l) => !G[l.id]), hardL = late.filter((l) => G[l.id] === 'hard'), supL = late.filter((l) => G[l.id] === 'super');
  assert.ok(avg(plain) + 10 < avg(hardL) && avg(hardL) + 5 < avg(supL), `random dead-ends ${avg(plain) | 0}% / ${avg(hardL) | 0}% / ${avg(supL) | 0}%`);
  assert.ok(G.BONUS.super > G.BONUS.hard && G.BONUS.hard > 0);
});
console.log(`${n} tests passed`);
