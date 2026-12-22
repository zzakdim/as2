/* Plays a Tide Run on the real page in a phone-sized browser, with taps only, and saves screenshots.
   node tools/play-run.js <out dir> [seconds] [width] [height] */
const { chromium } = require('playwright'), path = require('path');
const [out, secs = 50, w = 390, h = 700] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), errs = [], shot = n => p.screenshot({ path: path.join(out, `run-${n}.png`) });
  p.on('pageerror', e => errs.push(e.message)); await p.goto('file://' + path.resolve(__dirname, '../game/index.html')); await p.waitForTimeout(400);
  await p.locator('#toRun').tap(); await p.locator('#runGo').tap(); await p.evaluate(() => { Wrackline.speed = 7; }); const t0 = Date.now(), did = {}; let turn = 0;
  while (Date.now() - t0 < secs * 1000) {
    const q = await p.evaluate(() => { const s = Wrackline.s, r = s.run; return { over: s.over && s.over.winner, lv: r.level, ph: r.phase, n: s.units.length, ch: Sim.run.canChest(s), ok: s.sides[0].hand.map(k => Sim.whyNot(s, 0, k)), crowd: s.sides[0].bucket <= 0 && (s.units.filter(u => u.side && !Sim.noBucket(s, 0, u.y))[1] || null), wall: s.tide.phase === 'low' && s.tide.left < 3 && !Sim.whyNot(s, 0, 'breakwater') }; });
    if (q.over === 1) break; if (q.over === 0) { await p.waitForTimeout(200); continue; }
    if (q.ph === 'pick') { await p.locator('#take .pick').nth(turn++ % 3).tap({ timeout: 2000 }).catch(() => {}); continue; } if (q.ph === 'stall') { const w = p.locator('.ware:not([disabled])'); if (turn++ % 3 && await w.count()) await w.first().tap(); else await p.locator('#stGo').tap(); continue; } if (q.ph === 'vs') { if (turn++ % 2 && await p.locator('.path').count()) await p.locator('.path').nth(1).tap(); await p.locator('#vsGo').tap(); continue; }
    if (q.n > 11 && !did[q.lv]) { did[q.lv] = 1; await shot('level' + q.lv); }
    if (q.ch && q.n > 5) { await p.locator('#growB').tap({ force: true }); continue; } if (q.wall) await p.locator('#wallB').tap({ force: true });
    if (q.crowd) { const at = await p.evaluate(u => { const b = document.getElementById('sea').getBoundingClientRect(), a = View.at(b.left, b.top), z = View.at(b.right, b.bottom); return [b.left + (u.x - a.x) / (z.x - a.x) * b.width, b.top + (u.y - a.y) / (z.y - a.y) * b.height]; }, q.crowd); await p.touchscreen.tap(...at); }
    const k = q.ok.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (k.length) await p.locator('.card').nth(k[turn++ % k.length]).tap({ force: true }); await p.waitForTimeout(70);
  }
  await p.waitForTimeout(2300); await shot('end'); console.log(JSON.stringify(await p.evaluate(() => ({ level: Wrackline.s.run && Wrackline.s.run.level, time: Wrackline.s.run && Wrackline.s.run.time, over: Wrackline.s.over, runs: localStorage['wrackline.runs'] }))), 'errors:', errs); await b.close();
})();
