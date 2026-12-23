import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { checkBottle, trade, cleanupSql, cleanupDay, GIVE } from '../worker/src/bottle.js';
import { makeD1 } from './d1.mjs';
const require = createRequire(import.meta.url);
require('../../wrackline/game/sim.js'); const Run = require('../../wrackline/game/run.js');

const APPS = ['wrackline', 'molepatch'], NOW = Date.parse('2026-12-22T12:00:00Z'), U = (i) => i.toString(16).padStart(64, '0');
const code = (levels = 9, name = 'salty_crab') => Run.pack({ name, levels, beach: 'gull', captain: 'mo', hand: ['nipper', 'decor'], ranks: { nipper: 3 }, mods: { ice: 1 } });
const send = (over = {}) => ({ app: 'wrackline', user: U(1), code: code(), ...over });

test('only real castles from known games get in', () => {
  assert.equal(checkBottle(send(), APPS).levels, 9);
  assert.equal(checkBottle(send({ code: undefined }), APPS).code, null);
  assert.equal(checkBottle(send({ app: 'molepatch' }), APPS).error, 'unknown app');
  assert.equal(checkBottle(send({ user: 'bob' }), APPS).error, 'bad user');
  for (const bad of ['hello', 7, code() + ' visit my site', code().replace('salty_crab', '<b>hi</b>'), 'CRAB1~a~0~0~0~0111~-~aa']) assert.equal(checkBottle(send({ code: bad }), APPS).error, 'bad code');
  const every = Object.fromEntries(Object.keys(Run.CHARMS).map((k) => [k, Run.CHARMS[k].max]));
  assert.equal(checkBottle(send({ code: Run.pack({ name: 'x', levels: 999, hand: Run.UNIT_KEYS.slice(-8), ranks: {}, mods: every }) }), APPS).levels, 999); // the biggest castle there can be
});

test('each install keeps its best, and gets other people\'s only', async () => {
  const db = makeD1(), go = (o) => trade(db, checkBottle(send(o), APPS), NOW);
  assert.deepEqual(await go(), { bottles: [] });
  assert.deepEqual(await go({ user: U(2), code: code(4, 'BigClam') }), { bottles: [code()] });
  await go({ code: code(3) }); assert.deepEqual((await go({ user: U(3), code: null })).bottles.sort(), [code(), code(4, 'BigClam')].sort());
  await go({ user: U(4), test: true, code: code(30) }); assert.equal((await go({ user: U(3), code: null })).bottles.length, 2);
  for (let i = 10; i < 40; i++) await go({ user: U(i) }); assert.equal((await go()).bottles.length, GIVE);
  await db.prepare(cleanupSql()).bind(cleanupDay(NOW + 200 * 86400000)).run(); assert.deepEqual(await go({ user: U(3), code: null }), { bottles: [] });
});
