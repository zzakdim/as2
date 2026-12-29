// Plays the app build (www/) in a browser with stand-ins for the iPhone plugins. Run: npm run test:app (needs playwright)
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => fs.readFile(path.join(root, q.url === '/' ? 'index.html' : q.url), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url)] || 'text/html' }); r.end(e ? '' : b); }));
  await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}/`; browser = await chromium.launch();
});
test.after(async () => { await browser.close(); server.close(); });

// The stand-ins keep a log of calls, and "Preferences" survives a cleared localStorage.
const plugins = ({ prefs, owned }) => {
  const calls = window.calls = [], log = (n, v) => (...a) => { calls.push([n, ...a]); return Promise.resolve(typeof v === 'function' ? v(...a) : v); }, ears = {}; window.owned = owned; window.prefs = { ...prefs };
  const tx = { productIdentifier: 'com.bonepile.ageofcrab.noads', transactionId: 7 };
  window.closeAd = () => (ears.interstitialAdDismissed || []).forEach(f => f());
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Preferences: { keys: async () => ({ keys: Object.keys(window.prefs) }), get: async ({ key }) => ({ value: window.prefs[key] ?? null }), set: async ({ key, value }) => { window.prefs[key] = value; } },
    AdMob: { initialize: log('init'), requestConsentInfo: log('consent', { status: 'NOT_REQUIRED', privacyOptionsRequirementStatus: 'NOT_REQUIRED' }), prepareInterstitial: log('prepare'), showInterstitial: log('show'), addListener: async (e, f) => { (ears[e] = ears[e] || []).push(f); return { remove: async () => { ears[e] = ears[e].filter(x => x !== f); } }; } },
    NativePurchases: { addListener() {}, getUnfinishedTransactions: async () => ({ transactions: [] }), getProducts: async () => ({ products: [{ priceString: '4,99 €' }] }), getPurchases: async () => ({ purchases: window.owned ? [tx] : [] }), purchaseProduct: log('buy', () => { if (window.refuse) throw new Error('User cancelled'); return tx; }), finishTransaction: log('finish'), restorePurchases: log('restore') },
    Share: { share: log('share') }, Haptics: { impact: log('impact'), notification: log('notification') }, StatusBar: { setStyle: log('bar') }, InAppReview: { requestReview: log('rate') },
  } };
};
async function open({ prefs = {}, owned = false, size = { width: 390, height: 844 } } = {}) {
  const page = await browser.newPage({ viewport: size }); page.bad = []; page.setDefaultTimeout(6000); page.on('pageerror', e => page.bad.push(e.message));
  await page.route(u => u.hostname !== 'localhost', r => r.abort()); await page.addInitScript(plugins, { prefs, owned }); await page.goto(base); await page.waitForFunction(() => window.Wrackline); return page;
}
const calls = (page, name) => page.evaluate(n => window.calls.filter(c => c[0] === n), name);
async function match(page, won = true) { // from the title to the end of a quick match
  await page.click('#toQuick'); await page.click('#qGo'); await page.evaluate(w => { Wrackline.s.sides[w ? 1 : 0].hp = 0; }, won); await page.waitForSelector('#over:not([hidden])');
}
const done = async page => { assert.deepEqual(page.bad, []); await page.close(); };
const played = { 'wrackline.runs': JSON.stringify([3, 1].map(levels => ({ levels, score: levels, secs: 60, hand: ['nipper'], ranks: { nipper: 1 }, mods: {} }))) }, veteran = { ...played, 'wrackline.ads': JSON.stringify({ done: 9, since: 1 }), 'wrackline.child': 'false' };

test('the first matches have no ads, then one shows on the way out of a result, after the age question', async () => {
  const page = await open({ prefs: played });
  for (let i = 0; i < 4; i++) { await match(page); await page.click('#home'); assert.equal(await page.isVisible('#quick'), true); await page.click('#quick .home'); }
  assert.equal((await calls(page, 'init')).length + (await calls(page, 'prepare')).length, 0); assert.equal(await page.isVisible('#age'), false);
  await match(page); await page.click('#home'); await page.click('#quick .home'); // the fifth starts the count
  await match(page); await page.click('#again'); assert.equal(await page.isVisible('#age'), true); assert.equal(await page.isDisabled('#ageGo'), true);
  await page.selectOption('#ageY', String(new Date().getFullYear() - 30)); await page.click('#ageGo'); await page.waitForFunction(() => window.calls.some(c => c[0] === 'show'));
  assert.equal((await calls(page, 'prepare'))[0][1].npa, true); assert.equal((await calls(page, 'init'))[0][1].tagForChildDirectedTreatment, undefined);
  assert.equal(await page.isVisible('#over'), true, 'the rematch waits for the ad to close'); await page.evaluate(() => closeAd()); await page.waitForFunction(() => Wrackline.mode === 'play');
  await page.evaluate(() => { Wrackline.s.sides[1].hp = 0; }); await page.waitForSelector('#over:not([hidden])'); await page.click('#again'); await page.waitForFunction(() => Wrackline.mode === 'play'); assert.equal((await calls(page, 'show')).length, 1); await done(page);
});
test('a child gets child-directed ads only', async () => {
  const page = await open({ prefs: { ...veteran, 'wrackline.child': 'true' } }); await match(page); await page.click('#home'); await page.waitForFunction(() => window.calls.some(c => c[0] === 'show'));
  const [, o] = (await calls(page, 'init'))[0]; assert.deepEqual([o.tagForChildDirectedTreatment, o.tagForUnderAgeOfConsent, o.maxAdContentRating], [true, true, 'General']);
  await page.mouse.click(5, 5); await page.waitForSelector('#quick:not([hidden])'); await done(page); // a tap means the ad is gone, even with no word from the plugin
});
test('Remove Ads: price from the store, a cancel changes nothing, buying ends ads, restoring finds it', async () => {
  const page = await open({ prefs: veteran }); await page.click('#toSet'); await page.waitForFunction(() => document.getElementById('buyP').textContent === '4,99 €');
  await page.evaluate(() => { window.refuse = true; }); await page.click('#buy'); assert.equal(await page.textContent('#buyT'), 'Remove Ads'); assert.equal(await page.isVisible('#setN'), false);
  await page.evaluate(() => { window.refuse = false; }); await page.click('#buy'); await page.waitForFunction(() => document.getElementById('buyT').textContent === 'Ads removed'); assert.equal((await calls(page, 'finish')).length, 1);
  await page.click('#setX'); await match(page); await page.click('#home'); await page.waitForSelector('#quick:not([hidden])'); assert.equal((await calls(page, 'show')).length, 0); await done(page);
  const again = await open({ prefs: veteran }); await again.click('#toSet'); await again.click('#back'); await again.waitForFunction(() => /No earlier purchase/.test(document.getElementById('setN').textContent));
  await again.evaluate(() => { window.owned = true; }); await again.click('#back'); await again.waitForFunction(() => /Ads are gone/.test(document.getElementById('setN').textContent)); assert.equal(await again.evaluate(() => localStorage['wrackline.noads']), 'true'); await done(again);
});
test('a save survives iOS clearing the web view, and an unfinished run comes back', async () => {
  const page = await open(); await page.click('#toRun'); await page.locator('.pick').first().click(); await page.waitForTimeout(3300); const prefs = await page.evaluate(() => window.prefs); assert.ok(prefs['wrackline.run'].length > 100); await done(page);
  const next = await open({ prefs }); assert.match(await next.textContent('#runN'), /Level 1 is waiting/); await done(next);
});
test('bottles and results go through the share sheet; everything keeps clear of the notch and fits a small phone', async () => {
  const page = await open({ prefs: played, size: { width: 375, height: 667 } }); await page.addStyleTag({ content: ':root{--cut:47px!important;--bar:34px!important}' });
  const fits = async () => { const b = await page.locator('#toSet').boundingBox(); assert.ok(b.y + b.height <= 667 - 34, 'settings sits above the home bar'); assert.ok(b.height >= 40); }; await fits();
  await page.click('#toRun'); await page.click('#runGo'); for (let l = 0; l < 2; l++) { for (let i = 0; i < 6 && !(await page.isVisible('#vs')); i++) { if (await page.isVisible('#take')) await page.locator('.pick').first().click(); else if (await page.isVisible('#stall')) await page.click('#stGo'); } await page.click('#vsGo'); await page.evaluate(w => { Wrackline.s.sides[w].hp = 0; }, l ? 0 : 1); await page.waitForSelector(l ? '#over:not([hidden])' : '#take:not([hidden])'); }
  await page.click('#ovBottle'); assert.match((await calls(page, 'share'))[0][1].text, /CRAB1~/); assert.equal(await page.textContent('#home'), 'Your best runs', 'the app has no shared leaderboard'); await page.click('#home'); await page.waitForSelector('#runS:not([hidden])');
  await page.evaluate(() => Promise.all(document.getElementById('runS').getAnimations().map(a => a.finished))); // measure once the sheet has slid in
  assert.ok(await page.evaluate(() => document.querySelector('#runS header').getBoundingClientRect().top) >= 47);
  await page.click('#runS .home'); await fits(); await done(page);
});
test('beating the queen crowns the captain without an ad, and the run goes on', async () => {
  const page = await open({ prefs: { ...veteran, 'wrackline.ads': JSON.stringify({ done: 9, since: 9 }) } }); await page.click('#toRun'); await page.click('#runGo');
  const on = async () => { for (let i = 0; i < 9 && !(await page.isVisible('#vs')); i++) { if (await page.isVisible('#take')) await page.locator('.pick').first().click(); else if (await page.isVisible('#stall')) await page.click('#stGo'); } };
  await on(); await page.click('#vsGo'); await page.evaluate(() => { Wrackline.s.run.level = 12; Wrackline.s.sides[1].hp = 0; }); await page.waitForSelector('#over:not([hidden])'); assert.equal(await page.textContent('#ovT'), 'You rule the beach!'); assert.equal(await page.evaluate(() => JSON.parse(localStorage['wrackline.crowns']).pip), 0);
  await page.click('#ovNext'); await page.waitForSelector('#take:not([hidden])'); assert.equal((await calls(page, 'show')).length, 0, 'no ad in the middle of a run'); assert.equal(await page.evaluate(() => Wrackline.s.run.level), 13);
  await on(); assert.equal(await page.textContent('#vsT'), 'Level 13'); await done(page);
});
test('a first run that is lost gets one more try', async () => {
  const page = await open(); await page.click('#toRun'); const lose = async () => { await page.click('#vsGo'); await page.evaluate(() => { Wrackline.s.sides[0].hp = 0; }); await page.waitForSelector('#over:not([hidden])'); }; await page.locator('.pick').first().click();
  await lose(); assert.equal(await page.textContent('#ovT'), 'One more try!'); await page.click('#ovNext'); await page.waitForSelector('#vs:not([hidden])'); await lose(); assert.equal(await page.textContent('#ovT'), 'You beat 0 levels'); assert.equal(await page.isVisible('#again'), true); assert.equal(await page.isVisible('#ovNext'), false); await done(page);
});
