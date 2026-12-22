// Table bots and the "confidence" assist.
// A bot plays to get its hand closer to winning (shanten + tile acceptance). The assist
// quietly helps one seat (the new player) toward a target win rate:
//   holdBack: chance a bot passes on winning with that player's discard, or skips a self-drawn win
//   feed:     chance a bot throws a tile that player needs, when it costs the bot little
//   luck:     chance that player's draw is swapped for a useful tile (engine, see MJ.draw)
//   skill:    how often a bot finds its best discard (1 = always)
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.MJBots = factory(root.MJ);
})(typeof self !== 'undefined' ? self : this, function (MJ) {
  'use strict';

  // Target win rate per step for a new player (4 seats, so an even table is about 0.25).
  const TARGETS = { 1: 0.55, 2: 0.5, 3: 0.45, 4: 0.38, 5: 0.33 };
  const WINDOW = 10;   // rounds of history the controller looks at
  const PRIOR = 3;     // pretend rounds at the target, so the first rounds don't swing wildly
  const GAIN = 3.0;    // how hard the assist reacts to being under/over target
  const BASE = 0.08;   // assist at exactly on-target
  const NEW_BOOST = 0.3, NEW_ROUNDS = 3; // extra assist for the first rounds at a table
  // Learning tables with small hands can end before the player has thrown a few tiles. Bots there hold
  // a win back until the helped player has thrown GRACE tiles (most of the time), so every round gets played.
  const GRACE = { 2: 3, 3: 4 };

  // history: array of 1 (that player won) / 0, newest last. Returns assist knobs.
  function assistFor(history, target) {
    const h = history.slice(-WINDOW);
    const wins = h.reduce((a, x) => a + x, 0);
    const recent = (wins + target * PRIOR) / (h.length + PRIOR);
    // a newcomer's first rounds at a table get extra help, fading out over NEW_ROUNDS rounds
    const fresh = Math.max(0, NEW_ROUNDS - history.length) / NEW_ROUNDS;
    const tilt = Math.max(0, Math.min(1, BASE + GAIN * (target - recent) + NEW_BOOST * fresh));
    return { tilt, recent, holdBack: tilt, feed: tilt * 0.6, luck: tilt * 0.5, skill: 1 - tilt * 0.45 };
  }

  function botRng(s, p, salt) {
    return { rng: (s.rng ^ Math.imul(p + 1, 0x9E3779B1) ^ Math.imul(s.moves + 1 + (salt || 0), 0x85EBCA6B)) | 0 };
  }
  const roll = (r) => MJ.rand(r);

  function unseen(s, p) {
    const u = new Array(MJ.KINDS).fill(0);
    for (const k of MJ.kindsFor(MJ.STEPS[s.step])) u[k] = 4;
    const see = (k) => { if (k < MJ.KINDS) u[k]--; };
    s.hands[p].forEach(see);
    s.discards.forEach((d) => d.forEach(see));
    s.melds.forEach((ms) => ms.forEach((m) => {
      const ks = m.type === 'chow' ? [m.k, m.k + 1, m.k + 2] : m.type === 'kong' ? [m.k, m.k, m.k, m.k] : [m.k, m.k, m.k];
      ks.forEach(see);
    }));
    return u.map((x) => Math.max(0, x));
  }

  function handShanten(s, p, c) {
    const cfg = MJ.STEPS[s.step];
    return MJ.shanten(c, MJ.setsNeeded(s, p), cfg.runs, false);
  }

  // Tiles that would bring seat q closer to winning (or win outright), as a Set of kinds.
  function wanted(s, q) {
    const c = MJ.counts(s.hands[q]);
    const base = handShanten(s, q, c);
    const out = new Set();
    for (const k of MJ.kindsFor(MJ.STEPS[s.step])) {
      c[k]++;
      if (handShanten(s, q, c) < base) out.add(k);
      c[k]--;
    }
    return out;
  }

  // Rank every discard: lower shanten first, then more useful tiles left to draw, then dump honors/edges.
  let RANK_SHAPE = true;
  function rankDiscards(s, p) {
    const c = MJ.counts(s.hands[p]);
    const u = unseen(s, p);
    const kinds = MJ.kindsFor(MJ.STEPS[s.step]);
    const opts = [];
    for (const k of new Set(s.hands[p])) {
      c[k]--;
      const sh = handShanten(s, p, c);
      opts.push({ k, sh, uke: 0 });
      c[k]++;
    }
    const minSh = Math.min(...opts.map((o) => o.sh));
    for (const o of opts) {
      if (o.sh > minSh) continue;
      c[o.k]--;
      for (const t of kinds) {
        if (!u[t]) continue;
        c[t]++;
        if (handShanten(s, p, c) < o.sh) o.uke += u[t];
        c[t]--;
      }
      c[o.k]++;
    }
    // Tie-break between equally good throws: keep the tile with more ways to grow. A tile is worth
    // more when copies of it are still out there (to pair or triple) and, when runs count, when
    // its neighbours are too. Tiles already in a pair or touching another tile in hand count extra.
    const cfg = MJ.STEPS[s.step];
    const shape = (k) => {
      c[k]--;
      let v = u[k] * (1 + c[k]);
      if (cfg.runs && !MJ.isHonor(k) && k < 27) {
        const pos = k % 9;
        for (const d of [-2, -1, 1, 2]) {
          if (pos + d < 0 || pos + d > 8) continue;
          const n = k + d;
          v += (Math.abs(d) === 1 ? 1 : 0.6) * (u[n] + 2 * c[n]);
        }
      }
      c[k]++;
      return v;
    };
    for (const o of opts) o.shape = RANK_SHAPE ? shape(o.k) : 0;
    const isolated = (k) => (MJ.isHonor(k) ? 2 : MJ.isTerminal(k) ? 1 : 0);
    opts.sort((a, b) => a.sh - b.sh || b.uke - a.uke || a.shape - b.shape || isolated(b.k) - isolated(a.k) || b.k - a.k);
    return opts;
  }

  function chooseDiscard(s, p, assist) {
    const r = botRng(s, p, 1);
    const ranked = rankDiscards(s, p);
    let pick = ranked[0];
    if (assist && assist.seat !== p && assist.seat != null) {
      if (roll(r) < assist.feed) {
        const want = wanted(s, assist.seat);
        const gift = ranked.find((o) => want.has(o.k) && o.sh <= ranked[0].sh + 1);
        if (gift) return gift.k;
      }
      if (roll(r) > assist.skill && ranked.length > 1) pick = ranked[1 + Math.floor(roll(r) * Math.min(2, ranked.length - 1))];
    }
    return pick.k;
  }

  // Shanten after taking a claim and making the best discard.
  function shantenAfterClaim(s, p, a) {
    const k = s.last.k;
    const c = MJ.counts(s.hands[p]);
    let meldDelta = 1;
    if (a.type === 'pong') c[k] -= 2;
    else if (a.type === 'kong') { c[k] -= 3; }
    else { const need = [a.k, a.k + 1, a.k + 2]; need.splice(need.indexOf(k), 1); need.forEach((x) => c[x]--); }
    const n = MJ.setsNeeded(s, p) - meldDelta;
    const cfg = MJ.STEPS[s.step];
    if (a.type === 'kong') return MJ.shanten(c, n, cfg.runs, false); // replacement draw comes next
    let best = 99;
    for (let t = 0; t < MJ.KINDS; t++) {
      if (!c[t]) continue;
      c[t]--;
      best = Math.min(best, MJ.shanten(c, n, cfg.runs, false));
      c[t]++;
    }
    return best;
  }

  // Decide what bot p does right now (or null if it has nothing to do).
  function decide(s, p, assist) {
    const acts = MJ.legalActions(s, p);
    if (!acts.length) return null;
    const r = botRng(s, p, 2);
    const helping = assist && assist.seat != null && assist.seat !== p;
    const early = helping && s.discards[assist.seat].length < (GRACE[s.step] || 0) && roll(botRng(s, p, 7)) < 0.85;
    if (s.phase === 'turn') {
      if (acts.some((a) => a.type === 'win')) {
        if (!early && !(helping && roll(r) < assist.holdBack * 0.5)) return { type: 'win' };
      }
      const now = handShanten(s, p, MJ.counts(s.hands[p]));
      for (const a of acts.filter((x) => x.type === 'kong')) {
        const c = MJ.counts(s.hands[p]);
        const concealed = c[a.k] === 4;
        c[a.k] -= concealed ? 4 : 1;
        const n = MJ.setsNeeded(s, p) - (concealed ? 1 : 0);
        if (MJ.shanten(c, n, MJ.STEPS[s.step].runs, false) <= now) return a;
      }
      return { type: 'discard', k: chooseDiscard(s, p, assist) };
    }
    // claim
    if (acts.some((a) => a.type === 'win')) {
      if (early || (helping && s.last.from === assist.seat && roll(r) < assist.holdBack)) return { type: 'pass' };
      return { type: 'win' };
    }
    const now = handShanten(s, p, MJ.counts(s.hands[p]));
    let best = null, bestSh = now;
    for (const a of acts) {
      if (a.type === 'pass' || a.type === 'win') continue;
      const sh = shantenAfterClaim(s, p, a);
      if (sh < bestSh || (a.type === 'kong' && sh <= bestSh)) { best = a; bestSh = sh; }
    }
    return best || { type: 'pass' };
  }

  return { TARGETS, WINDOW, assistFor, decide, rankDiscards, wanted, chooseDiscard, shantenAfterClaim, handShanten, shantenAfterClaim, handShanten, _shape: (b) => { RANK_SHAPE = b; } };
});
