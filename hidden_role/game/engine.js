// One game at a table. Pure and deterministic: same seed and actions, same game.
// Clients and bots only ever see view(S, seat).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./rules.js'));
  else root.HR = factory(root.HRRules);
})(typeof self !== 'undefined' ? self : this, function (R) {
  'use strict';
  function rand(S) { // mulberry32
    S.rng = (S.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffle(S, a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const seats = (S) => Array.from({ length: S.n }, (_, i) => i);
  const active = (S) => seats(S).filter((p) => !S.out[p]);
  const count = (S, l) => S.history.filter((h) => h.letter === l).length;

  function newGame({ n, rules, seed }) {
    const S = {
      n, rules: R.resolve(R.clean(rules).rules, n), rng: seed | 0, round: 1, phase: 'roles',
      roles: null, deck: [], burnt: [], keeper: null, lastKeeper: null, chair: -1, out: Array(n).fill(false), arrested: Array(n).fill(false),
      timesKeeper: Array(n).fill(0), ready: [], points: {}, votes: {}, proposal: null, failed: 0,
      letters: [], holders: [], witness: null, history: [], claims: [], arrests: [], accused: null, calledBy: [], ruledOut: [], warrants: 0, result: null,
    };
    S.warrants = S.rules.warrants;
    S.roles = shuffle(S, ['leader', ...Array(S.rules.friends).fill('friend'), ...Array(n - 1 - S.rules.friends).fill('loyal')]);
    S.deck = shuffle(S, freshDeck(S));
    S.chair = Math.floor(rand(S) * n);
    return S;
  }
  function freshDeck(S) {
    const size = 20, e = Math.round(size * S.rules.eagles / 100);
    return [...Array(e).fill('eagle'), ...Array(size - e).fill('crown')];
  }
  function deal(S) {
    // short deck: shuffle the burned letters back in, and top up from a fresh deck if that isn't enough
    if (S.deck.length < S.rules.dealt) { S.deck = shuffle(S, S.deck.concat(S.burnt)); S.burnt = []; }
    if (S.deck.length < S.rules.dealt) S.deck = shuffle(S, S.deck.concat(freshDeck(S)));
    return S.deck.splice(0, S.rules.dealt);
  }

  function eligible(S) { // who may be Keeper this round
    let e = active(S).filter((p) => !S.arrested[p]);
    if (!S.rules.repeat && e.length > 2) e = e.filter((p) => p !== S.lastKeeper);
    return e.length ? e : active(S);
  }
  function startRound(S) {
    S.points = {}; S.votes = {}; S.proposal = null; S.ready = []; S.letters = []; S.holders = []; S.witness = null; S.calledBy = []; S.accused = null; S.keeper = null;
    if (S.rules.choose === 'propose') nextChair(S);
    S.phase = S.rules.choose === 'propose' ? 'propose' : 'point';
  }
  function nextChair(S) { do S.chair = (S.chair + 1) % S.n; while (S.out[S.chair]); }

  function setKeeper(S, p) {
    S.keeper = p; S.timesKeeper[p]++; S.failed = 0;
    S.letters = deal(S); S.burnNow = []; S.seen = { [p]: S.letters.slice() };
    S.holders = [p]; S.phase = 'letters';
  }
  function settlePoints(S) {
    const tally = seats(S).map(() => 0);
    for (const p of Object.keys(S.points)) tally[S.points[p]]++;
    const best = Math.max(...eligible(S).map((p) => tally[p]));
    // a tie goes to whoever has been Keeper least, then to the next seat round the table
    const from = S.lastKeeper == null ? S.chair : S.lastKeeper;
    const tied = eligible(S).filter((p) => tally[p] === best)
      .sort((a, b) => S.timesKeeper[a] - S.timesKeeper[b] || ((a - from - 1 + 2 * S.n) % S.n) - ((b - from - 1 + 2 * S.n) % S.n));
    S.lastPoints = { ...S.points };
    setKeeper(S, tied[0]);
  }
  function settleProposal(S) {
    const yes = Object.values(S.votes).filter(Boolean).length;
    S.lastVotes = { ...S.votes };
    if (yes * 2 > active(S).length) return setKeeper(S, S.proposal);
    S.votes = {}; S.proposal = null; S.failed++;
    // nobody can agree: the next chair's pick stands without a vote
    nextChair(S); S.phase = 'propose';
  }

  function seal(S, letter) {
    const r = S.rules;
    S.history.push({ round: S.round, keeper: S.keeper, holders: S.holders.slice(), letter, seen: S.seen, burnt: S.burnNow.slice(), points: S.rules.choose === 'point' ? S.lastPoints : null, votes: S.rules.choose === 'propose' ? S.lastVotes || {} : null });
    S.burnt.push(...S.burnNow);
    S.lastKeeper = S.keeper;
    const h = S.history[S.history.length - 1];
    if (r.witness !== 'off') {
      const pool = active(S).filter((p) => !S.holders.includes(p));
      S.witness = pool.length ? pool[Math.floor(rand(S) * pool.length)] : null;
      h.witness = S.witness;
    }
    if (letter === 'eagle' && r.hint && r.unmaskAt) {
      const pool = seats(S).filter((p) => S.roles[p] === 'loyal' && !S.ruledOut.includes(p));
      if (pool.length) S.ruledOut.push(pool[Math.floor(rand(S) * pool.length)]);
    }
    if (r.eaglesToWin && count(S, 'eagle') >= r.eaglesToWin) return finish(S, 'secret', 'eagles');
    if (r.crownsToWin && count(S, 'crown') >= r.crownsToWin) return finish(S, 'loyal', 'crowns');
    S.ready = []; S.phase = 'talk';
  }
  function endTalk(S) {
    if (S.rules.rounds && S.round >= S.rules.rounds) return finish(S, 'loyal', 'rounds');
    S.round++; startRound(S);
  }
  function finish(S, winner, why, extra) { S.phase = 'over'; S.result = { winner, why, ...(extra || {}) }; }
  function canUnmask(S, p) {
    return S.roles[p] === 'leader' && S.rules.unmaskAt > 0 && ['point', 'propose', 'approve', 'talk'].includes(S.phase) && count(S, 'eagle') >= S.rules.unmaskAt;
  }

  // Who the table is waiting for.
  function waiting(S) {
    const a = active(S);
    switch (S.phase) {
      case 'roles': case 'talk': return a.filter((p) => !S.ready.includes(p));
      case 'point': return a.filter((p) => !(p in S.points));
      case 'propose': return [S.chair];
      case 'approve': case 'arrest': return a.filter((p) => !(p in S.votes));
      case 'letters': return [S.holders[S.holders.length - 1]];
      default: return [];
    }
  }

  const LETTER = (x) => x === 'eagle' || x === 'crown';
  // A seat acts. Returns an error code, or null when it worked.
  function act(S, p, a) {
    if (!a || S.phase === 'over' || S.out[p] || !(p >= 0 && p < S.n)) return 'not now';
    const isSeat = (q) => Number.isInteger(q) && q >= 0 && q < S.n && !S.out[q];
    switch (a.type) {
      case 'ready':
        if (S.phase !== 'roles' && S.phase !== 'talk') return 'not now';
        if (!S.ready.includes(p)) S.ready.push(p);
        if (!waiting(S).length) { if (S.phase === 'roles') startRound(S); else endTalk(S); }
        return null;
      case 'unready':
        if (S.phase !== 'talk') return 'not now';
        S.ready = S.ready.filter((q) => q !== p);
        return null;
      case 'point':
        if (S.phase !== 'point') return 'not now';
        if (!isSeat(a.to) || a.to === p || !eligible(S).includes(a.to)) return 'pick someone else';
        if (p in S.points) return 'already pointed';
        S.points[p] = a.to;
        if (!waiting(S).length) settlePoints(S);
        return null;
      case 'propose':
        if (S.phase !== 'propose' || p !== S.chair) return 'not now';
        if (!isSeat(a.to) || !eligible(S).includes(a.to)) return 'pick someone else';
        S.proposal = a.to; S.votes = {};
        if (S.failed >= 2) { S.lastVotes = {}; setKeeper(S, a.to); } else S.phase = 'approve';
        return null;
      case 'vote':
        if (S.phase !== 'approve' && S.phase !== 'arrest') return 'not now';
        if (p in S.votes || typeof a.yes !== 'boolean') return 'already voted';
        S.votes[p] = a.yes;
        if (!waiting(S).length) { if (S.phase === 'approve') settleProposal(S); else settleArrest(S); }
        return null;
      case 'burn': {
        if (S.phase !== 'letters' || waiting(S)[0] !== p) return 'not now';
        if (!Number.isInteger(a.i) || a.i < 0 || a.i >= S.letters.length) return 'pick a letter';
        const last = S.holders.length >= S.rules.hands;
        if (!last && (!isSeat(a.to) || S.holders.includes(a.to))) return 'pick who gets the rest';
        S.burnNow.push(...S.letters.splice(a.i, 1));
        if (!last) { S.holders.push(a.to); S.seen[a.to] = S.letters.slice(); }
        else if (S.letters.length === 1) seal(S, S.letters[0]);
        return null;
      }
      case 'claim': {
        if (S.phase !== 'talk' || !S.rules.claims) return 'not now';
        const holder = S.holders.includes(p);
        if (holder ? a.kind !== 'keeper' : a.kind !== 'witness') return 'not yours to claim';
        if (a.kind === 'witness' && S.rules.witness === 'off') return 'no witness here';
        if (!Array.isArray(a.letters) || !a.letters.every(LETTER) || a.letters.length !== (holder ? S.seen[p].length : S.burnNow.length)) return 'pick letters';
        S.claims = S.claims.filter((c) => !(c.round === S.round && c.by === p));
        S.claims.push({ round: S.round, by: p, kind: a.kind, letters: a.letters.slice().sort() });
        return null;
      }
      case 'accuse':
        if (S.phase !== 'talk' || S.warrants < 1) return 'not now';
        if (S.calledBy.includes(p)) return 'one call each round';
        if (!isSeat(a.to) || a.to === p || S.arrested[a.to]) return 'pick someone else';
        S.calledBy.push(p); S.accused = { by: p, to: a.to }; S.votes = { [p]: true }; S.phase = 'arrest';
        return null;
      case 'unmask': {
        if (!canUnmask(S, p)) return 'not now';
        const names = [...new Set(Array.isArray(a.names) ? a.names : [])];
        if (names.length !== S.rules.friends || !names.every((q) => Number.isInteger(q) && q >= 0 && q < S.n && q !== p)) return 'name all of them';
        const ok = names.every((q) => S.roles[q] === 'friend');
        finish(S, ok ? 'secret' : 'loyal', ok ? 'named' : 'misnamed', { by: p, names });
        return null;
      }
      default: return 'unknown';
    }
  }
  function settleArrest(S) {
    const { by, to } = S.accused;
    const yes = Object.values(S.votes).filter(Boolean).length;
    const passed = yes * 2 > active(S).length;
    S.arrests.push({ round: S.round, by, to, votes: { ...S.votes }, passed });
    S.accused = null; S.votes = {}; S.ready = []; S.phase = 'talk';
    if (!passed) return;
    S.warrants--; S.arrested[to] = true;
    if (S.roles[to] === 'leader') return finish(S, 'loyal', 'arrest', { by, caught: to });
    if (S.rules.arrestOut) {
      S.out[to] = true;
      if (active(S).length < 3) finish(S, 'secret', 'empty');
    }
  }
  // The clock ran out: whoever hasn't acted gets a plain default.
  function timeout(S) {
    for (const p of waiting(S)) {
      if (S.phase === 'over') return;
      if (!waiting(S).includes(p)) continue;
      const pick = (list) => list[Math.floor(rand(S) * list.length)];
      if (S.phase === 'roles' || S.phase === 'talk') act(S, p, { type: 'ready' });
      else if (S.phase === 'point') act(S, p, { type: 'point', to: pick(eligible(S).filter((q) => q !== p)) });
      else if (S.phase === 'propose') act(S, p, { type: 'propose', to: pick(eligible(S)) });
      else if (S.phase === 'approve' || S.phase === 'arrest') act(S, p, { type: 'vote', yes: false });
      else if (S.phase === 'letters') act(S, p, { type: 'burn', i: 0, to: pick(active(S).filter((q) => !S.holders.includes(q))) });
    }
  }

  // Everything one seat may know, and nothing else.
  function view(S, me) {
    const over = S.phase === 'over', role = S.roles[me], r = S.rules;
    const known = {};
    if (over) seats(S).forEach((p) => (known[p] = S.roles[p]));
    else {
      known[me] = role;
      if (role === 'friend') seats(S).forEach((p) => { if (S.roles[p] === 'leader' || (r.friendsKnow && S.roles[p] === 'friend')) known[p] = S.roles[p]; });
      if (role === 'leader') {
        if (r.leaderKnows) seats(S).forEach((p) => { if (S.roles[p] === 'friend') known[p] = 'friend'; });
        S.ruledOut.forEach((p) => (known[p] = 'loyal'));
      }
    }
    const holdingNow = S.phase === 'letters' && waiting(S)[0] === me;
    const history = S.history.map((h) => {
      const o = { round: h.round, keeper: h.keeper, holders: h.holders, letter: h.letter, points: h.points, votes: h.votes };
      if (r.witness === 'named') o.witness = h.witness;
      if (over || h.witness === me) { o.burnt = h.burnt; o.witness = h.witness; }
      if (over) o.seen = h.seen;
      else if (h.holders.includes(me)) o.seen = { [me]: h.seen[me] };
      return o;
    });
    const secretVotes = S.phase === 'approve' || S.phase === 'arrest';
    return {
      you: me, n: S.n, rules: r, round: S.round, phase: S.phase, role, known, history,
      eagles: count(S, 'eagle'), crowns: count(S, 'crown'), warrants: S.warrants,
      chair: r.choose === 'propose' ? S.chair : null, keeper: S.keeper, proposal: S.proposal, holders: S.holders,
      eligible: S.phase === 'point' || S.phase === 'propose' ? eligible(S) : [],
      letters: holdingNow ? S.letters.slice() : null, mustPass: holdingNow && S.holders.length < r.hands,
      myPoint: me in S.points ? S.points[me] : null, voted: secretVotes ? Object.keys(S.votes).map(Number) : [], myVote: me in S.votes ? S.votes[me] : null,
      lastVotes: S.lastVotes || null, failed: S.failed,
      claims: S.claims, arrests: S.arrests, accused: S.accused, canAccuse: S.phase === 'talk' && S.warrants > 0 && !S.calledBy.includes(me) && !S.out[me],
      canUnmask: canUnmask(S, me), arrested: S.arrested, out: S.out, ready: S.ready, waiting: waiting(S), result: S.result,
    };
  }
  return { newGame, act, view, waiting, timeout, rand };
});
