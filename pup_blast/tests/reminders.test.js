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
  const p = Reminders.plan(s, WED, { buddy: 'Rex', events: [] });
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

test('reminders: a new player is told about the free dig on day two, and still on day three', () => {
  const s = State.freshState();
  State.rollDaily(s, WED);
  assert.deepStrictEqual([s.daily.unclaimed.bones, s.daily.unclaimed.dig], [50, undefined]);
  const p = Reminders.plan(s, WED, { buddy: 'Rex', events: [] });
  assert.strictEqual(p[0].title, 'Your free dig is ready');
  assert.match(p.find((r) => r.id === 'back3').body, /free dig/);
  State.rollDaily(s, WED + 86400000);
  assert.deepStrictEqual(s.daily.unclaimed, { day: 2, bones: 60, dig: 1 });
  assert.strictEqual(Reminders.plan(s, WED + 86400000, { events: [] })[0].title, 'Daily treats are ready');
  for (let d = 2; d <= 8; d++) State.rollDaily(s, WED + d * 86400000);
  assert.deepStrictEqual(s.daily.unclaimed, { day: 2, bones: 60 }, 'only in the first week');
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
  await r.sync(s, WED, { events: [] });
  s.notify.on = true;
  await r.sync(s, WED, { events: [] });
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

test('reminders: an event start comes first on its day, and its last day only while the pup is not won', () => {
  const Event = require('../www/js/event.js');
  const ev = Event.EVENTS.find((e) => e.id === 'love2027');
  const now = new Date(2027, 0, 20, 12).getTime(); // Wednesday Jan 20: Feb 7 is 18 days out, Feb 21 is 32
  const s = State.freshState();
  const dayFrom = (ms) => Math.round((new Date(ms).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
  let p = Reminders.plan(s, now, {});
  const start = p.find((r) => r.id === 'event-start:love2027');
  assert.ok(start, 'start reminder planned');
  assert.strictEqual(dayFrom(start.at), 18);
  assert.match(start.title, /Puppy Love starts today/);
  assert.match(start.body, /hearts.*Cupid/);
  assert.ok(!p.some((r) => r.id === 'event-end:love2027'), 'the last day is past the 30-day plan');
  const mid = new Date(2027, 1, 10, 12).getTime(); // live, 11 days to go
  s.events = { love2027: { pts: 50, claimed: [] } };
  p = Reminders.plan(s, mid, {});
  const end = p.find((r) => r.id === 'event-end:love2027');
  assert.ok(end);
  assert.strictEqual(new Date(end.at).getDate(), 21);
  assert.match(end.body, /140 more hearts to win Cupid/);
  s.events.love2027.pts = ev.track.find((st) => st.pup).at;
  assert.ok(!Reminders.plan(s, mid, {}).some((r) => r.id === 'event-end:love2027'), 'no nag once Cupid is won');
});
