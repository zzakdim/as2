// Run: node mahjong/proto/room.test.js
const assert = require('assert');
const MJ = require('./engine.js');
const { Room, pickBots } = require('./room.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };

function fakeRoom(step, seats, extra) {
  let clock = 0;
  const r = new Room(Object.assign({ step, seed: 7, seats, now: () => clock }, extra));
  r.advance = (ms) => { clock += ms; return r.tick(); };
  r.runUntil = (pred, max = 5000) => { for (let i = 0; i < max && !pred(); i++) r.advance(100); };
  return r;
}

t('four bots finish rounds on every step', () => {
  for (let step = 1; step <= 5; step++) {
    const r = fakeRoom(step, pickBots(step, 4, []), { nextRoundMs: 2000 });
    r.startRound();
    r.runUntil(() => r.round >= 3);
    assert.ok(r.round >= 3, 'step ' + step + ' stalled at ' + r.s.phase);
  }
});

t('a player\'s very first round is rigged for them; later rounds use the normal assist', () => {
  const B = require('./bots.js');
  let wins = 0;
  for (let seed = 1; seed <= 12; seed++) {
    let clock = 0;
    const history = [];
    const r = new Room({ step: 2, seed, seats: [{ name: 'Me' }].concat(pickBots(seed, 3, ['Me'])), now: () => clock, assist: { seat: 0, target: 0.5, history, rigFirst: true } });
    r.startRound();
    assert.ok(r.knobs.rig, 'first round is rigged');
    // the "player" follows the coach's tip (the bots' own best throw) and takes every win
    for (let i = 0; i < 4000 && r.s.phase !== 'over'; i++) {
      const acts = MJ.legalActions(r.s, 0);
      if (acts.some((a) => a.type === 'win')) r.act(0, { type: 'win' });
      else if (r.s.phase === 'turn' && r.s.turn === 0) r.act(0, B.decide(r.s, 0, null));
      else if (acts.length) r.act(0, { type: 'pass' });
      clock += 100; r.tick();
    }
    if (r.s.result.winner === 0) wins++;
    history.push(r.s.result.winner === 0 ? 1 : 0);
    r.round++; r.startRound();
    assert.ok(!r.knobs.rig, 'second round is not rigged');
  }
  assert.strictEqual(wins, 12, 'won every rigged first round');
});

t('a solo human is waited for, forever, on their turn', () => {
  const r = fakeRoom(3, [{ name: 'You' }].concat(pickBots(1, 3, ['You'])), { assist: { seat: 0, target: 0.45, history: [] } });
  r.startRound();
  r.runUntil(() => r.s.phase === 'turn' && r.s.turn === 0 || r.s.phase === 'over');
  if (r.s.phase === 'over') return;
  const moves = r.s.moves;
  for (let i = 0; i < 50; i++) r.advance(1000);
  assert.strictEqual(r.s.moves, moves);
  const v = r.view(0);
  assert.ok(v.options.some((o) => o.type === 'discard'));
  assert.strictEqual(v.hands, null, 'other hands are hidden mid-round');
  assert.strictEqual(r.act(0, { type: 'discard', k: v.hand[0] }), null);
  assert.strictEqual(r.act(1, { type: 'discard', k: 0 }), 'not allowed');
});

t('online: a human who does nothing is played for by the timeouts', () => {
  const seats = [{ name: 'A' }, { name: 'B' }].concat(pickBots(2, 2, ['A', 'B']));
  const r = fakeRoom(4, seats, { turnTimeoutMs: 15000, claimTimeoutMs: 6000, nextRoundMs: 8000 });
  r.startRound();
  r.runUntil(() => r.round >= 1, 100000);
  assert.ok(r.round >= 1);
});

t('the assist history records the helped seat', () => {
  const a = { seat: 0, target: 0.5, history: [] };
  const r = fakeRoom(2, [{ name: 'You' }].concat(pickBots(3, 3, ['You'])), { assist: a, turnTimeoutMs: 100, claimTimeoutMs: 100, nextRoundMs: 100 });
  r.startRound();
  r.runUntil(() => r.round >= 4, 20000);
  assert.strictEqual(a.history.length, r.round);
});
t('online: the view tells a waiting human how long they have, and nobody else', () => {
  const seats = [{ name: 'A' }, { name: 'B' }].concat(pickBots(2, 2, ['A', 'B']));
  const r = fakeRoom(4, seats, { turnTimeoutMs: 15000, claimTimeoutMs: 6000, nextRoundMs: 8000 });
  const seen = [];
  r.on(() => { const v = r.view(r.s.turn); if (r.s.phase === 'turn' && !r.seats[r.s.turn].bot) seen.push([v.timeLeft, r.view((r.s.turn + 1) % 4).timeLeft]); });
  r.startRound();
  r.runUntil(() => seen.length >= 3 || r.s.phase === 'over', 200000);
  assert.ok(seen.length, 'a human got a turn');
  for (const [mine, other] of seen) { assert.strictEqual(mine, 15000, 'full turn clock when the event is sent'); assert.strictEqual(other, null); }
});

t('solo: no clock', () => {
  const r = fakeRoom(3, [{ name: 'You' }].concat(pickBots(1, 3, ['You'])));
  r.startRound();
  r.runUntil(() => r.s.phase === 'turn' && r.s.turn === 0 || r.s.phase === 'over');
  assert.strictEqual(r.view(0).timeLeft, null);
});
console.log(n + ' room tests passed');
