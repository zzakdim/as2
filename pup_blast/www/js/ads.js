// Ads: a pacing policy plus two providers.
// - AdMob through @capacitor-community/admob when running inside the iOS app.
// - A mock overlay in the browser, so the pacing can be felt during playtests.
// Start-up order inside the app (Google's recommended flow):
//   1. Consent: ask Google's UMP SDK whether this player needs the consent form (EU/UK and some
//      US states) and show it if so. The form itself is designed in the AdMob console (Privacy & messaging).
//   2. App Tracking Transparency: iOS's "allow tracking?" prompt, once.
//   3. Start the ads SDK only if consent allows ads (canRequestAds).
// Players can reopen the form later from Settings → Privacy choices when Google says it's required.
(function (root) {
  'use strict';

  // Pup Blast's AdMob ad units (app ID ca-app-pub-6694593592282571~7797930009, set in Info.plist).
  const UNITS = {
    interstitial: 'ca-app-pub-6694593592282571/5178496362',
    rewarded: 'ca-app-pub-6694593592282571/3547604517',
  };
  // Google's public sample units. Used while developer mode is on, so testers never see (or tap) real ads.
  const TEST_UNITS = {
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  };

  const POLICY = {
    graceGames: 3, // no interstitials during a player's first 3 games
    everyNGames: 2, // then at most one per 2 finished games
    minGapMs: 90 * 1000, // and never closer than 90s apart
  };

  const REWARDED_WAIT_MS = 8000; // the longest a player waits for a rewarded ad to load

  function canShowInterstitial(state, now) {
    if (state.settings.noAds) return false;
    if (state.stats.games <= POLICY.graceGames) return false; // the results of game 3 are ad-free too
    if (state.ads.gamesSinceInterstitial < POLICY.everyNGames) return false;
    return now - state.ads.lastInterstitialAt >= POLICY.minGapMs;
  }

  function noteInterstitialShown(state, now) {
    state.ads.gamesSinceInterstitial = 0;
    state.ads.lastInterstitialAt = now;
  }

  // ---- Providers (browser only) ----

  function admobPlugin() {
    const cap = root.Capacitor;
    return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.AdMob;
  }

  function createAdMobProvider(AdMob, testAds) {
    let ready = false;
    let privacyRequired = false;
    let lastFailed = false; // the last ad couldn't be shown (none loaded yet, or no ad to fill it)
    let units = UNITS;
    const prepInterstitial = () => AdMob.prepareInterstitial({ adId: units.interstitial }).catch(() => {});
    let rewardedLoad = null; // resolves true once a rewarded ad is loaded, false if none could be
    let rewardedState = 'none'; // 'loading', 'ready' or 'none'
    const prepRewarded = () => {
      rewardedState = 'loading';
      const load = rewardedLoad = AdMob.prepareRewardVideoAd({ adId: units.rewarded }).then(() => true, () => false);
      load.then((ok) => { if (load === rewardedLoad) rewardedState = ok ? 'ready' : 'none'; });
      return load;
    };
    // Listener handles may come back as a promise or a plain object depending on the bridge.
    const unlisten = (subs) => subs.forEach((s) => Promise.resolve(s).then((h) => h && h.remove()).catch(() => {}));
    // Resolves when the full-screen ad is gone (dismissed or failed to show), with what happened.
    function showAndWait(show, events, onReward) {
      const subs = [];
      return new Promise((resolve) => {
        let earned = false;
        if (events.reward) subs.push(AdMob.addListener(events.reward, () => { earned = true; if (onReward) onReward(); }));
        subs.push(AdMob.addListener(events.dismissed, () => resolve({ shown: true, earned })));
        subs.push(AdMob.addListener(events.failed, () => resolve({ shown: false, earned: false })));
        show().catch(() => resolve({ shown: false, earned: false }));
      }).finally(() => unlisten(subs));
    }
    // Runs the consent step. Returns whether ads may be requested. child: tag the request as under the
    // age of consent (from the age screen), so Google treats the player as a minor.
    async function consent(child) {
      let info = null;
      try {
        info = await AdMob.requestConsentInfo(child ? { tagForUnderAgeOfConsent: true } : {});
        if (info.isConsentFormAvailable && info.status === 'REQUIRED') {
          try { info = await AdMob.showConsentForm(); } catch (e) { /* form failed: keep the earlier answer */ }
        }
      } catch (e) { /* offline: no answer, so no ads this session (Google's rule: only request when allowed) */ }
      privacyRequired = !!info && info.privacyOptionsRequirementStatus === 'REQUIRED';
      return !!info && info.canRequestAds === true;
    }
    return {
      kind: 'admob',
      // opts.child: the age screen said under 13. Then there's no tracking prompt, and every ad request is
      // tagged child-directed and under the age of consent, so Google serves only non-personalized,
      // family-safe ads (COPPA / GDPR-K).
      async init(opts) {
        const child = !!(opts && opts.child);
        const canRequest = await consent(child);
        if (!child) try {
          // App Tracking Transparency prompt (iOS 14.5+). Ads still serve if declined, just non-personalized.
          const status = await AdMob.trackingAuthorizationStatus();
          if (status.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
        } catch (e) { /* older plugin or simulator */ }
        if (!canRequest) return; // the player declined in a region that needs consent: no ads this session
        const testing = !!(testAds && testAds());
        units = testing ? TEST_UNITS : UNITS;
        // Ads stay family-friendly, to match the 4+ age rating (also set in AdMob → Blocking controls).
        await AdMob.initialize(Object.assign({ initializeForTesting: testing, maxAdContentRating: 'General' },
          child ? { tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true } : {}));
        ready = true;
        prepInterstitial();
        prepRewarded();
      },
      // Resolves after the ad closes. The next ad is loaded only then: loading while one is on screen
      // would be thrown away by the plugin when the shown ad is dismissed.
      async interstitial() {
        lastFailed = !ready;
        if (!ready) return false;
        const r = await showAndWait(() => AdMob.showInterstitial(), { dismissed: 'interstitialAdDismissed', failed: 'interstitialAdFailedToShow' });
        lastFailed = !r.shown;
        prepInterstitial();
        return r.shown;
      },
      // Resolves true only if the player watched to the reward, after the ad closes.
      // An ad still on its way (the first tap comes right after the ads start) is waited for, up to
      // REWARDED_WAIT_MS; onWait is called if there is anything to wait for, so the game can say so.
      async rewarded(onWait) {
        lastFailed = !ready;
        if (!ready) return false;
        if (rewardedState !== 'ready') {
          if (onWait) onWait();
          let timer;
          const loaded = await Promise.race([
            rewardedState === 'loading' ? rewardedLoad : prepRewarded(),
            new Promise((r) => { timer = setTimeout(() => r(false), REWARDED_WAIT_MS); }),
          ]);
          clearTimeout(timer);
          if (!loaded) { lastFailed = true; return false; }
        }
        const r = await showAndWait(() => AdMob.showRewardVideoAd(), { reward: 'onRewardedVideoAdReward', dismissed: 'onRewardedVideoAdDismissed', failed: 'onRewardedVideoAdFailedToShow' });
        lastFailed = !r.shown;
        prepRewarded();
        return r.earned;
      },
      lastFailed: () => lastFailed,
      // False when ads can't run at all this session (offline at start, or consent declined).
      rewardedReady: () => ready,
      privacyOptionsRequired: () => privacyRequired,
      async showPrivacyOptions() {
        try { await AdMob.showPrivacyOptionsForm(); } catch (e) { /* form unavailable */ }
      },
    };
  }

  // A stand-in ad: a full-screen card with a countdown. Rewarded ones pay out only if watched to the end.
  function createMockProvider(doc) {
    function show(kind, seconds) {
      return new Promise((resolve) => {
        const el = doc.createElement('div');
        el.className = 'mock-ad';
        el.innerHTML =
          `<div class="mock-ad-card"><p class="mock-ad-tag">${kind === 'rewarded' ? 'Rewarded ad' : 'Interstitial ad'} · test slot</p>` +
          `<p class="mock-ad-body">AdMob fills this space in the iOS build.</p>` +
          `<p class="mock-ad-count" aria-live="polite"></p>` +
          `<div class="mock-ad-actions"><button type="button" class="btn ghost" data-act="skip">${kind === 'rewarded' ? 'Skip (no reward)' : 'Close'}</button></div></div>`;
        doc.body.appendChild(el);
        const count = el.querySelector('.mock-ad-count');
        const skip = el.querySelector('[data-act="skip"]');
        let left = seconds;
        const finish = (granted) => { clearInterval(timer); el.remove(); resolve(granted); };
        const tick = () => {
          if (left <= 0) {
            count.textContent = kind === 'rewarded' ? 'Reward ready' : 'Done';
            skip.textContent = kind === 'rewarded' ? 'Claim reward' : 'Close';
            skip.classList.remove('ghost');
            skip.hidden = false;
            skip.onclick = () => finish(true);
            clearInterval(timer);
            return;
          }
          count.textContent = `${left}s`;
          left--;
        };
        skip.onclick = () => finish(false);
        if (kind !== 'rewarded') skip.hidden = true;
        const timer = setInterval(tick, 1000);
        tick();
      });
    }
    return {
      kind: 'mock',
      async init() {},
      interstitial: () => show('interstitial', 3),
      rewarded: () => show('rewarded', 4), // always ready, so onWait is never called
      lastFailed: () => false,
      rewardedReady: () => true,
      privacyOptionsRequired: () => false,
      async showPrivacyOptions() {},
    };
  }

  // testAds: called once at start-up; true means Google's sample ads instead of real ones.
  function createProvider(doc, testAds) {
    const plugin = admobPlugin();
    return plugin ? createAdMobProvider(plugin, testAds) : createMockProvider(doc);
  }

  // The age screen asks the year someone was born. Anyone born in the year that makes them 13 might
  // still be 12, so that year counts as under 13 too. Only the yes/no is kept, never the year.
  function isChild(year, now) {
    const y = Math.floor(Number(year));
    if (!Number.isFinite(y) || y < 1900) return null;
    return y >= new Date(now == null ? Date.now() : now).getFullYear() - 13;
  }

  const Ads = { UNITS, TEST_UNITS, POLICY, isChild, canShowInterstitial, noteInterstitialShown, createProvider };

  root.PB = root.PB || {};
  root.PB.Ads = Ads;
  if (typeof module !== 'undefined' && module.exports) module.exports = Ads;
})(typeof globalThis !== 'undefined' ? globalThis : this);
