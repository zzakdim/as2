/* Plays the app build (www/) in a browser with stand-ins for the iPhone plugins. Run: npm run test:app (needs Playwright) */
'use strict';
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const root = path.join(__dirname, '../www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.webp': 'image/webp' };
let server, browser, base;
test.before(async () => {
  server = http.createServer((q, r) => { const f = q.url.split('?')[0]; fs.readFile(path.join(root, f === '/' ? 'index.html' : f), (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/html' }); r.end(e ? '' : b); }); });
  await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}/?quick`; browser = await chromium.launch();
});
test.after(async () => { await browser.close(); server.close(); });

/* The stand-ins keep a log of calls, and "Preferences" survives a cleared localStorage. */
const plugins = ({ prefs, owned, noShop }) => {
  const calls = window.calls = [], log = (n, v) => (...a) => { calls.push([n, ...a]); return typeof v === 'function' ? new Promise(r => r(v(...a))) : Promise.resolve(v); }, ears = {}; window.owned = owned; window.prefs = { ...prefs };
  const tx = { productIdentifier: 'com.bonepile.plumontheroof.noads', transactionId: 7 }; window.closeAd = () => (ears.interstitialAdDismissed || []).forEach(f => f());
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Preferences: { keys: async () => ({ keys: Object.keys(window.prefs) }), get: async ({ key }) => ({ value: window.prefs[key] ?? null }), set: async ({ key, value }) => { window.prefs[key] = value; } },
    AdMob: { initialize: log('init'), requestConsentInfo: log('consent', { status: 'NOT_REQUIRED', privacyOptionsRequirementStatus: 'NOT_REQUIRED' }), prepareInterstitial: log('prepare'), showInterstitial: log('show'), addListener: async (e, f) => { (ears[e] = ears[e] || []).push(f); return { remove: async () => { ears[e] = ears[e].filter(x => x !== f); } }; } },
    NativePurchases: { addListener() {}, getUnfinishedTransactions: async () => ({ transactions: [] }), getProducts: async () => ({ products: noShop ? [] : [{ priceString: '4,99 €' }] }), getPurchases: async () => ({ purchases: window.owned ? [tx] : [] }), purchaseProduct: log('buy', () => { if (window.refuse) throw new Error('User cancelled'); return tx; }), finishTransaction: log('finish'), restorePurchases: log('restore') },
    Share: { share: log('share') }, Haptics: { impact: log('impact'), notification: log('notification') }, StatusBar: { setStyle: log('bar') }, InAppReview: { requestReview: log('rate') }
  } };
};
async function open({ prefs = {}, owned = false, noShop = false, size = { width: 390, height: 844 }, css } = {}) {
  const page = await browser.newPage({ viewport: size, hasTouch: true }); page.bad = []; page.setDefaultTimeout(6000); page.on('pageerror', e => page.bad.push(e.message)); await page.route(u => u.hostname !== 'localhost', r => r.abort());
  await page.addInitScript(plugins, { prefs, owned, noShop }); if (css) await page.route('**/app.css', async r => r.fulfill({ contentType: 'text/css', body: fs.readFileSync(path.join(root, 'app.css'), 'utf8') + css })); await page.goto(base); await page.waitForFunction(() => window.__nt); return page;
}
const calls = (p, n) => p.evaluate(k => window.calls.filter(c => c[0] === k), n), at = p => p.evaluate(() => (window.__nt.screen === 'run' ? document.querySelector('#scr').dataset.at : window.__nt.screen)), shown = p => p.waitForFunction(() => window.calls.some(c => c[0] === 'show'));
const tap = async (p, q) => { await p.locator(q).first().click(); await p.waitForFunction(() => !window.__nt.busy); };
/* a run that ends at its first table */
async function lose(p) { await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.meta.know = 99; nt.sv.cur = 'run'; const s = Run.create(9, { box: 'garden' }); nt.set(s); }); await tap(p, '[data-do=enter]'); await p.evaluate(() => { const n = window.__nt.s.n; n.hands = 1; n.rent = 1e9; window.__nt.render(); }); await tap(p, '[data-do=pay]'); assert.equal(await at(p), 'over'); }
const done = async p => { assert.deepEqual(p.bad, []); await p.close(); }, veteran = { 'nighttiles.ads': JSON.stringify({ done: 5, since: 0 }), 'nighttiles.child': 'false' };

test('the first run has no ad; after the second the age question comes once, then one ad on the way out', async () => {
  const p = await open(); await lose(p); await tap(p, '[data-do=title]'); assert.equal(await at(p), 'title'); await lose(p); assert.equal((await calls(p, 'init')).length + (await calls(p, 'prepare')).length, 0);
  await p.click('[data-do=title]'); await p.waitForSelector('#ageY'); await tap(p, '[data-do=appage]'); assert.equal(await p.isVisible('#ageY'), true, 'a year has to be picked'); await p.selectOption('#ageY', String(new Date().getFullYear() - 30)); await p.click('[data-do=appage]'); await shown(p);
  assert.equal((await calls(p, 'prepare'))[0][1].npa, true); assert.equal((await calls(p, 'init'))[0][1].tagForChildDirectedTreatment, undefined); assert.equal(await at(p), 'over', 'the title waits for the ad to close'); await p.evaluate(() => window.closeAd()); await p.waitForFunction(() => window.__nt.screen === 'title');
  await lose(p); await p.click('#scr [data-do=new]'); await p.waitForFunction(() => window.__nt.s.phase === 'door'); assert.equal((await calls(p, 'show')).length, 1, 'never two within eight minutes'); await done(p);
});
test('closing the age question means no ad, and the game goes on', async () => {
  const p = await open({ prefs: { 'nighttiles.ads': veteran['nighttiles.ads'] } }); await lose(p); await p.click('[data-do=title]'); await p.waitForSelector('#ageY'); await p.click('#sheet .x'); await p.waitForFunction(() => window.__nt.screen === 'title'); assert.equal((await calls(p, 'init')).length, 0); assert.equal(await p.isVisible('#sheet'), false); await done(p);
});
test('a child gets child-directed ads only, and a tap gets past an ad that never says it closed', async () => {
  const p = await open({ prefs: { ...veteran, 'nighttiles.child': 'true' } }); await lose(p); await p.click('[data-do=title]'); await shown(p); const [, o] = (await calls(p, 'init'))[0]; assert.deepEqual([o.tagForChildDirectedTreatment, o.tagForUnderAgeOfConsent, o.maxAdContentRating], [true, true, 'General']);
  await p.mouse.click(5, 5); await p.waitForFunction(() => window.__nt.screen === 'title'); await done(p);
});
test('no ad at a table, in the market or after a win', async () => {
  const p = await open({ prefs: { ...veteran, 'nighttiles.ads': JSON.stringify({ done: 9, since: 3 }) } }); await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.meta.know = 99; nt.sv.cur = 'run'; const s = Run.create(9, { box: 'garden' }); s.r = 7; s.t = 2; s.boss = ['full', 'ruler']; s.door.dem = s.boss.slice(); s.door.rent = 1; nt.set(s); }); await tap(p, '[data-do=enter]');
  await p.evaluate(() => { const n = window.__nt.s.n; n.rent = 0; n.dem = {}; window.__nt.render(); }); await tap(p, '[data-do=pay]'); await tap(p, '[data-do=won]'); assert.match(await p.textContent('#scr'), /The street is yours/); await tap(p, '[data-do=title]'); assert.equal(await at(p), 'title'); assert.equal((await calls(p, 'show')).length, 0); await done(p);
});
test('Remove Ads: the price comes from the store, a cancel changes nothing, buying ends ads, restoring finds it', async () => {
  const p = await open({ prefs: veteran }), sheet = () => p.textContent('#sheet'); await tap(p, '[data-do=menu]'); await p.waitForFunction(() => /4,99 €/.test(document.querySelector('#sheet').textContent)); await p.evaluate(() => { window.refuse = true; }); await tap(p, '[data-do=appbuy]'); await p.waitForFunction(() => /Remove Ads/.test(document.querySelector('#sheet').textContent)); assert.equal(await p.textContent('#appnote'), '');
  await p.evaluate(() => { window.refuse = false; }); await tap(p, '[data-do=appbuy]'); await p.waitForFunction(() => /Ads are removed/.test(document.querySelector('#sheet').textContent)); assert.equal((await calls(p, 'finish')).length, 1); assert.equal(await p.locator('[data-do=appbuy]').count(), 0); await tap(p, '#sheet .x'); await lose(p); await tap(p, '[data-do=title]'); assert.equal(await at(p), 'title'); assert.equal((await calls(p, 'show')).length, 0); await done(p);
  const q = await open({ prefs: veteran }); await tap(q, '[data-do=menu]'); await tap(q, '[data-do=appback]'); await q.waitForFunction(() => /No earlier purchase/.test(document.querySelector('#sheet').textContent)); await q.evaluate(() => { window.owned = true; }); await tap(q, '[data-do=appback]'); await q.waitForFunction(() => /Found it/.test(document.querySelector('#sheet').textContent)); assert.equal(await q.evaluate(() => localStorage['nighttiles.noads']), 'true'); await done(q); void sheet;
});
test('a save and the sound switch survive iOS clearing the web view', async () => {
  const p = await open(); await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.cur = 'run'; nt.set(Run.create(9, { box: 'garden' })); }); await tap(p, '[data-do=enter]'); await tap(p, '.rack [data-tile]'); await tap(p, '[data-do=throw]'); await tap(p, '[data-do=menu]'); await tap(p, '[data-do=sound]'); await p.waitForTimeout(3300); const prefs = await p.evaluate(() => window.prefs); assert.ok(prefs['nighttiles.v2'].length > 500); assert.ok(prefs['plum.home.install'], 'the same install in the statistics'); await done(p);
  const q = await open({ prefs }); assert.equal(await q.evaluate(() => Sound.on), false); await tap(q, '[data-do=resume]'); assert.equal(await q.evaluate(() => window.__nt.s.n.tossed), 1); await done(q);
});
test('the rating prompt comes with the third landlord beaten, and taps can be felt', async () => {
  const p = await open({ prefs: { 'nighttiles.lords': '2' } }); await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.meta.know = 99; nt.sv.cur = 'run'; const s = Run.create(9, { box: 'garden' }); s.t = 2; s.boss = ['full']; s.door.dem = ['full']; nt.set(s); }); await tap(p, '[data-do=enter]'); await p.evaluate(() => { const n = window.__nt.s.n; n.rent = 0; n.dem = { full: 1 }; window.__nt.render(); }); await tap(p, '.rack [data-tile]'); assert.ok((await calls(p, 'impact')).length > 0); await tap(p, '.rack [data-tile]'); await tap(p, '[data-do=pay]'); await p.waitForFunction(() => window.calls.some(c => c[0] === 'rate')); await done(p);
});
for (const [name, size, cut, bar] of [['iPhone SE', { width: 375, height: 667 }, 20, 0], ['iPhone 16', { width: 393, height: 852 }, 59, 34], ['iPhone 17 Pro Max', { width: 440, height: 956 }, 62, 34]]) test('everything keeps clear of the notch and the home bar: ' + name, async () => {
  const p = await open({ size, prefs: { 'nighttiles.noads': 'true' }, css: `:root{--cut:${cut}px;--bar:${bar}px}` }); await lose(p); await p.evaluate(() => { const nt = window.__nt; nt.sv.cur = 'day'; const s = Run.create(4, { box: 'garden', daily: '2026-12-29' }); s.over = false; nt.set(s); }); await tap(p, '[data-do=enter]');
  const b = await p.evaluate(() => { const q = [...document.querySelectorAll('#scr button')].map(e => e.getBoundingClientRect()).filter(r => r.width); return [Math.min(...q.map(r => r.top)), Math.max(...q.map(r => r.bottom)), Math.max(...q.map(r => r.right))]; }); assert.ok(b[0] >= cut, `top ${b[0]}`); assert.ok(b[1] <= size.height - Math.min(24, bar), `bottom ${b[1]}`); assert.ok(b[2] <= size.width);
  await p.evaluate(() => { const n = window.__nt.s.n; n.hands = 1; n.rent = 1e9; window.__nt.render(); }); await tap(p, '[data-do=pay]'); await tap(p, '[data-do=share]'); assert.match((await calls(p, 'share'))[0][1].text, /Plum on the Roof, 2026-12-29/); await tap(p, '[data-do=title]'); await p.waitForFunction(() => window.__nt.screen === 'title'); await tap(p, '[data-do=menu]');
  assert.deepEqual(await p.evaluate(() => [document.documentElement, document.body, document.querySelector('#stage')].flatMap(e => { e.scrollLeft = e.scrollTop = 50; return [e.scrollLeft, e.id ? 0 : e.scrollTop]; })), [0, 0, 0, 0, 0, 0], 'the page itself never scrolls');
  const foot = await p.evaluate(() => document.querySelector('#sheet').getBoundingClientRect().bottom); assert.ok(foot <= size.height, `sheet ${foot}`); if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, name.replace(/ /g, '-') + '.png') }); await done(p);
});
/* iOS reports 0 for the notch until a moment after launch: the screens have to move down when the real size arrives. */
test('the notch size can arrive after the game has started', async () => {
  const p = await open({ size: { width: 393, height: 852 }, prefs: { 'nighttiles.noads': 'true' }, css: ':root{--cut:0px;--bar:0px}' }), top = () => p.evaluate(() => document.querySelector('#stage').getBoundingClientRect().top), low = () => p.evaluate(() => Math.max(...[...document.querySelectorAll('#scr button')].map(e => e.getBoundingClientRect().bottom)));
  assert.ok(await top() < 59); await p.evaluate(() => { document.documentElement.style.setProperty('--cut', '59px'); document.documentElement.style.setProperty('--bar', '34px'); }); await p.waitForFunction(() => document.querySelector('#stage').getBoundingClientRect().top >= 59); await p.waitForTimeout(250); assert.ok(await low() <= 852 - 24);
  await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.cur = 'run'; nt.set(Run.create(9, { box: 'garden' })); }); await tap(p, '[data-do=enter]'); assert.ok(await p.evaluate(() => Math.min(...[...document.querySelectorAll('#scr button')].map(e => e.getBoundingClientRect().top))) >= 59); await done(p);
});
test('the title buttons keep their words off the edges', async () => {
  const p = await open(); await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.meta.runs = 3; nt.sv.cur = 'run'; nt.set(Run.create(9, { box: 'garden' })); }); await tap(p, '[data-do=enter]'); await p.reload(); await p.waitForSelector('.title [data-do=resume]');
  const gaps = await p.evaluate(() => [...document.querySelectorAll('.title .btn')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return [e.textContent, r.getBoundingClientRect().left - e.getBoundingClientRect().left]; })); assert.ok(gaps.length >= 5); for (const [n, g] of gaps) assert.ok(g >= 14, `${n}: ${g}`); await done(p);
});
test('market prices stay off the names: at the foot of a charm or a box, at the top of a stick', async () => {
  const p = await open(); await p.evaluate(() => { const nt = window.__nt; nt.sv.meta.guide = true; nt.sv.meta.know = 99; nt.sv.cur = 'run'; nt.set(Run.create(9, { box: 'garden' })); }); await tap(p, '[data-do=enter]'); await p.evaluate(() => { window.__nt.s.n.rent = 1; window.__nt.render(); }); await tap(p, '[data-do=pay]'); await tap(p, '[data-do=market]');
  await p.evaluate(() => { const m = window.__nt.s.market; m.stick = { id: 'pond', cost: 5 }; if (!m.tins.length) m.tins = [{ kind: 'charm', cost: 4 }]; window.__nt.render(); });
  const at = await p.evaluate(() => [...document.querySelectorAll('.item')].map(e => { const a = (e.querySelector('.charm') || e).getBoundingClientRect(), b = e.querySelector('.price').getBoundingClientRect(); return [e.dataset.do || 'charm', ((b.top + b.bottom) / 2 - a.top) / a.height]; }));
  assert.deepEqual([...new Set(at.map(x => x[0]))].sort(), ['buystick', 'buytin', 'charm']); for (const [n, y] of at) assert.ok(n === 'buystick' ? y < 0.3 : y > 0.75, `${n} ${y}`); await done(p);
});
