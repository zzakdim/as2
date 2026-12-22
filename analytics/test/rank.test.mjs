import test from 'node:test';
import assert from 'node:assert/strict';
import { checkScore, submit, standing, cleanupSql, cleanupDay, MIN_PLAYERS } from '../worker/src/rank.js';
import { makeD1 } from './d1.mjs';

const APPS = ['pupblast', 'molepatch'];
const NOW = Date.parse('2026-12-16T12:00:00Z');
const U = (i) => i.toString(16).padStart(64, '0');
const score = (over = {}) => ({ app: 'molepatch', user: U(1), board: 'daily:2026-12-16', score: 150, ...over });

test('scores are checked: known app and board, a nearby day, a sane number', () => {
  assert.equal(checkScore(score(), APPS, NOW).error, undefined);
  assert.equal(checkScore(score({ board: 'daily:2026-12-15' }), APPS, NOW).error, undefined); // player's date behind UTC
  assert.equal(checkScore(score({ board: 'daily:2026-12-17' }), APPS, NOW).error, undefined);
  assert.equal(checkScore(score({ board: 'levels', score: 12 }), APPS, NOW).error, undefined);
  assert.equal(checkScore(score({ app: 'pupblast' }), APPS, NOW).error, 'unknown app'); // no boards there
  assert.equal(checkScore(score({ app: 'other' }), APPS, NOW).error, 'unknown app');
  assert.equal(checkScore(score({ user: 'bob@example.com' }), APPS, NOW).error, 'bad user');
  assert.equal(checkScore(score({ board: 'daily:2026-12-01' }), APPS, NOW).error, 'closed board');
  assert.equal(checkScore(score({ board: 'daily' }), APPS, NOW).error, 'unknown board');
  assert.equal(checkScore(score({ board: 'levels:2026-12-16' }), APPS, NOW).error, 'unknown board');
  assert.equal(checkScore(score({ board: 'constructor' }), APPS, NOW).error, 'unknown board');
  assert.equal(checkScore(score({ score: 1 }), APPS, NOW).error, 'bad score');
  assert.equal(checkScore(score({ score: '150' }), APPS, NOW).error, 'bad score');
  assert.equal(checkScore(score({ board: 'levels', score: 5000 }), APPS, NOW).error, 'bad score');
});

test('a ranking needs enough players, and ties count against you', () => {
  assert.deepEqual(standing({ players: MIN_PLAYERS - 1, ahead: 0, tied: 1 }), { players: MIN_PLAYERS - 1, top: null, beat: null });
  assert.deepEqual(standing({ players: 100, ahead: 0, tied: 1 }), { players: 100, top: 1, beat: 99 });
  assert.deepEqual(standing({ players: 100, ahead: 11, tied: 1 }), { players: 100, top: 12, beat: 88 });
  assert.deepEqual(standing({ players: 100, ahead: 0, tied: 100 }), { players: 100, top: 100, beat: 0 });
  assert.deepEqual(standing({ players: 3000, ahead: 0, tied: 1 }), { players: 3000, top: 1, beat: 99 });
});

test('daily times: faster is better, each install keeps its best, test data apart', async () => {
  const db = makeD1();
  const send = (user, secs, extra = {}) => submit(db, checkScore(score({ user: U(user), score: secs, ...extra }), APPS, NOW), NOW);
  for (let i = 1; i <= 19; i++) await send(i, 100 + i * 10); // 110..290 seconds
  const me = await send(20, 125); // third fastest of 20
  assert.deepEqual(me, { players: 20, top: 15, beat: 85 });
  assert.deepEqual(await send(20, 400), me); // a slower replay doesn't lower the best
  assert.deepEqual(await send(20, 105), { players: 20, top: 5, beat: 95 }); // a faster one does
  await send(99, 50, { test: true });
  assert.deepEqual(await send(20, 105), { players: 20, top: 5, beat: 95 }); // the test score isn't counted
  const rows = db.raw.prepare("SELECT COUNT(*) AS n FROM scores WHERE user = ?").get(U(20));
  assert.equal(rows.n, 1);
  // the same install in test mode gets its own row and doesn't touch the real one
  await send(20, 60, { test: true });
  assert.deepEqual(await send(20, 105), { players: 20, top: 5, beat: 95 });
  assert.equal(db.raw.prepare("SELECT score FROM scores WHERE user = ? AND test = 0").get(U(20)).score, 105);
});

test('levels cleared: more is better; a small board gives no ranking yet', async () => {
  const db = makeD1();
  const send = (user, n) => submit(db, checkScore(score({ board: 'levels', user: U(user), score: n }), APPS, NOW), NOW);
  assert.deepEqual(await send(1, 30), { players: 1, top: null, beat: null });
  for (let i = 2; i <= 40; i++) await send(i, i % 10 + 1); // 1..10 levels
  assert.deepEqual(await send(1, 30), { players: 40, top: 3, beat: 97 });
  const low = await send(2, 3); // 3 levels: 29 players have more, 4 the same (users 2, 12, 22, 32)
  assert.deepEqual(low, { players: 40, top: 83, beat: 17 });
});

test('old daily boards are cleaned up, the levels board is kept', async () => {
  const db = makeD1();
  const old = Date.parse('2026-10-01T12:00:00Z');
  await submit(db, checkScore(score({ board: 'daily:2026-10-01' }), APPS, old), old);
  await submit(db, checkScore(score({ board: 'levels', score: 4 }), APPS, old), old);
  await db.prepare(cleanupSql()).bind(cleanupDay(NOW)).run();
  assert.deepEqual(db.raw.prepare('SELECT board FROM scores').all().map((r) => r.board), ['levels']);
});

test('weekly boards are named by the Monday of the current week', () => {
  assert.equal(checkScore(score({ board: 'weekly:2026-12-14', score: 900 }), APPS, NOW).error, undefined); // NOW is Wednesday
  assert.equal(checkScore(score({ board: 'weekly:2026-12-07', score: 900 }), APPS, NOW).error, 'closed board');
  assert.equal(checkScore(score({ board: 'weekly:2026-12-16', score: 900 }), APPS, NOW).error, 'closed board');
  const mon = Date.parse('2026-12-14T02:00:00Z'); // player still on Sunday locally
  assert.equal(checkScore(score({ board: 'weekly:2026-12-07', score: 900 }), APPS, mon).error, undefined);
  assert.equal(checkScore(score({ board: 'weekly:2026-12-14', score: 5 }), APPS, NOW).error, 'bad score');
});
