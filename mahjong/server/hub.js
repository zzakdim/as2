// One online table. Pure logic with no Cloudflare APIs, so it is tested in Node (hub.test.js).
// sockets are anything with send(string) and close().
//
// Public tables: real players wait FILL_MS for each other, then bots fill the empty seats.
// Friend tables (code): nobody is added until the host taps Start (or four people are in);
// then bots fill whatever seats are still empty.
// Reconnect: each player sends a random token in hello. A dropped player keeps their seat for
// GRACE_MS (timeouts play for them meanwhile) and gets it back by sending the same token.
const { Room, pickBots } = require('../proto/room.js');
const { TARGETS } = require('../proto/bots.js');

const FILL_MS = 4000;
const GRACE_MS = 90000;
const TURN_MS = 20000, CLAIM_MS = 7000, NEXT_MS = 9000;
const SEAT_COLORS = ['#e2674f', '#4f86d9', '#3f9c6b', '#c98a1e']; // real players, by order joined
const IDLE_CLOSE_MS = 3 * 60000; // forget a table nobody is connected to after this long

class TableHub {
  constructor({ step, seed, now, code }) {
    this.step = step;
    this.seed = seed | 0;
    this.code = code || null;          // friend table invite code
    this.now = now || (() => Date.now());
    this.players = [];                 // { token, name, color, socket, seat, goneAt, history }
    this.room = null;
    this.fillAt = null;
    this.emptySince = null;
  }
  get started() { return !!this.room; }
  get open() { return !this.room && this.players.length < 4; }
  get friends() { return !!this.code; }

  // Returns the player, or null when turned away.
  join(socket, hello) {
    hello = hello || {};
    const token = typeof hello.token === 'string' ? hello.token.slice(0, 64) : null;
    const back = token && this.players.find((p) => p.token === token);
    if (back) { back.left = false; return this.rejoin(back, socket); }
    if (!this.open) { socket.send(JSON.stringify({ t: 'full' })); socket.close(); return null; }
    const pl = {
      token, name: String(hello.name || 'Player').slice(0, 14), color: SEAT_COLORS[this.players.length],
      socket, seat: this.players.length, goneAt: null, history: Array.isArray(hello.history) ? hello.history.slice(-20).map((x) => (x ? 1 : 0)) : [], first: hello.first === true,
    };
    this.players.push(pl);
    this.emptySince = null;
    if (!this.fillAt && !this.friends) this.fillAt = this.now() + FILL_MS;
    this.broadcastLobby();
    if (this.players.length === 4) this.start();
    return pl;
  }

  rejoin(pl, socket) {
    if (pl.socket && pl.socket !== socket) { try { pl.socket.close(); } catch (e) { /* already gone */ } }
    pl.socket = socket; pl.goneAt = null;
    this.emptySince = null;
    if (this.room) {
      this.room.seats[pl.seat] = Object.assign({}, this.room.seats[pl.seat], { bot: false, away: false });
      this.room.schedule();
      socket.send(JSON.stringify({ t: 'view', v: this.room.view(pl.seat), ev: { type: 'rejoin' } }));
    } else this.broadcastLobby();
    return pl;
  }

  leave(socket) {
    const pl = this.players.find((x) => x.socket === socket);
    if (!pl) return;
    pl.socket = null;
    if (!this.room) {
      // still in the lobby: free the seat
      this.players = this.players.filter((x) => x !== pl);
      this.players.forEach((x, i) => (x.seat = i));
      this.broadcastLobby();
    } else {
      // quick timeouts play for them; a bot takes over after GRACE_MS (or now, if they said bye)
      pl.goneAt = this.now();
      const bot = !!pl.left;
      this.room.seats[pl.seat] = Object.assign({}, this.room.seats[pl.seat], { away: true, bot: bot || this.room.seats[pl.seat].bot });
      this.room.schedule();
    }
    if (this.empty) this.emptySince = this.now();
  }

  // Starts the round: by the fill timer (public), the host's Start (friends), or a full table.
  start() {
    if (this.room || !this.players.length) return;
    const taken = this.players.map((p) => p.name);
    const bots = pickBots(this.seed, 4 - this.players.length, taken);
    const seats = this.players.map((p) => ({ name: p.name, color: p.color })).concat(bots);
    const solo = this.players.length === 1;
    this.room = new Room({
      step: this.step, seed: this.seed, seats, now: this.now,
      turnTimeoutMs: TURN_MS, claimTimeoutMs: CLAIM_MS, nextRoundMs: NEXT_MS,
      // the confidence assist only runs when one real person sits with bots
      assist: solo ? { seat: 0, target: TARGETS[this.step], history: this.players[0].history, rigFirst: this.players[0].first } : null,
    });
    this.room.on((ev) => this.broadcast(ev));
    this.room.startRound();
  }

  message(socket, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const pl = this.players.find((x) => x.socket === socket);
    if (!pl) return;
    if (m.t === 'start') { if (pl.seat === 0) this.start(); return; }
    if (m.t === 'bye') { pl.left = true; this.leave(socket); return; } // tapped Leave: don't make the table wait
    if (m.t === 'act' && this.room) {
      const err = this.room.act(pl.seat, m.a);
      if (err) socket.send(JSON.stringify({ t: 'error', error: err }));
    }
  }

  tick() {
    const t = this.now();
    if (!this.room && this.fillAt && t >= this.fillAt && this.players.length) this.start();
    if (this.room) {
      for (const pl of this.players) {
        if (pl.goneAt && t - pl.goneAt >= GRACE_MS && !this.room.seats[pl.seat].bot) {
          this.room.seats[pl.seat] = Object.assign({}, this.room.seats[pl.seat], { bot: true });
          this.room.schedule();
        }
      }
      // nobody left: don't let the table run rounds for no one
      if (!this.empty) this.room.tick();
    }
  }
  // True once nobody has been connected for IDLE_CLOSE_MS: the host can drop this table.
  get dead() { return this.empty && this.emptySince != null && this.now() - this.emptySince >= IDLE_CLOSE_MS; }

  broadcastLobby() {
    const players = this.players.map((p) => ({ name: p.name, color: p.color }));
    for (const p of this.players) if (p.socket) p.socket.send(JSON.stringify({ t: 'lobby', players, code: this.code, host: p.seat === 0, step: this.step }));
  }
  broadcast(ev) {
    for (const p of this.players) if (p.socket) p.socket.send(JSON.stringify({ t: 'view', v: this.room.view(p.seat), ev }));
  }
  get empty() { return this.players.every((p) => !p.socket); }
}

module.exports = { TableHub, FILL_MS, GRACE_MS, IDLE_CLOSE_MS };
