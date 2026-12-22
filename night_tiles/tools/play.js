/* node tools/play.js <out dir> [width] [height] [nights] [seed]: taps through a real run in Chromium with the bot's choices and saves screenshots. */
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const out = process.argv[2], W = +process.argv[3] || 390, H = +process.argv[4] || 700, NIGHTS = +process.argv[5] || 3; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, reducedMotion: 'reduce' }), errs = []; p.on('pageerror', e => errs.push(e.message)); let n = 0;
  const shot = async t => p.screenshot({ path: path.join(out, String(n++).padStart(2, '0') + '-' + t + '.png') });
  const idle = () => p.waitForFunction(() => !window.__nt.busy, null, { timeout: 15000 });
  const wide = async t => { const o = await p.evaluate(() => { const l = []; if (document.documentElement.scrollWidth > innerWidth) l.push('page wider than screen'); const a = document.querySelector('#act'); if (a && a.getBoundingClientRect().bottom > innerHeight + 1) l.push('buttons below the fold ' + a.getBoundingClientRect().bottom); return l; }); if (o.length) errs.push(t + ': ' + o.join()); };
  await p.goto('file://' + path.resolve(__dirname, '../game/index.html')); await p.waitForTimeout(700); await shot('title');
  await p.click('[data-do=cases]'); await shot('cases'); await p.click('[data-do=begin]'); await shot('how'); await p.click('[data-do=close]');
  if (process.argv[6]) await p.evaluate(seed => window.__nt.set(Run.create(seed, 'garden')), +process.argv[6]);
  let plays = 0;
  for (let g = 0; g < 400; g++) {
    await idle(); const st = await p.evaluate(() => ({ phase: window.__nt.s && window.__nt.s.phase, night: window.__nt.s && window.__nt.s.night, sheet: !document.querySelector('#sheet').hidden })); await wide(st.phase);
    if (st.phase === 'door') { await shot('door-' + st.night); if (st.night > NIGHTS) break; await p.click('[data-do=enter]'); await p.waitForTimeout(100); await shot('deal-' + st.night); }
    else if (st.phase === 'play') {
      const todo = await p.evaluate(() => { const s = window.__nt.s, v = Run.view(s); const good = s.n.offers.findIndex((o, i) => Run.options(s, i).some(q => q.better)); if (document.querySelector('#fourB')) return { four: 1 }; if (good >= 0 && !v.full) return { grab: good }; if (v.full || !s.n.cups || s.n.paid + v.total >= s.n.rent) return { pay: 1 }; const l = v.loose.map(t => ({ id: t.id, u: v.loose.filter(q => q !== t && (q.k === t.k || (t.k < 27 && Math.floor(q.k / 9) === Math.floor(t.k / 9) && Math.abs(q.k - t.k) < 3))).length })).sort((a, b) => a.u - b.u); return { ids: l.slice(0, Math.max(1, Math.min(Run.limit(s), l.length - 4))).map(x => x.id) }; });
      if (todo.four) await p.click('#fourB'); else if ('grab' in todo) { await shot('offer'); await p.click(`[data-offer="${todo.grab}"]`); await p.waitForTimeout(60); if (await p.isVisible('#sheet')) { await shot('choose'); await p.click('[data-do=take]'); } await p.waitForTimeout(60); if (plays++ < 6) await shot('grabbed'); }
      else if (todo.pay) { await shot('ready'); await p.click('#payB'); } else { for (const id of todo.ids) await p.click(`[data-tile="${id}"]`); if (plays++ < 4) await shot('picked'); await p.click('#throwB'); await p.waitForTimeout(150); }
    } else if (st.phase === 'bill') { await shot('bill'); await p.click('[data-do=market]'); await p.waitForTimeout(60); }
    else if (st.phase === 'gift') { await shot('gift'); await p.click('.stall[data-do=gift]').catch(() => {}); if (await p.evaluate(() => window.__nt.s.phase === 'gift')) await p.click('.foot [data-do=gift]'); }
    else if (st.phase === 'craft') { await p.locator('.bt').first().click(); await p.locator('.bt').nth(3).click(); await shot('craft'); await p.click('#doneB'); }
    else if (st.phase === 'market') {
      await shot('market'); const buy = await p.$$eval('.market [data-do=buy]:not([aria-disabled=true])', l => l.length); const room = await p.evaluate(() => window.__nt.s.charms.length < 5);
      if (buy && room) { await p.locator('.market [data-do=buy]:not([aria-disabled=true])').first().click(); continue; } const h = p.locator('[data-do=hire]:not([aria-disabled=true])'); if (await h.count()) { await h.click(); await shot('seat'); await p.locator('[data-do=seat]').nth(1).click(); continue; }
      const c = p.locator('.market [data-do=craft]:not([aria-disabled=true])'); if (await c.count()) { await c.first().click(); continue; } await p.click('[data-do=leave]');
    } else if (st.phase === 'over') { await shot('over'); break; }
  }
  await p.click('#menuB').catch(() => {}); await shot('menu'); if (await p.isVisible('[data-do=book]')) { await p.click('#sheet [data-do=book]'); await shot('book'); }
  console.log(n, 'shots', errs.length ? 'PROBLEMS ' + [...new Set(errs)].join(' | ') : 'no errors'); await b.close();
})();
