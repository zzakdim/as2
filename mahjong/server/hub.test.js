// Run: node mahjong/server/hub.test.js
const assert = require('assert');
const { TableHub, FILL_MS, GRACE_MS, IDLE_CLOSE_MS, TIMERS } = require('./hub.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const sock = () => ({ out: [], closed: false, send(m) { this.out.push(JSON.parse(m)); }, close() { this.closed = true; }, last(tp) { return [...this.out].reverse().find((x) => x.t === tp); } });
function hub(step, code) { let clock = 0; const h = new TableHub({ step, seed: 3, now: () => clock, code }); h.advance = (ms) => { clock += ms; h.tick(); }; return h; }

t('one player waits, then bots fill the table', () => {
  const h = hub(2); const a = sock();
  h.join(a, { name: 'Lin' });
  h.advance(FILL_MS - 100); assert.ok(!h.started);
  h.advance(200); assert.ok(h.started);
  const v = a.last('view').v;
  assert.strictEqual(v.players[0].name, 'Lin');
  assert.ok(!('bot' in v.players[1]), 'views never say who is a bot');
  assert.ok(h.room.knobs, 'solo player gets the assist');
});
t('two players share a table; no assist; each sees only their own hand', () => {
  const h = hub(3); const a = sock(), b = sock();
  h.join(a, { name: 'A' }); h.join(b, { name: 'B' });
  h.advance(FILL_MS + 10);
  assert.strictEqual(h.room.knobs, null);
  const va = a.last('view').v, vb = b.last('view').v;
  assert.strictEqual(va.you, 0); assert.strictEqual(vb.you, 1);
  assert.deepStrictEqual(va.hand, h.room.s.hands[0]); assert.deepStrictEqual(vb.hand, h.room.s.hands[1]);
  assert.strictEqual(va.hands, null);
});
t('four players start at once; a fifth is turned away', () => {
  const h = hub(1); const s = [sock(), sock(), sock(), sock(), sock()];
  s.slice(0, 4).forEach((x, i) => h.join(x, { name: 'P' + i }));
  assert.ok(h.started);
  assert.strictEqual(h.join(s[4], { name: 'late' }), null);
  assert.ok(s[4].closed);
});
t('acting through the socket, and a leaver is replaced by a bot', () => {
  const h = hub(4); const a = sock(), b = sock();
  h.join(a, { name: 'A' }); h.join(b, { name: 'B' });
  h.advance(FILL_MS + 10);
  const v = a.last('view').v;
  if (v.phase === 'turn' && v.turn === 0) { h.message(a, JSON.stringify({ t: 'act', a: { type: 'discard', k: v.hand[0] } })); assert.ok(h.room.s.moves >= 1); }
  h.leave(b);
  for (let i = 0; i < 3000 && h.room.round < 2; i++) h.advance(500);
  assert.ok(h.room.seats[1].bot, 'a bot took the leaver\'s seat after the grace period');
  assert.ok(h.room.round >= 2, 'table keeps going with timeouts and bots');
});
t('a dropped player gets their seat back with the same token', () => {
  const h = hub(3); const a = sock(), b = sock();
  h.join(a, { name: 'A', token: 'tok-a' }); h.join(b, { name: 'B', token: 'tok-b' });
  h.advance(FILL_MS + 10);
  h.leave(a);
  assert.ok(!h.room.seats[0].bot, 'seat is held during the grace period');
  h.advance(GRACE_MS / 2);
  const a2 = sock();
  assert.ok(h.join(a2, { name: 'A', token: 'tok-a' }));
  const v = a2.last('view');
  assert.strictEqual(v.v.you, 0); assert.strictEqual(v.ev.type, 'rejoin');
  assert.deepStrictEqual(v.v.hand, h.room.s.hands[0]);
});
t('after the grace period a bot takes the seat, and the player can still come back', () => {
  const h = hub(2); const a = sock(), b = sock();
  h.join(a, { name: 'A', token: 'x' }); h.join(b, { name: 'B', token: 'y' });
  h.advance(FILL_MS + 10);
  h.leave(a);
  for (let i = 0; i < 20; i++) h.advance(GRACE_MS / 10);
  assert.ok(h.room.seats[0].bot);
  const a2 = sock(); h.join(a2, { token: 'x' });
  assert.ok(!h.room.seats[0].bot, 'back in their own seat');
});
t('a table nobody is connected to pauses, then is forgotten', () => {
  const h = hub(4); const a = sock();
  h.join(a, { name: 'A', token: 't' });
  h.advance(FILL_MS + 10);
  const moves = h.room.s.moves;
  h.leave(a);
  h.advance(30000);
  assert.strictEqual(h.room.s.moves, moves, 'no rounds for nobody');
  assert.ok(!h.dead);
  h.advance(IDLE_CLOSE_MS);
  assert.ok(h.dead);
});
t('friend table: waits for the host, strangers are not seated by a timer', () => {
  const h = hub(3, 'ABCDE'); const a = sock(), b = sock();
  h.join(a, { name: 'Host', token: 'h' });
  h.advance(FILL_MS * 5);
  assert.ok(!h.started, 'no auto-start on a friend table');
  assert.strictEqual(a.last('lobby').code, 'ABCDE'); assert.strictEqual(a.last('lobby').host, true);
  h.join(b, { name: 'Pal', token: 'p' });
  assert.strictEqual(b.last('lobby').host, false);
  h.message(b, JSON.stringify({ t: 'start' }));
  assert.ok(!h.started, 'only the host can start');
  h.message(a, JSON.stringify({ t: 'start' }));
  assert.ok(h.started);
  assert.strictEqual(h.room.seats.filter((x) => x.bot).length, 2, 'bots fill the two empty seats');
  assert.strictEqual(h.room.knobs, null, 'no assist with two real people');
});
t('friend table: if the host leaves the lobby, the next friend becomes host; latecomers after Start are turned away', () => {
  const h = hub(3, 'FGHJK'); const a = sock(), b = sock(), c = sock(), late = sock();
  h.join(a, { name: 'Host', token: 'h' }); h.join(b, { name: 'Pal', token: 'p' }); h.join(c, { name: 'Bo', token: 'b' });
  h.leave(a);
  assert.strictEqual(b.last('lobby').host, true); assert.strictEqual(b.last('lobby').players.length, 2);
  h.message(b, JSON.stringify({ t: 'start' }));
  assert.ok(h.started);
  assert.strictEqual(h.join(late, { name: 'Late', token: 'l' }), null); assert.ok(late.closed);
  assert.strictEqual(late.last('full').t, 'full');
});
t('a dropped player does not hold the table up: their turns time out fast', () => {
  const h = hub(2); const a = sock(), b = sock();
  h.join(a, { name: 'A', token: 'a' }); h.join(b, { name: 'B', token: 'b' });
  h.advance(FILL_MS + 10);
  // let play run to a's turn, then drop a
  for (let i = 0; i < 400 && !(h.room.s.phase === 'turn' && h.room.s.turn === 0); i++) h.advance(500);
  assert.ok(h.room.s.phase === 'turn' && h.room.s.turn === 0);
  const moves = h.room.s.moves;
  h.leave(a);
  h.advance(3000);
  assert.ok(h.room.s.moves > moves, 'a quick timeout threw for them');
  assert.ok(!h.room.seats[0].bot, 'still their seat during the grace period');
});
t('tapping Leave hands the seat to a bot at once', () => {
  const h = hub(2); const a = sock(), b = sock();
  h.join(a, { name: 'A', token: 'a' }); h.join(b, { name: 'B', token: 'b' });
  h.advance(FILL_MS + 10);
  h.message(a, JSON.stringify({ t: 'bye' }));
  assert.ok(h.room.seats[0].bot);
  const back = sock(); h.join(back, { name: 'A', token: 'a' });
  assert.ok(!h.room.seats[0].bot, 'coming back still works');
  assert.strictEqual(back.last('view').v.you, 0);
});
const send = (h, s, m) => h.message(s, JSON.stringify(m));
t('friend host options: only the host sets them, guests see them, bad values are ignored', () => {
  const h = hub(3, 'ABCDE'); const a = sock(), b = sock();
  h.join(a, { name: 'Host' }); h.join(b, { name: 'Guest' });
  send(h, b, { t: 'opts', o: { timer: 'quick' } });
  assert.strictEqual(h.opts.timer, 'normal', 'a guest cannot change options');
  send(h, a, { t: 'opts', o: { timer: 'quick', bots: false, rounds: 8 } });
  send(h, a, { t: 'opts', o: { timer: 'forever', rounds: 3, bots: 'yes' } });
  assert.deepStrictEqual(h.opts, { timer: 'quick', bots: false, rounds: 8 });
  assert.deepStrictEqual(b.last('lobby').opts, { timer: 'quick', bots: false, rounds: 8 });
});
t('friends only: Start waits for four players; the chosen timer is used', () => {
  const h = hub(3, 'ABCDE'); const s = [sock(), sock(), sock(), sock()];
  h.join(s[0], { name: 'H' }); h.join(s[1], { name: 'G' });
  send(h, s[0], { t: 'opts', o: { bots: false, timer: 'relaxed' } });
  send(h, s[0], { t: 'start' });
  assert.ok(!h.started, 'no bots, so two players cannot start');
  h.join(s[2], { name: 'G2' }); h.join(s[3], { name: 'G3' });
  assert.ok(h.started, 'four people start at once');
  assert.strictEqual(h.room.o.turnTimeoutMs, TIMERS.relaxed[0]);
  assert.ok(h.room.seats.every((x) => !x.bot));
  send(h, s[0], { t: 'opts', o: { timer: 'quick' } });
  assert.strictEqual(h.opts.timer, 'relaxed', 'options lock once the match starts');
});
t('emotes reach everyone at the table, from the right seat, rate-limited', () => {
  const h = hub(3, 'ABCDE'); const a = sock(), b = sock();
  h.join(a, { name: 'H' }); h.join(b, { name: 'G' });
  send(h, b, { t: 'emote', e: 2 });
  assert.ok(!a.last('emote'), 'no emotes in the lobby');
  send(h, a, { t: 'start' });
  send(h, b, { t: 'emote', e: 2 });
  assert.deepStrictEqual(a.last('emote'), { t: 'emote', seat: 1, e: 2 });
  assert.deepStrictEqual(b.last('emote'), { t: 'emote', seat: 1, e: 2 });
  send(h, b, { t: 'emote', e: 0 });
  assert.strictEqual(a.last('emote').e, 2, 'too soon: dropped');
  send(h, a, { t: 'emote', e: 99 }); send(h, a, { t: 'emote', e: 'hi' });
  assert.strictEqual(b.out.filter((x) => x.t === 'emote').length, 1, 'unknown emotes are dropped');
  h.advance(1600); send(h, b, { t: 'emote', e: 0 });
  assert.strictEqual(a.last('emote').e, 0);
});
t('a set-length match stops after its rounds, shows final scores, and a rematch starts over', () => {
  const h = hub(2, 'ABCDE'); const a = sock();
  h.join(a, { name: 'H' });
  send(h, a, { t: 'opts', o: { rounds: 4 } });
  send(h, a, { t: 'start' });
  assert.ok(h.room.seats.slice(1).every((x) => x.bot), 'bots fill the seats');
  for (let i = 0; i < 40000 && !h.room.matchOver; i++) h.advance(500);
  assert.ok(h.room.matchOver);
  assert.strictEqual(h.room.round, 3);
  const v = a.last('view').v;
  assert.deepStrictEqual(v.match, { of: 4, over: true });
  const names = h.room.seats.map((x) => x.name);
  h.advance(60000);
  assert.strictEqual(h.room.round, 3, 'no next round after the last one');
  send(h, a, { t: 'act', a: { type: 'next' } });
  assert.strictEqual(a.last('error').error, 'match over');
  send(h, a, { t: 'act', a: { type: 'rematch' } });
  assert.strictEqual(h.room.round, 0); assert.ok(!h.room.matchOver);
  assert.deepStrictEqual(h.room.scores, [0, 0, 0, 0]);
  assert.deepStrictEqual(h.room.seats.map((x) => x.name), names, 'same faces, no churn at friend tables');
  assert.deepStrictEqual(a.last('view').v.match, { of: 4, over: false });
});
t('public tables keep the default timer and no set length', () => {
  const h = hub(3); const a = sock();
  h.join(a, { name: 'A' });
  send(h, a, { t: 'opts', o: { timer: 'quick', rounds: 4 } });
  h.advance(FILL_MS + 10);
  assert.strictEqual(h.room.o.turnTimeoutMs, TIMERS.normal[0]);
  assert.strictEqual(a.last('view').v.match, null);
});
console.log(n + ' hub tests passed');
