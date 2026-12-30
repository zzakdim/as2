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
  // iPhones with Display Zoom are 320 px tall in landscape: Next has to be on screen in every lesson, in every language
  for (const lang of ['en', 'de', 'ja', 'pt']) {
    const z = await (await b.newContext({ viewport: { width: 693, height: 320 } })).newPage();
    await z.addInitScript((l) => { if (!localStorage.getItem('zoomTest')) localStorage.setItem('zoomTest', l); }, lang);
    await z.goto(url); await z.evaluate((l) => { const sv = window.__mj.Save.get(); sv.lang = l; window.__mj.Save.put(); }, lang); await z.reload();
    for (let i = 0; i < 11; i++) {
      const q = await z.evaluate((i) => { window.__mj.Intro.open(i); const r = document.getElementById('introNext').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight }; }, i);
      assert.ok(q.top > 0 && q.bottom <= q.h, `${lang} lesson ${i + 1}: Next at ${JSON.stringify(q)}`);
    }
    await z.context().close();
  }
  console.log('  ✓ Next stays on screen on a phone with Display Zoom');
  // As the iOS app: no birth-year question on the first launch, and no ad call before it is answered.
  const n = await (await b.newContext({ viewport: { width: 844, height: 390 } })).newPage();
  n.on('pageerror', (e) => errs.push(e.message));
  await n.addInitScript(() => {
    window.__ads = []; window.__ears = {};
    const AdMob = new Proxy({}, { get: (_, k) => async (o, fn) => { window.__ads.push([k, o]); if (k === 'addListener') { window.__ears[o] = fn; return { remove() {} }; } return k === 'requestConsentInfo' ? { status: 'NOT_REQUIRED', privacyOptionsRequirementStatus: 'NOT_REQUIRED' } : {}; } });
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: { AdMob } };
  });
  await n.goto(url); await n.waitForTimeout(500);
  assert.ok(!(await n.isVisible('#ageYear')), 'a new player is not asked for a birth year');
  assert.ok(await n.isVisible('#playBtn'));
  await n.evaluate(() => window.__mj.show('ladder')); await n.click('#setBtn'); await n.waitForTimeout(200);
  assert.deepStrictEqual(await n.evaluate(() => window.__ads), [], 'opening Settings does not start the ads SDK');
  const due = (rounds) => n.evaluate((r) => { const sv = window.__mj.Save.get(); sv.roundsDone = r; return window.MJNative.Ads.needsAge(sv); }, rounds);
  assert.strictEqual(await due(7), false); assert.strictEqual(await due(8), true);
  await n.evaluate(() => window.__mj.Save.put()); await n.reload(); await n.waitForSelector('#ageYear');
  assert.deepStrictEqual(await n.evaluate(() => window.__ads), []);
  await n.selectOption('#ageYear', String(new Date().getFullYear() - 10)); await n.click('#ageDone');
  assert.strictEqual(await n.evaluate(() => window.__mj.Save.get().child), true);
  await n.evaluate(() => { const sv = window.__mj.Save.get(); sv.roundsDone = 10; window.MJNative.Ads.start(sv); }); await n.waitForTimeout(100);
  const init = await n.evaluate(() => window.__ads.find((a) => a[0] === 'initialize'));
  assert.ok(init && init[1].tagForChildDirectedTreatment === true, 'the answer reaches the first ad call');
  assert.deepStrictEqual(await n.evaluate(() => window.__ads.slice(0, 2)), [['requestConsentInfo', { tagForUnderAgeOfConsent: true }], init], 'consent first, then the SDK');
  // The plugin drops anything loaded while an ad is up, so the next ad loads only after this one closes.
  const names = () => n.evaluate(() => window.__ads.map((a) => a[0]).filter((k) => /Interstitial/.test(k)));
  await n.evaluate(() => { const sv = window.__mj.Save.get(); Object.assign(sv, { roundsDone: 20, sinceAd: 9, lastAd: 0 }); window.__shown = null; window.MJNative.Ads.between(sv, () => {}).then((r) => { window.__shown = r; }); });
  await n.waitForTimeout(200);
  assert.deepStrictEqual(await names(), ['prepareInterstitial', 'showInterstitial']);
  assert.strictEqual(await n.evaluate(() => window.__shown), null, 'the table waits for the ad to close');
  await n.evaluate(() => window.__ears.interstitialAdDismissed()); await n.waitForTimeout(100);
  assert.deepStrictEqual(await names(), ['prepareInterstitial', 'showInterstitial', 'prepareInterstitial']);
  assert.strictEqual(await n.evaluate(() => window.__shown), true);
  console.log('  ✓ the next ad loads only after this one closes');
  console.log('  ✓ birth-year question waits for round 8, before any ad call');
  await b.close();
  if (errs.length) process.exit(1);
})();
