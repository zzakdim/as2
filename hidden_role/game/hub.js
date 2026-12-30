// One room: people join with a code, the host sets the rules, bots fill the empty seats.
// No Cloudflare or browser APIs here, so the same code runs in the server, in the page
// (practice with bots) and in tests. A socket is anything with send(string) and close().
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'), require('./bots.js'), require('./rules.js'));
  else root.HRHub = factory(root.HR, root.HRBots, root.HRRules);
})(typeof self !== 'undefined' ? self : this, function (E, B, R) {
  'use strict';
  const GRACE_MS = 45000;          // a dropped player's seat is played by a bot after this long
  const IDLE_CLOSE_MS = 30 * 60000; // forget a room nobody is connected to
  const BOT_MS = [900, 2600];
  const LIMITS = { point: 60, propose: 60, approve: 45, letters: 60, arrest: 45 }; // seconds, only when the talk timer is on

  class Room {
    constructor({ seed, now, code, botMs }) {
      this.seed = seed | 0; this.now = now || (() => Date.now()); this.code = code || null; this.botMs = botMs || BOT_MS;
      this.people = [];  // { token, name, socket, goneAt }: index 0 is not always the host, see host()
      this.size = 7; this.rules = R.clean({}).rules; this.notes = [];
      this.game = null; this.names = []; this.seatOf = new Map(); // token -> seat
      this.botAt = {}; this.deadline = null; this.emptySince = this.now(); this.rng = { rng: this.seed ^ 0x5bd1e995 };
    }
    rnd() { return E.rand(this.rng); }
    host() { return this.people.find((p) => p.socket) || this.people[0]; }
    playing() { return !!this.game; }

    join(socket, hello) {
      hello = hello && typeof hello === 'object' ? hello : {};
      const no = (error) => { socket.send(JSON.stringify({ t: 'refused', error })); socket.close(); return null; };
      const token = typeof hello.token === 'string' ? hello.token.slice(0, 64) : '';
      if (token.length < 8) return no('bad token');
      let p = this.people.find((x) => x.token === token);
      if (p) {
        if (p.socket && p.socket !== socket) { const old = p.socket; p.socket = null; old.close(); }
        p.socket = socket; p.goneAt = null;
      } else {
        if (this.people.length >= R.MAX) return no('full');
        p = { token, name: this.freeName(hello.name), socket, goneAt: null };
        this.people.push(p); // joining mid-game means watching until the next one
        if (!this.game) this.size = Math.max(this.size, this.people.length);
      }
      this.emptySince = null;
      this.push();
      return p;
    }
    freeName(raw) {
      const base = String(raw || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 12) || 'Guest';
      let name = base;
      for (let i = 2; this.people.some((p) => p.name.toLowerCase() === name.toLowerCase()); i++) name = base.slice(0, 10) + ' ' + i;
      return name;
    }
    leave(socket, forGood) {
      const p = this.people.find((x) => x.socket === socket);
      if (!p) return;
      p.socket = null; p.goneAt = forGood ? -Infinity : this.now();
      if (!this.game || !this.seatOf.has(p.token)) { if (forGood || !this.game) this.people = this.people.filter((x) => x !== p); }
      if (!this.people.some((x) => x.socket)) this.emptySince = this.now();
      this.push();
    }

    message(socket, raw) {
      const p = this.people.find((x) => x.socket === socket);
      if (!p || typeof raw !== 'string' || raw.length > 4000) return;
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return;
      const isHost = p === this.host();
      if (m.t === 'bye') return this.leave(socket, true);
      if (m.t === 'setup' && isHost && !this.game) {
        if (Number.isInteger(m.size)) this.size = Math.max(R.MIN, this.people.length, Math.min(R.MAX, m.size));
        if (m.rules && typeof m.rules === 'object') { const c = R.clean(m.rules); this.rules = c.rules; this.notes = c.notes; }
        return this.push();
      }
      if (m.t === 'start' && isHost && (!this.game || this.game.phase === 'over')) return this.start();
      if (m.t === 'lobby' && isHost && this.game && this.game.phase === 'over') { this.game = null; this.dropGone(); return this.push(); }
      if (m.t === 'act' && this.game && this.seatOf.has(p.token)) {
        const err = E.act(this.game, this.seatOf.get(p.token), m.a);
        if (err) return socket.send(JSON.stringify({ t: 'error', error: err }));
        this.moved();
      }
    }
    dropGone() { this.people = this.people.filter((p) => p.socket); this.size = Math.max(this.size, this.people.length); }
    start() {
      this.dropGone();
      const n = Math.max(this.size, this.people.length, R.MIN);
      // people keep the order they joined in, so phones match how they sit; bots go last
      this.names = this.people.map((p) => p.name);
      this.seatOf = new Map(this.people.map((p, i) => [p.token, i]));
      const spare = B.NAMES.filter((x) => !this.names.some((y) => y.toLowerCase() === x.toLowerCase()));
      while (this.names.length < n) this.names.push(spare.splice(Math.floor(this.rnd() * spare.length), 1)[0]);
      this.seed = Math.floor(this.rnd() * 2 ** 31);
      this.game = E.newGame({ n, rules: this.rules, seed: this.seed });
      this.moved();
    }
    person(seat) { return this.people.find((p) => this.seatOf.get(p.token) === seat); }
    isBot(seat) { const p = this.person(seat); return !p || (!p.socket && this.now() - p.goneAt >= GRACE_MS); }

    moved() {
      this.botAt = {};
      const key = this.game.phase + this.game.round + '/' + this.game.holders.length + '/' + this.game.failed + '/' + (this.game.accused ? this.game.arrests.length : '');
      if (key !== this.key) {
        this.key = key;
        const talk = this.game.rules.talk, s = !talk ? 0 : this.game.phase === 'talk' ? talk : LIMITS[this.game.phase] || 0;
        // an arrest vote pauses the talk clock instead of restarting it
        if (this.game.phase === 'arrest' && this.deadline) this.talkLeft = this.deadline - this.now();
        const resumed = this.game.phase === 'talk' && this.talkLeft != null && this.game.arrests.length && this.game.arrests[this.game.arrests.length - 1].round === this.game.round;
        this.deadline = !s ? null : this.now() + (resumed ? Math.max(15000, this.talkLeft) : s * 1000);
        if (this.game.phase !== 'arrest') this.talkLeft = null;
      }
      this.push();
    }
    tick() {
      const g = this.game, t = this.now();
      if (!g || g.phase === 'over' || !this.people.some((p) => p.socket)) return;
      if (this.deadline && t >= this.deadline) { E.timeout(g); return this.moved(); }
      for (let s = 0; s < g.n; s++) {
        if (g.out[s] || !this.isBot(s)) continue;
        const v = E.view(g, s);
        if (!v.waiting.includes(s) && !v.canUnmask) continue;
        if (this.botAt[s] == null) { this.botAt[s] = t + this.botMs[0] + this.rnd() * (this.botMs[1] - this.botMs[0]); continue; }
        if (t < this.botAt[s]) continue;
        this.botAt[s] = null;
        // bots hold off calling the round finished until every person has: people need time to talk
        const a = B.decide(v, () => this.rnd());
        if (a && a.type === 'ready' && g.phase === 'talk' && !v.ready.includes(s) && this.peopleTalking()) { this.botAt[s] = t + 1500; continue; }
        if (a && E.act(g, s, a) === null) return this.moved();
      }
    }
    peopleTalking() { return E.waiting(this.game).some((s) => !this.isBot(s)); }

    state(p) {
      const g = this.game, host = this.host(), seat = this.seatOf.get(p.token);
      const lobby = { t: 'room', code: this.code, host: p === host, hostName: host ? host.name : '', size: this.size, rules: this.rules, notes: this.notes, people: this.people.map((x) => ({ name: x.name, here: !!x.socket })), me: this.people.indexOf(p) };
      if (!g) return lobby;
      return { ...lobby, names: this.names, bots: this.names.map((_, i) => !this.person(i)), away: this.names.map((_, i) => { const q = this.person(i); return !!q && !q.socket; }),
        left: this.deadline && g.phase !== 'over' ? Math.max(0, this.deadline - this.now()) : null, game: seat == null ? null : E.view(g, seat), watching: seat == null };
    }
    push() { for (const p of this.people) if (p.socket) p.socket.send(JSON.stringify(this.state(p))); }
    get dead() { return this.emptySince != null && this.now() - this.emptySince >= IDLE_CLOSE_MS; }
  }
  return { Room, GRACE_MS, IDLE_CLOSE_MS };
});
