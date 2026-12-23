// A table: four seats, humans and bots, one round after another.
// The same class runs in the page (solo play: a local "server") and in the Cloudflare
// Durable Object (online). Clients only ever see view(seat) and send act(seat, action).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./bots.js'));
  else root.MJRoom = factory(root.MJ, root.MJBots);
})(typeof self !== 'undefined' ? self : this, function (MJ, B) {
  'use strict';

  // Player names that look like the handles people really use: mostly lowercase handles,
  // some with numbers or a dot, a few plain names, a few playful ones.
  const FIRST = ['jess', 'mike', 'priya', 'sam', 'lucia', 'ken', 'ava', 'omar', 'rosa', 'theo', 'hana', 'diego', 'nora', 'wes', 'june', 'ari',
    'bea', 'kofi', 'marco', 'ines', 'felix', 'tara', 'yusuf', 'gwen', 'ravi', 'elle', 'hugo', 'kai', 'mina', 'zoe', 'dana', 'chris',
    'lily', 'ben', 'grace', 'tony', 'meg', 'leo', 'nina', 'alex', 'jules', 'kim', 'drew', 'sofia', 'matt', 'ivy', 'amy', 'raj',
    'carla', 'pat', 'lou', 'vivian', 'steph', 'derek', 'kat', 'joy', 'nate', 'sue', 'brenda', 'gabe', 'tess', 'linh', 'wei', 'mai'];
  const LAST = 'abcdefghjklmnoprstwy';
  const WORDS = ['tilequeen', 'mahjmomma', 'luckyeast', 'bamboobri', 'dragonchaser', 'sundaytiles', 'pongpal', 'coffeeandtiles',
    'nanabee', 'quietkat', 'greenteagal', 'sleepyfox', 'mooncake', 'dumplingdad', 'lazysunday', 'bingoboss', 'pinkdragon', 'jadefan',
    'tinytiger', 'gardengnome', 'busybee', 'nightowl', 'catlady', 'puzzlepop'];
  const COLORS = ['#d9775b', '#5b8fd9', '#6aa86b', '#b07acc', '#d9a441', '#4aa7a0', '#c9607e', '#7d8c4a', '#8a6fd1', '#d0694a'];
  function makeName(r) {
    const pick = (arr) => arr[Math.floor(MJ.rand(r) * arr.length)];
    const f = pick(FIRST), l = pick(LAST.split('')), n2 = String(Math.floor(MJ.rand(r) * 100)).padStart(2, '0');
    const y = pick(['88', '91', '93', '95', '97', '99', '02', '04', '07', '11', '12', '22', '23']);
    const cap = (x) => x[0].toUpperCase() + x.slice(1);
    const roll = MJ.rand(r);
    if (roll < 0.16) return f + '.' + l + y;              // jess.k92
    if (roll < 0.30) return f + l + y;                     // jessk92
    if (roll < 0.42) return f + '_' + l;                   // jess_k
    if (roll < 0.52) return l + f + n2;                    // kjess07
    if (roll < 0.66) return pick(WORDS) + (MJ.rand(r) < 0.5 ? '' : n2); // tilequeen / tilequeen42
    if (roll < 0.80) return cap(f);                        // Jess
    if (roll < 0.90) return cap(f) + ' ' + l.toUpperCase(); // Jess K
    return f + f[f.length - 1] + f[f.length - 1];          // jessss
  }
  function pickBots(seed, n, taken) {
    const r = { rng: seed | 0 };
    const out = [];
    for (let guard = 0; out.length < n && guard < 200; guard++) {
      const name = makeName(r).slice(0, 14);
      const key = name.toLowerCase();
      if (taken.some((t) => String(t).toLowerCase() === key) || out.some((b) => b.name.toLowerCase() === key)) continue;
      // pace: some people play fast, some take their time (ms of a typical think)
      out.push({ name, color: COLORS[Math.floor(MJ.rand(r) * COLORS.length)], bot: true, pace: 650 + Math.floor(MJ.rand(r) * 1000) });
    }
    return out;
  }

  class Room {
    // opts: { step, seed, seats: [{ name, color, bot }], now(), turnTimeoutMs, claimTimeoutMs, nextRoundMs,
    //         assist: { seat, history: [], target } | null, botMs: [min, max],
    //         matchRounds: n | null (friend tables: stop after n rounds and show final scores), churn: false }
    constructor(opts) {
      this.o = Object.assign({ turnTimeoutMs: null, claimTimeoutMs: null, awayMs: 2500, nextRoundMs: null, botMs: [650, 1150] }, opts);
      this.step = opts.step;
      this.seats = opts.seats.slice();
      this.scores = [0, 0, 0, 0];
      this.round = 0;
      this.s = null;
      this.timer = null;      // { at, kind }
      this.log = [];          // events of the current round, for animations
      this.listeners = [];
      this.now = opts.now || (() => Date.now());
    }
    on(fn) { this.listeners.push(fn); }
    emit(ev) { this.log.push(ev); for (const fn of this.listeners) fn(ev); }
    humanSeats() { return this.seats.map((x, i) => (x.bot ? -1 : i)).filter((i) => i >= 0); }

    startRound() {
      const seed = (this.o.seed + Math.imul(this.round + 1, 2654435761)) | 0;
      this.s = MJ.newRound(this.step, seed, { dealer: this.round % 4, roundWind: Math.floor(this.round / 4) % 4 });
      this.knobs = null;
      const a = this.o.assist;
      if (a && this.humanSeats().length === 1) {
        const first = a.rigFirst && !(a.history || []).length; // the player's very first round ever
        this.knobs = Object.assign(first ? { ...B.RIGGED } : B.assistFor(a.history || [], a.target), { seat: a.seat });
        this.s.assist = { seat: a.seat, luck: this.knobs.luck };
      }
      this.log = [];
      this.schedule();
      this.emit({ type: 'deal', round: this.round });
    }

    // Who is the table waiting on, and when should the bots / timeouts move?
    schedule() {
      const s = this.s;
      this.timer = null;
      if (!s) return;
      const t = this.now();
      const think = (p) => this.thinkMs(p);
      if (s.phase === 'over') {
        if (this.o.nextRoundMs != null && !this.matchOver) this.timer = { at: t + this.o.nextRoundMs, kind: 'next' };
        return;
      }
      if (s.phase === 'turn') {
        if (this.seats[s.turn].bot) this.timer = { at: t + think(s.turn), kind: 'bot' };
        else if (this.o.turnTimeoutMs != null) this.timer = { at: t + (this.seats[s.turn].away ? this.o.awayMs : this.o.turnTimeoutMs), kind: 'timeout' };
        return;
      }
      // claim: bots answer after a short beat; humans get the claim timeout (or forever, solo)
      // a bot that could grab the tile takes a moment to decide, like a person would
      const deciding = [0, 1, 2, 3].filter((q) => this.seats[q].bot && MJ.legalActions(s, q).length);
      if (deciding.length) this.timer = { at: t + Math.max(...deciding.map((q) => this.claimMs(q))), kind: 'bot' };
      else if (this.o.claimTimeoutMs != null) {
        // nobody waits long on a player whose connection dropped
        const humans = [0, 1, 2, 3].filter((q) => !this.seats[q].bot && MJ.legalActions(s, q).length);
        const allAway = humans.length && humans.every((q) => this.seats[q].away);
        this.timer = { at: t + (allAway ? this.o.awayMs : this.o.claimTimeoutMs), kind: 'timeout' };
      }
    }

    tick() {
      if (!this.timer || this.now() < this.timer.at) return false;
      const kind = this.timer.kind;
      this.timer = null;
      const s = this.s;
      if (kind === 'next') { this.nextRound(); return true; }
      if (s.phase === 'turn') {
        const p = s.turn;
        if (kind === 'bot' && this.seats[p].bot) this.apply(p, B.decide(s, p, this.knobs));
        else if (kind === 'timeout' && !this.seats[p].bot) this.apply(p, { type: 'discard', k: s.drawn != null ? s.drawn : s.hands[p][s.hands[p].length - 1] });
        return true;
      }
      if (s.phase === 'claim') {
        for (let q = 0; q < 4 && s.phase === 'claim'; q++) {
          if (!MJ.legalActions(s, q).length) continue;
          if (this.seats[q].bot) this.apply(q, B.decide(s, q, this.knobs), true);
          else if (kind === 'timeout') this.apply(q, { type: 'pass' }, true);
        }
        this.schedule();
        return true;
      }
      return false;
    }

    // A seat acts. Returns an error string, or null when it worked.
    act(seat, a) {
      const s = this.s;
      if (!s) return 'no round';
      if (a && a.type === 'next') { if (s.phase !== 'over') return 'round not over'; if (this.matchOver) return 'match over'; this.nextRound(); return null; }
      if (a && a.type === 'rematch') { if (!this.matchOver) return 'match not over'; this.rematch(); return null; }
      if (!MJ.isLegal(s, seat, a)) return 'not allowed';
      this.apply(seat, a);
      return null;
    }

    apply(seat, a, noSchedule) {
      const ev = MJ.act(this.s, seat, a);
      if (this.s.phase === 'over') {
        const r = this.s.result;
        if (r.winner !== null) for (let q = 0; q < 4; q++) this.scores[q] += r.pay[q];
        if (this.o.assist) (this.o.assist.history = this.o.assist.history || []).push(r.winner === this.o.assist.seat ? 1 : 0);
        ev.over = true;
        if (this.o.matchRounds && this.round + 1 >= this.o.matchRounds) { this.matchOver = true; ev.matchOver = true; }
      }
      // schedule first, so the view sent with this event carries the new move clock
      if (!noSchedule) this.schedule();
      this.emit(ev);
    }

    // How long a bot "thinks": its own pace, varied, with the odd long pause. Deterministic per move.
    jitter(p, salt) { return MJ.rand({ rng: (this.o.seed ^ Math.imul(this.round + 1, 0x9E3779B1) ^ Math.imul(this.s.moves + 7 * p + salt, 0x85EBCA6B)) | 0 }); }
    speed() { return this.o.botMs[0] / 650; } // tests pass tiny botMs to run fast
    thinkMs(p) {
      const pace = this.seats[p].pace || 1000;
      let ms = pace * (0.55 + this.jitter(p, 1) * 0.9);
      if (MJ.legalActions(this.s, p).some((a) => a.type === 'win' || a.type === 'kong')) ms += 500 + this.jitter(p, 2) * 900;
      if (this.jitter(p, 3) < 0.07) ms *= 2.2 + this.jitter(p, 4) * 1.6; // the odd long think
      if (this.s.discards[p].length === 0) ms += 400; // settling in at the start of a round
      return Math.min(6500, ms) * this.speed();
    }
    claimMs(p) { return (650 + this.jitter(p, 5) * 1500) * this.speed(); }

    nextRound() {
      this.round++;
      // now and then a bot leaves between rounds and someone new sits down, as at a real table
      if (this.o.churn !== false && this.round >= 2) {
        const bots = this.seats.map((x, i) => (x.bot && x.pace ? i : -1)).filter((i) => i >= 0);
        const r = { rng: (this.o.seed ^ Math.imul(this.round, 0x27d4eb2d)) | 0 };
        if (bots.length && MJ.rand(r) < 0.07) {
          const seat = bots[Math.floor(MJ.rand(r) * bots.length)];
          const left = this.seats[seat].name;
          const fresh = pickBots(r.rng, 1, this.seats.map((x) => x.name))[0];
          if (fresh) {
            this.seats[seat] = fresh;
            this.scores[seat] = 0;
            this.emit({ type: 'seat', seat, left, joined: fresh.name });
          }
        }
      }
      this.startRound();
    }

    // A set-length match ended: same seats, scores back to zero, a fresh first round.
    rematch() {
      this.matchOver = false;
      this.scores = [0, 0, 0, 0];
      this.round = 0;
      this.o.seed = (Math.imul(this.o.seed, 1103515245) + 12345) | 0; // new deals, not a replay
      this.emit({ type: 'rematch' });
      this.startRound();
    }

    // What one seat is allowed to see.
    view(seat) {
      const s = this.s;
      const over = s.phase === 'over';
      return {
        step: this.step, round: this.round, you: seat, phase: s.phase, turn: s.turn, dealer: s.dealer, roundWind: s.roundWind,
        wall: s.wall.length,
        hand: s.hands[seat].slice(),
        drawn: s.turn === seat ? s.drawn : null,
        hands: over ? s.hands.map((h) => h.slice()) : null,
        counts: s.hands.map((h) => h.length),
        melds: s.melds, flowers: s.flowers, discards: s.discards,
        last: s.last,
        options: MJ.legalActions(s, seat),
        players: this.seats.map((x, i) => ({ name: x.name, color: x.color, wind: MJ.seatWind(s, i), score: this.scores[i] })),
        result: s.result,
        waitingOn: over ? [] : s.phase === 'turn' ? [s.turn] : [0, 1, 2, 3].filter((q) => MJ.legalActions(s, q).length),
        // ms this seat has left to move before the table moves for them (online only; null when nobody's clock is on you)
        timeLeft: this.timeLeft(seat),
        match: this.o.matchRounds ? { of: this.o.matchRounds, over: !!this.matchOver } : null,
      };
    }
    timeLeft(seat) {
      const s = this.s, tm = this.timer;
      if (!s || !tm || tm.kind !== 'timeout' || s.phase === 'over') return null;
      const mine = s.phase === 'turn' ? s.turn === seat : MJ.legalActions(s, seat).length > 0;
      return mine ? Math.max(0, tm.at - this.now()) : null;
    }
  }

  return { Room, pickBots, makeName, COLORS };
});
