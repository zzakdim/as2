// Plays the built daily page in a browser. Run: node daily/build.mjs && node --test daily/tests/daily.test.js
const test = require('node:test'), assert = require('node:assert'), http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..', 'www'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let server, browser, base;

test.before(async () => {
  server = http.createServer((q, r) => { let f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
  await new Promise((r) => server.listen(0, r)); base = `http://localhost:${server.address().port}/`;
  // the games skip their first-launch screens for automated browsers; this page must work for real ones
  browser = await chromium.launch({ args: ['--disable-blink-features=AutomationControlled'] });
});
test.after(async () => { await browser.close(); server.close(); });

async function visit(size = { width: 390, height: 844 }, save) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true });
  await ctx.route((u) => u.hostname !== 'localhost', (r) => { page.outside.push(r.request().url()); return r.abort(); });
  const page = await ctx.newPage(); page.outside = []; page.bad = [];
  page.on('pageerror', (e) => page.bad.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) page.bad.push(r.url()); });
  if (save) await ctx.addInitScript((s) => { if (!sessionStorage.seeded) { sessionStorage.seeded = 1; for (const k in s) localStorage.setItem(k, JSON.stringify(s[k])); } }, save);
  await page.goto(base); return page;
}
async function enter(page, id, how = '#howPlay') { await page.tap(`.game.${id}`); await page.tap(how); await page.waitForSelector(`iframe[src^="${id}/"]`); return page.frame({ url: new RegExp(`/${id}/index.html`) }) || (await page.waitForTimeout(300), page.frame({ url: new RegExp(`/${id}/index.html`) })); }
// A real touch inside the sideways table: a point (x, y) in the frame shows at (width - y, x) on the upright phone.
async function tapTurned(page, f, sel) {
  await f.waitForSelector(sel); await page.waitForTimeout(900); // let the button settle: it pops in
  const [x, y] = await f.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, sel);
  await page.touchscreen.tap(page.viewportSize().width - y, x);
}
const back = (page) => page.waitForSelector('#stage', { state: 'hidden' });
const row = (page, name) => page.locator('#tally li', { hasText: name }).innerText();
async function clean(page) { assert.deepEqual(page.bad, []); assert.deepEqual(page.outside.filter((u) => !/fonts\.(googleapis|gstatic)\.com/.test(u)), [], 'nothing leaves the page'); await page.context().close(); }
async function solveMole(f) { // digs the answer with real double taps
  const answer = await f.evaluate(() => { const D = MOLE_DAILY, d = new Date(), days = Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.parse(D.start + 'T00:00:00Z')) / 864e5); const s = D.boards[days % D.boards.length], n = Math.round((Math.sqrt(1 + 4 * s.length) - 1) / 2); return [...s.slice(n * n)].map(Number); });
  for (const [y, x] of answer.entries()) { const c = f.locator(`.cell[data-y="${y}"][data-x="${x}"]`); await c.tap(); await c.tap(); }
}

test('Mole Patch: opens on today\'s garden, counts when solved, and comes back', async () => {
  const page = await visit(), f = await enter(page, 'mole');
  await f.waitForSelector('.cell'); assert.equal(await f.textContent('#toLevels'), '‹ Today');
  await solveMole(f);
  const b = f.locator('#ovBtns button'); await b.first().waitFor(); assert.deepEqual(await b.allInnerTexts(), ['Back to today’s four']);
  await b.first().tap(); await back(page);
  assert.match(await row(page, 'Mole Patch'), /\d:\d\d, 3 of 3 hearts/); assert.equal(await page.isEnabled('#share'), true);
  await page.tap('.game.mole'); await page.waitForSelector('#stage', { state: 'visible' }); // no rules sheet the second time
  await page.goBack(); await back(page); await clean(page);
});
test('Mole Patch practice: two small gardens, then today\'s', async () => {
  const page = await visit(undefined, { 'molepatch.progress.v1': { best: { 1: 3 } } }), f = await enter(page, 'mole', '#howLearn');
  await f.waitForSelector('.cell'); assert.match(await f.innerText('#app'), /Level 2/);
  await f.evaluate(() => { const d = JSON.parse(localStorage['molepatch.progress.v1']); d.best[2] = 3; localStorage['molepatch.progress.v1'] = JSON.stringify(d); });
  const L = await f.evaluate(() => { const o = document.getElementById('ovBtns'); for (const t of ['Next level', 'Levels']) { const b = document.createElement('button'); b.textContent = t; o.append(b); } document.getElementById('overlay').hidden = false; return new Promise((r) => setTimeout(() => r([...o.children].map((b) => b.textContent)), 50)); });
  assert.deepEqual(L, ['Play today’s garden']); await f.locator('#ovBtns button').tap(); assert.match(await f.innerText('#app'), /Daily Patch/); await clean(page);
});
test('Kindred: opens on today\'s puzzle, stamp shows on the page', async () => {
  const page = await visit(), f = await enter(page, 'kindred');
  await f.waitForFunction(() => Game.isDaily() && document.querySelectorAll('#table .card').length > 5);
  await f.tap('#gameSettings'); assert.equal(await f.isVisible('#buyNoads'), false); await f.tap('#setClose');
  await f.evaluate(() => Game.winDaily()); await f.waitForSelector('#winBg.show'); assert.equal(await f.isVisible('#nextBtn'), false);
  await f.tap('#winHome'); await back(page); assert.match(await row(page, 'Kindred'), /Gold stamp/); await clean(page);
});
test('Kindred practice: level 1, level 2, then today\'s', async () => {
  const page = await visit(), f = await enter(page, 'kindred', '#howLearn');
  await f.waitForFunction(() => Game.level && Game.level.n === 1); await f.evaluate(() => Game.win()); await f.tap('#nextBtn');
  await f.waitForFunction(() => Game.level.n === 2); await f.evaluate(() => Game.win()); await f.waitForSelector('#winBg.show'); assert.equal(await f.isVisible('#nextBtn'), false);
  await f.tap('#winHome'); await f.waitForFunction(() => Game.isDaily()); await clean(page);
});
test('Mahjong: sits down at today\'s deal, keeps the seat, one try', async () => {
  const page = await visit(), f = await enter(page, 'mahjong');
  await f.waitForFunction(() => Game.daily && document.querySelectorAll('#hand .tile').length > 12);
  const b = await page.locator('iframe').boundingBox(); assert.deepEqual([b.x, b.y, b.width, b.height].map(Math.round), [0, 0, 390, 844], 'turned to fill an upright phone');
  const hand = () => f.evaluate(() => Dev.room().s.hands[0].join()); const mine = await hand();
  await tapTurned(page, f, '#tableBack'); await back(page); assert.match(await row(page, 'Mahjong'), /waiting/);
  await page.tap('.game.mahjong'); await page.waitForSelector('#stage', { state: 'visible' }); assert.equal(await hand(), mine, 'same hand');
  await f.waitForFunction(() => { const s = Dev.room().s; return s.phase === 'turn' && s.turn === 0; }); await f.evaluate(() => Dev.rig(0, 'Any win'));
  await tapTurned(page, f, '.act.win'); await f.waitForSelector('#resLeave'); assert.equal(await f.locator('#resShare').count(), 0);
  await tapTurned(page, f, '#resLeave'); await back(page); assert.match(await row(page, 'Mahjong'), /Won with \d+ fan/);
  assert.equal(await page.getAttribute('.game.mahjong', 'href'), null, 'no second try'); await clean(page);
});
test('Mahjong: a hand cut off by a reload counts as left early', async () => {
  const page = await visit(), f = await enter(page, 'mahjong'); await f.waitForFunction(() => Game.daily);
  await page.goto('about:blank'); await page.goto(base); assert.match(await row(page, 'Mahjong'), /Left the table early/); await clean(page);
});
test('Mahjong lesson ends at an easy table, and its win leads to today\'s deal', async () => {
  const page = await visit(undefined, { 'mjnight.v1': { introDone: true } }), f = await enter(page, 'mahjong', '#howLearn');
  await f.waitForFunction(() => Game.step === 2 && Dev.room() && Dev.room().s.phase === 'turn' && Dev.room().s.turn === 0, null, { timeout: 20000 });
  await f.evaluate(() => Dev.rig(0, 'Any win')); await tapTurned(page, f, '.act.win'); await f.waitForSelector('#resGo'); assert.equal(await f.textContent('#resGo'), 'Play today’s deal');
  await tapTurned(page, f, '#resGo'); await f.waitForFunction(() => Game.daily); assert.equal(await page.isVisible('#stage'), true); await clean(page);
});
test('Age of Crab: opens on today\'s run, its result shows here, leaving goes back', async () => {
  const page = await visit(), f = await enter(page, 'wrackline'); await f.waitForSelector('#daily', { state: 'visible' });
  await f.tap('#dyGo'); await f.waitForFunction(() => Wrackline.mode === 'play'); await page.goBack(); await back(page);
  await page.tap('.game.wrackline'); if (await f.isVisible('#dyGo')) await f.tap('#dyGo'); // it waits at the first pick
  while (!(await f.isVisible('#vs'))) { await f.waitForTimeout(700); if (await f.isVisible('#take')) await f.locator('.pick').first().tap(); }
  await f.tap('#vsGo'); await f.evaluate(() => { Wrackline.s.sides[0].hp = 0; });
  await f.waitForSelector('#over', { state: 'visible' }); assert.equal(await f.isVisible('#ovShare'), false); await f.tap('#home'); await f.waitForSelector('#daily', { state: 'visible' });
  await f.locator('#daily .home').tap(); await back(page); assert.match(await row(page, 'Age of Crab'), /0 of 4 castles/); await clean(page);
});
test('one text for the day, and a streak', async () => {
  const d = new Date(), key = (n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() - n, 12); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const page = await visit(undefined, { 'today4.days': { [key(1)]: ['mole'], [key(2)]: ['mole'] }, 'molepatch.progress.v1': { daily: { [key(0)]: { lives: 2, secs: 84 } } }, 'kindred.save.v1': { daily: { [key(0)]: 2 } },
    'mjnight.v1': { daily: { [key(0)]: { done: true, won: true, fan: 4, turns: 9, items: [] } } }, 'wrackline.days': { [key(0)]: { c: 3, m: 0, hp: 0, t: 221, n: 1 } } });
  await page.evaluate(() => { navigator.share = undefined; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.copied = t; } } }); });
  await page.tap('#share'); const lines = (await page.evaluate(() => window.copied)).split('\n').slice(1);
  assert.deepEqual(lines, ['🌱 Mole Patch: 1:24 ❤️❤️🤍', '💌 Kindred: gold stamp 🥇', '🀄 Mahjong Night: won with 4 fan 🎉', '🌊 Age of Crab: 🦀🦀🦀🌊 3:41', '🔥 3 days in a row']); await clean(page);
});
for (const [w, h] of [[320, 568], [375, 667], [430, 932], [844, 390], [768, 1024], [1280, 800]]) test(`the page fits ${w}x${h}`, async () => {
  const page = await visit({ width: w, height: h }); assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const hit = await page.evaluate(() => [...document.querySelectorAll('.game')].filter((g) => { const range = document.createRange(); let right = 0; for (const n of g.querySelectorAll('h2, .about')) { range.selectNodeContents(n); right = Math.max(right, range.getBoundingClientRect().right); }
    return [...g.querySelectorAll('.art svg.beds, .art svg.post, .art .tiles')].some((a) => a.getBoundingClientRect().left < right - 4); }).map((g) => g.className));
  assert.deepEqual(hit, [], 'words clear of the pictures'); await clean(page);
});
