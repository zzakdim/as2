// Bots play from view() alone, like a person at the table: they never see hidden state.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HRBots = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NAMES = ['Odette', 'Bastien', 'Margot', 'Lucien', 'Colette', 'Gaspard', 'Ninon', 'Thierry', 'Apolline', 'Marcel', 'Sylvie', 'Anton'];
  const has = (a, l) => a.filter((x) => x === l).length;

  // How suspicious each player looks: log-odds of being on the secret side, from public record + what I saw.
  function suspicion(v) {
    const s = Array(v.n).fill(0), me = v.you;
    const pE = v.rules.eagles / 100, d = v.rules.dealt;
    const forced = Math.max(0.05, Math.pow(pE, d)); // a loyal Keeper with no crown to seal
    for (const h of v.history) {
      const k = h.keeper, share = 1 / h.holders.length;
      const claims = v.claims.filter((c) => c.round === h.round);
      const keeperSays = claims.find((c) => c.kind === 'keeper' && c.by === k);
      const witnesses = claims.filter((c) => c.kind === 'witness');
      const mineToJudge = h.witness === me && h.burnt;
      const iHeld = h.holders.includes(me);
      if (mineToJudge) {
        // I saw what was burned, so I know whether there was a choice
        const choice = has(h.burnt, 'crown') > 0;
        if (h.letter === 'eagle') h.holders.forEach((p) => (s[p] += choice ? 4 * share : 0));
        else h.holders.forEach((p) => (s[p] -= has(h.burnt, 'eagle') ? 1.6 : 0.1));
        witnesses.forEach((c) => { if (c.by !== me) s[c.by] += 3.5; }); // only I was the witness
      } else {
        if (h.letter === 'eagle') h.holders.forEach((p) => (s[p] += Math.log((forced + (1 - forced) * 0.75) / forced) * 0.75 * share));
        else h.holders.forEach((p) => (s[p] -= 0.75 * share));
        for (const c of witnesses) {
          const sawCrown = has(c.letters, 'crown') > 0;
          if (iHeld && v.history.length) {
            // I know what I burned if I was the only holder
            const mine = h.seen && h.seen[me];
            if (mine && h.holders.length === 1) {
              const burnt = mine.slice(); burnt.splice(burnt.indexOf(h.letter), 1);
              if (has(burnt, 'crown') !== has(c.letters, 'crown')) s[c.by] += 3;
              else s[c.by] -= 0.8;
            }
          } else if (h.letter === 'eagle' && sawCrown) { s[k] += 1.7 * share; s[c.by] += 0.5; }
          else if (h.letter === 'eagle') { s[k] -= 0.9; s[c.by] += 0.25; }
          else s[c.by] -= 0.2;
        }
        if (witnesses.length > 1) witnesses.forEach((c) => (s[c.by] += 0.6));
      }
      if (h.letter === 'eagle' && v.rules.claims && !iHeld && !keeperSays && h.round < v.round) s[k] += 0.3; // never explained it
    }
    // someone who keeps voting to shield a player I distrust looks worse
    for (const a of v.arrests) if (a.passed && v.arrested[a.to]) for (const p of Object.keys(a.votes)) if (!a.votes[p]) s[p] += 0.1;
    for (const p of Object.keys(v.known)) s[p] = v.known[p] === 'loyal' ? -20 : 20;
    s[me] = -20;
    return s;
  }
  // Chance that a set of players is exactly the leader's friends, given how each one looks.
  function bestNames(v) {
    const s = suspicion(v), f = v.rules.friends;
    const pool = [...Array(v.n).keys()].filter((p) => p !== v.you && v.known[p] !== 'loyal');
    const sets = [];
    (function go(i, cur) {
      if (cur.length === f) { sets.push(cur); return; }
      for (let j = i; j < pool.length; j++) go(j + 1, cur.concat(pool[j]));
    })(0, []);
    if (!sets.length) return null;
    const w = sets.map((x) => Math.exp(x.reduce((t, p) => t + Math.max(-4, Math.min(4, s[p])), 0)));
    const sum = w.reduce((a, b) => a + b, 0);
    const i = w.indexOf(Math.max(...w));
    return { names: sets[i], p: w[i] / sum };
  }

  // rnd: () => [0,1). Returns the action this bot takes now, or null when it has nothing to do.
  function decide(v, rnd) {
    const me = v.you, secret = v.role !== 'loyal';
    const others = [...Array(v.n).keys()].filter((p) => p !== me && !v.out[p]);
    const friendly = (p) => v.known[p] === 'leader' || v.known[p] === 'friend';
    const sus = suspicion(v);
    const last = v.rules.rounds > 0 && v.round >= v.rules.rounds;

    if (v.canUnmask) {
      const g = bestNames(v);
      const heat = v.arrests.some((a) => a.to === me && Object.values(a.votes).filter(Boolean).length * 2 > v.n - 2);
      const need = last && v.phase === 'talk' ? 0 : heat ? 0.5 : 0.72;
      // on the last round wait until most people have finished talking
      if (g && g.p >= need && (v.phase !== 'talk' || !last || v.ready.length >= v.n / 2 || g.p > 0.85)) return { type: 'unmask', names: g.names };
    }
    if (!v.waiting.includes(me)) return null;
    // an honest-looking pick: least suspicious, with some noise so bots don't move as one
    const trusted = (list) => list.slice().sort((a, b) => sus[a] + noise[a] - (sus[b] + noise[b]))[0];
    const noise = Array.from({ length: v.n }, () => rnd() * 1.4);

    switch (v.phase) {
      case 'roles': return { type: 'ready' };
      case 'point': case 'propose': {
        const el = v.eligible.filter((p) => v.phase === 'propose' || p !== me);
        const pals = el.filter((p) => p !== me && friendly(p));
        if (v.role === 'friend' && pals.length && rnd() < 0.6) return { type: v.phase, to: pals[Math.floor(rnd() * pals.length)] };
        return { type: v.phase, to: trusted(el.filter((p) => p !== me).length ? el.filter((p) => p !== me) : el) };
      }
      case 'approve': {
        if (v.role === 'friend' && friendly(v.proposal)) return { type: 'vote', yes: true };
        return { type: 'vote', yes: v.proposal === me || sus[v.proposal] + rnd() - 0.5 < 0.8 };
      }
      case 'letters': {
        const c = v.letters.indexOf('crown'), e = v.letters.indexOf('eagle');
        const push = v.role === 'friend' ? rnd() < 0.8 : v.role === 'leader' ? rnd() < 0.5 : false;
        const i = push ? (c >= 0 ? c : e) : (e >= 0 ? e : c);
        const next = others.filter((p) => !v.holders.includes(p));
        return { type: 'burn', i, to: v.mustPass ? trusted(next) : undefined };
      }
      case 'arrest': {
        const t = v.accused.to;
        if (t === me) return { type: 'vote', yes: false };
        if (secret) {
          if (v.known[t] === 'leader') return { type: 'vote', yes: false };
          return { type: 'vote', yes: rnd() < 0.55 }; // a wasted warrant helps us
        }
        return { type: 'vote', yes: sus[t] + rnd() * 0.8 > bar(v) };
      }
      case 'talk': {
        const h = v.history[v.history.length - 1];
        const said = v.claims.some((c) => c.round === v.round && c.by === me);
        if (v.rules.claims && !said) {
          if (h.holders.includes(me)) {
            const saw = h.seen[me].slice();
            if (secret && h.letter === 'eagle') return { type: 'claim', kind: 'keeper', letters: saw.map(() => 'eagle') };
            return { type: 'claim', kind: 'keeper', letters: saw };
          }
          if (h.witness === me && h.burnt) {
            if (!secret && rnd() < 0.9) return { type: 'claim', kind: 'witness', letters: h.burnt.slice() };
            if (secret && h.letter === 'eagle' && (v.role === 'friend' ? friendly(h.keeper) : rnd() < 0.3)) return { type: 'claim', kind: 'witness', letters: h.burnt.map(() => 'eagle') };
          } else if (v.role === 'friend' && v.rules.witness === 'secret' && h.letter === 'eagle' && rnd() < 0.2) {
            // bluff: cover a friend, or frame someone who had no choice
            return { type: 'claim', kind: 'witness', letters: Array(v.rules.dealt - 1).fill(friendly(h.keeper) ? 'eagle' : 'crown') };
          }
        }
        if (v.canAccuse && !v.ready.includes(me)) {
          const cand = others.filter((p) => !v.arrested[p]);
          const top = cand.sort((a, b) => sus[b] - sus[a])[0];
          if (!secret && top != null && sus[top] > bar(v) + 0.2 && rnd() < 0.5) return { type: 'accuse', to: top };
          if (v.role === 'friend' && rnd() < 0.04) {
            const patsy = cand.filter((p) => !friendly(p)).sort((a, b) => sus[b] - sus[a])[0];
            if (patsy != null && sus[patsy] > 0.8) return { type: 'accuse', to: patsy };
          }
        }
        return { type: 'ready' };
      }
      default: return null;
    }
  }
  // How sure a loyal bot must be to spend a warrant: hardly at all once time is running out.
  function bar(v) {
    const left = v.rules.rounds ? v.rules.rounds - v.round : 3;
    const danger = v.rules.unmaskAt ? v.eagles - v.rules.unmaskAt : v.eagles - v.rules.eaglesToWin + 2;
    return left <= v.warrants ? 0 : danger >= 0 ? 0.9 : 1.9;
  }
  return { decide, suspicion, bestNames, NAMES };
});
