import test from 'node:test';
import assert from 'node:assert/strict';
import { checkInvite, cleanCode, makeCode, status, redeem, ALPHABET } from '../worker/src/invite.js';
import { makeD1 } from './d1.mjs';

const APPS = ['pupblast', 'molepatch'];
const NOW = Date.parse('2026-12-17T12:00:00Z');
const U = (i) => i.toString(16).padStart(64, '0');
const who = (i) => checkInvite({ app: 'molepatch', user: U(i) }, APPS, 'code');
const use = (i, code) => checkInvite({ app: 'molepatch', user: U(i), code }, APPS, 'redeem');

test('requests are checked', () => {
  assert.equal(who(1).error, undefined);
  assert.equal(checkInvite({ app: 'pupblast', user: U(1) }, APPS, 'code').error, 'unknown app');
  assert.equal(checkInvite({ app: 'molepatch', user: 'me' }, APPS, 'code').error, 'bad user');
  assert.equal(use(1, 'nope').error, 'unknown code');
  assert.equal(cleanCode(' k7q-x2m '), 'K7QX2M');
  assert.equal(cleanCode('K7QX2O'), null); // O is never issued
});

test('one code per install, made on first ask, with no look-alike letters', async () => {
  const db = makeD1();
  assert.deepEqual(await status(db, who(1)), { code: null, friends: 0 });
  const a = await makeCode(db, who(1), NOW);
  assert.match(a.code, new RegExp(`^[${ALPHABET}]{6}$`));
  assert.deepEqual(await makeCode(db, who(1), NOW), a);
  assert.deepEqual(await status(db, who(1)), { code: a.code, friends: 0 });
  assert.notEqual((await makeCode(db, who(2), NOW)).code, a.code);
});

test('a taken code is skipped', async () => {
  const db = makeD1();
  let n = 0;
  const fixed = (k) => () => new Uint8Array(6).fill(k);
  await makeCode(db, who(1), NOW, fixed(0)); // AAAAAA
  const second = await makeCode(db, who(2), NOW, () => fixed(n++ === 0 ? 0 : 1)());
  assert.equal(second.code, 'BBBBBB');
});

test('redeeming: both sides counted once, own code and second codes refused', async () => {
  const db = makeD1();
  const { code } = await makeCode(db, who(1), NOW);
  const other = (await makeCode(db, who(9), NOW)).code;
  assert.deepEqual(await redeem(db, use(1, code), NOW), { error: 'own code' });
  assert.deepEqual(await redeem(db, use(2, code.toLowerCase()), NOW), { ok: true });
  assert.deepEqual(await redeem(db, use(2, code), NOW), { ok: true }); // a retry of the same code is fine
  assert.deepEqual(await redeem(db, use(2, other), NOW), { error: 'already redeemed' });
  assert.deepEqual(await redeem(db, use(3, 'ZZZZZZ'), NOW), { error: 'unknown code' });
  await redeem(db, use(3, code), NOW);
  assert.deepEqual(await status(db, who(1)), { code, friends: 2 });
  assert.equal((await status(db, who(9))).friends, 0);
});
