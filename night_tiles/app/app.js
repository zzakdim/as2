/* What only the iPhone app has: a safer save, room for the notch, ads and Remove Ads, sharing, haptics and the rating prompt.
   scripts/build-www.mjs puts this in the page instead of audio.js and what follows it: saves are put back first, then the rest loads.
   main.js finds it as window.PlumApp. Opened in a browser the plugins are missing and each part does nothing.

   Ads are kept light:
   - none until two runs are over, then at most one after a run, and never two within eight minutes;
   - only on the way out of the screen that ends a run, never at a table or in the market, and none after a win;
   - non-personalized (npa), so there is no tracking prompt;
   - none at all after Remove Ads. */
{
const cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform()), P = native ? cap.Plugins || {} : {};
const $ = q => document.querySelector(q), quiet = p => { if (p && p.catch) p.catch(() => {}); return p; };
/* Google's public test unit. The build puts the real one in and turns testing off (ADMOB_INTERSTITIAL_UNIT). */
const AD = { testing: true, unit: 'ca-app-pub-3940256099942544/4411468910' };
const RULES = { from: 2, gap: 8 * 60000, stuck: 90000 }, RATE_AT = [3, 12, 30];   // landlords beaten
const PRODUCT = 'com.bonepile.plumontheroof.noads', SITE = 'https://zzakdim.github.io/plumontheroof/', PRE = 'nighttiles.';

/* ---------- saves: iOS may clear a web view's storage, so the app keeps a second copy ---------- */
const write = Storage.prototype.setItem, late = new Map(), ours = k => (String(k).startsWith(PRE) || String(k).startsWith('plum.')) && !String(k).endsWith('.queue'); let lateT = 0;
const flush = () => { clearTimeout(lateT); lateT = 0; for (const [key, value] of late) quiet(P.Preferences.set({ key, value })); late.clear(); };
async function restore() {
  if (!P.Preferences) return;
  try { const { keys } = await P.Preferences.keys(); for (const key of keys) if (ours(key) && localStorage.getItem(key) === null) { const { value } = await P.Preferences.get({ key }); if (value !== null) write.call(localStorage, key, value); } } catch { /* first launch */ }
  Storage.prototype.setItem = function (key, value) { write.call(this, key, value); if (this === localStorage && ours(key)) { late.set(String(key), String(value)); lateT = lateT || setTimeout(flush, 3000); } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
}
const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PRE + k)) ?? d; } catch { return d; } }, set = (k, v) => { try { localStorage.setItem(PRE + k, JSON.stringify(v)); } catch { /* full */ } };

/* ---------- the page: main.js hands over what is needed to show a sheet ---------- */
let kit = null, answered = null;
const attach = k => { kit = k; openShop(); };
/* A neutral age question, once, before the first ad; only "under 13 or not" is kept. Closing it means no ad this time. */
function age() {
  const known = get('child', null); if (known !== null) return Promise.resolve(known);
  return new Promise(done => {
    const y = new Date().getFullYear(); let years = ''; for (let k = y; k > y - 100; k--) years += `<option>${k}</option>`;
    kit.openSheet(`<h2>One quick question</h2><p>What year were you born?</p><select id="ageY" aria-label="Year you were born"><option value="" selected disabled>Year</option>${years}</select><p>We ask once, so the ads suit you. The year itself is not kept.</p>`, kit.btn('Continue', 'appage', 'go sp1'));
    answered = born => { answered = null; if (!born) return done(null); const child = born >= y - 13; set('child', child); kit.closeSheet(); done(child); };   // born 13 years ago can still be 12
  });
}

/* ---------- ads ---------- */
let tally = {}, setup = null, ready = null, choices = false;
const sellsAds = () => !!P.AdMob && !get('noads', false);
const start = child => setup = setup || (async () => {
  try { const i = await P.AdMob.requestConsentInfo(child ? { tagForUnderAgeOfConsent: true } : {}); if (i.isConsentFormAvailable && i.status === 'REQUIRED') await P.AdMob.showConsentForm(); choices = i.privacyOptionsRequirementStatus === 'REQUIRED'; } catch { /* no form needed */ } // Google wants this answer before the SDK starts
  await P.AdMob.initialize({ initializeForTesting: AD.testing, ...(child ? { tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: 'General' } : {}) });
})();
const load = () => ready = P.AdMob.prepareInterstitial({ adId: AD.unit, isTesting: AD.testing, npa: true }).then(() => true, () => false);
const due = () => sellsAds() && tally.done >= RULES.from && tally.since >= 1 && Date.now() - (tally.last || 0) >= RULES.gap;
/* Resolves once the ad is closed, or straight away when there is none. A tap on the page means the ad is gone, whatever the plugin said. */
async function leave() {
  if (!due()) return false; const ears = []; let ear = null;
  try {
    const child = await age(); if (child === null) return false; await start(child); if (!(await (ready || load()))) return false;
    let over; const gone = new Promise(r => { over = r; }); for (const e of ['interstitialAdDismissed', 'interstitialAdFailedToShow']) ears.push(await P.AdMob.addListener(e, () => over()));
    Sound.hush(true); await P.AdMob.showInterstitial(); tally.since = 0; tally.last = Date.now(); set('ads', tally);
    ear = over; addEventListener('pointerdown', ear, { once: true, capture: true }); const t = setTimeout(over, RULES.stuck); await gone; clearTimeout(t); return true;
  } catch { return false; } finally { ready = null; if (ear) removeEventListener('pointerdown', ear, { capture: true }); Sound.hush(document.hidden); for (const l of ears) quiet(l && l.remove && l.remove()); }
}
/* What main.js reports, the same events the statistics get. */
function on(event, d) {
  if (event === 'run_over') { tally.done = (tally.done || 0) + 1; tally.since = tally.done >= RULES.from ? (tally.since || 0) + 1 : 0; set('ads', tally); const child = get('child', null); if (due() && child !== null) start(child).then(() => ready || load(), () => {}); }
  if (event === 'table_paid' && d.landlord) { const n = get('lords', 0) + 1; set('lords', n); if (RATE_AT.includes(n) && P.InAppReview) setTimeout(() => quiet(P.InAppReview.requestReview()), 1800); }
}

/* ---------- Remove Ads (StoreKit through @capgo/native-purchases): grant first, then finish ---------- */
const NP = P.NativePurchases; let price = '', buying = false, note = '';
const tell = t => { note = t; if ($('#appnote') && !$('#sheet').hidden) kit.menu(); }, grant = () => { set('noads', true); }, mine = t => t && t.productIdentifier === PRODUCT && !t.revocationDate;
const settle = t => t && t.transactionId && quiet(NP.finishTransaction({ transactionId: String(t.transactionId) }));
const owned = async () => { const { purchases } = await NP.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true }); return (purchases || []).some(mine); };
async function openShop() {
  if (!NP) return;
  try { NP.addListener('transactionUpdated', t => { if (mine(t)) { grant(); settle(t); tell(note); } }); } catch { /* older plugin */ }
  try { const { transactions } = await NP.getUnfinishedTransactions(); for (const t of transactions || []) if (mine(t)) { grant(); settle(t); } } catch { /* offline */ }
  await findPrice(); try { if (await owned()) grant(); } catch { /* offline */ } tell(note);
}
async function findPrice() { try { const { products } = await NP.getProducts({ productIdentifiers: [PRODUCT], productType: 'inapp' }); if (products[0] && products[0].priceString) price = products[0].priceString; } catch { /* offline */ } }
async function buy() {
  if (buying || get('noads', false)) return; buying = true; tell('');
  try { const t = await NP.purchaseProduct({ productIdentifier: PRODUCT, productType: 'inapp', autoAcknowledgePurchases: false }); if (t && t.productIdentifier === PRODUCT) { grant(); settle(t); } }
  catch (e) { const m = String(e && e.message || e); note = /cancel/i.test(m) ? '' : /pending/i.test(m) ? 'Waiting for approval. Ads go away as soon as it comes through.' : 'The App Store did not answer. Nothing was charged. Try again in a moment.'; }
  buying = false; tell(note);
}
async function restoreBuy() {
  if (buying) return; buying = true; tell('Looking for your purchase...'); let t; try { await NP.restorePurchases(); } catch { /* the check below decides */ }
  try { if (await owned()) { grant(); t = 'Found it. Ads are gone.'; } else t = 'No earlier purchase on this Apple Account.'; } catch { t = 'The App Store did not answer. Try again in a moment.'; } buying = false; tell(t);
}
/* The app's part of the Settings sheet. The price only ever comes from the App Store. */
function settings() {
  const has = get('noads', false), b = kit.btn, link = (t, f) => `<a class="btn slim sp1" href="${SITE}${f}" target="_blank" rel="noopener">${t}</a>`;
  return `${NP ? `<p>${has ? 'Ads are removed. Thank you!' : 'Ads only show after a run ends, never during one.'}</p>${has ? '' : b(buying ? 'One moment...' : 'Remove Ads', 'appbuy', 'must', price)}<p id="appnote" class="red" role="status">${note}</p>${b('Restore purchases', 'appback', 'slim')}` : ''}${choices ? b('Ad privacy choices', 'appads', 'slim') : ''}<div class="act" style="height:auto">${link('Privacy', 'privacy.html')}${link('Help', 'support.html')}</div>`;
}

/* ---------- touch ---------- */
function feel() {
  if (!P.Haptics) return; const thump = style => quiet(P.Haptics.impact({ style })), FEEL = { tap: 'LIGHT', untap: 'LIGHT', step: 'LIGHT', charm: 'LIGHT', mult: 'MEDIUM', grab: 'MEDIUM', stamp: 'MEDIUM', four: 'HEAVY', slam: 'HEAVY', boss: 'HEAVY' }, play = Sound.play;
  Sound.play = function (name, ...a) { play.call(Sound, name, ...a); if (name === 'win') quiet(P.Haptics.notification({ type: 'SUCCESS' })); else if (FEEL[name]) thump(FEEL[name]); };
}

/* The notch and the home bar, in screen pixels: #edge is as tall as the one and as wide as the other. iOS reports 0 for both until a
   moment after launch, so #edge is watched and the game measures itself again when they arrive. --cut and --bar can be set in tests. */
const edge = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'edge' })), inset = () => { const r = getComputedStyle(edge); return [parseFloat(r.height) || 0, Math.min(24, parseFloat(r.width) || 0)]; };
new ResizeObserver(() => dispatchEvent(new Event('resize'))).observe(edge);
window.PlumApp = { native, RULES, AD, PRODUCT, get tally() { return tally; }, attach, on, leave, inset, settings, closed: () => { note = ''; if (answered) answered(null); }, share: P.Share ? text => quiet(P.Share.share({ text })) : null,
  actions: { appbuy: buy, appback: restoreBuy, appads: () => quiet(P.AdMob.showPrivacyOptionsForm()), appage: () => { const y = +$('#ageY').value; if (y && answered) answered(y); else kit.say('Pick a year first.'); } } };

restore().then(async () => {
  tally = get('ads', {}); if (P.StatusBar) quiet(P.StatusBar.setStyle({ style: 'DARK' }));
  for (const src of ['audio.js', 'ui.js', 'screens.js', 'main.js']) { await new Promise((yes, no) => { const e = document.createElement('script'); e.src = src; e.onload = yes; e.onerror = no; document.body.append(e); }); if (src === 'audio.js') feel(); }
});
}
