// Plays rounds through the real page (taps, buttons, result sheet) in headless Chromium, every step.
// Run: node mahjong/proto/ui.test.js [roundsPerStep=2]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const R = +(process.argv[2] || 2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, 'play.html') + '?fast');
  await p.evaluate(() => { localStorage.clear(); });
  let fails = 0;
  for (let step = 1; step <= 5; step++) {
    await p.evaluate((st) => { window.__mj.Save.get().unlocked = 5; window.__mj.findTable(st); }, step);
    await p.waitForSelector('#table.show');
    let rounds = 0, myWins = 0, taps = 0;
    for (let guard = 0; guard < 4000 && rounds < R; guard++) {
      await p.waitForTimeout(40);
      if (await p.isVisible('#resultBg.show')) {
        const won = await p.evaluate(() => window.__mj.Game.view.result.winner === 0);
        if (won) myWins++;
        rounds++;
        await p.click('#resNext').catch(() => {});
        continue;
      }
      const act = await p.evaluate(() => {
        const v = window.__mj.Game.view;
        if (!v || v.phase === 'over') return null;
        const o = v.options;
        if (!o.length) return null;
        if (o.some((x) => x.type === 'win')) return { btn: '.act.win' };
        if (v.phase === 'claim') return { btn: o.some((x) => x.type === 'pong') ? '.act.pong' : '.act.pass' };
        const s = { step: v.step, hands: [v.hand, [], [], []], melds: v.melds, discards: v.discards, flowers: v.flowers };
        const k = window.MJBots.rankDiscards(s, 0)[0].k;
        const tiles = [...document.querySelectorAll('#hand .tile')];
        const i = tiles.findIndex((t) => t.getAttribute('aria-label') === window.MJ.tileName(k));
        return { tile: i };
      });
      if (!act) continue;
      if (act.btn) { await p.click(act.btn, { force: true }).catch(() => {}); taps++; }
      else { const t = p.locator('#hand .tile').nth(act.tile); await t.click(); await t.click(); taps += 2; }
    }
    const ok = rounds >= R;
    if (!ok) fails++;
    console.log(`  ${ok ? '✓' : '✗'} step ${step}: ${rounds} rounds, won ${myWins}, ${taps} taps`);
    await p.screenshot({ path: `/tmp/mj/ui-step${step}.png` });
    await p.click('#tableBack');
  }
  const save = await p.evaluate(() => window.__mj.Save.get());
  console.log('save wins', JSON.stringify(save.wins), 'errors', errs);
  await b.close();
  if (fails || errs.length) process.exit(1);
})();
