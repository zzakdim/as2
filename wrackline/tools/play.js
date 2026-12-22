/* Drives the real page in a phone-sized browser: taps cards like a person and saves screenshots.
   node tools/play.js <out dir> [beach 1-12] [width] [height] */
const { chromium } = require('playwright'), path = require('path');
const [out, r = 1, w = 390, h = 700] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_|Failed to load/.test(m.text()) && errs.push(m.text()));
  const shot = n => p.screenshot({ path: path.join(out, `${n}.png`) });
  await p.goto('file://' + path.resolve(__dirname, '../game/index.html')); await p.waitForTimeout(2500); await shot('0-title');
  await p.evaluate(n => localStorage.setItem('wrackline.coast', JSON.stringify(Object.fromEntries(Sim.COAST.slice(0, n - 1).map(c => [c.id, 1])))), +r); await p.reload(); await p.waitForTimeout(800); await p.locator('#next').tap(); await p.locator('#brGo').tap(); await p.waitForTimeout(700); await shot('1-start');
  await p.evaluate(() => { Wrackline.speed = 7; });
  const did = {}, t0 = Date.now(); let grows = 0;
  const once = async (k, c) => { if (c && !did[k]) { did[k] = 1; await shot(k); } };
  while (Date.now() - t0 < 58000) {
    const q = await p.evaluate(() => { const s = Wrackline.s; return { t: s.t, ph: s.tide.phase, left: s.tide.left, n: s.tide.n, sh: s.sides[0].shells, tier: s.sides[0].tier, u: s.units.length, over: !!s.over, king: Sim.isKing(s), grow: Sim.canGrow(s, 0), hand: s.sides[0].hand.map(k => Sim.whyNot(s, 0, k)), wall: Sim.whyNot(s, 0, 'breakwater'), sw: s.units.filter(u => u.st === 'swept').length }; });
    if (q.over) break;
    await once('2-warning', q.ph === 'low' && q.left < 5 && q.n > 0 && q.u > 5); await once('3-high-water', q.ph === 'hold' && q.sw > 2); await once('4-shells', q.ph === 'low' && q.left > 22 && q.n > 1); await once('6-king', q.king && q.ph === 'hold'); await once('7-late', q.tier === 3 && q.u > 12 && q.ph === 'low');
    if (q.grow) { await p.locator('#growB').tap({ force: true }); await p.waitForTimeout(60); await once('5-grow', true); await p.locator('.pick').nth(grows++ % await p.locator('.pick').count()).tap({ force: true }); continue; }
    if (!q.wall && q.ph === 'low' && q.left < 3) { await p.locator('#wallB').tap({ force: true }); await once('8-wall', false); }
    const saving = q.tier < 3 && q.u > 5 && q.sh > [50, 80, 120][q.tier]; const k = q.hand.lastIndexOf(null); if (k >= 0 && !saving) await p.locator('.card').nth(Math.random() < 0.5 ? k : q.hand.indexOf(null)).tap({ force: true });
    await p.waitForTimeout(90);
  }
  await p.waitForTimeout(2600); await shot('9-over');
  console.log(JSON.stringify(await p.evaluate(() => ({ t: Wrackline.s.t, over: Wrackline.s.over, wide: document.documentElement.scrollWidth, stats: Wrackline.s.sides[0].stats }))), 'errors:', errs); await b.close();
})();
