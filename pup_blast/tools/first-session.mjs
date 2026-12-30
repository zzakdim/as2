// Plays a newcomer's first minute in a phone-sized browser with real touches, the way the paw shows it.
//   node tools/first-session.mjs     (needs Playwright; exits 1 if something is off)
import assert from 'node:assert';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const www = path.join(import.meta.dirname, '..', 'www');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const server = createServer(async (q, r) => {
  const f = path.join(www, path.normalize(q.url.split('?')[0]).replace(/^\/$/, 'index.html'));
  try { const d = await readFile(f); r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
});
await new Promise((go) => server.listen(0, '127.0.0.1', go));
const url = `http://127.0.0.1:${server.address().port}/`;
const b = await chromium.launch();
async function open(device) {
  const c = await b.newContext({ ...devices[device], locale: 'en-US' });
  await c.route((u) => !u.href.startsWith(url), (r) => r.abort());
  const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message)); p.setDefaultTimeout(5000);
  const cdp = await c.newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  p.slide = async ([x0, y0], [x1, y1]) => { await touch('touchStart', x0, y0); for (let i = 1; i <= 10; i++) { await touch('touchMove', x0 + (x1 - x0) * i / 10, y0 + (y1 - y0) * i / 10); await p.waitForTimeout(12); } await touch('touchEnd'); };
  p.piece = async () => { const r = await p.locator('#tray .slot').nth(1).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
  p.gap = () => p.$$eval('.tut-target', (e) => { const r = e.map((x) => x.getBoundingClientRect()); return r.length ? [r.reduce((a, x) => a + x.x + x.width / 2, 0) / r.length, r.reduce((a, x) => a + x.y + x.height / 2, 0) / r.length] : null; });
  await p.goto(url); await p.waitForFunction(() => document.querySelector('.tut-target')); await p.waitForTimeout(300);
  return p;
}
const close = async (p) => { assert.deepEqual(p.errs, []); await p.context().close(); };
const jobs = {
  'the first video is waited for with a message, and no tap gets through meanwhile': async () => {
    const c = await b.newContext({ ...devices['iPhone 14'], locale: 'en-US' }), p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(e.message));
    await c.route((u) => !u.href.startsWith(url), (r) => r.abort());
    await p.addInitScript(() => {
      const ears = {}, q = window.__q = { shows: 0, loads: [] }, ok = (v) => async () => v || {};
      const AdMob = { requestConsentInfo: ok({ status: 'NOT_REQUIRED', canRequestAds: true }), trackingAuthorizationStatus: ok({ status: 'authorized' }), initialize: ok(), prepareInterstitial: ok(),
        prepareRewardVideoAd: () => new Promise((y) => q.loads.push(y)), addListener: (e, f) => { ears[e] = f; return { remove() {} }; },
        showRewardVideoAd: async () => { q.shows++; ears.onRewardedVideoAdReward(); ears.onRewardedVideoAdDismissed(); } };
      window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { AdMob } };
      if (!localStorage.getItem('pupblast.v1')) { const s = { tutorial: { done: true, step: 99 }, settings: { child: false } }; localStorage.setItem('pupblast.v1', JSON.stringify(s)); }
    });
    await p.goto(url); await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('#btn-pull-free').click()); await p.waitForTimeout(400);
    assert.equal(await p.textContent('#toast'), 'Getting a video ready…'); assert.ok(await p.locator('#ad-wait').isVisible());
    assert.equal(await p.evaluate(() => document.elementFromPoint(195, 420).id), 'ad-wait'); assert.equal(await p.evaluate(() => window.__q.shows), 0);
    await p.waitForTimeout(3500); assert.ok(await p.locator('#toast').isVisible(), 'the message stays while the video loads');
    await p.evaluate(() => window.__q.loads[0]()); await p.waitForTimeout(300);
    assert.equal(await p.evaluate(() => window.__q.shows), 1); assert.ok(await p.locator('#ad-wait').isHidden()); assert.notEqual(await p.evaluate(() => { const t = document.querySelector('#toast'); return t.hidden ? '' : t.textContent; }), 'Getting a video ready…'); await close(p);
  },
  'the finger on the gap places the piece, on every phone size': async () => {
    for (const d of ['iPhone SE', 'iPhone 14', 'iPhone 14 Pro Max']) for (const dy of [0, 30, 60]) {
      const p = await open(d), [x, y] = await p.gap(); await p.slide(await p.piece(), [x, y + dy]); await p.waitForTimeout(150);
      assert.equal(await p.gap(), null, `${d}, finger ${dy} px below the gap`); await close(p);
    }
  },
  'a drop far away explains, and the second try places it anyway': async () => {
    const p = await open('iPhone 14'), from = await p.piece();
    await p.slide(from, [80, 200]); await p.waitForTimeout(200);
    assert.ok(await p.gap()); assert.match(await p.textContent('.coach-text'), /Press and hold/);
    await p.touchscreen.tap(...from); await p.waitForTimeout(200); assert.equal(await p.gap(), null); await close(p);
  },
  'skipping goes straight into level 1, with nothing in the way': async () => {
    const p = await open('iPhone 14'); await p.tap('.coach-skip'); await p.waitForTimeout(3500);
    assert.ok(await p.isHidden('#modal')); assert.ok(await p.isVisible('#level-bar')); await close(p);
  },
  'leaving the tutorial shows a quiet home screen': async () => {
    const p = await open('iPhone 14'); await p.tap('#btn-quit'); await p.tap('[data-act=skip]'); await p.waitForTimeout(2500);
    assert.ok(await p.isHidden('#modal')); assert.ok(await p.isHidden('#btn-challenge')); assert.ok(await p.isHidden('#event-card')); await close(p);
  },
};
let bad = 0;
await Promise.all(Object.entries(jobs).map(async ([name, f]) => { try { await f(); console.log('ok  ', name); } catch (e) { bad++; console.log('FAIL', name + ':', e.message.split('\n')[0]); } }));
await b.close(); server.close(); process.exit(bad ? 1 : 0);
