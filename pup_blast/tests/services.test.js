const test = require('node:test');
const assert = require('node:assert');
const Leaderboards = require('../www/js/gamecenter.js');
const Ads = require('../www/js/ads.js');

test('browser leaderboards keep the best score per board', async () => {
  const state = {};
  let shown = null;
  const lb = Leaderboards.createLeaderboards(() => state, (rows) => { shown = rows; });
  assert.strictEqual(lb.kind, 'local');
  await lb.submit('endless', 1200);
  await lb.submit('endless', 800);
  await lb.submit('stars', 7);
  assert.strictEqual(state.boards.endless, 1200);
  assert.strictEqual(state.boards.stars, 7);
  await lb.show();
  assert.deepStrictEqual(shown.map((r) => r.score), [1200, 0, 7, 0]); // endless, this week, stars, Weekly Challenge
});

test('Remove Ads stops interstitials', () => {
  const state = { settings: { noAds: true }, stats: { games: 50 }, ads: { gamesSinceInterstitial: 9, lastInterstitialAt: 0 } };
  assert.strictEqual(Ads.canShowInterstitial(state, Date.now()), false);
  state.settings.noAds = false;
  assert.strictEqual(Ads.canShowInterstitial(state, Date.now()), true);
});

test('a rewarded ad with nothing to show reports it, so the game can say so', async () => {
  const listeners = {};
  const AdMob = {
    requestConsentInfo: async () => ({ status: 'NOT_REQUIRED', canRequestAds: true }),
    trackingAuthorizationStatus: async () => ({ status: 'authorized' }),
    initialize: async () => {},
    prepareInterstitial: async () => {},
    prepareRewardVideoAd: async () => {},
    addListener: (ev, fn) => { listeners[ev] = fn; return { remove() {} }; },
    showRewardVideoAd: async () => { throw new Error('no ad loaded'); }, // AdMob had no ad to fill
  };
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { AdMob } };
  try {
    const ads = Ads.createProvider(null, () => false);
    assert.strictEqual(ads.kind, 'admob');
    await ads.init();
    assert.strictEqual(await ads.rewarded(), false);
    assert.strictEqual(ads.lastFailed(), true);
    // A filled ad that's watched to the end clears it.
    AdMob.showRewardVideoAd = async () => { listeners.onRewardedVideoAdReward(); listeners.onRewardedVideoAdDismissed(); };
    assert.strictEqual(await ads.rewarded(), true);
    assert.strictEqual(ads.lastFailed(), false);
  } finally {
    delete globalThis.Capacitor;
  }
});

test('the first rewarded ad is waited for while it loads, and a failed load is tried again', async () => {
  const listeners = {}, loads = [];
  let shows = 0;
  const AdMob = {
    requestConsentInfo: async () => ({ status: 'NOT_REQUIRED', canRequestAds: true }),
    trackingAuthorizationStatus: async () => ({ status: 'authorized' }),
    initialize: async () => {}, prepareInterstitial: async () => {},
    prepareRewardVideoAd: () => new Promise((yes, no) => loads.push({ yes, no })),
    addListener: (ev, fn) => { listeners[ev] = fn; return { remove() {} }; },
    showRewardVideoAd: async () => { shows++; listeners.onRewardedVideoAdReward(); listeners.onRewardedVideoAdDismissed(); },
  };
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { AdMob } };
  const tick = () => new Promise((r) => setTimeout(r, 5));
  try {
    const ads = Ads.createProvider(null, () => false);
    let waits = 0;
    await ads.init();
    const first = ads.rewarded(() => { waits++; });
    await tick();
    assert.deepStrictEqual([waits, shows, loads.length], [1, 0, 1]); // still loading: says so, shows nothing, asks once
    loads[0].yes();
    assert.strictEqual(await first, true);
    assert.strictEqual(ads.lastFailed(), false);
    loads[1].yes(); await tick();
    assert.strictEqual(await ads.rewarded(() => { waits++; }), true);
    assert.strictEqual(waits, 1); // loaded already: no waiting
    loads[2].no(new Error('no fill')); await tick();
    const retry = ads.rewarded(() => { waits++; });
    await tick();
    assert.deepStrictEqual([waits, loads.length], [2, 4]);
    loads[3].no(new Error('no fill'));
    assert.strictEqual(await retry, false);
    assert.strictEqual(ads.lastFailed(), true);
    assert.strictEqual(shows, 2);
  } finally {
    delete globalThis.Capacitor;
  }
});

test('age screen: the birth year only decides under 13 or not; that year itself counts as under 13', () => {
  const now = new Date(2027, 5, 1).getTime();
  assert.strictEqual(Ads.isChild(2014, now), true); // turns 13 this year, may still be 12
  assert.strictEqual(Ads.isChild(2013, now), false);
  assert.strictEqual(Ads.isChild(1990, now), false);
  assert.strictEqual(Ads.isChild('', now), null);
});

test('under 13: no tracking prompt, and consent and ad requests are tagged child-directed', async () => {
  const calls = [];
  const AdMob = {
    requestConsentInfo: async (o) => { calls.push(['consent', o]); return { status: 'NOT_REQUIRED', canRequestAds: true }; },
    trackingAuthorizationStatus: async () => { calls.push(['att']); return { status: 'notDetermined' }; },
    requestTrackingAuthorization: async () => { calls.push(['att-ask']); },
    initialize: async (o) => { calls.push(['init', o]); },
    prepareInterstitial: async () => {},
    prepareRewardVideoAd: async () => {},
    addListener: () => ({ remove() {} }),
  };
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { AdMob } };
  try {
    await Ads.createProvider(null, () => false).init({ child: true });
    assert.deepStrictEqual(calls.map((c) => c[0]), ['consent', 'init']);
    assert.deepStrictEqual(calls[0][1], { tagForUnderAgeOfConsent: true });
    assert.strictEqual(calls[1][1].tagForChildDirectedTreatment, true);
    assert.strictEqual(calls[1][1].tagForUnderAgeOfConsent, true);
    assert.strictEqual(calls[1][1].maxAdContentRating, 'General');
    calls.length = 0;
    await Ads.createProvider(null, () => false).init({ child: false });
    assert.deepStrictEqual(calls.map((c) => c[0]), ['consent', 'att', 'att-ask', 'init']);
    assert.strictEqual(calls[3][1].tagForChildDirectedTreatment, undefined);
  } finally {
    delete globalThis.Capacitor;
  }
});

// ---- Bone packs (consumable in-app purchases)
const Store = require('../www/js/store.js');
const State = require('../www/js/state.js');

function fakeStoreKit({ unfinished = [], fail = null } = {}) {
  const log = [];
  let n = 100;
  const NP = {
    addListener: (name, fn) => { NP.emit = fn; },
    getUnfinishedTransactions: async () => ({ transactions: unfinished }),
    getProducts: async ({ productIdentifiers }) => ({ products: productIdentifiers.map((id) => ({ identifier: id, priceString: id.endsWith('bones300') ? '0,99 €' : '$X' })) }),
    getPurchases: async () => ({ purchases: [] }),
    purchaseProduct: async ({ productIdentifier, autoAcknowledgePurchases }) => {
      if (fail) throw new Error(fail);
      log.push(['buy', productIdentifier, autoAcknowledgePurchases]);
      return { transactionId: String(++n), productIdentifier };
    },
    finishTransaction: async ({ transactionId }) => { log.push(['finish', transactionId]); },
  };
  return { NP, log };
}
function nativeStore(NP) {
  global.Capacitor = { isNativePlatform: () => true, Plugins: { NativePurchases: NP } };
  try { return Store.createStore(null); } finally { delete global.Capacitor; }
}

test('a bone pack is paid out before StoreKit is told it was delivered, and only once', async () => {
  const { NP, log } = fakeStoreKit();
  const state = State.freshState();
  const start = state.bones;
  const grants = [];
  const store = nativeStore(NP);
  assert.strictEqual(store.kind, 'storekit');
  await store.init(() => {}, (key, tx) => { grants.push([key, tx]); State.grantPack(state, Store.PACKS[key], tx); log.push(['grant', tx]); });
  assert.strictEqual(store.packPrice('handful'), '0,99 €');
  const r = await store.buyPack('bag');
  assert.deepStrictEqual(r, { ok: true });
  assert.deepStrictEqual(log, [['buy', 'com.bonepile.pupblast.bones1000', false], ['grant', '101'], ['finish', '101']]);
  assert.strictEqual(state.bones, start + 1000);
  // StoreKit reporting the same transaction again (Transaction.updates) pays nothing more.
  await NP.emit({ transactionId: '101', productIdentifier: 'com.bonepile.pupblast.bones1000' });
  assert.strictEqual(state.bones, start + 1000);
});

test('a pack bought just before the app closed arrives at the next start', async () => {
  const { NP, log } = fakeStoreKit({ unfinished: [
    { transactionId: '7', productIdentifier: 'com.bonepile.pupblast.starter' },
    { transactionId: '8', productIdentifier: 'com.bonepile.pupblast.removeads' },
  ] });
  const state = State.freshState();
  const start = state.bones;
  let noAds = false;
  await nativeStore(NP).init(() => { noAds = true; }, (key, tx) => State.grantPack(state, Store.PACKS[key], tx));
  assert.strictEqual(noAds, true);
  assert.strictEqual(state.bones, start + 1000);
  assert.strictEqual(state.tokens.epic, 1);
  assert.strictEqual(state.shop.starter, true);
  assert.deepStrictEqual(log, [['finish', '7'], ['finish', '8']]); // Remove Ads is granted and finished too
});

test('a cancelled pack purchase grants nothing and says it was cancelled', async () => {
  const { NP } = fakeStoreKit({ fail: 'User cancelled the purchase' });
  const state = State.freshState();
  const store = nativeStore(NP);
  await store.init(() => {}, (key, tx) => State.grantPack(state, Store.PACKS[key], tx));
  const r = await store.buyPack('crate');
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.cancelled, true);
  assert.strictEqual(state.bones, State.freshState().bones);
});

test('old saves get an empty shop record; junk in it is dropped', () => {
  assert.deepStrictEqual(State.normalize({ bones: 5 }).shop, { starter: false, paid: [] });
  assert.deepStrictEqual(State.normalize({ shop: { starter: 'yes', paid: ['1', 2, null, '3'] } }).shop, { starter: false, paid: ['1', '3'] });
});

test('the rating prompt is asked only of regular players, at most 3 times, 45+ days apart', () => {
  const s = State.freshState();
  const day = 86400000, now = 1000 * day;
  assert.strictEqual(State.shouldAskRating(s, now), false, 'new player');
  s.tutorial.done = true; s.stats.games = 5;
  assert.strictEqual(State.shouldAskRating(s, now), true);
  s.review = { last: now, count: 1 };
  assert.strictEqual(State.shouldAskRating(s, now + 44 * day), false, 'too soon');
  assert.strictEqual(State.shouldAskRating(s, now + 45 * day), true);
  s.review.count = 3;
  assert.strictEqual(State.shouldAskRating(s, now + 400 * day), false, 'asked enough');
  assert.deepStrictEqual(State.normalize({}).review, { last: 0, count: 0 });
});

test('the purchase plugin never finishes transactions on its own, so none can be lost at start', () => {
  const config = require('../capacitor.config.json');
  assert.strictEqual(config.plugins.NativePurchases.autoFinishTransactions, false);
});

test('analytics signals carry TelemetryDeck default fields, a new-install signal and floatValue', async () => {
  const sent = [];
  const saved = globalThis.fetch;
  globalThis.fetch = async (url, init) => { sent.push(...JSON.parse(init.body)); return { ok: true, status: 200 }; };
  try {
    const Analytics = require('../www/js/analytics.js');
    let ready = false;
    const a = Analytics.create({ version: '9.9', testMode: () => true, context: () => { if (!ready) throw new Error('booting'); return { stars: 3 }; } });
    ready = true;
    await new Promise((r) => setTimeout(r, 5));
    a.track('run_end', { _value: 1234, level: 'w1-01' });
    await a.flush();
    const types = sent.map((s) => s.type);
    assert.ok(types.includes('TelemetryDeck.Acquisition.newInstallDetected'));
    const run = sent.find((s) => s.type === 'run_end');
    assert.strictEqual(run.floatValue, 1234);
    assert.strictEqual(run.isTestMode, true);
    assert.strictEqual(run.payload['TelemetryDeck.AppInfo.version'], '9.9');
    assert.strictEqual(run.payload['PupBlast.level'], 'w1-01');
    assert.strictEqual(run.payload['PupBlast.stars'], '3');
    assert.strictEqual(run.payload['TelemetryDeck.Retention.totalSessionsCount'], '1');
    assert.ok(!('PupBlast._value' in run.payload));
    assert.ok(run.clientUser && run.appID && run.sessionID);
  } finally { globalThis.fetch = saved; }
});
