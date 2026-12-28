// Four friends at one table against a running tables server (mahjong/server, `npx wrangler dev`).
// Friends only, quick timer, a 4-round match played to the final scores, a rematch, emotes, and a
// player who closes the app mid-match and comes back.
// Run: node mahjong/proto/friends4.test.js [server=http://127.0.0.1:8787] [shotsDir]
const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const SERVER = process.argv[2] || 'http://127.0.0.1:8787';
  const shots = process.argv[3];
  const b = await chromium.launch();
  const errs = [];
  const page = async (name) => {
    const ctx = await b.newContext({ viewport: { width: 844, height: 390 } });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('file://' + __dirname + '/play.html?fast&server=' + encodeURIComponent(SERVER));
    await p.evaluate((n) => { const S = window.__mj.Save.get(); S.name = n; S.named = true; S.unlocked = 5; S.introDone = true; S.seen = { 2: 1, 3: 1, 4: 1, 5: 1 }; window.__mj.Save.put(); }, name);
    return p;
  };
  const names = ['Lin', 'Alex', 'Mei', 'Sam'];
  const P = [];
  for (const n of names) P.push(await page(n));
  const [H] = P;
  await H.click('#playBtn'); await H.click('#hkFriends'); await H.click('[data-step="5"]');
  await H.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('friendCode').textContent));
  const code = await H.textContent('#friendCode');
  // host: friends only, quick timer, 4 rounds
  const chip = async (k, re) => { for (let i = 0; i < 4 && !re.test(await H.textContent(`#friendOpts [data-k="${k}"]`)); i++) { await H.click(`#friendOpts [data-k="${k}"]`); await H.waitForTimeout(250); } assert.match(await H.textContent(`#friendOpts [data-k="${k}"]`), re); };
  await chip('bots', /Friends only/); await chip('timer', /Quick/); await chip('rounds', /4 rounds/);
  for (const p of P.slice(1, 3)) { await p.click('#playBtn'); await p.click('#hkFriends'); await p.fill('#codeIn', code); await p.click('#codeGo'); }
  await H.waitForFunction(() => document.querySelectorAll('#seats4 .seat4.in').length === 3);
  assert.ok(await H.isDisabled('#friendStart'), 'three friends, friends only: Start is off');
  if (shots) await H.screenshot({ path: shots + '/f4-lobby.png' });
  await P[3].click('#playBtn'); await P[3].click('#hkFriends'); await P[3].fill('#codeIn', code); await P[3].click('#codeGo');
  await Promise.all(P.map((p) => p.waitForSelector('#table.show', { timeout: 10000 })));
  const seats = await P[2].evaluate(() => window.__mj.Game.view.players.map((x) => x.name));
  assert.deepStrictEqual(seats, names, 'four real players, no bots');
  console.log('  ✓ four friends seated, friends only, code', code);
  // everyone plays: win when they can, otherwise pass or throw the drawn tile; dismiss result sheets
  const step = async () => {
    for (const p of P) await p.evaluate(() => {
      const G = window.__mj.Game, v = G.view;
      if (!v || !G.transport) return;
      if (v.phase === 'over') return;
      const o = v.options; if (!o.length) return;
      if (o.some((x) => x.type === 'win')) G.transport.act({ type: 'win' });
      else if (v.phase === 'claim') G.transport.act({ type: 'pass' });
      else G.transport.act({ type: 'discard', k: v.drawn != null ? v.drawn : v.hand[0] });
    });
  };
  const view = (p) => p.evaluate(() => { const v = window.__mj.Game.view; return { round: v.round, phase: v.phase, match: v.match, scores: v.players.map((x) => x.score) }; });
  let emoted = false, dropped = false;
  for (let i = 0; i < 4000; i++) {
    await step();
    const v = await view(H);
    if (!emoted && v.phase === 'turn') {
      await P[1].click('#emoteBtn'); await P[1].locator('#emotes button').nth(0).click();
      await Promise.all(P.map((p) => p.waitForSelector('.ebub', { timeout: 5000 })));
      emoted = true; console.log('  ✓ an emote from Alex reached all four');
    }
    if (!dropped && v.round === 1 && v.phase === 'turn') {
      // wait for the reconnect banner to show and clear, then for a fresh view from the server
      await P[2].evaluate(() => { window.__old = window.__mj.Game.view; window.__mj.Game.transport.drop(); });
      await P[2].waitForSelector('#reconnecting:not([hidden])', { timeout: 5000 });
      await P[2].waitForSelector('#reconnecting[hidden]', { state: 'attached', timeout: 15000 });
      await P[2].waitForFunction(() => window.__mj.Game.view !== window.__old, null, { timeout: 8000 });
      assert.strictEqual(await P[2].evaluate(() => window.__mj.Game.view.you), 2);
      dropped = true; console.log('  ✓ Mei dropped mid-match and got her seat back');
    }
    if (v.phase === 'over') {
      if (v.match && v.match.over) break;
      // someone taps Next round
      await P[(v.round % 4)].evaluate(() => { const G = window.__mj.Game; if (G.view.phase === 'over') G.transport.act({ type: 'next' }); });
      await H.waitForTimeout(250);
    }
    await H.waitForTimeout(40);
  }
  const end = await view(H);
  assert.ok(end.match && end.match.over, 'match finished');
  assert.strictEqual(end.round, 3);
  await Promise.all(P.map((p) => p.waitForSelector('#resultBg.show .final', { timeout: 8000 })));
  assert.ok(await P[3].isVisible('#resRematch'));
  const total = end.scores.reduce((a, x) => a + x, 0);
  console.log('  ✓ 4-round match finished; final scores', end.scores.join(' / '), '(sum', total + ')');
  if (shots) { await P[1].evaluate(() => document.querySelector('.final').scrollIntoView()); await P[1].screenshot({ path: shots + '/f4-final.png' }); }
  await P[3].click('#resRematch');
  await Promise.all(P.map((p) => p.waitForFunction(() => { const v = window.__mj.Game.view; return v && v.round === 0 && v.match && !v.match.over; }, null, { timeout: 8000 })));
  const re = await view(P[0]);
  assert.deepStrictEqual(re.scores, [0, 0, 0, 0]);
  assert.ok(!(await H.isVisible('#resultBg.show')), 'result sheet closes for everyone');
  assert.match(await H.textContent('#matchTag'), /1 of 4/);
  console.log('  ✓ rematch: scores reset for all four, Round 1 of 4');
  console.log('errors', errs);
  await b.close();
  if (errs.length) process.exit(1);
})();
