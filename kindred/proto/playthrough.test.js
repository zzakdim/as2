// Plays every level's solution through the real UI (play.html) in headless Chromium.
// Run: node kindred/proto/playthrough.test.js [from] [to]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const from = +(process.argv[2] || 1), to = +(process.argv[3] || 100);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, 'play.html') + (process.env.KINDRED_LANG ? '?lang=' + process.env.KINDRED_LANG : ''));
  let fails = 0;
  for (let n = from; n <= to; n++) {
    const res = await p.evaluate(async (n) => {
      const { Game, E } = window.__kindred;
      await Game.start(n);
      let taps = 0;
      for (let i = 0; i < 400 && !E.isWon(Game.st); i++) {
        const r = E.solve({ ...Game.level, trays: Game.st.trays.length }, 80000, Game.st);
        if (r.solvable !== true) return { ok: false, why: 'solver lost the thread at step ' + i };
        for (const m of E.realMoves(Game.st, r.path[0])) {
          if (m[0] === 'draw') Game.draw(); else { if (!E.isLegal(Game.st, m)) return { ok: false, why: 'illegal ' + m }; Game.move(m); }
          taps++;
        }
      }
      return { ok: E.isWon(Game.st), taps };
    }, n);
    await p.waitForTimeout(900);
    const winShown = await p.evaluate(() => document.getElementById('winBg').classList.contains('show'));
    if (!res.ok || !winShown) { fails++; console.log(`  ✗ level ${n}`, res, 'win sheet', winShown); }
    else console.log(`  ✓ level ${n} (${res.taps} taps)`);
    await p.evaluate(() => document.getElementById('winBg').classList.remove('show'));
  }
  const unlocked = await p.evaluate(() => window.__kindred.Save.get().unlocked);
  console.log('unlocked', unlocked, 'page errors', errs);
  await b.close();
  if (fails || errs.length) process.exit(1);
})();
