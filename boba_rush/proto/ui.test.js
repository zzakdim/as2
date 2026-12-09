// End-to-end: plays day 1 and day 2 through the real UI with a manual clock.
// node boba_rush/proto/ui.test.js [screenshot-dir]
const { chromium } = require('playwright');
const path = require('path');
const shots = process.argv[2];
let fails = 0;
const ok = (c, msg) => { if (!c) { fails++; console.log('FAIL', msg); } else console.log('ok  ', msg); };

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, 'play.html') + '?manual&seed=7');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const tick = (s) => page.evaluate((s) => { for (let i = 0; i < Math.round(s / 0.05); i++) __rush.tick(0.05); }, s);
  const S = () => page.evaluate(() => JSON.parse(JSON.stringify(__rush.S)));
  const shot = async (name) => { if (shots) await page.screenshot({ path: path.join(shots, name + '.png') }); };

  await shot('0-title');
  await page.click('#startBtn');

  // Make every drink perfectly, as a careful player would.
  async function makeDrink(perfectShake) {
    const st = await S();
    const t = st.tickets.find((x) => x.id === st.active), o = t.order;
    await page.click('.tab[data-st="brew"]');
    await page.click(`[data-tea="${o.tea}"]`);
    if (o.ice) await page.click(`[data-ice="${o.ice}"]`);
    const rate = await page.evaluate(() => __rush.Rush.BAL.pourRate);
    const box = await page.locator('#pourBtn').boundingBox();
    const hold = async (secs) => { await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.evaluate((s) => __rush.tick(s), secs); await page.mouse.up(); };
    await hold(o.teaTo / rate);
    if (o.milk) { await page.click(`[data-milk="${o.milk}"]`); await hold((o.milkTo - o.teaTo) / rate); }
    await shot('2-brew');
    await page.click('.tab[data-st="tops"]');
    for (const [id, n] of Object.entries(o.toppings)) {
      for (let i = 0; i < n; i++) {
        if (id === 'pearls' && (await S()).pearls.stock === 0) {
          if ((await S()).pot.start == null) await page.click('#potBtn');
          await tick(15); await shot('3-pot'); await page.click('#potBtn');
        }
        await page.click(`[data-top="${id}"]`);
      }
    }
    await shot('3-toppings');
    await page.click('.tab[data-st="serve"]');
    // wait for the needle to reach the middle (or the edge for a sloppy shake)
    const speed = await page.evaluate(() => 0.7 + Math.min(0.5, __rush.S.day * 0.04));
    const nt = await page.evaluate(() => __rush.S.needleT);
    const target = perfectShake ? 0.5 / speed : 0.02 / speed;
    const period = 2 / speed;
    let wait = (target - (nt % period) + period) % period;
    await page.evaluate((w) => __rush.tick(w), wait);
    await page.click('#shakeBtn');
    await shot('4-shake');
    await page.click('#serveBtn');
    if (shots) await page.waitForTimeout(350);
    await shot('5-result');
    const res = await page.evaluate(() => __rush.S.done[__rush.S.done.length - 1]);
    await page.click('#resOk');
    return res;
  }

  for (const day of [1, 2]) {
    let served = 0, sloppy = 0;
    const st0 = await S();
    ok(st0.day === day, `day ${day} started`);
    const total = st0.plan.arrivals.length;
    while (served < total) {
      let st = await S();
      if (!st.queue.length && !st.tickets.length) { await tick(1); continue; }
      if (st.queue.length) { await page.click('.tab[data-st="counter"]'); if (served === 0) await shot('1-counter'); await page.click('#takeBtn'); }
      st = await S();
      if (!st.active) continue;
      const perfect = !(day === 2 && served === 1);
      const r = await makeDrink(perfect);
      served++;
      if (perfect) ok(r.parts.pour >= 95 && r.parts.toppings >= 95 && r.parts.shake === 100, `day ${day} drink ${served}: careful play scores ${r.total} (${JSON.stringify(r.parts)})`);
      else { sloppy++; ok(r.parts.shake < 50 && r.total < 100, `sloppy shake is penalised (${r.parts.shake})`); }
    }
    await tick(1);
    ok(await page.waitForSelector('#nextBtn', { timeout: 3000 }).then(() => true, () => false), `day ${day} end card shows`);
    if (shots) await page.waitForTimeout(350);
    await shot(`6-day${day}-end`);
    if (day === 1) {
      const coins = await page.evaluate(() => __rush.Save.d.coins);
      await page.click('#dblBtn');
      await page.waitForSelector('#upBtn'); await page.waitForTimeout(50);
      ok(await page.evaluate(() => __rush.Save.d.coins) === coins * 2, 'rewarded ad doubles the day\'s tips');
      await page.click('#upBtn');
      await shot('7-upgrades');
      await page.click('[data-buy="pot"]');
      ok(await page.evaluate(() => __rush.Save.d.upgrades.pot) === 1, 'bought an upgrade');
      await page.click('#shopBack');
    }
    await page.click('#nextBtn');
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('bobaRush.v1')));
  ok(saved.day === 3 && saved.upgrades.pot === 1, 'progress is saved');
  ok(!errors.length, 'no page errors ' + errors.join('; '));
  await browser.close();
  console.log(fails ? `${fails} FAILED` : 'all passed');
  process.exit(fails ? 1 : 0);
})();
