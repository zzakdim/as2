const test = require('node:test');
const assert = require('node:assert');
global.window = global;
const Reminders = require('../www/js/reminders.js');
const State = require('../www/js/state.js');

// Wednesday 2026-12-09, 14:00 local time.
const WED = new Date(2026, 11, 9, 14, 0).getTime();
const dayOf = (ms) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(WED).setHours(0, 0, 0, 0)) / 86400000);

test('reminders: tomorrow, Monday, then day 3, 7, 14 and 30, one a day, then nothing', () => {
  const s = State.freshState();
  s.notify.hour = 19;
  const p = Reminders.plan(s, WED, { buddy: 'Rex' });
  assert.deepStrictEqual(p.map((r) => [r.id, dayOf(r.at)]), [['daily', 1], ['back3', 3], ['weekly', 5], ['back7', 7], ['back14', 14], ['back30', 30]]);
  assert.ok(p.every((r) => new Date(r.at).getHours() === 19));
  assert.match(p.find((r) => r.id === 'back3').title, /Rex misses you/);
  assert.strictEqual(new Set(p.map((r) => dayOf(r.at))).size, p.length, 'never two on one day');
});

test('reminders: Monday wins a day it shares, and the streak shows once it counts', () => {
  const sat = new Date(2026, 11, 12, 9).getTime(); // Saturday: Monday is 2 days out, day 3 is Tuesday
  const s = State.freshState();
  s.daily.streak = 4;
  const p = Reminders.plan(s, sat, {});
  assert.deepStrictEqual(p.map((r) => r.id).slice(0, 3), ['daily', 'weekly', 'back3']);
  assert.match(p[0].body, /5-day streak/);
  const sun = new Date(2026, 11, 13, 9).getTime(); // Monday is tomorrow: the weekly dig takes that day
  assert.deepStrictEqual(Reminders.plan(State.freshState(), sun, {}).map((r) => r.id).slice(0, 2), ['weekly', 'back3']);
});

test('reminders: sent at the usual play hour, kept to daytime', () => {
  assert.strictEqual(Reminders.sendHour(23.6), 20);
  assert.strictEqual(Reminders.sendHour(6), 10);
  assert.strictEqual(Reminders.sendHour(null), 19);
  const s = State.freshState();
  Reminders.notePlay(s, new Date(2026, 11, 9, 8).getTime());
  assert.strictEqual(s.notify.hour, 8);
  Reminders.notePlay(s, new Date(2026, 11, 10, 18).getTime());
  assert.ok(s.notify.hour > 8 && s.notify.hour < 18, 'one late session only nudges it');
});

test('reminders: translated through t()', () => {
  const t = (x) => ({ '{0} misses you': '{0} vermisst dich' }[x] || x);
  const p = Reminders.plan(State.freshState(), WED, { t, buddy: 'Mochi' });
  assert.strictEqual(p.find((r) => r.id === 'back3').title, 'Mochi vermisst dich');
});

test('reminders: off means everything pending is cancelled; on schedules the plan', async () => {
  const calls = [];
  const plugin = { cancelAll: async () => calls.push('cancel'), schedule: async (o) => calls.push(o.items.length) };
  const r = Reminders.create({ plugin });
  const s = State.freshState();
  await r.sync(s, WED, {});
  s.notify.on = true;
  await r.sync(s, WED, {});
  assert.deepStrictEqual(calls, ['cancel', 6]);
  assert.strictEqual(Reminders.create({}).available, false);
});

test('comeback gift: a free dig after 7+ calendar days away, once', () => {
  const s = State.freshState();
  assert.strictEqual(State.comebackGift(s, WED), false, 'a new install gets nothing');
  State.rollDaily(s, new Date(2026, 11, 2, 23).getTime()); // last seen late on the 2nd
  assert.strictEqual(State.comebackGift(s, new Date(2026, 11, 8, 23).getTime()), false, '6 days');
  assert.strictEqual(State.comebackGift(s, new Date(2026, 11, 9, 9).getTime()), true, '7 calendar days, even if under 7×24h');
  assert.strictEqual(s.tokens.dig, 1);
  State.rollDaily(s, new Date(2026, 11, 9, 9).getTime());
  assert.strictEqual(State.comebackGift(s, new Date(2026, 11, 9, 10).getTime()), false, 'not twice');
  assert.deepStrictEqual(State.normalize(JSON.parse(JSON.stringify({ bones: 5 }))).notify, { on: false, asked: 0, hour: null }, 'old saves get the field');
});
