// One online table: real players join, empty seats are filled with table bots after a short wait.
// Pure logic with no Cloudflare APIs, so it can be tested in Node (hub.test.js).
// sockets are anything with send(string) and close().
const { Room, pickBots } = require('../proto/room.js');
const { TARGETS } = require('../proto/bots.js');

const FILL_MS = 4000;          // wait this long for more real players before bots sit down
const TURN_MS = 20000, CLAIM_MS = 7000, NEXT_MS = 9000;

class TableHub {
  constructor({ step, seed, now }) {
    this.step = step;
    this.seed = seed | 0;
    this.now = now || (() => Date.now());
    this.players = [];         // { id, name, color, socket, seat }
    this.room = null;
    this.fillAt = null;
    this.createdAt = this.now();
  }
  get started() { return !!this.room; }
  get open() { return !this.room && this.players.length < 4; }

  join(socket, hello) {
    if (!this.open) { socket.send(JSON.stringify({ t: 'full' })); socket.close(); return null; }
    const name = String((hello && hello.name) || 'Player').slice(0, 14);
    const pl = { id: hello && hello.id, name, color: (hello && hello.color) || '#e2674f', socket, seat: this.players.length, history: (hello && hello.history) || [] };
    this.players.push(pl);
    if (!this.fillAt) this.fillAt = this.now() + FILL_MS;
    this.broadcastLobby();
    if (this.players.length === 4) this.start();
    return pl;
  }

  leave(socket) {
    const pl = this.players.find((x) => x.socket === socket);
    if (!pl) return;
    pl.socket = null;
    if (!this.room) { this.players = this.players.filter((x) => x !== pl); this.players.forEach((x, i) => (x.seat = i)); this.broadcastLobby(); return; }
    // mid-game: a bot quietly takes over the seat
    this.room.seats[pl.seat] = Object.assign({}, this.room.seats[pl.seat], { bot: true });
    this.room.schedule();
  }

  start() {
    const taken = this.players.map((p) => p.name);
    const bots = pickBots(this.seed, 4 - this.players.length, taken);
    const seats = this.players.map((p) => ({ name: p.name, color: p.color })).concat(bots);
    const solo = this.players.length === 1;
    this.room = new Room({
      step: this.step, seed: this.seed, seats, now: this.now,
      turnTimeoutMs: TURN_MS, claimTimeoutMs: CLAIM_MS, nextRoundMs: NEXT_MS,
      // the confidence assist only runs when one real person sits with bots
      assist: solo ? { seat: 0, target: TARGETS[this.step], history: this.players[0].history.slice(-20) } : null,
    });
    this.room.on((ev) => this.broadcast(ev));
    this.room.startRound();
  }

  message(socket, raw) {
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    const pl = this.players.find((x) => x.socket === socket);
    if (!pl || !this.room) return;
    if (m.t === 'act') {
      const err = this.room.act(pl.seat, m.a);
      if (err) socket.send(JSON.stringify({ t: 'error', error: err }));
    }
  }

  tick() {
    if (!this.room && this.fillAt && this.now() >= this.fillAt && this.players.length) this.start();
    if (this.room) this.room.tick();
  }

  broadcastLobby() {
    const msg = JSON.stringify({ t: 'lobby', players: this.players.map((p) => ({ name: p.name, color: p.color })) });
    for (const p of this.players) if (p.socket) p.socket.send(msg);
  }
  broadcast(ev) {
    for (const p of this.players) if (p.socket) p.socket.send(JSON.stringify({ t: 'view', v: this.room.view(p.seat), ev }));
  }
  get empty() { return this.players.every((p) => !p.socket); }
}

module.exports = { TableHub, FILL_MS };
