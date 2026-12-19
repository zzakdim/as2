// Run: node mahjong/server/hub.test.js
const assert = require('assert');
const { TableHub, FILL_MS } = require('./hub.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const sock = () => ({ out: [], closed: false, send(m) { this.out.push(JSON.parse(m)); }, close() { this.closed = true; }, last(tp) { return [...this.out].reverse().find((x) => x.t === tp); } });
function hub(step) { let clock = 0; const h = new TableHub({ step, seed: 3, now: () => clock }); h.advance = (ms) => { clock += ms; h.tick(); }; return h; }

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
  assert.ok(h.room.seats[1].bot);
  for (let i = 0; i < 3000 && h.room.round < 2; i++) h.advance(500);
  assert.ok(h.room.round >= 2, 'table keeps going with timeouts and bots');
});
console.log(n + ' hub tests passed');
