const test = require('node:test');
const assert = require('node:assert');
const Pups = require('../www/js/pups.js');
const Gacha = require('../www/js/gacha.js');
const State = require('../www/js/state.js');
const Event = require('../www/js/event.js');

const WINTER = Event.EVENTS.find((e) => e.id === 'winter2026');
const at = (y, m, d, h) => new Date(y, m - 1, d, h || 12).getTime();
const grant = (s) => (p) => Gacha.grant(s, p);

test('Winter Pups runs Dec 30 to Jan 18 local time, teased a week before, claimable a week after', () => {
  assert.strictEqual(Event.phase(WINTER, at(2026, 12, 22)), 'off');
  assert.strictEqual(Event.phase(WINTER, at(2026, 12, 23)), 'soon');
  assert.strictEqual(Event.phase(WINTER, at(2026, 12, 29, 23)), 'soon');
  assert.strictEqual(Event.phase(WINTER, at(2026, 12, 30, 0)), 'live');
  assert.strictEqual(Event.phase(WINTER, at(2027, 1, 18, 23)), 'live');
  assert.strictEqual(Event.phase(WINTER, at(2027, 1, 19, 0)), 'claim');
  assert.strictEqual(Event.phase(WINTER, at(2027, 1, 25, 23)), 'claim');
  assert.strictEqual(Event.phase(WINTER, at(2027, 1, 26)), 'off');
  assert.strictEqual(Event.current(at(2026, 12, 1)), null);
  assert.strictEqual(Event.phase(WINTER, at(2026, 6, 1), 'live'), 'live'); // dev preview
});

test('days left counts calendar days, the last day as 1', () => {
  assert.strictEqual(Event.daysLeft(WINTER, at(2026, 12, 29)), 1); // starts tomorrow
  assert.strictEqual(Event.daysLeft(WINTER, at(2026, 12, 30)), 20);
  assert.strictEqual(Event.daysLeft(WINTER, at(2027, 1, 18, 22)), 1);
});

test('Flurry is a limited Legendary with Avalanche, and never comes from a dig', () => {
  const flurry = Pups.BY_ID[WINTER.pup];
  assert.strictEqual(flurry.rarity, 'legendary');
  assert.strictEqual(flurry.power, 'avalanche');
  assert.strictEqual(flurry.limited, 'winter2026');
  const s = State.freshState();
  let seed = 1;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 400; k++) Gacha.pull(s, rng, { rarity: 'legendary' });
  assert.ok(!s.pups.flurry);
  assert.ok(s.pups.sunny && s.pups.cosmo);
});

test('snowflakes come from lines cleared, only while the event is live', () => {
  const s = State.freshState();
  assert.strictEqual(Event.earn(s, WINTER, 10, at(2026, 12, 25)), 0);
  assert.strictEqual(Event.earn(s, WINTER, 10, at(2027, 1, 2)), 10 * WINTER.perLine);
  assert.strictEqual(Event.earn(s, WINTER, 7, at(2027, 1, 20)), 0);
  assert.strictEqual(Event.record(s, WINTER).pts, 10 * WINTER.perLine);
});

test('the track pays each step once, Flurry included, and claims close after the claim window', () => {
  const s = State.freshState();
  const live = at(2027, 1, 5);
  const pupAt = WINTER.track.find((x) => x.pup).at;
  Event.record(s, WINTER).pts = pupAt;
  const ready = Event.claimable(s, WINTER);
  assert.deepStrictEqual(ready, WINTER.track.map((x, k) => k).filter((k) => WINTER.track[k].at <= pupAt));
  const bones = s.bones, digs = s.tokens.dig;
  for (const k of ready) assert.ok(Event.claim(s, WINTER, k, grant(s), live));
  assert.ok(s.pups.flurry, 'Flurry joined');
  assert.strictEqual(s.bones, bones + WINTER.track.filter((x) => x.at <= pupAt).reduce((a, x) => a + (x.bones || 0), 0));
  assert.strictEqual(s.tokens.dig, digs + 1);
  assert.strictEqual(Event.claim(s, WINTER, ready[0], grant(s), live), null, 'no double claim');
  assert.deepStrictEqual(Event.claimable(s, WINTER), []);
  // A step not reached yet can't be claimed.
  const next = WINTER.track.findIndex((x) => x.at > pupAt);
  assert.strictEqual(Event.claim(s, WINTER, next, grant(s), live), null);
  // Reached during the event, claimed in the week after: fine. After that: gone.
  Event.record(s, WINTER).pts = WINTER.track[next].at;
  assert.strictEqual(Event.claim(s, WINTER, next, grant(s), at(2027, 2, 10)), null);
  assert.ok(Event.claim(s, WINTER, next, grant(s), at(2027, 1, 22)));
});

test('the whole track takes Flurry from level 1 to 2 with a copy toward 3', () => {
  const s = State.freshState();
  Event.record(s, WINTER).pts = 10000;
  for (const k of Event.claimable(s, WINTER)) Event.claim(s, WINTER, k, grant(s), at(2027, 1, 10));
  const copies = WINTER.track.filter((x) => x.pup).length;
  assert.strictEqual(copies, 4);
  assert.deepStrictEqual(s.pups.flurry, { level: 2, dupes: 1 }); // legendary: 2 copies a level
});

test('event progress survives a save round trip, and bad records are cleaned', () => {
  const s = State.freshState();
  Event.record(s, WINTER).pts = 42;
  Event.record(s, WINTER).claimed.push(0);
  const back = State.normalize(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(Event.record(back, WINTER), { pts: 42, claimed: [0] });
  const bad = State.normalize({ events: { winter2026: { pts: 'lots', claimed: [99, 'x', 1] } } });
  assert.deepStrictEqual(Event.record(bad, WINTER), { pts: 0, claimed: [1] });
  assert.deepStrictEqual(State.normalize({}).events, {});
});

test('the Kennel shows Flurry while the event is on or once she is yours', () => {
  const s = State.freshState();
  const flurry = Pups.BY_ID.flurry;
  assert.strictEqual(Event.pupVisible(flurry, s, at(2026, 12, 1)), false);
  assert.strictEqual(Event.pupVisible(flurry, s, at(2026, 12, 26)), true);
  assert.strictEqual(Event.pupVisible(flurry, s, at(2027, 3, 1)), false);
  s.pups.flurry = { level: 1, dupes: 0 };
  assert.strictEqual(Event.pupVisible(flurry, s, at(2027, 3, 1)), true);
  assert.strictEqual(Event.pupVisible(Pups.BY_ID.mochi, s, at(2027, 3, 1)), true);
});

const LOVE = Event.EVENTS.find((e) => e.id === 'love2027');
test('Puppy Love runs Feb 7 to 21 2027, after Winter Pups is fully over, with Cupid (Herd) and hearts', () => {
  assert.strictEqual(Event.phase(LOVE, at(2027, 1, 31, 12)), 'soon');
  assert.strictEqual(Event.phase(LOVE, at(2027, 1, 30, 12)), 'off');
  assert.strictEqual(Event.phase(LOVE, at(2027, 2, 7, 0)), 'live');
  assert.strictEqual(Event.phase(LOVE, at(2027, 2, 21, 23)), 'live');
  assert.strictEqual(Event.phase(LOVE, at(2027, 2, 22, 0)), 'claim');
  assert.strictEqual(Event.current(at(2027, 2, 10)).ev, LOVE);
  assert.strictEqual(Event.current(at(2027, 1, 10)).ev, WINTER);
  // Events never overlap, so the home screen always shows one card.
  const span = (e) => [new Date(e.start[0], e.start[1] - 1, e.start[2] - e.teaseDays), new Date(e.end[0], e.end[1] - 1, e.end[2] + 1 + e.claimDays)];
  const [, wEnd] = span(WINTER), [lStart] = span(LOVE);
  assert.ok(wEnd <= lStart, 'Winter Pups claim week ends before the Puppy Love teaser');
  const cupid = Pups.BY_ID[LOVE.pup];
  assert.strictEqual(cupid.rarity, 'legendary');
  assert.strictEqual(cupid.power, 'herd');
  assert.strictEqual(cupid.limited, 'love2027');
  assert.strictEqual(Event.tokens(LOVE, 1), 'heart');
  assert.strictEqual(Event.tokens(LOVE, 7), 'hearts');
  assert.strictEqual(Event.tokens(WINTER, 2), 'snowflakes');
  for (const e of Event.EVENTS) assert.ok(e.track.every((st, k) => k === 0 || st.at > e.track[k - 1].at), `${e.id} track goes up`);
});

test('a dev preview can pick one event: "live:love2027" shows Puppy Love and nothing else', () => {
  assert.strictEqual(Event.current(at(2026, 6, 1), 'live:love2027').ev, LOVE);
  assert.strictEqual(Event.phase(WINTER, at(2026, 6, 1), 'live:love2027'), 'off');
  assert.strictEqual(Event.current(at(2026, 6, 1), 'live').ev, WINTER);
  const s = State.freshState();
  assert.strictEqual(Event.earn(s, LOVE, 10, at(2027, 2, 8)), 10);
  assert.strictEqual(Event.record(s, LOVE).pts, 10);
  assert.strictEqual(Event.record(s, WINTER).pts, 0);
});

test('the event link has something to show before the teaser: the next event, as "soon"', () => {
  assert.strictEqual(Event.current(at(2026, 12, 22)), null);
  assert.deepStrictEqual(Event.upcoming(at(2026, 12, 22)), { ev: WINTER, phase: 'soon' });
  assert.strictEqual(Event.upcoming(at(2026, 12, 30, 1)).ev.id, 'love2027'); // Winter Pups started: the live card takes over, and the next one is Puppy Love
  assert.strictEqual(Event.upcoming(at(2027, 3, 1)), null);
});
