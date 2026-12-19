// A table: four seats, humans and bots, one round after another.
// The same class runs in the page (solo play: a local "server") and in the Cloudflare
// Durable Object (online). Clients only ever see view(seat) and send act(seat, action).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./bots.js'));
  else root.MJRoom = factory(root.MJ, root.MJBots);
})(typeof self !== 'undefined' ? self : this, function (MJ, B) {
  'use strict';

  const NAMES = ['Mei', 'Jordan', 'Priya', 'Sam', 'Lucia', 'Ken', 'Ava', 'Omar', 'Rosa', 'Theo', 'Hana', 'Diego', 'Nora', 'Wes', 'June', 'Ari',
    'Bea', 'Kofi', 'Lin', 'Marco', 'Ines', 'Felix', 'Tara', 'Yusuf', 'Gwen', 'Ravi', 'Elle', 'Hugo', 'Kai', 'Mina', 'Otto', 'Zoe',
    'Dot', 'Frank', 'Iris', 'Lou', 'Pearl', 'Ray', 'Sunny', 'Vi'];
  const COLORS = ['#d9775b', '#5b8fd9', '#6aa86b', '#b07acc', '#d9a441', '#4aa7a0', '#c9607e', '#7d8c4a'];

  function pickBots(seed, n, taken) {
    const r = { rng: seed | 0 };
    const out = [];
    while (out.length < n) {
      const name = NAMES[Math.floor(MJ.rand(r) * NAMES.length)];
      if (taken.includes(name) || out.some((b) => b.name === name)) continue;
      out.push({ name, color: COLORS[Math.floor(MJ.rand(r) * COLORS.length)], bot: true });
    }
    return out;
  }

  class Room {
    // opts: { step, seed, seats: [{ name, color, bot }], now(), turnTimeoutMs, claimTimeoutMs, nextRoundMs,
    //         assist: { seat, history: [], target } | null, botMs: [min, max] }
    constructor(opts) {
      this.o = Object.assign({ turnTimeoutMs: null, claimTimeoutMs: null, nextRoundMs: null, botMs: [650, 1150] }, opts);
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
        this.knobs = Object.assign(B.assistFor(a.history || [], a.target), { seat: a.seat });
        this.s.assist = { seat: a.seat, luck: this.knobs.luck };
      }
      this.log = [];
      this.emit({ type: 'deal', round: this.round });
      this.schedule();
    }

    // Who is the table waiting on, and when should the bots / timeouts move?
    schedule() {
      const s = this.s;
      this.timer = null;
      if (!s) return;
      const t = this.now();
      const [lo, hi] = this.o.botMs;
      const think = lo + ((s.moves * 7919 + this.round * 31) % 1000) / 1000 * (hi - lo);
      if (s.phase === 'over') {
        if (this.o.nextRoundMs != null) this.timer = { at: t + this.o.nextRoundMs, kind: 'next' };
        return;
      }
      if (s.phase === 'turn') {
        if (this.seats[s.turn].bot) this.timer = { at: t + think, kind: 'bot' };
        else if (this.o.turnTimeoutMs != null) this.timer = { at: t + this.o.turnTimeoutMs, kind: 'timeout' };
        return;
      }
      // claim: bots answer after a short beat; humans get the claim timeout (or forever, solo)
      const waitingBots = [0, 1, 2, 3].some((q) => this.seats[q].bot && MJ.legalActions(s, q).length);
      if (waitingBots) this.timer = { at: t + Math.min(450, think / 2), kind: 'bot' };
      else if (this.o.claimTimeoutMs != null) this.timer = { at: t + this.o.claimTimeoutMs, kind: 'timeout' };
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
      if (a && a.type === 'next') { if (s.phase !== 'over') return 'round not over'; this.nextRound(); return null; }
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
      }
      this.emit(ev);
      if (!noSchedule) this.schedule();
    }

    nextRound() { this.round++; this.startRound(); }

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
      };
    }
  }

  return { Room, pickBots, NAMES, COLORS };
});
