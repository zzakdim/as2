// Mahjong rules engine: five steps from "Triples" up to Hong Kong rules.
// Pure and deterministic (seeded RNG in the state). Runs in the browser (window.MJ),
// in Node (require) and in the Cloudflare table server (bundled).
//
// Tiles are kinds 0..41:
//   0-8 dots 1-9, 9-17 bamboo 1-9, 18-26 characters 1-9,
//   27-30 winds E S W N, 31-33 dragons red green white, 34-41 flowers (4 flowers, 4 seasons).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MJ = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SUIT_BASE = { d: 0, b: 9, c: 18 };
  const WIND0 = 27, DRAGON0 = 31, FLOWER0 = 34, KINDS = 34;
  const isFlower = (k) => k >= FLOWER0;
  const isHonor = (k) => k >= WIND0 && k < FLOWER0;
  const suitOf = (k) => (k < 9 ? 'd' : k < 18 ? 'b' : k < 27 ? 'c' : k < 31 ? 'w' : k < 34 ? 'r' : 'f');
  const rankOf = (k) => (k < 27 ? (k % 9) + 1 : k < 31 ? k - 26 : k < 34 ? k - 30 : k - 33);
  const isTerminal = (k) => k < 27 && (k % 9 === 0 || k % 9 === 8);
  const WIND_NAMES = ['East', 'South', 'West', 'North'];
  const DRAGON_NAMES = ['Red', 'Green', 'White'];
  const SUIT_NAMES = { d: 'Dots', b: 'Bamboo', c: 'Characters' };
  function tileName(k) {
    const s = suitOf(k);
    if (s === 'w') return WIND_NAMES[k - WIND0] + ' Wind';
    if (s === 'r') return DRAGON_NAMES[k - DRAGON0] + ' Dragon';
    if (s === 'f') return (k < 38 ? 'Flower ' : 'Season ') + (((k - FLOWER0) % 4) + 1);
    return rankOf(k) + ' ' + SUIT_NAMES[s];
  }

  // ---- the ladder ----
  // sets: how many sets (plus one pair) make a winning hand.
  // runs: runs (3-4-5 of one suit) count as sets.  pong/chow/kong: can you take a discard for it.
  // ron: can you win on someone's discard.  scoring: Hong Kong fan, with minFan to win.
  const STEPS = [
    null,
    { id: 1, name: 'Triples', blurb: 'Make three of a kind and a pair. Draw one tile, throw one tile.',
      suits: ['d', 'b'], honors: false, flowers: false, sets: 1, runs: false, pong: false, chow: false, kong: false, ron: false, scoring: false },
    { id: 2, name: 'Runs', blurb: 'Now three in a row counts too, like 3-4-5 of one suit. Two sets and a pair win.',
      suits: ['d', 'b'], honors: false, flowers: false, sets: 2, runs: true, pong: false, chow: false, kong: false, ron: false, scoring: false },
    { id: 3, name: 'Grab it', blurb: 'Someone threw the tile you need? Grab it! Pong takes a third of a kind, and you can win on any discard.',
      suits: ['d', 'b'], honors: false, flowers: false, sets: 3, runs: true, pong: true, chow: false, kong: false, ron: true, scoring: false },
    { id: 4, name: 'Full hand', blurb: 'The full 14-tile hand: four sets and a pair. Winds and dragons join, chow takes a run from the player before you, and kong makes four of a kind.',
      suits: ['d', 'b', 'c'], honors: true, flowers: false, sets: 4, runs: true, pong: true, chow: true, kong: true, ron: true, scoring: false },
    { id: 5, name: 'Hong Kong', blurb: 'Real Hong Kong rules: flowers, winds, and fan points. Your hand needs at least ' + 1 + ' fan to win.',
      suits: ['d', 'b', 'c'], honors: true, flowers: true, sets: 4, runs: true, pong: true, chow: true, kong: true, ron: true, scoring: true, minFan: 1 },
  ];

  function kindsFor(cfg) {
    const ks = [];
    for (const s of cfg.suits) for (let r = 0; r < 9; r++) ks.push(SUIT_BASE[s] + r);
    if (cfg.honors) for (let k = WIND0; k < FLOWER0; k++) ks.push(k);
    return ks;
  }

  // ---- seeded RNG (mulberry32), state kept as a number so the game state stays plain JSON ----
  function rand(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // ---- hand maths ----
  function counts(tiles) {
    const c = new Array(KINDS).fill(0);
    for (const k of tiles) if (k < KINDS) c[k]++;
    return c;
  }
  const canRun = (i) => i < 27 && i % 9 <= 6;

  // All ways to split exactly-counted tiles into n sets + 1 pair.
  function decompositions(c, n, runs) {
    const out = [];
    const sets = [];
    function rec(i, left) {
      while (i < KINDS && c[i] === 0) i++;
      if (i === KINDS) { if (left === 0) out.push(sets.slice()); return; }
      if (left === 0) return;
      if (c[i] >= 3) { c[i] -= 3; sets.push({ type: 'pung', k: i }); rec(i, left - 1); sets.pop(); c[i] += 3; }
      if (runs && canRun(i) && c[i + 1] > 0 && c[i + 2] > 0) {
        c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ type: 'chow', k: i });
        rec(i, left - 1);
        sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
      }
    }
    for (let p = 0; p < KINDS; p++) {
      if (c[p] < 2) continue;
      c[p] -= 2;
      const before = out.length;
      rec(0, n);
      for (let j = before; j < out.length; j++) out[j] = { pair: p, sets: out[j] };
      c[p] += 2;
    }
    return out;
  }
  const THIRTEEN = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  function isThirteenOrphans(c) {
    let pair = false;
    for (let k = 0; k < KINDS; k++) {
      const want = THIRTEEN.includes(k);
      if (!want && c[k]) return false;
      if (want && !c[k]) return false;
      if (c[k] === 2) { if (pair) return false; pair = true; }
      if (c[k] > 2) return false;
    }
    return pair;
  }

  // Shanten: how many tiles away from ready-to-win (-1 = complete). n = sets still needed.
  function shanten(c, n, runs, special) {
    let best = 2 * n;
    function rec(i, s, t) {
      while (i < KINDS && c[i] === 0) i++;
      if (i === KINDS) {
        const v = 2 * n - 2 * s - Math.min(t, n - s);
        if (v < best) best = v;
        return;
      }
      if (c[i] >= 3 && s < n) { c[i] -= 3; rec(i, s + 1, t); c[i] += 3; }
      if (runs && canRun(i) && c[i + 1] && c[i + 2] && s < n) { c[i]--; c[i + 1]--; c[i + 2]--; rec(i, s + 1, t); c[i]++; c[i + 1]++; c[i + 2]++; }
      if (s + t < n) {
        if (c[i] >= 2) { c[i] -= 2; rec(i, s, t + 1); c[i] += 2; }
        if (runs && i < 27 && i % 9 <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; rec(i, s, t + 1); c[i]++; c[i + 1]++; }
        if (runs && canRun(i) && c[i + 2]) { c[i]--; c[i + 2]--; rec(i, s, t + 1); c[i]++; c[i + 2]++; }
      }
      const keep = c[i]; c[i] = 0; rec(i + 1, s, t); c[i] = keep;
    }
    rec(0, 0, 0);
    for (let p = 0; p < KINDS; p++) {
      if (c[p] < 2) continue;
      c[p] -= 2;
      const save = best; best = 2 * n;
      rec(0, 0, 0);
      const withPair = best - 1;
      best = Math.min(save, withPair);
      c[p] += 2;
    }
    if (special) {
      let have = 0, pair = 0;
      for (const k of THIRTEEN) { if (c[k]) have++; if (c[k] >= 2) pair = 1; }
      best = Math.min(best, 13 - have - pair);
    }
    return best;
  }

  // ---- state ----
  function newRound(stepId, seed, opts = {}) {
    const cfg = STEPS[stepId];
    const s = {
      step: stepId, rng: seed | 0, dealer: opts.dealer || 0, roundWind: opts.roundWind || 0,
      wall: [], hands: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []], discards: [[], [], [], []],
      turn: 0, phase: 'turn', drawn: null, last: null, claims: null, afterKong: false,
      result: null, moves: 0,
    };
    for (const k of kindsFor(cfg)) for (let i = 0; i < 4; i++) s.wall.push(k);
    if (cfg.flowers) for (let k = FLOWER0; k < FLOWER0 + 8; k++) s.wall.push(k);
    for (let i = s.wall.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [s.wall[i], s.wall[j]] = [s.wall[j], s.wall[i]]; }
    const handSize = 3 * cfg.sets + 1;
    for (let r = 0; r < handSize; r++) for (let q = 0; q < 4; q++) {
      const p = (s.dealer + q) % 4;
      takeTile(s, p, false, true);
    }
    for (const h of s.hands) h.sort((a, b) => a - b);
    s.turn = s.dealer;
    draw(s, s.dealer, false);
    return s;
  }
  const cfgOf = (s) => STEPS[s.step];
  const seatWind = (s, p) => (p - s.dealer + 4) % 4; // 0 = East

  // Take one tile from the wall into p's hand; flowers are set aside and replaced.
  function takeTile(s, p, fromBack, dealing) {
    for (;;) {
      if (!s.wall.length) return null;
      const k = fromBack ? s.wall.shift() : s.wall.pop();
      if (isFlower(k)) { s.flowers[p].push(k); fromBack = true; continue; }
      s.hands[p].push(k);
      if (!dealing) s.hands[p].sort((a, b) => a - b);
      return k;
    }
  }
  function draw(s, p, fromBack) {
    if (s.assist && s.assist.seat === p && !fromBack && s.wall.length > 1 && rand(s) < s.assist.luck) luckyDraw(s, p);
    const k = takeTile(s, p, fromBack, false);
    if (k === null) { endRound(s, null); return; }
    s.turn = p; s.phase = 'turn'; s.drawn = k;
  }

  // Assist: swap the next wall tile for one that brings p closer to winning, if any is in the wall.
  function luckyDraw(s, p) {
    const cfg = cfgOf(s);
    const c = counts(s.hands[p]);
    const n = setsNeeded(s, p);
    const base = shanten(c, n, cfg.runs, false);
    const top = s.wall.length - 1;
    if (s.wall[top] < KINDS) { c[s.wall[top]]++; const ok = shanten(c, n, cfg.runs, false) < base; c[s.wall[top]]--; if (ok) return; }
    for (let i = top - 1; i >= 0; i--) {
      const k = s.wall[i];
      if (k >= KINDS) continue;
      c[k]++;
      const ok = shanten(c, n, cfg.runs, false) < base;
      c[k]--;
      if (ok) { s.wall[i] = s.wall[top]; s.wall[top] = k; return; }
    }
  }

  // ---- winning and scoring ----
  function handCounts(s, p, extra) {
    const c = counts(s.hands[p]);
    if (extra != null) c[extra]++;
    return c;
  }
  function setsNeeded(s, p) { return cfgOf(s).sets - s.melds[p].length; }

  // Best way to read p's hand as a win (null if it isn't one). ctx: { selfDraw, tile, afterKong, lastTile }
  function evaluateWin(s, p, extra, ctx) {
    const cfg = cfgOf(s);
    const c = handCounts(s, p, extra);
    const n = setsNeeded(s, p);
    let best = null;
    if (cfg.scoring && s.melds[p].length === 0 && isThirteenOrphans(c)) {
      best = { fan: 13, items: [['Thirteen Orphans', 13]], limit: true };
    }
    for (const d of decompositions(c, n, cfg.runs)) {
      const sets = d.sets.map((x) => ({ ...x, open: false })).concat(s.melds[p]);
      const sc = cfg.scoring ? scoreHand(s, p, d.pair, sets, ctx) : { fan: 0, items: [] };
      if (!best || sc.fan > best.fan) best = sc;
    }
    if (!best) return null;
    if (cfg.scoring && best.fan < (cfg.minFan || 0)) return { ...best, tooCheap: true };
    return best;
  }

  function scoreHand(s, p, pair, sets, ctx) {
    const items = [];
    const add = (name, f) => items.push([name, f]);
    const all = sets.map((x) => x.k).concat([pair]);
    const suits = new Set(all.filter((k) => k < 27).map(suitOf));
    const honors = all.some(isHonor);
    const pungs = sets.filter((x) => x.type !== 'chow');
    const concealed = sets.every((x) => !x.open);
    const seat = seatWind(s, p);
    const dragonPungs = pungs.filter((x) => x.k >= DRAGON0 && x.k < FLOWER0).length;
    const dragonPair = pair >= DRAGON0 && pair < FLOWER0;

    const windPungs = pungs.filter((x) => x.k >= WIND0 && x.k < DRAGON0).length;
    const windPair = pair >= WIND0 && pair < DRAGON0;
    if (windPungs === 4) add('Big Four Winds', 13);
    else if (windPungs === 3 && windPair) add('Small Four Winds', 6);
    if (pungs.length === sets.length && all.every(isTerminal)) add('All Terminals', 10);
    if (!suits.size) add('All Honors', 10);
    else if (suits.size === 1 && !honors) add('Pure One Suit', 7);
    else if (suits.size === 1) add('Mixed One Suit', 3);
    if (dragonPungs === 3) add('Big Three Dragons', 8);
    else if (dragonPungs === 2 && dragonPair) add('Small Three Dragons', 5);
    else for (const x of pungs) if (x.k >= DRAGON0 && x.k < FLOWER0) add(DRAGON_NAMES[x.k - DRAGON0] + ' Dragon set', 1);
    if (pungs.length === sets.length) add('All Sets of a Kind', 3);
    else if (pungs.length === 0 && !isHonor(pair)) add('All Runs', 1);
    for (const x of pungs) {
      if (x.k === WIND0 + seat) add('Your Seat Wind', 1);
      if (x.k === WIND0 + s.roundWind) add('Round Wind', 1);
    }
    if (ctx.selfDraw) add('Self-drawn', 1);
    if (concealed && !ctx.selfDraw) add('Concealed Hand', 1);
    if (ctx.afterKong) add('Win on Kong Tile', 1);
    if (ctx.lastTile) add('Last Tile', 1);
    const fl = s.flowers[p];
    if (cfgOf(s).flowers) {
      if (!fl.length) add('No Flowers', 1);
      for (const k of fl) if ((k - FLOWER0) % 4 === seat) add('Your Flower', 1);
      if ([0, 1, 2, 3].every((i) => fl.includes(FLOWER0 + i)) || [4, 5, 6, 7].every((i) => fl.includes(FLOWER0 + i))) add('Full Flower Set', 2);
    }
    let fan = items.reduce((a, x) => a + x[1], 0);
    if (fan > 13) fan = 13;
    return { fan, items };
  }
  // Fan -> points, Hong Kong style doubling, capped.
  const POINTS = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384];
  const pointsFor = (fan) => POINTS[Math.min(fan, 13)];

  // ---- legal actions ----
  // Turn actions (phase 'turn', your turn): { type:'discard', k } { type:'win' } { type:'kong', k }
  // Claim actions (phase 'claim', not the discarder): { type:'pass' } { type:'win' } { type:'pong' } { type:'kong' } { type:'chow', k } (k = lowest tile of the run)
  function legalActions(s, p) {
    const cfg = cfgOf(s);
    const acts = [];
    if (s.phase === 'turn' && s.turn === p) {
      const hand = s.hands[p];
      if (hand.length % 3 === 2) {
        const w = evaluateWin(s, p, null, { selfDraw: true, afterKong: s.afterKong, lastTile: !s.wall.length });
        if (w && !w.tooCheap && s.drawn !== null) acts.push({ type: 'win' });
        if (cfg.kong && s.wall.length) {
          const c = counts(hand);
          for (let k = 0; k < KINDS; k++) if (c[k] === 4) acts.push({ type: 'kong', k });
          for (const m of s.melds[p]) if (m.type === 'pung' && c[m.k]) acts.push({ type: 'kong', k: m.k });
        }
      }
      for (const k of new Set(hand)) acts.push({ type: 'discard', k });
      return acts;
    }
    if (s.phase === 'claim' && p !== s.last.from && !(p in s.claims)) {
      const k = s.last.k;
      const c = counts(s.hands[p]);
      if (cfg.ron) {
        const w = evaluateWin(s, p, k, { selfDraw: false, lastTile: !s.wall.length });
        if (w && !w.tooCheap) acts.push({ type: 'win' });
      }
      if (s.wall.length) {
        if (cfg.pong && c[k] >= 2) acts.push({ type: 'pong' });
        if (cfg.kong && c[k] >= 3) acts.push({ type: 'kong' });
        if (cfg.chow && p === (s.last.from + 1) % 4 && k < 27) {
          const r = k % 9;
          for (const lo of [k - 2, k - 1, k]) {
            if (lo < k - r || lo + 2 > k - r + 8) continue;
            if ([lo, lo + 1, lo + 2].every((x) => x === k || c[x] > 0)) acts.push({ type: 'chow', k: lo });
          }
        }
      }
      if (acts.length) acts.push({ type: 'pass' });
      return acts;
    }
    return acts;
  }
  const sameAct = (a, b) => a.type === b.type && (a.k === undefined || a.k === b.k);
  const isLegal = (s, p, a) => legalActions(s, p).some((x) => sameAct(x, a));

  function removeTiles(hand, ks) {
    for (const k of ks) { const i = hand.indexOf(k); if (i < 0) throw new Error('tile not in hand'); hand.splice(i, 1); }
  }

  // Apply an action. Returns an event (for animation and logs). Throws on an illegal action.
  function act(s, p, a) {
    if (!isLegal(s, p, a)) throw new Error('illegal action ' + JSON.stringify(a) + ' by ' + p + ' in ' + s.phase);
    s.moves++;
    if (s.phase === 'turn') {
      if (a.type === 'win') {
        const w = evaluateWin(s, p, null, { selfDraw: true, afterKong: s.afterKong, lastTile: !s.wall.length });
        endRound(s, { winner: p, from: null, tile: s.drawn, win: w });
        return { type: 'win', p, selfDraw: true };
      }
      if (a.type === 'kong') {
        const m = s.melds[p].find((x) => x.type === 'pung' && x.k === a.k);
        if (m) { removeTiles(s.hands[p], [a.k]); m.type = 'kong'; }
        else { removeTiles(s.hands[p], [a.k, a.k, a.k, a.k]); s.melds[p].push({ type: 'kong', k: a.k, open: false }); }
        draw(s, p, true);
        s.afterKong = true;
        return { type: 'kong', p, k: a.k };
      }
      // discard
      removeTiles(s.hands[p], [a.k]);
      s.discards[p].push(a.k);
      s.last = { k: a.k, from: p };
      s.drawn = null; s.afterKong = false;
      s.phase = 'claim'; s.claims = {};
      for (let q = 0; q < 4; q++) if (q !== p && !legalActions(s, q).length) s.claims[q] = { type: 'pass' };
      const ev = { type: 'discard', p, k: a.k };
      maybeResolve(s, ev);
      return ev;
    }
    // claim phase: record and resolve once everyone has answered
    s.claims[p] = a;
    const ev = { type: 'claim', p, a };
    maybeResolve(s, ev);
    return ev;
  }

  function maybeResolve(s, ev) {
    if (s.phase !== 'claim') return;
    for (let q = 0; q < 4; q++) if (q !== s.last.from && !(q in s.claims)) return;
    const { k, from } = s.last;
    const order = [1, 2, 3].map((i) => (from + i) % 4);
    const win = order.find((q) => s.claims[q].type === 'win');
    if (win !== undefined) {
      const w = evaluateWin(s, win, k, { selfDraw: false, lastTile: !s.wall.length });
      s.discards[from].pop();
      s.hands[win].push(k); s.hands[win].sort((a, b) => a - b);
      endRound(s, { winner: win, from, tile: k, win: w });
      ev.resolved = { type: 'win', p: win };
      return;
    }
    const big = order.find((q) => s.claims[q].type === 'pong' || s.claims[q].type === 'kong');
    const chow = order.find((q) => s.claims[q].type === 'chow');
    const taker = big !== undefined ? big : chow;
    const claim = taker !== undefined ? s.claims[taker] : null;
    s.claims = null;
    if (taker === undefined) { draw(s, (from + 1) % 4, false); ev.resolved = { type: 'next', p: s.turn }; return; }
    s.discards[from].pop();
    const hand = s.hands[taker];
    if (claim.type === 'chow') {
      const need = [claim.k, claim.k + 1, claim.k + 2];
      need.splice(need.indexOf(k), 1);
      removeTiles(hand, need);
      s.melds[taker].push({ type: 'chow', k: claim.k, open: true, took: k, from });
    } else if (claim.type === 'pong') {
      removeTiles(hand, [k, k]);
      s.melds[taker].push({ type: 'pung', k, open: true, from });
    } else {
      removeTiles(hand, [k, k, k]);
      s.melds[taker].push({ type: 'kong', k, open: true, from });
    }
    ev.resolved = { type: claim.type, p: taker, k: claim.k !== undefined ? claim.k : k };
    s.turn = taker; s.phase = 'turn'; s.drawn = null; s.last = null;
    if (claim.type === 'kong') { draw(s, taker, true); s.afterKong = true; }
  }

  function endRound(s, res) {
    s.phase = 'over';
    s.claims = null;
    if (!res) { s.result = { winner: null }; return; }
    const cfg = cfgOf(s);
    const points = cfg.scoring ? pointsFor(res.win.fan) : 1;
    const pay = [0, 0, 0, 0];
    if (res.from === null) { for (let q = 0; q < 4; q++) if (q !== res.winner) { pay[q] -= points; pay[res.winner] += points; } }
    else { pay[res.from] -= 2 * points; pay[res.winner] += 2 * points; }
    s.result = { winner: res.winner, from: res.from, tile: res.tile, selfDraw: res.from === null, fan: res.win.fan, items: res.win.items, points, pay };
  }

  return {
    STEPS, KINDS, FLOWER0, WIND0, DRAGON0, WIND_NAMES,
    isFlower, isHonor, suitOf, rankOf, isTerminal, tileName, kindsFor,
    counts, decompositions, shanten, isThirteenOrphans,
    newRound, legalActions, isLegal, act, evaluateWin, setsNeeded, seatWind, pointsFor, rand,
  };
});
