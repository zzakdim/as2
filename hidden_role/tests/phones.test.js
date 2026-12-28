// Several phones in one room against a running server, each a separate browser.
// Run: (cd hidden_role/server && npx wrangler dev --var FAST_BOTS:1) then node hidden_role/tests/phones.test.js [server] [shotsDir]
const { chromium } = require('playwright'), assert = require('assert');
const SERVER = process.argv[2] || 'http://127.0.0.1:8787', shots = process.argv[3];
(async () => {
  const b = await chromium.launch(), errs = [];
  const phone = async (name) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: shots ? 2 : 1 }), p = await c.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(name + ': ' + m.text()));
    await p.goto(SERVER); await p.fill('#name', name); return p;
  };
  const shot = async (p, f) => { if (shots) await p.screenshot({ path: `${shots}/${f}.png` }); };
  const A = await phone('Lin'), B = await phone('Alex'), C = await phone('Sam'), all = [A, B, C];
  await shot(A, '1-home');
  await A.click('[data-do=create]'); const code = (await A.textContent('#roomcode')).trim();
  for (const p of [B, C]) { await p.fill('#code', code.toLowerCase()); await p.click('[data-do=join]'); await p.waitForSelector('#roomcode'); }
  await A.waitForFunction(() => window.__hr.st.people.length === 3);
  assert.ok(!(await B.$('[data-do=start]')), 'only the host can start');
  await A.click('[data-do=less][data-v=size]'); await A.click('[data-do=less][data-v=size]');
  await B.waitForFunction(() => window.__hr.st.size === 5); await shot(A, '2-lobby');
  await A.click('[data-v=rules]'); await A.click('[data-do=more][data-v=rounds]'); await B.waitForFunction(() => window.__hr.st.rules.rounds === 9); await shot(A, '3-rules');
  await A.click('[data-do=less][data-v=rounds]'); await A.click('[data-do=close]'); await A.click('[data-do=start]');
  await Promise.all(all.map((p) => p.waitForFunction(() => window.__hr.st.game)));
  console.log('  ✓ room', code, 'joined by code; host settings reach every phone');
  const views = await Promise.all(all.map((p) => p.evaluate(() => window.__hr.st.game)));
  assert.deepStrictEqual(views.map((v) => v.you), [0, 1, 2]);
  await A.click('[data-do=sheet][data-v=secret]'); await shot(A, '4-secret'); await A.click('[data-do=close]');
  const taken = new Set(), once = async (p, k) => { if (!taken.has(k)) { taken.add(k); await p.waitForTimeout(250); await shot(p, k); } };
  let reloaded = false; const end = Date.now() + 100000;
  for (;;) { // play by tapping what's on screen
    if (Date.now() > end) throw new Error('game did not finish');
    if (await A.evaluate(() => window.__hr.st.game.phase === 'over')) break;
    for (const p of all) {
      const g = await p.evaluate(() => { const s = window.__hr.st; return s && s.game && { ph: s.game.phase, mine: s.game.waiting.includes(s.game.you), acc: s.game.canAccuse, claimed: s.game.claims.some((c) => c.round === s.game.round && c.by === s.game.you), round: s.game.round }; });
      if (!g || !g.mine) continue;
      const tap = (s) => p.click(s, { timeout: 500 }).catch(() => {});
      if (g.ph === 'roles') await tap('[data-do=ready]');
      if (g.ph === 'point') { await tap('button.seat'); await once(p, '5-point'); await tap('[data-do=point]'); }
      if (g.ph === 'letters') { await tap('.letter'); await once(p, '6-letters'); await tap('[data-do=burn]'); }
      if (g.ph === 'arrest') { await once(p, '8-arrest'); await tap(Math.random() < 0.4 ? '[data-do=yes]' : '[data-do=no]'); }
      if (g.ph === 'talk') {
        if (!g.claimed && p !== C) { await tap('[data-v=claim]'); await once(p, '7b-claim'); await tap('[data-do=claim]'); }
        if (p === B && !reloaded && g.round === 2) { await B.reload(); await B.waitForFunction(() => window.__hr.st && window.__hr.st.game && window.__hr.st.game.you === 1); reloaded = true; console.log('  ✓ a reloaded phone gets its seat back'); }
        if (g.acc && g.round === 3 && p === A) { await tap('[data-do=wantaccuse]'); await tap('button.seat'); await tap('[data-do=accuse]'); continue; }
        if (g.round === 2) await once(p, '7-talk');
        await tap('[data-do=ready]');
      }
    }
    await A.waitForTimeout(60);
  }
  await A.waitForSelector('[data-do=start]'); if (shots) await A.screenshot({ path: shots + '/9-over.png', fullPage: true });
  console.log('  ✓ full game on 3 phones + 2 bots:', JSON.stringify(await A.evaluate(() => window.__hr.st.game.result)));
  await A.click('[data-do=start]'); await C.waitForFunction(() => window.__hr.st.game.phase === 'roles'); console.log('  ✓ play again keeps everyone');
  for (const p of all) { const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(w <= 0, 'no sideways scroll'); }
  const D = await phone('Kai'); await D.fill('#code', 'ZZZZ'); await D.click('[data-do=join]'); await D.waitForSelector('[role=alert]'); console.log('  ✓ unknown code:', await D.textContent('[role=alert]'));
  assert.deepStrictEqual(errs, []); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
