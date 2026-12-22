// Walks the from-zero intro through the page (taps the tasks), checks Skip and the "what's new" cards.
// Run: node mahjong/proto/intro.test.js [screenshotDir]
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
(async () => {
  const shots = process.argv[2];
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: shots ? 2 : 1 });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const url = 'file://' + path.join(__dirname, 'play.html');
  await p.goto(url); await p.evaluate(() => localStorage.clear()); await p.reload();
  await p.click('#playBtn');
  assert.ok(await p.isVisible('#intro.show'), 'first Play opens the intro');
  const tapTile = (i) => p.locator('#pick .tile').nth(i).click();
  for (let n = 0; n < 11; n++) {
    const h = await p.textContent('#lesson h2');
    const task = await p.evaluate(() => { const L = window.__mj.Intro; return { i: L.i }; });
    if (h.includes('Quick check')) { await tapTile(0); assert.ok(await p.isDisabled('#introNext'), 'wrong tile does not pass'); await tapTile(2); }
    if (h.includes('three the same')) { await tapTile(0); await tapTile(1); await tapTile(4); assert.ok(await p.isDisabled('#introNext')); await tapTile(1); await tapTile(3); await tapTile(5); }
    if (h.includes('in a row')) { await tapTile(1); await tapTile(2); await tapTile(5); assert.ok(await p.isDisabled('#introNext'), 'mixed suits are not a run'); await tapTile(0); await tapTile(2); await tapTile(4); }
    if (h.includes('two the same')) { await tapTile(1); await tapTile(3); }
    if (h.includes('draw one')) { await tapTile(0); assert.ok(await p.isDisabled('#introNext')); await tapTile(6); await tapTile(6); }
    if (h.includes('wait for your tile')) await p.click('#introWin', { force: true });
    assert.ok(!(await p.isDisabled('#introNext')), 'lesson ' + task.i + ' done: ' + h);
    if (shots) await p.screenshot({ path: `${shots}/intro-${String(n + 1).padStart(2, '0')}.png` });
    console.log('  ✓', h);
    await p.click('#introNext');
  }
  await p.waitForSelector('#finding.show, #table.show');
  assert.ok(await p.evaluate(() => window.__mj.Save.get().introDone));
  // Skip from the middle goes to the table list; How to play reopens it
  await p.evaluate(() => { window.__mj.Game.transport && window.__mj.Game.transport.stop(); window.__mj.Intro.open(3); });
  await p.click('#introSkip');
  assert.ok(await p.isVisible('#ladder.show'), 'skip lands on the table list');
  await p.click('#howBtn'); assert.ok(await p.isVisible('#intro.show')); await p.click('#introSkip');
  // first visit to table 2 shows its card once
  await p.evaluate(() => { window.__mj.Save.get().unlocked = 5; window.__mj.renderLadder(); });
  await p.locator('.step').nth(1).click();
  assert.ok(await p.isVisible('#resultBg.show'), 'what is new card at table 2');
  if (shots) { await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/new-table2.png` }); }
  await p.click('#newGo');
  await p.waitForSelector('#finding.show');
  for (const st of [3, 4, 5]) if (shots) { await p.evaluate(() => window.__mj.Game.transport && window.__mj.Game.transport.stop()); await p.evaluate((s) => { window.__mj.show('ladder'); window.__mj.maybeNewCard(s, () => {}); }, st); await p.waitForTimeout(500); await p.screenshot({ path: `${shots}/new-table${st}.png` }); await p.click('#newGo'); }
  console.log('  ✓ skip, how to play, what\'s-new cards; errors', errs);
  await b.close();
  if (errs.length) process.exit(1);
})();
