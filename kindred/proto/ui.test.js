// Plays levels with real mouse clicks (pick up, then place), checks slips and rule bounces.
// Run: node kindred/proto/ui.test.js
const { chromium } = require('playwright');
const path = require('path');
const assert = require('assert');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errs = [];
  p.on('pageerror', (e) => { if (!errs.length) console.log(e.stack); errs.push(e.message); });
  await p.goto('file://' + path.join(__dirname, 'play.html'));
  const st = () => p.evaluate(() => { const G = window.__kindred.Game; return { slips: G.slips, trays: G.st.trays, done: G.st.done, sel: G.sel }; });
  const clickCard = (card) => p.click(`[data-card="${card}"]`, { force: true });

  // play one level by clicks, following the solver; returns taps
  async function playByClicks(n) {
    await p.evaluate(async (n) => { await window.__kindred.Game.start(n); }, n);
    await p.waitForTimeout(300);
    for (let guard = 0; guard < 600; guard++) {
      const step = await p.evaluate(() => {
        const { Game, E } = window.__kindred;
        if (E.isWon(Game.st)) return null;
        const r = E.solve({ ...Game.level, trays: Game.st.trays.length }, 80000, Game.st);
        const m = E.realMoves(Game.st, r.path[0])[0];
        if (m[0] === 'draw') return { draw: true };
        const run = Game.runCards(m[0]);
        let target;
        if (m[1] === 'T') {
          const c = E.catOf(run[0]);
          let t = Game.st.trays.findIndex((x) => x && x.c === c);
          if (t < 0) t = Game.st.trays.findIndex((x) => !x);
          target = `[data-tray="${t}"]`;
        } else {
          const col = Game.st.cols[m[1]];
          target = col.length ? `[data-card="${col[col.length - 1]}"]` : `[data-col="${m[1]}"]`;
        }
        return { src: run[run.length - 1], target };
      });
      if (!step) return;
      if (step.draw) await p.click('.deckbtn', { force: true });
      else { await clickCard(step.src); await p.click(step.target, { force: true }); }
      await p.waitForTimeout(260); // let cards finish sliding, as a person would
    }
    throw new Error('level ' + n + ' did not finish');
  }

  // level 1: rule bounce and a slip
  await p.evaluate(async () => { await window.__kindred.Game.start(1); });
  await p.waitForTimeout(300);
  const info = await p.evaluate(() => {
    const { Game, E } = window.__kindred;
    const tops = Game.st.cols.map((c) => c[c.length - 1]);
    return { cat: tops.find((c) => E.isCat(c)), word: tops.find((c) => !E.isCat(c)) };
  });
  await clickCard(info.word); await p.click('[data-tray="0"]', { force: true });
  let s = await st();
  assert.strictEqual(s.slips, 0, 'a word into an empty tray is a rule bounce, not a slip');
  assert.strictEqual(s.trays[0], null);
  await clickCard(info.cat); await p.click('[data-tray="1"]', { force: true });
  s = await st();
  assert.ok(s.trays[1] && !s.trays[0], 'the category opened in the tray that was tapped');
  const wrongWord = await p.evaluate((cat) => {
    const { Game, E } = window.__kindred;
    const c = E.catOf(cat);
    for (const col of Game.st.cols) { const top = col[col.length - 1]; if (top && !E.isCat(top) && E.catOf(top) !== c) return top; }
    const w = Game.st.waste[Game.st.waste.length - 1]; return w && E.catOf(w) !== c ? w : null;
  }, info.cat);
  if (wrongWord) {
    await clickCard(wrongWord); await p.click('[data-tray="1"]', { force: true });
    s = await st();
    assert.strictEqual(s.slips, 1, 'a word into another category\'s tray is a slip');
    console.log('  ✓ wrong tray counts a slip');
  }
  console.log('  ✓ rule bounce, chosen tray');
  // tapping the picked-up card again puts it down
  const any = await p.evaluate(() => { const G = window.__kindred.Game; const c = G.st.cols.find((c) => c.length); return c[c.length - 1]; });
  await clickCard(any); assert.notStrictEqual((await st()).sel, null);
  await clickCard(any); assert.strictEqual((await st()).sel, null);
  console.log('  ✓ tap again to put down');

  for (const n of [1, 2, 7, 15]) {
    await playByClicks(n);
    await p.waitForTimeout(900);
    const ok = await p.evaluate(() => document.getElementById('winBg').classList.contains('show') && document.getElementById('stampLine').textContent);
    assert.ok(ok, 'win sheet for level ' + n);
    console.log(`  ✓ level ${n} by clicks: ${ok}`);
    await p.evaluate(() => document.getElementById('winBg').classList.remove('show'));
  }
  // First session: every step of level 1 keeps its glow, also after a mistake or a change of mind
  const glow = () => p.evaluate(() => window.__kindred.Game.hintEls.filter((e) => e.isConnected).length);
  await p.evaluate(() => window.__kindred.Game.start(1)); await p.waitForTimeout(300);
  assert.ok(await glow(), 'the first card glows');
  await clickCard('c1'); await p.click('[data-tray="0"]', { force: true });
  assert.ok(await glow(), 'the next word glows once the tray is open');
  await clickCard('w0.1'); await p.click('[data-tray="0"]', { force: true });
  assert.strictEqual((await st()).slips, 1); assert.ok(await glow(), 'the glow is back after a slip');
  await clickCard('w0.1'); await clickCard('w0.1'); assert.ok(await glow(), 'and after putting a card down');
  console.log('  ✓ level 1 always shows the next step');

  // Birth-year question: not at launch, only once level 8 is won (ads start after level 10)
  const age = () => p.evaluate(() => document.getElementById('ageBg').classList.contains('show'));
  await p.evaluate(() => { window.__kindred.Save.get().unlocked = 1; window.KindredNative.askAge(); });
  assert.strictEqual(await age(), false, 'a new player meets the game first');
  await p.evaluate(() => { window.__kindred.Save.get().unlocked = 8; return window.__kindred.Game.start(8); }); assert.strictEqual(await age(), false);
  await p.evaluate(() => { window.__kindred.Save.get().unlocked = 9; return window.__kindred.Game.start(9); }); assert.strictEqual(await age(), true);
  await p.evaluate(() => window.KindredNative.pause());
  console.log('  ✓ birth-year question waits for level 9');
  assert.deepStrictEqual(errs, []);
  console.log('ui tests passed');
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
