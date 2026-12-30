// Plays the web demo (web/dist) in a browser. Run: npm run test:web (needs playwright). SHOTS=dir saves pictures.
const { describe, it: test, before, after } = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'web', 'dist'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }, SHOTS = process.env.SHOTS;
const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
let server, browser, base;
before(async () => {
  server = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'text/plain' }); r.end(e ? '' : b); }); });
  await new Promise(r => server.listen(0, r)); base = `http://localhost:${server.address().port}/`; browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });
async function open({ w = 390, h = 664, phone = true, saves = {}, url = base } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, ...(phone ? { hasTouch: true, isMobile: true, userAgent: PHONE } : {}) }), page = await ctx.newPage(); page.bad = []; page.sent = []; page.outside = []; page.setDefaultTimeout(6000); page.on('pageerror', e => page.bad.push(e.message));
  page.on('response', r => { if (r.status() >= 400) page.bad.push(r.url()); });
  await ctx.route(u => u.hostname !== 'localhost', r => { const q = r.request(); if (q.url().startsWith(url) && url !== base) { const f = q.url().slice(url.length).split('?')[0] || 'index.html'; return r.fulfill({ path: path.join(root, f), contentType: types[path.extname(f)] }); } if (q.url().endsWith('/e')) { page.sent.push(q.postDataJSON()); return r.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: '{}' }); } page.outside.push(q.url()); return r.abort(); });
  await page.addInitScript(s => { for (const k in s) localStorage.setItem(k, s[k]); }, saves); await page.goto(url); await page.waitForFunction(() => window.Wrackline && window.DemoStats); return page;
}
const shot = (page, n) => SHOTS && page.screenshot({ path: path.join(SHOTS, n + '.png') });
const events = page => page.evaluate(() => DemoStats._queue().map(e => ({ type: e.type, ...e.p }))), level = page => page.evaluate(() => Wrackline.s.run.level);
const win = (page, side = 1) => page.evaluate(i => { Wrackline.s.sides[i].hp = 0; }, side);
const fits = page => page.evaluate(() => { const v = [...document.querySelectorAll('.veil:not([hidden])')].pop(), wide = document.documentElement.scrollWidth > innerWidth; return { wide, tall: v ? v.scrollHeight - v.clientHeight : 0 }; });
async function fight(page) { for (let i = 0; i < 6; i++) { if (await page.isVisible('#take')) { await page.waitForTimeout(700); await page.locator('#take .pick').first().click(); } else if (await page.isVisible('#vs')) { await page.waitForTimeout(700); await page.click('#vsGo'); } else if (await page.isVisible('#stall')) { await page.waitForTimeout(700); await page.click('#stGo'); } else return; } }
const clean = async page => { assert.deepEqual(page.bad, []); assert.deepEqual(page.outside, [], 'the page asks nobody else for anything'); await page.context().close(); };

describe('web demo', { concurrency: 5 }, () => {
for (const [w, h, phone] of [[390, 664, true], [375, 548, true], [320, 454, true], [360, 640, true], [1280, 720, false], [1024, 600, false]]) test(`three castles, then the end, at ${w}x${h}`, async () => {
  const page = await open({ w, h, phone }), at = `${w}x${h}`; assert.equal((await fits(page)).wide, false); await shot(page, at + '-1title');
  assert.equal(await page.isVisible('#toQuick'), false); await page.click('#toRun'); await page.waitForTimeout(700); await shot(page, at + '-2pick'); assert.equal(await page.evaluate(() => { const v = document.getElementById('take'); let over = 0; for (let i = 0; i < 80; i++) { Wrackline.s.run.rerolls = 5; document.getElementById('tkR').click(); over = Math.max(over, v.scrollHeight - v.clientHeight); } return over; }), 0, 'the first pick fits, whichever creatures come up');
  await page.locator('#take .pick').first().click(); assert.equal(await page.evaluate(() => Wrackline.s.run.phase), 'fight', 'two taps to the first fight');
  await page.waitForTimeout(1500); await page.locator('.card').first().click(); await page.waitForTimeout(1200); await shot(page, at + '-3fight');
  await win(page); await page.waitForSelector('#take:not([hidden])'); await page.waitForTimeout(700); await page.locator('#take .pick').first().click(); await page.waitForTimeout(700); if (await page.isVisible('#take')) await page.locator('#take .pick').first().click();
  assert.equal(await page.isVisible('#vsStore'), true); await page.waitForTimeout(100); await shot(page, at + '-4vs'); await fight(page); await win(page); await page.waitForSelector('#take:not([hidden])'); assert.equal(await level(page), 3); await fight(page);
  await page.click('#pauseB'); await shot(page, at + '-5pause'); await page.click('#resume');
  await win(page); await page.waitForSelector('#end:not([hidden])'); await page.waitForTimeout(700); await shot(page, at + '-6end'); assert.ok((await fits(page)).tall <= 0, 'the end fits');
  assert.match(await page.textContent('#endT'), /Mudge/); assert.equal(await page.getAttribute('#end a.store', 'href'), 'https://apps.apple.com/app/id6851340672');
  const l = await events(page); assert.ok(l.some(e => e.type === 'demo_end' && e.won === true && e.beaten === 3) || page.sent.length); await page.click('#endAgain'); assert.equal(await level(page), 1); assert.equal(await page.isVisible('#take'), true); assert.equal(await page.isVisible('#end'), false);
  await fight(page); assert.equal(await page.evaluate(() => Wrackline.s.run.guide), true); await clean(page);
});
test('a lost castle gets one more try, then the end, as often as you like', async () => {
  const page = await open(); await page.click('#toRun'); await fight(page);
  for (let i = 0; i < 3; i++) {
    await win(page, 0); await page.waitForSelector('#over:not([hidden])'); assert.equal(await page.isVisible('#end'), false); await page.waitForTimeout(700); if (!i) await shot(page, 'retry'); await page.click('#ovNext'); await page.waitForFunction(() => Wrackline.s.run.phase === 'fight' && Wrackline.mode === 'play');
    await win(page, 0); await page.waitForSelector('#end:not([hidden])'); await page.waitForTimeout(700); if (!i) await shot(page, 'lost'); assert.match(await page.textContent('#endT'), /washed away/); await page.click('#endAgain'); assert.equal(await level(page), 1); await fight(page);
  }
  // and after a win as well
  for (let i = 0; i < 2; i++) { for (let n = 1; n <= 3; n++) { await win(page); await page.waitForSelector(n < 3 ? '#take:not([hidden])' : '#end:not([hidden])'); if (n < 3) await fight(page); } await page.waitForTimeout(700); await page.click('#endAgain'); assert.equal(await level(page), 1); await fight(page); }
  await clean(page);
});
test('giving up from the retry screen also ends the demo', async () => {
  const page = await open(); await page.click('#toRun'); await fight(page); await win(page, 0); await page.waitForSelector('#over:not([hidden])'); await page.waitForTimeout(700); await page.click('#home'); await page.waitForSelector('#end:not([hidden])'); await clean(page);
});
test('leaving and coming back carries on, and a finished demo shows its end again', async () => {
  const page = await open(); await page.click('#toRun'); await fight(page); await win(page); await page.waitForSelector('#take:not([hidden])'); await page.reload(); await page.waitForFunction(() => window.Wrackline); assert.match(await page.textContent('#runN'), /Level 2/);
  await page.click('#toRun'); assert.equal(await level(page), 2); await fight(page); await win(page); await page.waitForSelector('#take:not([hidden])'); await fight(page); await win(page); await page.waitForSelector('#end:not([hidden])');
  await page.reload(); await page.waitForFunction(() => window.Wrackline); await page.click('#toRun'); assert.equal(await page.isVisible('#end'), true); await page.waitForTimeout(700); await page.click('#endAgain'); assert.equal(await level(page), 1);
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage).filter(k => !k.startsWith('crabweb.'))), [], 'nothing under another name, and no statistics ID kept'); await clean(page);
});
test('counts as crabweb: test data anywhere but our own site, and store taps by place', async () => {
  for (const [url, isTest] of [[base, true], ['https://zzakdim.github.io/ageofcrab/play/', true]]) { // a scripted browser is always test data, so the last check looks at the address alone
    const page = await open({ url }); await page.click('#toRun'); await fight(page); await page.click('#pauseB');
    await page.evaluate(() => document.querySelectorAll('a.store').forEach(a => a.addEventListener('click', e => e.preventDefault()))); await page.click('#pzStore'); await page.waitForTimeout(400);
    const sent = page.sent.flatMap(b => b.events.map(e => ({ app: b.app, test: b.ctx.test, ...e }))); assert.ok(sent.length); for (const e of sent) { assert.equal(e.app, 'crabweb'); assert.equal(e.test, isTest); }
    assert.ok(sent.some(e => e.type === 'app_open') && sent.some(e => e.type === 'run_start')); assert.equal(sent.find(e => e.type === 'store_tap').p.place, 'pause'); await clean(page);
  }
  const src = fs.readFileSync(path.join(root, 'game.js'), 'utf8'); assert.match(src, /testMode: \(\) => location\.hostname !== HOME/);
});
});
