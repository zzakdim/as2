const test = require('node:test');
const assert = require('node:assert');
const Core = require('../www/js/core.js');
const State = require('../www/js/state.js');
const Challenge = require('../www/js/challenge.js');

test('weekly challenge: weeks turn over Monday 00:00 UTC, the same board everywhere', () => {
  const mon = Date.UTC(2027, 1, 1); // Monday Feb 1 2027
  assert.strictEqual(new Date(mon).getUTCDay(), 1);
  const w = Challenge.week(mon);
  assert.strictEqual(Challenge.week(mon - 1), w - 1);
  assert.strictEqual(Challenge.week(mon + 7 * 86400000 - 1), w);
  assert.strictEqual(Challenge.weekStart(w), mon);
  assert.strictEqual(Challenge.daysLeft(mon), 7);
  assert.strictEqual(Challenge.daysLeft(mon + 6.5 * 86400000), 1);
  assert.deepStrictEqual(Challenge.forWeek(w), Challenge.forWeek(w), 'same week, same board');
  assert.notDeepStrictEqual(Challenge.forWeek(w).start, Challenge.forWeek(w + 1).start);
});

test('weekly challenge boards: twists rotate, the middle is open, no full lines, the first deal matches', () => {
  const seen = new Set();
  for (let w = 300; w < 330; w++) {
    const ch = Challenge.forWeek(w);
    seen.add(ch.twist.id);
    assert.strictEqual(ch.start.length, 8);
    for (const [y, x] of [[3, 3], [3, 4], [4, 3], [4, 4]]) assert.strictEqual(ch.start[y][x], '.');
    for (let r = 0; r < 8; r++) assert.ok([...ch.start[r]].some((c) => c === '.'), `week ${w} row ${r} not full`);
    for (let c = 0; c < 8; c++) assert.ok(ch.start.some((row) => row[c] === '.'), `week ${w} col ${c} not full`);
    assert.ok(ch.start.join('').includes(ch.twist.ch));
    const a = Core.createGame(ch.seed, { start: ch.start, suds: ch.suds });
    const b = Core.createGame(ch.seed, { start: ch.start, suds: ch.suds });
    assert.ok(a.tray.every(Boolean), 'a full first deal');
    assert.deepStrictEqual(JSON.stringify(a.tray), JSON.stringify(b.tray), 'everyone gets the same first pieces');
    assert.ok(!Core.isGameOver(a), `week ${w} starts playable`);
  }
  assert.strictEqual(seen.size, Challenge.TWISTS.length);
});

test('weekly challenge record: best per week, first finish pays once, a new week starts fresh', () => {
  const s = State.freshState();
  const bones = s.bones;
  let r = Challenge.finish(s, 400, 300, true);
  assert.deepStrictEqual(r, { best: true, bones: 0 }, 'leaving mid-run keeps the score but pays no prize');
  assert.ok(Challenge.prizeWaiting(s, 400));
  r = Challenge.finish(s, 400, 900);
  assert.deepStrictEqual(r, { best: true, bones: Challenge.FIRST_BONES });
  assert.strictEqual(s.bones, bones + Challenge.FIRST_BONES);
  r = Challenge.finish(s, 400, 700);
  assert.deepStrictEqual(r, { best: false, bones: 0 });
  assert.strictEqual(Challenge.record(s, 400).best, 900);
  assert.strictEqual(Challenge.record(s, 400).runs, 3);
  assert.ok(!Challenge.prizeWaiting(s, 400));
  // Next week: fresh best, a new prize.
  assert.strictEqual(Challenge.record(s, 401).best, 0);
  assert.ok(Challenge.prizeWaiting(s, 401));
  Challenge.finish(s, 401, 50);
  // Clock moved back to week 400: the record resets but the prize isn't paid again.
  assert.ok(!Challenge.prizeWaiting(s, 400));
  assert.strictEqual(Challenge.finish(s, 400, 10).bones, 0);
  // Survives a save round trip, and junk is cleaned.
  const back = State.normalize(JSON.parse(JSON.stringify(s)));
  assert.strictEqual(Challenge.record(back, 400).lastPaid, 401);
  const bad = State.normalize({ challenge: { week: 5, best: 'x', runs: -3, lastPaid: 'y' } });
  assert.deepStrictEqual(Challenge.record(bad, 5), { week: 5, best: 0, runs: 0, lastPaid: -1 });
});
