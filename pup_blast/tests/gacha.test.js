const test = require('node:test');
const assert = require('node:assert');
const Pups = require('../www/js/pups.js');
const Gacha = require('../www/js/gacha.js');
const State = require('../www/js/state.js');
const Ads = require('../www/js/ads.js');
const { mulberry32 } = require('../www/js/core.js');

test('roster ids are unique and every rarity has pups', () => {
  const ids = new Set(Pups.ROSTER.map((p) => p.id));
  assert.strictEqual(ids.size, Pups.ROSTER.length);
  for (const r of Object.keys(Gacha.RATES)) assert.ok(Pups.ROSTER.some((p) => p.rarity === r), r);
  assert.ok(Math.abs(Object.values(Gacha.RATES).reduce((a, b) => a + b, 0) - 1) < 1e-9);
});

test('every pup renders an svg in both art styles', () => {
  for (const p of Pups.ROSTER) {
    for (const style of ['bean', 'sticker']) {
      const svg = Pups.renderPup(p, { style });
      assert.match(svg, /^<svg[\s\S]*<\/svg>$/, `${p.id} ${style}`);
      assert.ok(!/undefined|NaN/.test(svg), `${p.id} ${style}`);
    }
  }
});

test('commons and rares are all different breeds; epics and legendaries dress up one of them (event pups may be new breeds)', () => {
  const base = Pups.ROSTER.filter((p) => p.rarity === 'common' || p.rarity === 'rare');
  assert.strictEqual(new Set(base.map((p) => p.breed)).size, base.length);
  const baseBreeds = new Set(base.map((p) => p.breed));
  for (const p of Pups.ROSTER.filter((x) => x.rarity === 'epic' || x.rarity === 'legendary')) {
    assert.ok(p.limited || baseBreeds.has(p.breed), `${p.id} is a ${p.breed}`);
    assert.ok(p.look.acc && p.look.acc !== 'bandana', `${p.id} wears something`);
  }
});

test('observed rates are close to the published odds', () => {
  const state = State.freshState();
  const rng = mulberry32(7);
  const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
  const N = 50000;
  for (let i = 0; i < N; i++) counts[Gacha.pull(state, rng).rarity]++;
  // Pity raises Epic+ above the base 11%, so check commons and rares loosely and Epic+ against pity.
  assert.ok(counts.common / N > 0.5 && counts.common / N < 0.64);
  assert.ok(counts.rare / N > 0.22 && counts.rare / N < 0.29);
  assert.ok(counts.legendary / N >= 0.02);
});

test('pity guarantees Epic+ every PITY_EPIC pulls and Legendary every PITY_LEGENDARY', () => {
  const state = State.freshState();
  const alwaysCommon = () => 0.999; // rolls the lowest bucket every time
  const results = [];
  const E = Gacha.PITY_EPIC, L = Gacha.PITY_LEGENDARY;
  for (let i = 0; i < L; i++) results.push(Gacha.pull(state, alwaysCommon).rarity);
  for (let i = E - 1; i < L; i += E) assert.ok(['epic', 'legendary'].includes(results[i]), `pull ${i + 1}`);
  assert.ok(results.slice(0, E - 1).every((r) => r === 'common'), 'nothing early: pity is a safety net, not a schedule');
  assert.strictEqual(results[L - 1], 'legendary');
  assert.ok(E >= 25 && L >= 80, 'kept stingy on purpose');
});

test('duplicates refund bones and level up', () => {
  const state = State.freshState();
  state.pups = {};
  const rng = () => 0.999; // common, first pup in pool
  const first = Gacha.pull(state, rng);
  assert.ok(first.isNew);
  const bones = state.bones;
  const second = Gacha.pull(state, rng);
  assert.ok(!second.isNew && !second.leveledUp, 'a common needs 5 copies per level');
  assert.strictEqual(state.bones, bones + Pups.RARITY.common.refund);
  for (let i = 0; i < 4; i++) Gacha.pull(state, rng);
  assert.strictEqual(state.pups[first.pup.id].level, 2);
});

test('daily rollover grants a login bonus once per day and tracks streaks', () => {
  const s = State.freshState();
  const day1 = new Date(2026, 9, 15, 9).getTime();
  assert.ok(State.rollDaily(s, day1) > 0);
  assert.strictEqual(State.rollDaily(s, day1 + 3600e3), 0);
  s.daily.freePullsLeft = 0;
  const bonus2 = State.rollDaily(s, day1 + 86400e3);
  assert.strictEqual(s.daily.streak, 2);
  assert.strictEqual(bonus2, State.DAILY_LOGIN_BONES + 10);
  assert.strictEqual(s.daily.freePullsLeft, State.DAILY_FREE_PULLS);
});

test('old or broken saves load safely', () => {
  const mem = { v: '{"bones": 5, "buddy": "nope"}', getItem() { return this.v; }, setItem(k, v) { this.v = v; } };
  const s = State.load(mem);
  assert.strictEqual(s.bones, 5);
  assert.strictEqual(s.buddy, Pups.STARTER_ID);
  assert.ok(s.settings.sound);
  mem.v = '{not json';
  assert.strictEqual(State.load(mem).bones, State.STARTING_BONES);
});

test('interstitial pacing respects grace games, frequency and gap', () => {
  const s = State.freshState();
  const now = 10_000_000;
  s.stats.games = 3; s.ads.gamesSinceInterstitial = 5; // games counts the one just finished
  assert.ok(!Ads.canShowInterstitial(s, now), 'grace period covers the end of game 3');
  s.stats.games = 4;
  assert.ok(Ads.canShowInterstitial(s, now));
  Ads.noteInterstitialShown(s, now);
  s.ads.gamesSinceInterstitial = 2;
  assert.ok(!Ads.canShowInterstitial(s, now + 30_000), 'too soon');
  assert.ok(Ads.canShowInterstitial(s, now + 91_000));
  s.settings.noAds = true;
  assert.ok(!Ads.canShowInterstitial(s, now + 91_000));
});

test('weekly pull is granted once per week and respects its minimum rarity', () => {
  const s = State.freshState();
  const mon = new Date(2026, 9, 12, 10).getTime(); // Monday
  assert.ok(State.rollWeekly(s, mon));
  assert.strictEqual(s.weekly.pullsLeft, State.WEEKLY_FREE_PULLS);
  s.weekly.pullsLeft = 0;
  assert.ok(!State.rollWeekly(s, mon + 5 * 86400e3), 'same week (Saturday)');
  assert.ok(State.rollWeekly(s, mon + 7 * 86400e3), 'next Monday');
  assert.strictEqual(s.weekly.pullsLeft, State.WEEKLY_FREE_PULLS);
  const r = Gacha.pull(s, () => 0.999, { minRarity: 'rare' });
  assert.strictEqual(r.rarity, 'rare');
});

test('levels cap at 5 and duplicates past the cap still refund', () => {
  const s = State.freshState();
  s.pups = {};
  const rng = () => 0.999;
  for (let i = 0; i < 21; i++) { s.pity.sinceEpic = 0; Gacha.pull(s, rng); } // 1 + 4 levels x 5 copies (common)
  const id = Object.keys(s.pups)[0];
  assert.strictEqual(s.pups[id].level, 5);
  const bones = s.bones;
  const extra = Gacha.pull(s, rng);
  assert.ok(!extra.leveledUp);
  assert.strictEqual(s.pups[id].level, 5);
  assert.strictEqual(s.bones, bones + extra.refund);
});

test('daily calendar: a reward waits for Claim, day 7 adds a free dig, and nothing is lost', () => {
  const s = State.freshState();
  const t0 = new Date(2026, 9, 15, 9).getTime(), day = 864e5;
  const bones0 = s.bones;
  State.rollDaily(s, t0);
  assert.strictEqual(s.bones, bones0, 'not paid until claimed');
  assert.deepStrictEqual(s.daily.unclaimed, { day: 1, bones: 50 });
  assert.strictEqual(State.claimDaily(s).bones, 50);
  assert.strictEqual(State.claimDaily(s), null, 'only once');
  // Days 2-6 left unclaimed: each is paid out when the next day rolls in.
  for (let d = 1; d < 6; d++) State.rollDaily(s, t0 + d * day);
  State.rollDaily(s, t0 + 6 * day);
  assert.strictEqual(s.daily.unclaimed.day, 7);
  assert.strictEqual(s.bones, bones0 + 50 + 60 + 70 + 80 + 90 + 100);
  const digs = s.tokens.dig;
  State.claimDaily(s);
  assert.strictEqual(s.tokens.dig, digs + 1);
  // A missed day doesn't reset the calendar; after day 7 it starts again at day 1.
  State.rollDaily(s, t0 + 9 * day);
  assert.strictEqual(s.daily.unclaimed.day, 1);
  assert.strictEqual(s.daily.streak, 1);
});

test('shop bonus badges are the real extra bones per dollar against the smallest pack', () => {
  const Store = require('../www/js/store.js');
  const usd = (k) => Store.PACKS[k].usd;
  assert.strictEqual(Store.bonusPercent('handful', usd), 0);
  assert.strictEqual(Store.bonusPercent('bag', usd), 10);
  assert.strictEqual(Store.bonusPercent('crate', usd), 32);
  assert.strictEqual(Store.bonusPercent('starter', usd), 65);
  // Same ratio in another currency; and no badge without prices.
  const eur = { handful: 1.09, bag: 3.49, crate: 5.49, starter: 2.29 };
  assert.ok(Store.bonusPercent('crate', (k) => eur[k]) > 30);
  assert.strictEqual(Store.bonusPercent('crate', () => 0), 0);
});
