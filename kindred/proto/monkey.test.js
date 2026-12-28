// Random taps over every screen; fails on any page error or broken state.
// Run: node kindred/proto/monkey.test.js [taps] [seed]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const taps = +(process.argv[2] || 1500), seed0 = +(process.argv[3] || 1);
  let a = seed0; const rnd = () => ((a = (a * 1103515245 + 12345) % 2147483648) / 2147483648);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.stack.split('\n').slice(0,3).join(' | ')));
  await p.goto('file://' + path.join(__dirname, 'play.html') + '?dev' + (process.env.KINDRED_LANG ? '&lang=' + process.env.KINDRED_LANG : ''));
  // the Language button reloads the page on purpose; random taps leave it alone
  await p.evaluate(() => (document.getElementById('langBtn').style.display = 'none'));
  for (let i = 0; i < taps && !errs.length; i++) {
    const r = rnd();
    if (r < 0.03) await p.evaluate((n) => window.__kindred.Game.start(n), 1 + Math.floor(rnd() * 60));
    else {
      const els = await p.$$('button:visible, .card:not(.down), .deckbtn, .tray, .slot');
      if (!els.length) continue;
      const el = els[Math.floor(rnd() * els.length)];
      try { await el.click({ force: true, timeout: 500 }); } catch {}
    }
    if (i % 50 === 0) {
      const bad = await p.evaluate(() => {
        const { Game, E } = window.__kindred;
        if (!Game.level) return null;
        const st = Game.st, n = E.cardsLeft(st) + st.trays.reduce((s, t) => s + (t ? t.n + 1 : 0), 0);
        const total = Game.level.cats.reduce((s, c) => s + c.words.length + 1, 0);
        const doneCards = Game.level.cats.reduce((s, c, i) => s, 0);
        return n > total ? 'card count grew' : null;
      });
      if (bad) errs.push(bad);
    }
  }
  console.log(`monkey ${taps} taps, seed ${seed0}:`, errs.length ? errs : 'ok');
  await b.close();
  if (errs.length) process.exit(1);
})();
