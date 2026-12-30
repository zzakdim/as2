/* What only the iPhone app has: settings, ads and Remove Ads, a safer save, sharing, haptics and the rating prompt.
   scripts/build-www.mjs adds this to the page in place of main.js; it puts saves back first and then loads main.js.
   Opened in a browser the plugins are missing and each part does nothing.

   Ads are kept light:
   - none until five matches are finished (a Tide Run counts as two), then at most one for every two matches and every four minutes;
   - only on the way out of a result screen, never during a fight or between the levels of a run;
   - non-personalized (npa), so there is no tracking prompt;
   - none at all after Remove Ads. */
{
const cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), P = native ? cap.Plugins || {} : {};
const $ = id => document.getElementById(id), quiet = p => { if (p && p.catch) p.catch(() => {}); return p; };
/* Google's public test unit. The build puts the real one in and turns testing off (ADMOB_INTERSTITIAL_UNIT). */
const AD = { testing: true, unit: 'ca-app-pub-3940256099942544/4411468910' };
const RULES = { from: 5, every: 2, gap: 4 * 60000, stuck: 90000 }, RATE_AT = [3, 10, 25];
const PRODUCT = 'com.bonepile.ageofcrab.noads', SITE = 'https://zzakdim.github.io/ageofcrab/', PRE = 'wrackline.';

/* ---------- saves: iOS may clear a web view's storage, so the app keeps a second copy ---------- */
const write = Storage.prototype.setItem, late = new Map(); let lateT = 0;
const flush = () => { clearTimeout(lateT); lateT = 0; for (const [key, value] of late) quiet(P.Preferences.set({ key, value })); late.clear(); };
async function restore() {
  if (!P.Preferences) return;
  try { const { keys } = await P.Preferences.keys(); for (const key of keys) if (key.startsWith(PRE) && localStorage.getItem(key) === null) { const { value } = await P.Preferences.get({ key }); if (value !== null) write.call(localStorage, key, value); } } catch { /* first launch */ }
  Storage.prototype.setItem = function (key, value) { write.call(this, key, value); if (this === localStorage && String(key).startsWith(PRE)) { late.set(String(key), String(value)); lateT = lateT || setTimeout(flush, 3000); } }; // a run is saved every two seconds
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { /* full */ } };

/* ---------- a neutral age question, once, before the first ad; only "under 13 or not" is kept ---------- */
let asking = null;
function age() {
  const known = get('child', null); if (known !== null) return Promise.resolve(known);
  return asking = asking || new Promise(done => {
    const y = new Date().getFullYear(), sel = $('ageY'); for (let k = y; k > y - 100; k--) sel.add(new Option(k, k));
    sel.onchange = () => { $('ageGo').disabled = !sel.value; };
    $('ageGo').onclick = () => { const child = +sel.value >= y - 13; set('child', child); $('age').hidden = true; done(child); }; // born 13 years ago can still be 12
    $('age').hidden = false; $('ageT').focus(); // not the list: iOS would open it over the question
  });
}

/* ---------- ads ---------- */
let tally = {}, setup = null, ready = null;
const sellsAds = () => !!P.AdMob && !get('noads', false);
const start = () => setup = setup || (async () => {
  const child = await age();
  try { const i = await P.AdMob.requestConsentInfo(child ? { tagForUnderAgeOfConsent: true } : {}); if (i.isConsentFormAvailable && i.status === 'REQUIRED') await P.AdMob.showConsentForm(); $('adChoice').hidden = i.privacyOptionsRequirementStatus !== 'REQUIRED'; } catch { /* no form needed */ } // Google wants this answer before the SDK starts
  await P.AdMob.initialize({ initializeForTesting: AD.testing, ...(child ? { tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: 'General' } : {}) });
})();
const load = () => ready = P.AdMob.prepareInterstitial({ adId: AD.unit, isTesting: AD.testing, npa: true }).then(() => true, () => false);
const due = () => sellsAds() && tally.done >= RULES.from && tally.since >= RULES.every && Date.now() - (tally.last || 0) >= RULES.gap;
/* Resolves once the ad is closed, or straight away when there is none. A tap on the page means the ad is gone, whatever the plugin said. */
async function showAd() {
  const ears = [];
  try {
    await start(); if (!(await (ready || load()))) return false;
    let over; const gone = new Promise(r => { over = r; }); for (const e of ['interstitialAdDismissed', 'interstitialAdFailedToShow']) ears.push(await P.AdMob.addListener(e, () => over()));
    Sound.hush(true); await P.AdMob.showInterstitial(); tally.since = 0; tally.last = Date.now(); set('ads', tally);
    addEventListener('pointerdown', over, { once: true, capture: true }); const t = setTimeout(over, RULES.stuck); await gone; clearTimeout(t); removeEventListener('pointerdown', over, { capture: true }); return true;
  } catch { return false; } finally { ready = null; Sound.hush(document.hidden); for (const l of ears) quiet(l && l.remove && l.remove()); }
}
/* Counts finished matches from the result screen, and lets an ad in between its buttons and where they lead. */
function watchResults() {
  const box = $('over'); let busy = false, pass = false;
  new MutationObserver(() => {
    if (box.hidden || box.dataset.mid) return; const s = window.Wrackline.s, n = s.run ? 2 : 1; tally.done = (tally.done || 0) + n; tally.since = tally.done >= RULES.from ? (tally.since || 0) + n : 0; set('ads', tally);
    if (sellsAds() && setup === null && get('child', null) !== null && tally.done >= RULES.from - 2) start().then(load, () => {}); else if (setup && sellsAds() && !ready) setup.then(load, () => {});
    if ((!s.run || s.run.daily) && s.over && !s.over.winner) { const w = get('wins', 0) + 1; set('wins', w); if (RATE_AT.includes(w) && !due() && P.InAppReview) setTimeout(() => quiet(P.InAppReview.requestReview()), 1800); }
  }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
  box.addEventListener('click', async e => {
    const b = e.target.closest('#ovNext,#again,#home'); if (!b || pass || box.dataset.mid) return; if (busy) { e.stopPropagation(); return; } if (!due()) return;
    e.stopPropagation(); busy = true; await showAd(); busy = false; pass = true; b.click(); pass = false;
  }, true);
}

/* ---------- Remove Ads (StoreKit through @capgo/native-purchases): grant first, then finish ---------- */
const NP = P.NativePurchases; let price = '$4.99';
const grant = () => { set('noads', true); drawShop(); }, mine = t => t && t.productIdentifier === PRODUCT && !t.revocationDate;
const settle = t => t && t.transactionId && quiet(NP.finishTransaction({ transactionId: String(t.transactionId) }));
const owned = async () => { const { purchases } = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true }); return (purchases || []).some(mine); };
async function openShop() {
  if (!NP) return;
  try { NP.addListener('transactionUpdated', t => { if (mine(t)) { grant(); settle(t); } }); } catch { /* older plugin */ }
  try { const { transactions } = await NP.getUnfinishedTransactions(); for (const t of transactions || []) if (mine(t)) { grant(); settle(t); } } catch { /* offline */ }
  try { const { products } = await NP.getProducts({ productIdentifiers: [PRODUCT], productType: 'inapp' }); if (products[0] && products[0].priceString) price = products[0].priceString; } catch { /* keep the usual price */ }
  try { if (await owned()) grant(); } catch { /* offline */ } drawShop();
}
const note = t => { $('setN').textContent = t; $('setN').hidden = !t; };
async function buy() {
  $('buy').disabled = true; note('');
  try { const t = await NP.purchaseProduct({ productIdentifier: PRODUCT, productType: 'inapp', autoAcknowledgePurchases: false }); if (t && t.productIdentifier === PRODUCT) { grant(); settle(t); } }
  catch (e) { const m = String(e && e.message || e); note(/cancel/i.test(m) ? '' : /pending/i.test(m) ? 'Waiting for approval. Ads go away as soon as it comes through.' : 'The App Store did not answer. Nothing was charged. Try again in a moment.'); }
  drawShop();
}
async function restoreBuy() {
  $('back').disabled = true; note('Looking for your purchase...'); try { await NP.restorePurchases(); } catch { /* the check below decides */ }
  try { if (await owned()) { grant(); note('Found it. Ads are gone.'); } else note('No earlier purchase on this Apple Account.'); } catch { note('The App Store did not answer. Try again in a moment.'); } $('back').disabled = false;
}
function drawShop() { const has = get('noads', false); $('shop').hidden = !NP; $('buy').disabled = has; $('buyT').textContent = has ? 'Ads removed' : 'Remove Ads'; $('buyP').textContent = has ? 'Thank you!' : price; }

/* ---------- settings: goes in before main.js, which wires up its sound button like the others ---------- */
const GEAR = '<svg viewBox="0 0 11 11" width="22" height="22" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M4 0h3v2H4zM4 9h3v2H4zM0 4h2v3H0zM9 4h2v3H9zM1 1h2v2H1zM8 1h2v2H8zM1 8h2v2H1zM8 8h2v2H8zM2 2h7v7H2zM4 4v3h3V4z"/></svg>';
function furnish() {
  $('app').insertAdjacentHTML('beforeend', `
  <section id="set" class="veil" hidden><div class="panel"><h2>Settings</h2><button class="btn snd">Sound on</button>
    <div id="shop"><p>Ads only show after a match, never during one.</p><button class="btn main" id="buy"><b id="buyT">Remove Ads</b><span id="buyP"></span></button><button class="btn" id="back">Restore purchases</button></div>
    <p id="setN" role="status" hidden></p><button class="btn" id="adChoice" hidden>Ad privacy choices</button>
    <div class="two"><a class="btn" href="${SITE}privacy.html" target="_blank" rel="noopener">Privacy</a><a class="btn" href="${SITE}support.html" target="_blank" rel="noopener">Help</a></div><button class="btn" id="setX">Back</button></div></section>
  <section id="age" class="veil" hidden><div class="panel"><h2 id="ageT" tabindex="-1" style="outline:none">One quick question</h2><p>What year were you born?</p><select id="ageY" aria-label="Year you were born"><option value="" selected disabled>Year</option></select><button class="btn main" id="ageGo" disabled>Continue</button><p>We ask once, so the ads suit you. The year itself is not kept.</p></div></section>`);
  const old = $('title').querySelector('.snd'), b = document.createElement('button'); b.className = 'btn'; b.id = 'toSet'; b.innerHTML = GEAR + 'Settings'; old.replaceWith(b);
  b.onclick = () => { Sound.boot(); Sound.play('tap'); note(''); drawShop(); $('set').hidden = false; $('set').tabIndex = -1; $('set').focus({ preventScroll: true }); };
  $('setX').onclick = () => { Sound.play('tap'); $('set').hidden = true; $('toSet').focus({ preventScroll: true }); }; $('buy').onclick = buy; $('back').onclick = restoreBuy; $('adChoice').onclick = () => quiet(P.AdMob.showPrivacyOptionsForm());
}

/* ---------- touch and sharing ---------- */
if (P.Haptics) {
  const thump = style => quiet(P.Haptics.impact({ style })), FEEL = { soak: 'MEDIUM', grow: 'MEDIUM', crack: 'HEAVY', king: 'HEAVY' }, play = Sound.play;
  navigator.vibrate = () => { thump('LIGHT'); return true; };
  Sound.play = function (name) { play.call(Sound, name); if (name === 'win') quiet(P.Haptics.notification({ type: 'SUCCESS' })); else if (FEEL[name]) thump(FEEL[name]); };
}
window.CrabApp = { native, RULES, AD, PRODUCT, get tally() { return tally; }, share: P.Share ? text => quiet(P.Share.share({ text })) : null };

restore().then(() => {
  tally = get('ads', {}); furnish(); if (P.StatusBar) quiet(P.StatusBar.setStyle({ style: 'DARK' }));
  const main = document.createElement('script'); main.src = 'main.js'; main.onload = () => { watchResults(); openShop(); }; document.body.append(main);
});
}
