import test from 'node:test';
import assert from 'node:assert/strict';
import { normalize, LIMITS } from '../worker/src/ingest.js';
import * as Q from '../worker/src/queries.js';
import { makeD1 } from './d1.mjs';

const APPS = ['pupblast', 'molepatch'];
const NOW = Date.parse('2026-12-16T12:00:00Z');
const U = (c) => c.repeat(64);
const batch = (over = {}) => ({
  app: 'pupblast', user: U('a'), first: '2026-12-10',
  ctx: { p: 'iOS', os: '18.2', m: 'iPhone15,2', l: 'en-US', r: 'us', test: false },
  events: [{ type: 'level_win', t: NOW, sid: 's1', v: '1.7', n: 120, p: { level: 12, stars: 3, nested: { x: 1 } } }],
  ...over,
});

test('a good batch becomes rows, trimmed and anonymous', () => {
  const { rows, error } = normalize(batch(), APPS, NOW);
  assert.equal(error, undefined);
  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.day, '2026-12-16');
  assert.equal(r.lang, 'en');
  assert.equal(r.region, 'US');
  assert.equal(r.value, 120);
  assert.equal(r.first_day, '2026-12-10');
  assert.deepEqual(JSON.parse(r.props), { level: '12', stars: '3' }); // nested objects dropped
  assert.equal(Object.keys(r).some((k) => /ip|country|city/i.test(k)), false);
});

test('bad batches are refused', () => {
  assert.equal(normalize(batch({ app: 'other' }), APPS, NOW).error, 'unknown app');
  assert.equal(normalize(batch({ user: 'bob@example.com' }), APPS, NOW).error, 'bad user');
  assert.equal(normalize(batch({ events: [] }), APPS, NOW).error, 'no events');
  assert.equal(normalize(batch({ events: Array(LIMITS.events + 1).fill({ type: 'x' }) }), APPS, NOW).error, 'too many events');
  assert.equal(normalize([], APPS, NOW).error, 'not an object');
});

test('single bad events are skipped and wild clocks are clamped', () => {
  const { rows } = normalize(batch({ events: [{ type: 'bad type!' }, { type: 'ok', t: 1 }, { type: 'later', t: NOW + 9e9 }] }), APPS, NOW);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((r) => r.ts === NOW));
});

test('props are capped in count and length', () => {
  const p = {};
  for (let i = 0; i < 40; i++) p['k' + i] = 'x'.repeat(200);
  const { rows } = normalize(batch({ events: [{ type: 'e', t: NOW, p }] }), APPS, NOW);
  const props = JSON.parse(rows[0].props);
  assert.equal(Object.keys(props).length, LIMITS.props);
  assert.equal(props.k0.length, LIMITS.valueLen);
});

const COLS = ['app', 'day', 'ts', 'received', 'user', 'session', 'type', 'version', 'platform', 'os', 'model', 'lang', 'region', 'first_day', 'value', 'test', 'props'];
function insert(db, rows) {
  const stmt = db.prepare(`INSERT INTO events (${COLS.join(',')}) VALUES (${COLS.map(() => '?').join(',')})`);
  return db.batch(rows.map((r) => stmt.bind(...COLS.map((c) => (r[c] === undefined ? null : r[c])))));
}
const ev = (user, day, type, extra = {}) => ({
  app: 'pupblast', day, ts: Date.parse(day), received: NOW, user, session: user + day, type, version: '1.7',
  platform: 'iOS', first_day: extra.first || day, test: 0, value: extra.value ?? null, props: extra.props ? JSON.stringify(extra.props) : null,
});

test('dashboard queries: daily players, retention, breakdowns', async () => {
  const db = makeD1();
  await insert(db, [
    // a: installed Dec 1, back on Dec 2 and Dec 8. b: installed Dec 1, never back. c: installed Dec 15.
    ev(U('a'), '2026-12-01', 'app_open'), ev(U('a'), '2026-12-01', 'level_start', { props: { level: 1 } }),
    ev(U('a'), '2026-12-01', 'level_win', { props: { level: 1 }, value: 3 }),
    ev(U('a'), '2026-12-02', 'level_start', { first: '2026-12-01', props: { level: 2 } }),
    ev(U('a'), '2026-12-08', 'app_open', { first: '2026-12-01' }),
    ev(U('b'), '2026-12-01', 'app_open'), ev(U('b'), '2026-12-01', 'level_start', { props: { level: 1 } }),
    ev(U('c'), '2026-12-15', 'app_open'),
    { ...ev(U('d'), '2026-12-15', 'app_open'), test: 1 },
    { ...ev(U('e'), '2026-12-15', 'app_open'), app: 'molepatch' },
  ]);
  const p = Q.params(new URL('https://x/api/summary?app=pupblast&days=30'), APPS, '2026-12-16');
  assert.equal(p.from, '2026-11-17');

  const days = await Q.overview(db, p);
  assert.deepEqual(days.map((d) => [d.day, d.active, d.new]), [['2026-12-01', 2, 2], ['2026-12-02', 1, 0], ['2026-12-08', 1, 0], ['2026-12-15', 1, 1]]);

  const t = await Q.totals(db, p);
  assert.equal(t.users, 3); // test install and other game left out
  assert.equal(t.new, 3);

  const ret = await Q.retention(db, p, '2026-12-16');
  const dec1 = ret.find((r) => r.day === '2026-12-01');
  assert.deepEqual([dec1.size, dec1.d1, dec1.d3, dec1.d7, dec1.d14, dec1.d30], [2, 1, 0, 1, 1 - 1, null]);
  const dec15 = ret.find((r) => r.day === '2026-12-15');
  assert.deepEqual([dec15.size, dec15.d1, dec15.d3], [1, 1 - 1, null]);

  const types = await Q.eventTypes(db, p);
  assert.equal(types.find((r) => r.type === 'app_open').count, 4);

  const lv = await Q.breakdown(db, p, 'level_start', 'level');
  assert.deepEqual(lv.map((r) => [r.value, r.count, r.users]).sort(), [[1, 2, 2], [2, 1, 1]]);
  const ver = await Q.breakdown(db, p, '', 'version');
  assert.equal(ver[0].value, '1.7');
  await assert.rejects(() => Q.breakdown(db, p, 'x', "level') OR 1=1 --"));

  assert.deepEqual(await Q.propKeys(db, p, 'level_win'), ['level']);
  const testOnly = Q.params(new URL('https://x/api/summary?app=pupblast&test=1'), APPS, '2026-12-16');
  assert.equal((await Q.totals(db, testOnly)).users, 1);
});
