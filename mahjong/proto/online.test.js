// Online play against a running tables server (mahjong/server, `npx wrangler dev`), two browsers.
// Friend table by code, a dropped connection rejoining its seat, and the solo fallback.
// Run: node mahjong/proto/online.test.js [server=http://127.0.0.1:8787] [shotsDir]
const { chromium } = require('playwright');
const assert = require('assert');
(async () => {
  const SERVER = process.argv[2] || 'http://127.0.0.1:8787';
  const shots = process.argv[3];
  const b = await chromium.launch();
  const errs = [];
  const page = async (name, server = SERVER) => {
    const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: shots ? 2 : 1 });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.message));
    await p.goto('file://' + __dirname + '/play.html?fast&server=' + encodeURIComponent(server));
    await p.evaluate((n) => { const S = window.__mj.Save.get(); S.name = n; S.unlocked = 5; S.introDone = true; S.seen = { 2: 1, 3: 1, 4: 1, 5: 1 }; window.__mj.Save.put(); }, name);
    return p;
  };
  const A = await page('Lin'), B = await page('Alex');
  // friend table
  await A.click('#playBtn'); await A.click('#hkFriends'); await A.click('[data-step="3"]');
  await A.waitForFunction(() => /^[A-Z0-9]{5}$/.test(document.getElementById('friendCode').textContent));
  const code = await A.textContent('#friendCode');
  await B.click('#playBtn'); await B.click('#hkFriends'); await B.fill('#codeIn', code.toLowerCase()); await B.click('#codeGo');
  await A.waitForFunction(() => document.querySelectorAll('#seats4 .seat4.in').length === 2);
  assert.ok(await A.isVisible('#friendStart'), 'host sees Start');
  assert.ok(!(await B.isVisible('#friendStart')), 'guest does not');
  if (shots) { await A.waitForTimeout(400); await A.screenshot({ path: shots + '/friend-lobby.png' }); }
  console.log('  ✓ friend table', code, 'joined by code');
  // host options: the host cycles the chips, the guest sees them (read-only)
  await A.click('#friendOpts [data-k="timer"]');
  await A.waitForFunction(() => /Relaxed|Quick/.test(document.querySelector('#friendOpts [data-k="timer"]').textContent));
  await A.click('#friendOpts [data-k="rounds"]');
  await B.waitForFunction(() => /4 rounds/.test(document.querySelector('#friendOpts [data-k="rounds"]').textContent));
  assert.ok(await B.isDisabled('#friendOpts [data-k="rounds"]'), 'guest cannot change options');
  await A.click('#friendOpts [data-k="bots"]');
  await A.waitForFunction(() => document.getElementById('friendStart').disabled);
  await A.click('#friendOpts [data-k="bots"]');
  await A.waitForFunction(() => !document.getElementById('friendStart').disabled);
  if (shots) await A.screenshot({ path: shots + '/friend-options.png' });
  console.log('  ✓ host options reach the guest; friends-only holds Start until four are in');
  await A.click('#friendStart');
  await Promise.all([A, B].map((p) => p.waitForSelector('#table.show', { timeout: 10000 })));
  assert.match(await A.textContent('#matchTag'), /1 of 4|1\D+4/);
  // emotes go through the server to everyone at the table
  await B.click('#emoteBtn'); await B.locator('#emotes button').nth(2).click();
  await A.waitForSelector('.ebub', { timeout: 5000 });
  await B.waitForSelector('.ebub', { timeout: 5000 });
  console.log('  ✓ match of 4 rounds shown; an emote reached both players');
  const names = await B.evaluate(() => window.__mj.Game.view.players.map((p) => p.name));
  assert.deepStrictEqual(names.slice(0, 2), ['Lin', 'Alex']);
  console.log('  ✓ started; seats', names.join(', '));
  // play a little: both humans act whenever asked
  const play = async (ms) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      for (const p of [A, B]) await p.evaluate(() => {
        const G = window.__mj.Game, v = G.view;
        if (!v || !G.transport || v.phase === 'over' || !v.options.length) return;
        const o = v.options;
        if (o.some((x) => x.type === 'win')) G.transport.act({ type: 'win' });
        else if (v.phase === 'claim') G.transport.act({ type: 'pass' });
        else G.transport.act({ type: 'discard', k: v.drawn != null ? v.drawn : v.hand[0] });
      });
      await A.waitForTimeout(150);
    }
  };
  await play(4000);
  if (shots) await A.screenshot({ path: shots + '/friend-table.png' });
  // dropped connection: same seat, same hand
  const before = await A.evaluate(() => ({ you: window.__mj.Game.view.you, round: window.__mj.Game.view.round }));
  await A.evaluate(() => window.__mj.Game.transport.drop());
  await A.waitForSelector('#reconnecting:not([hidden])', { timeout: 3000 }).catch(() => {});
  await A.waitForSelector('#reconnecting[hidden]', { state: 'attached', timeout: 15000 });
  await A.waitForTimeout(500);
  const after = await A.evaluate(() => ({ you: window.__mj.Game.view.you, round: window.__mj.Game.view.round, online: window.__mj.Game.transport.online }));
  assert.strictEqual(after.you, before.you); assert.ok(after.online);
  console.log('  ✓ dropped connection rejoined seat', after.you);
  await play(3000);
  // solo fallback when the server can't be reached
  const C = await page('Sam', 'http://127.0.0.1:9');
  await C.click('#playBtn');
  await C.click('#learnBtn'); await C.locator('.step').nth(0).click();
  await C.waitForSelector('#table.show', { timeout: 15000 });
  assert.ok(!(await C.evaluate(() => window.__mj.Game.transport.online)), 'fell back to a solo table');
  console.log('  ✓ unreachable server falls back to a solo table');
  console.log('errors', errs);
  await b.close();
  if (errs.length) process.exit(1);
})();
