// Plays the whole campaign through the real UI: every level's stored solution is tapped cup by cup,
// like a player would, and must end on the win card with no page errors.
// Run: node magic_boba/proto/playthrough.test.js [from] [to]     (needs Playwright + Chromium)
const assert = require('assert');
const path = require('path');
const { chromium, devices } = require('playwright');

const PAGE = 'file://' + path.join(__dirname, 'play.html');
const [from = 1, to = Infinity] = process.argv.slice(2).map(Number);

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ ...devices['iPhone 13'], reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(PAGE);
  await page.waitForTimeout(300);
  const ids = await page.evaluate(() => LEVELS.map((l) => l.id));
  let played = 0;
  for (let i = from - 1; i < Math.min(ids.length, to); i++) {
    await page.evaluate((i) => { document.querySelectorAll('.overlay.show').forEach((o) => o.classList.remove('show')); closeScreens(); load(i); }, i);
    await page.waitForFunction(() => !busy, null, { timeout: 5000 });
    const sol = await page.evaluate(() => level.solution);
    for (const [a, b] of sol) {
      await page.evaluate(([a, b]) => { tap(a); tap(b); }, [a, b]);
      await page.waitForFunction(() => !busy, null, { timeout: 8000 });
    }
    await page.waitForFunction(() => $('win').classList.contains('show'), null, { timeout: 8000 })
      .catch(() => { throw new Error(`level ${ids[i]}: no win card after its solution`); });
    assert.deepStrictEqual(errors, [], `level ${ids[i]}: page errors`);
    played++;
  }
  await browser.close();
  console.log(`played ${played} levels through the UI: every one won, no page errors`);
})().catch((e) => { console.error(e.message); process.exit(1); });
