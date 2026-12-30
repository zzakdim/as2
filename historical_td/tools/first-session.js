// A new player's first battle, by touch, as in the iOS app: everything needed to start is on screen, the birth-year
// question waits, and no ad is asked for before it. Run: npm run test:first (needs Playwright + Chromium)
const assert = require('assert'), path = require('path');
const { chromium } = require('playwright');
const PAGE = 'file://' + path.join(__dirname, '..', 'game', 'play.html');
const setup = () => { window.__N = []; window.webkit = { messageHandlers: { muster: { postMessage: m => window.__N.push(m) } } }; window.__MUSTER_VERSION__ = '9.9'; };
(async () => {
  const b = await chromium.launch();
  // Display Zoom, SE, Pro Max
  await Promise.all([[693, 320, 'map'], [667, 375, 'ad'], [932, 430, 'map']].map(async ([width, height, ask]) => {
    const ctx = await b.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true });
    await ctx.route(u => /^http/.test(u.protocol), r => r.abort());
    const p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.addInitScript(setup); await p.goto(PAGE); await p.waitForFunction(() => window.__muster);
    const age = () => p.evaluate(() => !document.getElementById('m-age').hidden);
    const sent = t => p.evaluate(t => window.__N.filter(m => m.type === t), t);
    const tap = async sel => { const r = await p.locator(sel).first().boundingBox(); assert(r.y >= 0 && r.y + r.height <= height + 1, `${sel} on screen at ${width}x${height}`); await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); await p.waitForTimeout(500); };
    assert.equal(await p.textContent('#ver'), 'v9.9', "the title shows the app's version");
    await p.evaluate(() => MusterNative.askAge()); assert(!await age(), 'not at launch');
    await tap('#b-play'); assert(!await age(), 'not on the first map');
    await tap('.node[data-level="0"]'); await tap('#b-go');
    await p.waitForFunction(() => !document.getElementById('hint').hidden, null, { timeout: 8000 });
    await p.evaluate(() => MusterNative.pause());
    const left = (await sent('track')).filter(m => m.name === 'app_leave').pop().props;
    assert.equal(left.level, 1); assert.equal(left.tutorial, 'build');
    await p.evaluate(() => { document.getElementById('b-resume').click(); const B = __muster.battle; B.result = 'win'; B.stars = 3; __muster.endBattle('win'); });
    for (let i = 0; i < 10 && !await p.locator('#r-bonus').count(); i++) { await p.evaluate(() => { const c = document.querySelector('#m-result .chest'); if (c) c.dispatchEvent(new MouseEvent('click', { bubbles: true })); }); await p.waitForTimeout(600); }
    if (ask === 'ad') {
      await p.click('#r-bonus'); assert(await age(), 'an ad button asks first'); assert.equal((await sent('showRewardedAd')).length, 0);
      await p.selectOption('#age-year', '1990'); await p.click('#age-done'); assert.deepEqual((await sent('age')).map(m => m.child), [false]);
      await p.click('#r-bonus'); assert.equal((await sent('showRewardedAd')).length, 1);
    } else {
      await p.click('#r-skip'); await p.waitForTimeout(300); assert(!await age()); await p.click('#r-next');
      await p.waitForTimeout(1800); assert(await age(), 'back on the map after the first win');
      assert.equal((await sent('showRewardedAd')).length + (await sent('showInterstitial')).length, 0);
      await p.selectOption('#age-year', '1990'); await p.click('#age-done'); assert(!await age());
    }
    assert.deepEqual(errs, []); console.log(`  ✓ ${width}x${height}`); await ctx.close();
  }));
  await b.close(); console.log('first session passed');
})().catch(e => { console.error(e); process.exit(1); });
