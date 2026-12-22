// Everything that only happens inside the iOS app: ads, Remove Ads, a safer save, haptics.
// In a browser every call here is a harmless no-op, so the web game runs the same code.
//
// Ads are kept fair (same spirit as Kindred and Mole Patch):
//  - none until the player has finished 12 rounds, so the first sessions are ad-free;
//  - only between rounds, as the player leaves a result sheet, never during play;
//  - at most one every 4 rounds and every 4 minutes;
//  - non-personalized only (npa), no tracking prompt;
//  - none at all after Remove Ads.
(function (root) {
  'use strict';
  const cap = root.Capacitor;
  const isNative = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const P = isNative ? cap.Plugins || {} : {};

  // AdMob units. These are Google's public TEST units: scripts/build-www.mjs swaps in the real ones
  // (ADMOB_INTERSTITIAL_UNIT) and turns testing off for a release build.
  const AD_CONFIG = {
    testing: true,
    interstitial: { unit: 'ca-app-pub-3940256099942544/4411468910' },
  };
  const RULES = { fromRounds: 12, every: 4, gapMs: 4 * 60000 };
  const PRODUCT = 'com.bonepile.mahjongnight.removeads';
  const FALLBACK_PRICE = '$4.99';

  // ---------- save: localStorage can be cleared by iOS, Preferences can't ----------
  const SaveMirror = {
    // Called once at start. If the app's own storage has a newer copy than the web view, use it.
    async restore(key) {
      if (!P.Preferences) return null;
      try {
        const { value } = await P.Preferences.get({ key });
        if (value && !root.localStorage.getItem(key)) { root.localStorage.setItem(key, value); return value; }
      } catch (e) { /* first launch */ }
      return null;
    },
    write(key, str) { if (P.Preferences) P.Preferences.set({ key, value: str }).catch(() => {}); },
  };

  // ---------- ads ----------
  let setup = null, ready = null;
  function setupAds() {
    return setup || (setup = (async () => {
      const A = P.AdMob;
      await A.initialize({ initializeForTesting: AD_CONFIG.testing });
      try { const info = await A.requestConsentInfo(); if (info.isConsentFormAvailable && info.status === 'REQUIRED') await A.showConsentForm(); } catch (e) { /* no form needed */ }
    })());
  }
  function preload() {
    if (!P.AdMob || !AD_CONFIG.interstitial.unit) return null;
    ready = P.AdMob.prepareInterstitial({ adId: AD_CONFIG.interstitial.unit, isTesting: AD_CONFIG.testing, npa: true }).then(() => true, () => false);
    return ready;
  }
  // showInterstitial() resolves when the ad appears, so wait for its "closed" event: the next round and the sound
  // must not start behind the ad. Ads.onShow(true / false) lets the page go quiet meanwhile.
  let closedEvents = null, adEnd = () => {};
  async function showAndWait() {
    const A = P.AdMob;
    closedEvents = closedEvents || (async () => {
      await A.addListener('interstitialAdDismissed', () => adEnd(true));
      await A.addListener('interstitialAdFailedToShow', () => adEnd(false));
    })().then(() => true, () => false);
    const heard = await closedEvents;
    let timer = 0;
    const closed = new Promise((end) => { adEnd = end; timer = setTimeout(end, 180000, true); }); // never wait forever if an event goes missing
    Ads.onShow(true);
    try { await A.showInterstitial(); return heard ? await closed : true; } finally { clearTimeout(timer); Ads.onShow(false); }
  }
  const Ads = {
    onShow() {}, // set by the page
    // EEA/UK/Swiss players must be able to change their ad consent later (Google's privacy options form).
    async privacyRequired() {
      if (!Ads.available()) return false;
      try { await setupAds(); const r = await P.AdMob.requestConsentInfo(); return r.privacyOptionsRequirementStatus === 'REQUIRED'; } catch (e) { return false; }
    },
    async privacyForm() { try { await setupAds(); await P.AdMob.showPrivacyOptionsForm(); } catch (e) { /* not available */ } },
    available: () => isNative && !!P.AdMob && !!AD_CONFIG.interstitial.unit,
    start(sv) { if (Ads.available() && !sv.noAds && (sv.roundsDone || 0) >= RULES.fromRounds - 2) setupAds().then(preload).catch(() => {}); },
    // count a finished round; returns nothing
    roundDone(sv) { sv.roundsDone = (sv.roundsDone || 0) + 1; if (sv.roundsDone >= RULES.fromRounds) sv.sinceAd = (sv.sinceAd || 0) + 1; },
    due(sv) {
      return Ads.available() && !sv.noAds && (sv.roundsDone || 0) >= RULES.fromRounds
        && (sv.sinceAd || 0) >= RULES.every && Date.now() - (sv.lastAd || 0) >= RULES.gapMs;
    },
    // Plays an interstitial if one is due, then resolves (never rejects). save() is called if one was shown.
    async between(sv, save) {
      if (!Ads.due(sv)) return false;
      let shown = false;
      try {
        await setupAds();
        if (await (ready || preload())) { shown = await showAndWait(); }
      } catch (e) { /* no ad: carry on */ }
      ready = null; preload();
      if (shown) { sv.sinceAd = 0; sv.lastAd = Date.now(); save(); }
      return shown;
    },
  };

  // ---------- Remove Ads (StoreKit 2 through @capgo/native-purchases) ----------
  const NP = P.NativePurchases;
  let price = FALLBACK_PRICE, onGrant = null;
  const owns = async () => {
    const { purchases } = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
    return (purchases || []).some((t) => t.productIdentifier === PRODUCT && !t.revocationDate);
  };
  const finish = async (t) => { try { if (t && t.transactionId) await NP.finishTransaction({ transactionId: String(t.transactionId) }); } catch (e) { /* done */ } };
  const Store = {
    available: () => isNative && !!NP,
    price: () => price,
    async init(grant) {
      onGrant = grant;
      if (!Store.available()) return;
      try { NP.addListener('transactionUpdated', async (t) => { if (t && t.productIdentifier === PRODUCT && !t.revocationDate) { onGrant(); await finish(t); } }); } catch (e) { /* old plugin */ }
      try { const { transactions } = await NP.getUnfinishedTransactions(); for (const t of transactions || []) if (t.productIdentifier === PRODUCT) { onGrant(); await finish(t); } } catch (e) { /* offline */ }
      try { const { products } = await NP.getProducts({ productIdentifiers: [PRODUCT], productType: 'inapp' }); const p = (products || [])[0]; if (p && p.priceString) price = p.priceString; } catch (e) { /* keep fallback */ }
      try { if (await owns()) onGrant(); } catch (e) { /* offline */ }
    },
    // { ok } or { ok:false, cancelled, pending, error }
    async buy() {
      try {
        const t = await NP.purchaseProduct({ productIdentifier: PRODUCT, productType: 'inapp', autoAcknowledgePurchases: false });
        const ok = !!t && t.productIdentifier === PRODUCT;
        if (ok) { onGrant(); await finish(t); }
        return { ok };
      } catch (e) {
        const m = String((e && e.message) || e);
        return { ok: false, cancelled: /cancel/i.test(m), pending: /pending/i.test(m), error: m };
      }
    },
    async restore() {
      try { await NP.restorePurchases(); } catch (e) { /* fall through to the check */ }
      try { const ok = await owns(); if (ok) onGrant(); return { ok }; } catch (e) { return { ok: false, error: String(e) }; }
    },
  };

  // Apple's rating prompt, after a player's 3rd, 10th and 25th win (iOS itself shows it at most 3 times a year).
  const RATE_AT = [3, 10, 25];
  function askForRating(sv, wins) {
    if (!P.Review || !RATE_AT.includes(wins) || (sv.ratedAt || []).includes(wins)) return;
    sv.ratedAt = (sv.ratedAt || []).concat(wins);
    setTimeout(() => P.Review.request().catch(() => {}), 1800);
  }
  const haptic = (style) => { if (P.Haptics && P.Haptics.impact) P.Haptics.impact({ style: style || 'LIGHT' }).catch(() => {}); };

  root.MJNative = { isNative, SaveMirror, Ads, Store, haptic, askForRating, PRODUCT, RULES, AD_CONFIG };
})(typeof window !== 'undefined' ? window : globalThis);
