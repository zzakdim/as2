// End-to-end tests for the game page, driven like a player on an iPhone-sized screen.
// Run: node magic_boba/proto/ui.test.js      (needs Playwright + Chromium)
// A fake `window.webkit.messageHandlers.boba` stands in for the iOS app, so these tests also
// check every message the native side would receive.
const assert = require('assert');
const path = require('path');
const { chromium, devices } = require('playwright');

const PAGE = 'file://' + path.join(__dirname, 'play.html');

(async () => {
  const browser = await chromium.launch();
  let passed = 0;
  const step = async (name, fn) => { await fn(); passed++; console.log('  ✓', name); };

  // `today` pins the Winter Café calendar (out of season by default, so the other steps don't depend on the date).
  // Unless a step is about them (`fresh`), a seeded save has had today's tips and reminder question already.
  async function open({ native = false, save = null, today = '2026-11-15', fresh = false } = {}) {
    if (save && !fresh) save = { tipDay: '2999-01-01', remind: { asked: '2999-01-01' }, ...save };
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    await ctx.addInitScript(({ native, save, today }) => {
      window.__BOBA_TODAY__ = today;
      if (native) {
        window.__native = [];
        window.webkit = { messageHandlers: { boba: { postMessage: (m) => window.__native.push(m) } } };
      }
    }, { native, save, today });
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.goto(PAGE);
    if (save) { // seed once, then reload so the game boots from it (an init script would re-seed on every reload)
      await page.evaluate((sv) => localStorage.setItem('boba.save.v1', JSON.stringify(sv)), save);
      await page.reload();
    }
    if (!fresh) await page.evaluate(() => { Save.get().remind.asked = '2999-01-01'; });
    await page.waitForTimeout(400);
    return page;
  }
  const settle = (p) => p.waitForFunction(() => !document.querySelector('.flying'), null, { timeout: 5000 }).catch(() => {});
  async function solveCurrent(p) {
    const sol = await p.evaluate(() => level.solution);
    for (const [a, b] of sol) {
      await p.locator('#board .cup').nth(a).click();
      if (typeof b === 'number') await p.locator('#board .cup').nth(b).click();
      else await p.locator('#counter .order').nth(+b.slice(1)).click();
      await settle(p);
      await p.waitForFunction(() => !busy || document.querySelector('#win.show'), null, { timeout: 10000 }); // customers collecting jars
      await p.waitForTimeout(60);
    }
    await p.waitForSelector('#win.show', { timeout: 8000 });
    await p.waitForFunction(() => !busy, null, { timeout: 15000 });
  }

  // ---------------------------------------------------------------------------------------
  let p = await open();
  await step('opens on the title screen', async () => {
    assert.ok(await p.isVisible('#titleScreen'));
    assert.match(await p.textContent('#playSub'), /Level 1 ·/);
  });
  await step('Play starts level 1-1 with a tutorial hand', async () => {
    await p.click('#playBtn');
    await p.waitForTimeout(1100);
    assert.ok(!(await p.isVisible('#titleScreen')));
    assert.match(await p.textContent('#lvlTitle'), /^Level 1 ·/);
    if (await p.evaluate(() => level.tutorial === 'basics')) assert.ok(await p.isVisible('#coach .hand'), 'coach hand visible');
  });
  await step('winning saves stars, coins and unlocks the next level', async () => {
    await solveCurrent(p);
    const sv = await p.evaluate(() => Save.get());
    assert.strictEqual(sv.stars['1'], 3);
    assert.ok(sv.coins >= 20, 'coins ' + sv.coins);
    assert.strictEqual(sv.current, 1);
    assert.strictEqual(sv.tutorials.basics, true);
  });
  await step('moves and stars are hidden by default; the win card just says Solved', async () => {
    assert.strictEqual(await p.textContent('#winTitle'), 'Solved!');
    assert.ok(!(await p.isVisible('#stars')));
    assert.ok(!(await p.textContent('#meta')).includes('Moves'));
  });
  await step('Settings ▸ Show moves & stars brings back moves, best and stars', async () => {
    await p.evaluate(() => { $('win').classList.remove('show'); $('gearBtn').click(); });
    await p.click('#statsBtn'); await p.click('#settingsDone');
    assert.match(await p.textContent('#meta'), /Moves \d+ · best \d+/);
    await p.evaluate(() => { $('statsBtn').click(); }); // back off for the remaining checks
    assert.strictEqual(await p.evaluate(() => showStats()), false);
    await p.evaluate(() => $('win').classList.add('show'));
  });
  await step('level map shows 1-2 open and 1-3 locked', async () => {
    await p.click('#winLevels');
    await p.waitForTimeout(300);
    const lv = p.locator('#worlds .lvl');
    assert.ok(!(await lv.nth(1).isDisabled()));
    assert.ok(await lv.nth(2).isDisabled());
    assert.match(await p.textContent('#starsTotal'), /^1 \/ \d+ solved$/);
  });
  await step('shop refuses a theme you cannot afford', async () => {
    await p.click('[data-back]:visible');
    await p.click('#shopBtn');
    await p.locator('#shopGrid .item').nth(3).locator('button').click(); // Potion Lab, 300
    const sv = await p.evaluate(() => Save.get());
    assert.ok(!sv.owned.skins.includes('lab'));
    assert.ok(await p.isVisible('.toast'));
  });
  await step('buying a straw spends coins and equips it', async () => {
    const before = await p.evaluate(() => Save.get().coins);
    await p.click('[data-tab="straws"]');
    await p.locator('#shopGrid .item').nth(1).locator('button').click(); // Mint, 60? only if affordable
    const sv = await p.evaluate(() => Save.get());
    if (before >= 60) {
      assert.ok(sv.owned.straws.includes('mint'));
      assert.strictEqual(sv.straw, 'mint');
      assert.strictEqual(sv.coins, before - 60);
      assert.match(await p.evaluate(() => document.documentElement.style.getPropertyValue('--straw')), /9df2c9/);
    } else assert.ok(!sv.owned.straws.includes('mint'));
  });
  await step('progress survives a reload', async () => {
    await p.reload(); await p.waitForTimeout(400);
    const sv = await p.evaluate(() => Save.get());
    assert.strictEqual(sv.stars['1'], 3);
    assert.match(await p.textContent('#playSub'), /Level 2 ·/);
  });
  await step('settings: reset needs two taps and clears progress', async () => {
    await p.click('#titleScreen [data-open="settings"]');
    await p.click('#resetBtn');
    assert.strictEqual(await p.evaluate(() => Save.get().stars['1']), 3, 'one tap does nothing');
    await p.click('#resetBtn');
    assert.deepStrictEqual(await p.evaluate(() => Save.get().stars), {});
  });
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();

  // ---------------------------------------------------------------------------------------
  const owned = { v: 1, coins: 500, current: 0, stars: {}, skin: 'twilight', straw: 'classic', owned: { skins: ['twilight'], straws: ['classic'] }, settings: { haptics: true }, tutorials: { basics: true, vial: true }, wins: 0 };
  p = await open({ native: true, save: owned });
  await step('native bridge: saves, haptics and analytics reach the app', async () => {
    await p.click('#playBtn'); await p.waitForTimeout(700);
    const sol = await p.evaluate(() => LEVELS[idx].solution);
    await p.locator('#board .cup').nth(sol[0][0]).click();
    await p.locator('#board .cup').nth(sol[0][1]).click(); await settle(p);
    const msgs = await p.evaluate(() => window.__native);
    const types = new Set(msgs.map((m) => m.type));
    for (const t of ['save', 'haptic', 'track']) assert.ok(types.has(t), 'missing ' + t);
    assert.ok(msgs.some((m) => m.type === 'haptic' && m.kind === 'pour'));
    assert.ok(msgs.some((m) => m.type === 'track' && m.name === 'level_start'));
    assert.ok(JSON.parse(msgs.filter((m) => m.type === 'save').pop().json).v === 1);
  });
  await step('native rewarded ad: vial only when the ad is watched', async () => {
    await p.evaluate(() => { load(0); }); await p.waitForTimeout(500);
    assert.ok(!(await p.isVisible('#vial')), 'no ad button on the very first level');
    await p.evaluate(() => { load(2); }); await p.waitForTimeout(500);
    const cups = await p.locator('#board .cup').count();
    await p.click('#vial');
    let ask = await p.evaluate(() => window.__native.filter((m) => m.type === 'showRewardedAd').pop());
    await p.evaluate((id) => BobaNative.adResult(id, false, 'closed'), ask.id); await p.waitForTimeout(200);
    assert.strictEqual(await p.locator('#board .cup').count(), cups, 'no vial when closed early');
    await p.click('#vial');
    ask = await p.evaluate(() => window.__native.filter((m) => m.type === 'showRewardedAd').pop());
    await p.evaluate((id) => BobaNative.adResult(id, true, 'earned'), ask.id); await p.waitForTimeout(300);
    assert.strictEqual(await p.locator('#board .cup').count(), cups + 1, 'vial added');
  });
  await step('iCloud: a save from another device merges in, keeping the furthest progress of both', async () => {
    await p.evaluate(() => { Save.get().stars['1'] = 2; Save.get().regulars.Frog = 2; Save.write(); });
    await p.evaluate(() => BobaNative.cloudSave({ v: 1, coins: 999, wins: 40, current: 7, stars: { 1: 3, 2: 1, 3: 2 }, regulars: { Frog: 1, Owl: 9 },
      owned: { skins: ['twilight', 'sakura'], straws: ['classic'], decor: ['cat'] }, placed: ['cat'], daily: { '2026-12-01': true }, settings: { haptics: false } }));
    const sv = await p.evaluate(() => Save.get());
    assert.strictEqual(sv.coins, 999, 'more-played device supplies the base');
    assert.deepStrictEqual([sv.stars['1'], sv.stars['2'], sv.regulars.Frog, sv.regulars.Owl], [3, 1, 2, 9]);
    assert.ok(sv.owned.skins.includes('sakura') && sv.owned.decor.includes('cat') && sv.daily['2026-12-01']);
    assert.strictEqual(sv.settings.haptics, true, 'settings stay per device');
    assert.ok(!(await p.isHidden('#shopCat')), 'the cat arrives with the save');
    assert.strictEqual(await p.evaluate(() => Save.merge({ v: 1, wins: 0 })), false, 'an older save changes nothing');
    const last = await p.evaluate(() => JSON.parse(window.__native.filter((m) => m.type === 'save').pop().json));
    assert.strictEqual(last.coins, 999, 'merged save written back (and so to iCloud)');
    await p.evaluate(() => { Save.get().coins = 500; Save.write(); });
  });
  await step('buying a theme switches the whole look', async () => {
    await p.click('#menuBtn'); await p.click('[data-back]:visible'); await p.click('#shopBtn');
    await p.locator('#shopGrid .item').nth(3).locator('button').click(); // Potion Lab
    assert.strictEqual(await p.evaluate(() => document.documentElement.dataset.skin), 'lab');
    assert.strictEqual(await p.evaluate(() => Save.get().coins), 200);
  });
  await step('haptics switch silences native haptics', async () => {
    await p.click('[data-back]:visible'); await p.click('#titleScreen [data-open="settings"]'); await p.click('#hapBtn');
    const n = await p.evaluate(() => window.__native.filter((m) => m.type === 'haptic').length);
    await p.evaluate(() => BobaHaptics('select'));
    assert.strictEqual(await p.evaluate(() => window.__native.filter((m) => m.type === 'haptic').length), n);
  });
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();

  // ---------------------------------------------------------------------------------------
  // Cozy features: Daily Brew, regulars, café decorations, controller/keyboard play.
  const ten = Object.fromEntries(Array.from({ length: 10 }, (_, n) => [String(n + 1), 1]));
  const allTips = Object.fromEntries(['basics', 'counter', 'pearls', 'soda', 'jars', 'tall', 'locked', 'cracked', 'fog', 'layered', 'vial'].map((k) => [k, true]));
  p = await open({ native: true, save: { ...owned, coins: 1000, current: 10, wins: 10, stars: ten, tutorials: allTips } });
  await step('Daily Brew: opens after level 10, solvable, counted once per day, then back to the café', async () => {
    assert.match(await p.textContent('#dailySub'), /new puzzle every day/);
    await p.click('#dailyBtn'); await p.waitForTimeout(700);
    assert.match(await p.textContent('#lvlTitle'), /^☕ Daily Brew · /);
    assert.strictEqual(await p.evaluate(() => level.id), await p.evaluate(() => 'daily-' + BobaDaily.today()));
    const coins = await p.evaluate(() => Save.get().coins);
    await solveCurrent(p);
    assert.strictEqual(await p.textContent('#winTitle'), 'Perfect brew! 🥇', 'the stored solution is the fewest possible moves');
    const opt = await p.evaluate(() => level.stats.optimal), today = await p.evaluate(() => BobaDaily.today());
    assert.match(await p.textContent('#winText'), new RegExp(`^${opt} moves · fewest possible ${opt}`));
    assert.deepStrictEqual(await p.evaluate(() => Save.get().dailyBest[BobaDaily.today()]), { m: opt, o: opt });
    const sent = await p.evaluate(() => window.__native.filter((m) => m.type === 'dailyScore'));
    assert.deepStrictEqual(sent, [{ type: 'dailyScore', board: 'boba.daily_moves', value: opt, day: +today.replaceAll('-', '') }], 'a clean win goes to the daily leaderboard, tagged with the day');
    assert.match(await p.textContent('#dailyRec'), /🥇 Perfect × 1/);
    assert.match(await p.textContent('#dailyRec'), /🔥 1-day streak/);
    // Share sends a spoiler-free result with the App Store link to the iOS share sheet.
    assert.ok(await p.isVisible('#winShare'));
    await p.evaluate(() => $('winShare').click());
    const shared = await p.evaluate(() => window.__native.filter((m) => m.type === 'share'));
    assert.strictEqual(shared.length, 1);
    assert.match(shared[0].text, new RegExp(`^Magic Boba Daily Brew · \\w+ \\d+\\n🧋 ${opt} moves \\(fewest possible ${opt}\\) 🥇\\nhttps://apps\\.apple\\.com/app/id6843879695$`));
    // The app answers with ranks: live for today, final for an earlier day.
    await p.evaluate((d) => { BobaNative.dailyRank({ day: +d.replaceAll('-', ''), rank: 2, total: 40, final: false }); BobaNative.dailyRank({ day: 20261130, rank: 1, total: 55, final: true }); BobaNative.dailyRank({ day: 20261130, rank: 4, total: 60, final: false }); }, today);
    const rec = await p.textContent('#dailyRec');
    assert.match(rec, /Today #2 of 40 so far/); assert.match(rec, /👑 1st × 1/); assert.match(rec, /🏅 Top 10 × 2/);
    assert.deepStrictEqual(await p.evaluate(() => Save.get().dailyRank['2026-11-30']), { r: 1, t: 55, f: true }, 'a live rank never replaces a final one');
    assert.ok(await p.evaluate(() => Save.get().coins) >= coins + 41, 'first brew of the day earns 40 + tip');
    assert.strictEqual(await p.evaluate(() => Save.get().stars['daily-' + BobaDaily.today()]), undefined, 'not a campaign level');
    assert.strictEqual(await p.textContent('#winNext'), 'Back to the café');
    await p.evaluate(() => $('winNext').click()); await p.waitForTimeout(500); // the button pulses, so click it directly
    assert.ok(await p.isVisible('#titleScreen'));
    assert.match(await p.textContent('#dailySub'), /Brewed ✓ · #2 of 40 today/);
    // Replaying with a hint still brews, but doesn't count for the board or the record.
    await p.evaluate(() => { window.__native.length = 0; });
    await p.click('#dailyBtn'); await p.waitForTimeout(700);
    await p.evaluate(() => $('hint').click());
    await solveCurrent(p);
    assert.strictEqual(await p.textContent('#winTitle'), 'Brewed! ☕');
    assert.match(await p.textContent('#winText'), /win without a hint or vial to count for today/);
    assert.strictEqual(await p.evaluate(() => window.__native.filter((m) => m.type === 'dailyScore').length), 0);
    await p.evaluate(() => $('winNext').click()); await p.waitForTimeout(500);
  });
  await step('Endless: opens after level 20; serving brings deliveries, coins and a best score; no pour left ends the run', async () => {
    await p.evaluate(() => showScreen('titleScreen'));
    assert.match(await p.textContent('#endlessBest'), /Level 20/);
    await p.click('#endlessBtn'); await p.waitForTimeout(300);
    assert.ok(await p.isVisible('#titleScreen'), 'locked before level 20');
    await p.evaluate(() => { for (let n = 1; n <= 20; n++) Save.get().stars[n] = 1; Save.get().tutorials.endless = true; Save.write(); renderTitle(); });
    await p.click('#endlessBtn'); await p.waitForTimeout(700);
    assert.match(await p.textContent('#lvlTitle'), /^♾️ Endless · 0 served/);
    const coins = await p.evaluate(() => Save.get().coins);
    for (let n = 1; n <= 3; n++) {
      // find the shortest way to the next serve, then tap it like a player
      const path = await p.evaluate(() => {
        const base = BobaEndless.servedOf(state), seen = new Set([Boba.key(state)]);
        let fr = [{ s: state, path: [] }];
        while (fr.length) { const nf = []; for (const nd of fr) for (const m of Boba.legalMoves(nd.s)) { const x = Boba.applyMove(nd.s, m), k = Boba.key(x); if (seen.has(k)) continue; seen.add(k); if (BobaEndless.servedOf(x) > base) return nd.path.concat([m]); nf.push({ s: x, path: nd.path.concat([m]) }); } fr = nf; }
        return null;
      });
      assert.ok(path, 'a serve is reachable');
      for (const [a, b] of path) { await p.evaluate(([a, b]) => { tap(a); tap(b); }, [a, b]); await p.waitForFunction(() => !busy, null, { timeout: 8000 }); }
      await p.waitForTimeout(200);
      const st = await p.evaluate(() => ({ served: endless.served, coasters: state.caps.filter((c) => c === 0).length, undo: history.length }));
      assert.ok(st.served >= n, 'served ' + n);
      assert.strictEqual(st.coasters, 0, 'every emptied spot got a delivery');
      assert.strictEqual(st.undo, 0, 'no undo past a delivery');
    }
    const served = await p.evaluate(() => endless.served);
    assert.match(await p.textContent('#lvlTitle'), new RegExp(`· ${served} served`));
    assert.strictEqual(await p.evaluate(() => Save.get().coins), coins + served + await p.evaluate(() => recipeCoins), 'a coin per drink (plus 5 for any drink new to the recipe book)');
    assert.strictEqual(await p.evaluate(() => Save.get().endless.best), served);
    // jam the shelf: no pour left ends the run, with a rescue vial on offer
    await p.evaluate(() => { state.cups = state.cups.map(() => 'TMTM'); render(); });
    assert.strictEqual(await p.evaluate(() => Boba.legalMoves(state).length), 0);
    await p.evaluate(() => endlessOver());
    assert.ok(await p.isVisible('#over'));
    assert.match(await p.textContent('#overText'), new RegExp(`served ${served} drink`));
    assert.ok(await p.isVisible('#overRescue'), 'a bonus vial can rescue the run');
    await p.click('#overAgain'); await p.waitForTimeout(600);
    assert.ok(!(await p.isVisible('#over')));
    assert.match(await p.textContent('#lvlTitle'), /· 0 served/);
    assert.strictEqual(await p.evaluate(() => Save.get().endless.runs), 2);
    await p.evaluate(() => showScreen('titleScreen'));
    assert.match(await p.textContent('#endlessBest'), new RegExp(`Best ${served}`));
  });
  await step('regulars: visits add hearts, hearts reveal notes, the third heart brings a gift', async () => {
    await p.evaluate(() => { Save.get().regulars = { Frog: 14 }; Save.write(); visit(REGULARS[0]); });
    await p.waitForTimeout(3600);
    const sv = await p.evaluate(() => Save.get());
    assert.strictEqual(sv.regulars.Frog, 15);
    assert.ok(sv.owned.decor.includes('lilypad') && sv.placed.includes('lilypad'), 'gift received and placed');
    assert.match(await p.textContent('#sill'), /🪷/);
    await p.click('#guestBtn');
    const frog = p.locator('.guest').first();
    assert.match(await frog.textContent(), /Frog/);
    assert.strictEqual(await frog.locator('li:not(.locked)').count(), 3, 'all three notes');
    assert.match(await p.textContent('#guestTotal'), /^1 \/ 9 met$/);
    assert.match(await p.locator('.guest').nth(1).textContent(), /\?\?\?/, 'unmet regulars stay a mystery');
    await p.click('[data-back]:visible');
  });
  await step('café: buying fairy lights, rain and the cat changes the play screen; items can be put away', async () => {
    await p.click('#shopBtn'); await p.click('[data-tab="decor"]');
    for (const name of ['Fairy lights', 'Rainy window', 'Shop cat']) await p.locator('#shopGrid .item', { hasText: name }).locator('button').click();
    assert.strictEqual(await p.evaluate(() => Save.get().coins), await p.evaluate(() => Save.get().coins)); // no throw
    assert.ok(await p.evaluate(() => document.body.classList.contains('d-lights') && document.body.classList.contains('d-rain')));
    assert.ok(!(await p.isHidden('#shopCat')));
    await p.locator('#shopGrid .item', { hasText: 'Rainy window' }).locator('button').click(); // put away
    assert.ok(!(await p.evaluate(() => document.body.classList.contains('d-rain'))));
    assert.ok(!(await p.evaluate(() => Save.get().placed.includes('rain'))) && await p.evaluate(() => Save.get().owned.decor.includes('rain')));
    assert.ok(!(await p.locator('#shopGrid .item', { hasText: 'Spare broom' }).count()), "gifts from regulars you haven't met stay hidden");
    await p.click('[data-back]:visible');
  });
  await step('keyboard / controller: arrows move a focus ring, Enter pours, Esc undoes', async () => {
    await p.click('#playBtn'); await p.waitForTimeout(700);
    const sol = await p.evaluate(() => level.solution[0]);
    const goTo = async (i) => { // walk the ring to cup i with arrow keys only
      for (let n = 0; n < 12; n++) {
        const at = await p.evaluate(() => state.cups.findIndex((_, i) => cupEl(i) === document.activeElement));
        if (at === i) return;
        const [a, b] = await p.evaluate((i) => { const r = (k) => cupEl(k).getBoundingClientRect(); const x = (k) => [r(k).left, r(k).top];
          const cur = state.cups.findIndex((_, k) => cupEl(k) === document.activeElement); return cur < 0 ? [null, null] : [x(cur), x(i)]; }, i);
        if (!a) { await p.keyboard.press('ArrowDown'); continue; }
        await p.keyboard.press(Math.abs(b[1] - a[1]) > 20 ? (b[1] > a[1] ? 'ArrowDown' : 'ArrowUp') : (b[0] > a[0] ? 'ArrowRight' : 'ArrowLeft'));
      }
      throw new Error('could not reach cup ' + i);
    };
    await goTo(sol[0]); await p.keyboard.press('Enter');
    await goTo(sol[1]); await p.keyboard.press('Enter'); await settle(p);
    await p.waitForFunction(() => !busy);
    assert.strictEqual(await p.evaluate(() => moves), 1, 'poured with the keyboard');
    assert.ok(await p.evaluate(() => document.body.classList.contains('pad')), 'focus ring shown');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    assert.strictEqual(await p.evaluate(() => moves), 0, 'Esc undid it');
    await p.evaluate(() => BobaNative.pad('menu'));
    assert.ok(await p.isVisible('#settings'), 'Menu opens settings');
    await p.evaluate(() => BobaNative.pad('b'));
    assert.ok(!(await p.isVisible('#settings')), 'B closes it');
  });
  await step('petting the shop cat purrs and wakes it', async () => {
    await p.click('#shopCat');
    assert.ok(await p.evaluate(() => $('shopCat').classList.contains('awake')));
  });
  assert.deepStrictEqual(p.errors, []);
  await p.context().close();

  // ---------------------------------------------------------------------------------------
  p = await open({ save: { ...owned, tutorials: {} } });
  await step('every level loads and its stored solution wins through the UI (a spread of 10, incl. customer levels)', async () => {
    const picks = await p.evaluate(() => LEVELS.map((l, i) => [l.id, i]).filter(([id]) => ['1', '2', '4', '5', '11', '13', '21', '24', '31', '33'].includes(id)).map(([, i]) => i));
    for (const i of picks) {
      await p.evaluate((i) => { closeScreens(); load(i); }, i); await p.waitForTimeout(500);
      await solveCurrent(p);
      await p.evaluate(() => $('win').classList.remove('show'));
    }
  });
  await step('regulars: favourite drinks mostly match, surprises explain themselves', async () => {
    const r = await p.evaluate(() => LEVELS.filter((l) => l.orders).map((l) => castFor(l).map((c, i) => ({ c, recipe: l.orders[i] }))).flat()
      .map(({ c, recipe }) => ({ match: recipe.includes(REGULARS.find((x) => x.emoji === c.emoji).fav), surprise: c.surprise, line: c.line })));
    assert.ok(r.every((x) => x.match !== x.surprise), 'surprise flag agrees with favourite');
    assert.ok(r.every((x) => !x.surprise || x.line), 'every surprise has a line');
    const perLevel = await p.evaluate(() => LEVELS.filter((l) => l.orders).map((l) => castFor(l).filter((c) => c.surprise).length));
    assert.ok(perLevel.every((n) => n <= 1), 'at most one surprise per level: ' + perLevel);
    assert.ok(await p.evaluate(() => LEVELS.filter((l) => l.orders).every((l) => { const c = castFor(l), k = l.slots || 2; return c.every((x, i) => !c.slice(Math.max(0, i - k + 1), i).some((y) => y.emoji === x.emoji)); })), 'never the same regular twice at the counter');
    const share = r.filter((x) => x.match).length / r.length;
    assert.ok(share > 0.6, 'mostly favourites: ' + share.toFixed(2));
    const lvl = await p.evaluate(() => LEVELS.findIndex((l) => l.orders));
    await p.evaluate((i) => { closeScreens(); load(i); }, lvl); await p.waitForTimeout(700);
    const shown = await p.$$eval('#counter .cust', (els) => els.map((e) => e.textContent));
    const want = await p.evaluate(() => state.open.map((o) => cast[o.i].emoji));
    assert.deepStrictEqual(shown, want);
  });
  await step('developer mode (Settings) unlocks every level and persists', async () => {
    await p.evaluate(() => { $('win').classList.remove('show'); Save.reset(); showScreen('titleScreen'); });
    await p.click('#titleScreen [data-open="settings"]'); await p.click('#devBtn'); await p.click('#settingsDone');
    await p.click('#levelsBtn'); await p.waitForTimeout(300);
    assert.strictEqual(await p.locator('#worlds .lvl:disabled').count(), 0);
    assert.ok(await p.evaluate(() => document.body.classList.contains('dev')));
    await p.reload(); await p.waitForTimeout(400);
    assert.ok(await p.evaluate(() => isDev()), 'still on after reload');
  });
  await p.context().close();

  // ---------------------------------------------------------------------------------------
  // launch-readiness checks
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    const q = await ctx.newPage(); q.errors = []; q.on('pageerror', (e) => q.errors.push(e.message));
    await q.goto(PAGE);
    await step('a corrupted save is recovered: the game starts fresh and keeps a copy', async () => {
      await q.evaluate(() => localStorage.setItem('boba.save.v1', '{"v":1,"coins":12,"stars":{"1":3'));
      await q.reload(); await q.waitForTimeout(400);
      assert.ok(await q.isVisible('#titleScreen'));
      assert.strictEqual(await q.evaluate(() => Save.get().coins), 0);
      assert.ok(await q.evaluate(() => localStorage.getItem('boba.save.v1.damaged').startsWith('{"v":1')));
    });
    await step('a save with bad values is cleaned, good values kept', async () => {
      await q.evaluate(() => localStorage.setItem('boba.save.v1', JSON.stringify({ v: 1, coins: -5, stars: { '1': 3, 'nope': 2, '2': 'x' }, skin: 'lab', owned: { skins: 'oops' }, settings: { haptics: 'yes', symbols: true } })));
      await q.reload(); await q.waitForTimeout(400);
      const sv = await q.evaluate(() => Save.get());
      assert.strictEqual(sv.coins, 0); assert.deepStrictEqual(sv.stars, { '1': 3, '2': 1 });
      assert.strictEqual(sv.skin, 'twilight', 'unowned skin refused'); assert.strictEqual(sv.settings.haptics, true); assert.strictEqual(sv.settings.symbols, true);
    });
    await step('colour symbols put a shape on every flavour layer', async () => {
      await q.evaluate(() => { closeScreens(); load(0); }); await q.waitForTimeout(500);
      const n = await q.evaluate(() => [...document.querySelectorAll('#board .layer:not(.P)')].filter((l) => l.querySelector('.sym')).length);
      assert.ok(n > 0 && n === await q.locator('#board .layer:not(.P)').count());
    });
    await step('cups are labelled for VoiceOver and work from the keyboard', async () => {
      const label = await q.locator('#board .cup').first().getAttribute('aria-label');
      assert.match(label, /^Cup 1: .+\. (\d spaces? free|full)$/);
      const m = await q.evaluate(() => LEVELS[idx].solution[0]);
      await q.locator('#board .cup').nth(m[0]).focus(); await q.keyboard.press('Enter');
      assert.strictEqual(await q.evaluate(() => sel), m[0]);
    });
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ ...devices['iPhone 13'] });
    await ctx.addInitScript(() => { window.__BOBA_BUILD__ = 'release'; window.__native = []; window.webkit = { messageHandlers: { boba: { postMessage: (m) => window.__native.push(m) } } }; });
    const q = await ctx.newPage(); q.errors = []; q.on('pageerror', (e) => q.errors.push(e.message));
    await q.goto(PAGE); await q.evaluate(() => { Save.get().remind.asked = '2999-01-01'; Save.write(); }); await q.waitForTimeout(400); // the reminder offer has its own step
    await step('release build: developer mode hidden and impossible', async () => {
      await q.evaluate(() => { Save.get().settings.dev = true; });
      await q.goto(PAGE + '#dev'); await q.waitForTimeout(400);
      assert.strictEqual(await q.evaluate(() => isDev()), false);
      await q.click('#titleScreen [data-open="settings"]');
      assert.ok(!(await q.isVisible('#devRow')));
      assert.ok(await q.isVisible('#restoreBtn'), 'Restore purchases shown in the app');
      await q.click('#settingsDone');
    });
    await step('app asks for purchases on launch; vials always cost an ad, even with Remove Ads', async () => {
      assert.ok(await q.evaluate(() => window.__native.some((m) => m.type === 'ready')));
      await q.evaluate(() => { BobaNative.price('noads', '$4.99'); BobaNative.entitlements(['noads']); closeScreens(); load(5); });
      await q.waitForTimeout(500);
      assert.strictEqual(await q.evaluate(() => Save.get().pass), true);
      assert.match(await q.textContent('#vial'), /📺/);
      await q.click('#vial'); await q.waitForTimeout(300);
      assert.ok(await q.evaluate(() => window.__native.some((m) => m.type === 'showRewardedAd')), 'vial asks for a rewarded ad');
      const id = await q.evaluate(() => window.__native.filter((m) => m.type === 'showRewardedAd').pop().id);
      await q.evaluate((id) => BobaNative.adResult(id, false, 'closed'), id); await q.waitForTimeout(200);
      await q.evaluate(() => BobaNative.entitlements([])); // refunded
      assert.strictEqual(await q.evaluate(() => Save.get().pass), false);
    });
    await step('an interstitial plays every 3 wins as the player leaves the win card, unless ads are removed', async () => {
      const inters = () => q.evaluate(() => window.__native.filter((m) => m.type === 'showInterstitial').length);
      // auto-close every interstitial, like the app does when the player dismisses it
      await q.evaluate(() => { const push = window.__native.push.bind(window.__native); window.__native.push = (m) => { const n = push(m); if (m.type === 'showInterstitial') setTimeout(() => BobaNative.adResult(m.id, true, 'closed'), 50); return n; }; });
      await q.evaluate(() => { Save.get().sinceAd = 0; closeScreens(); load(0); }); await q.waitForTimeout(400);
      for (let n = 1; n <= 3; n++) {
        await solveCurrent(q);
        await q.evaluate(() => $('winNext').click()); await q.waitForTimeout(400);
        assert.strictEqual(await inters(), n === 3 ? 1 : 0, `after win ${n}`);
      }
      await q.evaluate(() => { BobaNative.entitlements(['noads']); Save.get().sinceAd = 0; closeScreens(); load(0); }); await q.waitForTimeout(400);
      for (let n = 1; n <= 3; n++) { await solveCurrent(q); await q.evaluate(() => $('winNext').click()); await q.waitForTimeout(400); }
      assert.strictEqual(await inters(), 1, 'no interstitial with Remove Ads');
      await q.evaluate(() => BobaNative.entitlements([]));
    });
    await step('the rating request never lands on a win that ends in an ad', async () => {
      const asks = () => q.evaluate(() => window.__native.filter((m) => m.type === 'requestReview').length);
      const win = async (sinceAd) => {
        await q.evaluate((n) => { Object.assign(Save.get(), { wins: 6, sinceAd: n, reviewAsked: false }); closeScreens(); load(0); }, sinceAd);
        await q.waitForTimeout(400); await solveCurrent(q); await q.waitForTimeout(1600);
      };
      await q.waitForTimeout(1500); // the last step's sixth win asks 1.2 s after it: let that one land first
      const before = await asks();
      await win(2); assert.strictEqual(await asks(), before, 'an ad comes next: wait');
      await win(0); assert.strictEqual(await asks(), before + 1, 'no ad next: ask');
      await q.evaluate(() => { Save.get().sinceAd = 0; });
    });
    await step('winning reports Game Center score and achievements', async () => {
      await q.evaluate(() => { closeScreens(); load(0); }); await q.waitForTimeout(400);
      await solveCurrent(q);
      const gc = await q.evaluate(() => window.__native.filter((m) => m.type === 'gameCenter'));
      assert.ok(gc.some((m) => m.kind === 'score' && m.board === 'boba.levels_solved' && m.value >= 1));
      assert.ok(gc.some((m) => m.kind === 'achievement' && m.id === 'boba.first_win' && m.percent === 100));
    });
    await step('EEA ad privacy choices button appears when the app says it is required', async () => {
      await q.evaluate(() => { $('win').classList.remove('show'); BobaNative.privacyOptions(true); $('gearBtn').click(); });
      assert.ok(await q.isVisible('#adPrivacyBtn'));
    });
    assert.deepStrictEqual(q.errors, []);
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------
  // 1.3: Winter Café, the neutral age screen, the one-way jar.
  {
    const ten = Object.fromEntries(Array.from({ length: 10 }, (_, n) => [String(n + 1), 1]));
    const allTips = Object.fromEntries(['basics', 'counter', 'pearls', 'soda', 'jars', 'tall', 'locked', 'cracked', 'fog', 'layered', 'vial'].map((k) => [k, true]));
    let w = await open({ save: { ...owned, current: 2, stars: { 1: 1, 2: 1 } }, today: '2026-12-20' });
    await step('Winter Café: hidden until level 10 even in season', async () => {
      assert.ok(!(await w.isVisible('#winterBtn')));
    });
    await w.context().close();
    w = await open({ save: { ...owned, coins: 0, current: 10, wins: 10, stars: ten, tutorials: allTips }, today: '2027-01-17' });
    await step('Winter Café: card beside the Daily Brew, 12 winter brews, snowman at 6 and snowy window at 12', async () => {
      assert.ok(await w.isVisible('#winterBtn'));
      assert.match(await w.textContent('#winterSub'), /^0 of 12 · 2 days left$/);
      await w.click('#winterBtn'); await w.waitForTimeout(700);
      assert.match(await w.textContent('#lvlTitle'), /^❄️ Winter Café · 1 of 12$/);
      for (let k = 1; k <= 12; k++) {
        assert.strictEqual(await w.evaluate(() => level.step), k);
        await solveCurrent(w);
        assert.deepStrictEqual(await w.evaluate(() => Save.get().winter['2026'].length), k);
        if (k === 6) assert.ok(await w.evaluate(() => Save.get().owned.decor.includes('snowman') && Save.get().placed.includes('snowman')));
        if (k < 12) { await w.evaluate(() => $('winNext').click()); await w.waitForTimeout(600); }
      }
      assert.strictEqual(await w.textContent('#winTitle'), 'Winter Café complete! ❄️');
      assert.ok(await w.evaluate(() => Save.get().owned.decor.includes('snow') && document.body.classList.contains('d-snow')));
      await w.evaluate(() => $('winNext').click()); await w.waitForTimeout(600);
      assert.ok(await w.isVisible('#titleScreen'));
      assert.match(await w.textContent('#winterSub'), /All 12 brewed/);
      assert.ok(await w.evaluate(() => Object.keys(Save.get().stars).length === 10), 'winter brews are not campaign levels');
    });
    assert.deepStrictEqual(w.errors, []);
    await w.context().close();
    w = await open({ save: { ...owned, current: 10, wins: 10, stars: ten, owned: { ...owned.owned, decor: ['snow'] }, placed: ['snow'] }, today: '2027-03-01' });
    await step('Winter Café: out of season the card is gone, prizes you won stay', async () => {
      assert.ok(!(await w.isVisible('#winterBtn')));
      assert.ok(await w.evaluate(() => document.body.classList.contains('d-snow')));
    });
    await w.context().close();
    w = await open({ save: { ...owned, coins: 0, current: 10, wins: 10, stars: ten, tutorials: allTips, winter: { 2026: [1, 2, 3] } }, today: '2027-02-15' });
    await step('Sweetheart Café: the same card in pink, 12 sweetheart brews, a bear at 6 and falling petals at 12; winter progress kept', async () => {
      assert.ok(await w.isVisible('#winterBtn'));
      assert.strictEqual(await w.textContent('#eventName'), 'Sweetheart Café');
      assert.ok(await w.evaluate(() => $('winterBtn').classList.contains('hearts') && document.body.classList.contains('hearts-on') && !document.body.classList.contains('winter-on')));
      assert.match(await w.textContent('#winterSub'), /^0 of 12 · 7 days left$/);
      await w.click('#winterBtn'); await w.waitForTimeout(700);
      assert.match(await w.textContent('#lvlTitle'), /^💗 Sweetheart · 1 of 12$/);
      assert.match(await w.evaluate(() => String(level.id)), /^hearts-2027-1$/);
      for (let k = 1; k <= 12; k++) {
        assert.strictEqual(await w.evaluate(() => level.step), k);
        await solveCurrent(w);
        assert.strictEqual(await w.evaluate(() => Save.get().winter['hearts-2027'].length), k);
        if (k === 1) assert.match(await w.textContent('#winText'), /1 of 12 sweetheart brews · 🧸 sweetheart bear at 6/);
        if (k === 6) assert.ok(await w.evaluate(() => Save.get().placed.includes('teddy')));
        if (k < 12) { await w.evaluate(() => $('winNext').click()); await w.waitForTimeout(600); }
      }
      assert.strictEqual(await w.textContent('#winTitle'), 'Sweetheart Café complete! 💗');
      assert.ok(await w.evaluate(() => Save.get().owned.decor.includes('petals') && document.body.classList.contains('d-petals')));
      assert.deepStrictEqual(await w.evaluate(() => Save.get().winter['2026']), [1, 2, 3], 'last winter is untouched');
      await w.evaluate(() => $('winNext').click()); await w.waitForTimeout(600);
      assert.match(await w.textContent('#winterSub'), /All 12 brewed/);
      await w.reload(); await w.waitForTimeout(900);
      assert.strictEqual(await w.evaluate(() => Save.get().winter['hearts-2027'].length), 12, 'sweetheart progress survives a reload');
      await w.click('#guestBtn'); await w.waitForTimeout(300);
      await w.click('#tabRecipes'); await w.waitForTimeout(300);
      assert.ok(await w.evaluate(() => [...document.querySelectorAll('#recipeList h3')].some((h) => /Sweetheart specials/.test(h.textContent))));
    });
    assert.deepStrictEqual(w.errors, []);
    await w.context().close();
    w = await open({ native: true, save: { ...owned, current: 0 } });
    await step('age screen: asked when the app says so, no year preselected, only under-13 or not is sent', async () => {
      await w.evaluate(() => { Save.get().wins = 0; BobaNative.askAge(); });
      assert.ok(!(await w.isVisible('#age')), 'a new player meets the game first');
      await w.evaluate(() => { closeScreens(); load(0); $('vial').click(); });
      assert.ok(await w.isVisible('#age'), 'a vial asks first');
      assert.ok(!(await w.evaluate(() => window.__native.some((m) => m.type === 'showRewardedAd'))), 'and no ad is asked for yet');
      await w.evaluate(() => { $('age').classList.remove('show'); BobaNative.askAge(); Save.get().wins = 1; afterInterstitial(() => {}); });
      assert.ok(!(await w.isVisible('#age')), 'not after the first win');
      await w.evaluate(() => { Save.get().wins = 2; window.__then = 0; afterInterstitial(() => { window.__then++; }); });
      assert.ok(await w.isVisible('#age'), 'after the second');
      assert.strictEqual(await w.inputValue('#ageYear'), '');
      assert.ok(await w.isDisabled('#ageDone'));
      const y = new Date().getFullYear();
      await w.selectOption('#ageYear', String(y - 12));
      await w.click('#ageDone');
      assert.ok(!(await w.isVisible('#age')));
      assert.strictEqual(await w.evaluate(() => window.__then), 1, 'then on to the next level');
      assert.deepStrictEqual(await w.evaluate(() => window.__native.filter((m) => m.type === 'age')), [{ type: 'age', child: true }]);
      await w.evaluate(() => BobaNative.askAge());
      await w.selectOption('#ageYear', String(y - 30)); await w.click('#ageDone');
      assert.deepStrictEqual(await w.evaluate(() => window.__native.filter((m) => m.type === 'age').pop()), { type: 'age', child: false });
    });
    await step('one-way jar: you can pour into it but never out', async () => {
      const i = await w.evaluate(() => LEVELS.findIndex((l) => (l.kind || []).includes('oneway')));
      assert.ok(i >= 160, 'the one-way jar debuts after level 160');
      await w.evaluate((i) => { closeScreens(); load(i); }, i);
      await w.waitForTimeout(900);
      const j = await w.evaluate(() => state.kind.indexOf('oneway'));
      assert.ok(await w.evaluate((j) => $('board').children[j].querySelector('.cup').classList.contains('oneway'), j));
      assert.match(await w.evaluate((j) => $('board').children[j].querySelector('.cup').getAttribute('aria-label'), j), /One-way jar/);
      const src = await w.evaluate((j) => Boba.legalMoves(state).find(([a, b]) => b === j), j);
      assert.ok(src, 'something can pour in');
      await w.evaluate(([a, b]) => { state = Boba.applyMove(state, [a, b]); render(); }, src);
      assert.ok(!(await w.evaluate((j) => Boba.legalMoves(state).some(([a]) => a === j), j)), 'nothing pours out');
      await w.evaluate((j) => tap(j), j);
      assert.strictEqual(await w.evaluate(() => sel), null, 'tapping it does not pick it up');
      assert.match(await w.evaluate((j) => $('board').children[j].querySelector('.say').textContent, j), /One-way jar: nothing pours out/);
      const other = await w.evaluate((j) => state.cups.findIndex((c, i) => i !== j && c.length && !state.kind[i] && !state.lock[i] && state.uses[i] < 0 && !Boba.legalMoves(state).some(([a, b]) => a === i && b === j)), j);
      if (other >= 0) { // a refused pour onto the jar doesn't pick it up either
        await w.evaluate(([o, j]) => { tap(o); tap(j); }, [other, j]); await w.waitForTimeout(150);
        assert.notStrictEqual(await w.evaluate(() => sel), j);
      }
    });
    assert.deepStrictEqual(w.errors, []);
    await w.context().close();
  }
  // ---------------------------------------------------------------------------------------
  // Recipe book: drinks collected as you make them, shown in the café book.
  {
    const r = await open({ save: { ...owned, coins: 100, tutorials: allTips } });
    await step('recipe book: filling cups collects their drinks, with coins and a line on the win card', async () => {
      await r.evaluate(() => { closeScreens(); load(0); }); await r.waitForTimeout(900);
      await solveCurrent(r);
      const got = await r.evaluate(() => Save.get().recipes);
      assert.deepStrictEqual(Object.keys(got).sort(), ['classic:G', 'classic:M', 'classic:T'], 'level 1 fills mango, matcha and taro cups');
      assert.match(await r.textContent('#winRecipes'), /^📖 New recipes: .*Mango Sunshine/);
      const coins = await r.evaluate(() => Save.get().coins);
      await r.evaluate(() => $('winNext').click()); await r.waitForTimeout(500);
      // replaying adds to the count but pays nothing new
      await r.evaluate(() => { closeScreens(); load(0); }); await r.waitForTimeout(900);
      await solveCurrent(r);
      assert.strictEqual(await r.textContent('#winRecipes'), '', 'nothing new the second time');
      assert.strictEqual(await r.evaluate(() => Save.get().recipes['classic:G']), 2);
      const paid = await r.evaluate(() => Save.get().coins) - coins;
      assert.ok(paid < 60, 'no recipe coins on a replay: ' + paid);
    });
    await step('recipe book: customer drinks count too (pearls, soda, layered)', async () => {
      await r.evaluate(() => $('winNext').click()); await r.waitForTimeout(500);
      const i = await r.evaluate(() => LEVELS.findIndex((l) => l.mode === 'orders' && l.orders.includes('BBTT')));
      await r.evaluate((i) => { closeScreens(); load(i); }, i); await r.waitForTimeout(900);
      await solveCurrent(r);
      const got = await r.evaluate(() => Save.get().recipes);
      assert.ok(got['layer:B'] >= 1, 'blueberry layered drink: ' + JSON.stringify(got));
      assert.strictEqual(await r.evaluate(() => BobaRecipes.classify('PTTT').id), 'pearl:T');
      assert.strictEqual(await r.evaluate(() => BobaRecipes.classify('MMFF').id), 'fizz:M');
    });
    await step('recipe book: badge on the Book tile, a Recipes tab with collected and locked cards, badge cleared once seen', async () => {
      await r.evaluate(() => $('winNext').click()); await r.waitForTimeout(500);
      await r.evaluate(() => { closeScreens(); showScreen('titleScreen'); });
      const n = await r.evaluate(() => Object.keys(Save.get().recipes).length);
      assert.ok(await r.isVisible('#guestBadge'));
      assert.ok(+(await r.textContent('#guestBadge')) >= n);
      await r.click('#guestBtn'); await r.waitForTimeout(300);
      assert.ok(await r.isVisible('#tabRecipes'));
      assert.strictEqual(await r.textContent('#recipeTabBadge'), String(n));
      await r.click('#tabRecipes'); await r.waitForTimeout(300);
      assert.strictEqual(await r.locator('#recipeList .rcard:not(.locked)').count(), n);
      assert.strictEqual(await r.locator('#recipeList .rcard').count(), 36, 'out of season: the nine café pages only');
      assert.match(await r.locator('#recipeList .rcard.locked').first().getAttribute('aria-label'), /^Not made yet\./);
      assert.ok(await r.isHidden('#recipeTabBadge'));
      assert.match(await r.textContent('#guestTotal'), new RegExp(`^${n} / 36 recipes`));
      await r.click('#tabGuests'); await r.waitForTimeout(200);
      assert.ok(await r.isVisible('#guestList'));
      assert.match(await r.textContent('#guestTotal'), /met$/);
    });
    await step('recipe book: a full page pays a bonus, a full book places the head brewer trophy', async () => {
      const res = await r.evaluate(() => {
        const sv = Save.get(); sv.recipes = {};
        for (const x of BobaRecipes.ALL) if (!x.event && x.id !== 'layer:W') sv.recipes[x.id] = 1;
        Save.write(); const before = sv.coins;
        bookServe('WWKK');
        return { paid: Save.get().coins - before, trophy: Save.get().owned.decor.includes('trophy'), placed: Save.get().placed.includes('trophy') };
      });
      assert.deepStrictEqual(res, { paid: 45, trophy: true, placed: true });
    });
    await step('recipe book: a save keeps known recipes only, and iCloud merges the books', async () => {
      await r.evaluate(() => localStorage.setItem('boba.save.v1', JSON.stringify({ v: 1, wins: 1, tipDay: '2999-01-01', recipes: { 'classic:T': 3, 'bogus:X': 4, 'pearl:M': -2 }, recipesSeen: 9 })));
      await r.reload(); await r.waitForTimeout(400);
      assert.deepStrictEqual(await r.evaluate(() => [Save.get().recipes, Save.get().recipesSeen]), [{ 'classic:T': 3 }, 1]);
      await r.evaluate(() => Save.merge({ v: 1, wins: 0, recipes: { 'classic:T': 1, 'fizz:B': 2 } }));
      assert.deepStrictEqual(await r.evaluate(() => Save.get().recipes), { 'classic:T': 3, 'fizz:B': 2 });
      // two half books that make a whole one between them bring the trophy
      const half = await r.evaluate(() => {
        const ids = BobaRecipes.ALL.filter((x) => !x.event).map((x) => x.id);
        const sv = Save.get(); sv.recipes = Object.fromEntries(ids.slice(0, 18).map((k) => [k, 1])); sv.owned.decor = sv.owned.decor.filter((d) => d !== 'trophy'); Save.write();
        BobaNative.cloudSave({ v: 1, wins: 0, recipes: Object.fromEntries(ids.slice(18).map((k) => [k, 1])) });
        return [Object.keys(Save.get().recipes).length, Save.get().owned.decor.includes('trophy')];
      });
      assert.deepStrictEqual(half, [36, true]);
    });
    assert.deepStrictEqual(r.errors, []);
    await r.context().close();
  }
  // ---------------------------------------------------------------------------------------
  // Regular storylines and boba:// links.
  {
    const q = await open({ save: { ...owned, coins: 100, current: 12, stars: Object.fromEntries(Array.from({ length: 12 }, (_, n) => [String(n + 1), 2])), tutorials: allTips, regulars: { Frog: 19, Fox: 64 }, notesSeen: { Frog: 3, Fox: 6 } }, today: '2026-12-20' });
    await step('storylines: after the gift, chapters arrive with visits, a badge says so, the last pays a thank-you', async () => {
      const before = await q.evaluate(() => Save.get().coins);
      await q.evaluate(() => { visit(REGULARS.find((r) => r.name === 'Frog')); visit(REGULARS.find((r) => r.name === 'Fox')); });
      assert.deepStrictEqual(await q.evaluate(() => [chaptersOf(REGULARS[0]), chaptersOf(REGULARS[3])]), [1, 4]);
      assert.strictEqual(await q.evaluate(() => Save.get().coins) - before, 100, 'the last chapter pays 100');
      assert.strictEqual(await q.textContent('#guestTabBadge'), '2', 'one new chapter each');
      await q.click('#guestBtn'); await q.waitForTimeout(300);
      const frog = q.locator('.guest', { hasText: 'Frog' });
      assert.match(await frog.locator('.story h4').textContent(), /Frog's story · 1 \/ 4/);
      assert.match(await frog.locator('.story li.fresh').textContent(), /^Chapter 1/);
      assert.match(await frog.locator('.story li.locked').textContent(), /10 more visits for the next chapter/);
      assert.match(await q.locator('.guest', { hasText: 'Fox' }).locator('.story h4').textContent(), /complete/);
      assert.strictEqual(await q.locator('.guest .story').count(), 2, 'only regulars who gave their gift have a story');
      assert.ok(await q.isHidden('#guestTabBadge'), 'read once seen');
      assert.strictEqual(await q.evaluate(() => Save.get().notesSeen.Fox), 7);
    });
    await step('boba:// links open the Winter Café, the Daily Brew, the book; unknown ones do nothing', async () => {
      await q.evaluate(() => BobaNative.openLink('winter')); await q.waitForTimeout(900);
      assert.match(await q.evaluate(() => String(level.id)), /^winter-/);
      await q.evaluate(() => BobaNative.openLink('recipes')); await q.waitForTimeout(400);
      assert.ok(await q.isVisible('#recipePane'));
      await q.evaluate(() => BobaNative.openLink('daily')); await q.waitForTimeout(900);
      assert.match(await q.textContent('#lvlTitle'), /Daily Brew/);
      const id = await q.evaluate(() => level.id);
      await q.evaluate(() => BobaNative.openLink('nope')); await q.waitForTimeout(300);
      assert.strictEqual(await q.evaluate(() => level.id), id);
    });
    assert.deepStrictEqual(q.errors, []);
    await q.context().close();
    const z = await open({ save: { ...owned, tutorials: allTips }, today: '2026-08-01' });
    await step('boba://winter out of season: back to the café with a note', async () => {
      await z.evaluate(() => BobaNative.openLink('winter')); await z.waitForTimeout(500);
      assert.ok(await z.isVisible('#titleScreen'));
      assert.match(await z.locator('.toast').last().textContent(), /closed for now/);
    });
    await step('boba://valentine out of season: the Sweetheart Café says when it comes back', async () => {
      await z.evaluate(() => BobaNative.openLink('valentine')); await z.waitForTimeout(500);
      assert.match(await z.locator('.toast').last().textContent(), /Sweetheart Café is closed for now. It comes back every February/);
    });
    await z.context().close();
  }
  // ---------------------------------------------------------------------------------------
  // Hard / Super Hard levels (badges.js): chilli on the map, a chip by the note, bonus coins once
  {
    const h = await open({ save: { ...owned, coins: 0, current: 199, tutorials: allTips } });
    await step('hard levels: chillies on the map and a chip on the level', async () => {
      await h.evaluate(() => { showScreen('levelsScreen'); }); await h.waitForTimeout(300);
      const tile = (id) => h.locator('.lvl').nth(id - 1);
      assert.strictEqual(await tile(74).locator('.spice').textContent(), '🌶️🌶️');
      assert.strictEqual(await tile(79).locator('.spice').textContent(), '🌶️');
      assert.strictEqual(await tile(75).locator('.spice').count(), 0);
      assert.match(await tile(74).getAttribute('aria-label'), /Super Hard/);
      const [n, listed] = await h.evaluate(() => [LEVELS.filter((l) => gradeOf(l)).length, Object.keys(BobaBadges).filter((k) => k !== 'BONUS').length]);
      assert.strictEqual(n, listed);
      assert.ok(await h.evaluate(() => LEVELS.every((l) => !gradeOf(l) || (!l.tutorial && +l.id >= 20))), 'no badge on lessons or early levels');
      await h.evaluate(() => { closeScreens(); load(74); }); await h.waitForTimeout(900); // level 75
      assert.strictEqual(await h.locator('#meta .grade').count(), 0);
      await h.evaluate(() => { closeScreens(); load(73); }); await h.waitForTimeout(900); // level 74
      assert.match(await h.textContent('#meta .grade'), /Super Hard/);
      assert.match(await h.textContent('#meta .grade'), /Super Hard \+60 🪙/, 'the chip names the first-clear bonus');
    });
    await step('hard levels: the first clear pays the bonus, a replay does not', async () => {
      const before = await h.evaluate(() => Save.get().coins);
      await solveCurrent(h);
      assert.match(await h.textContent('#winBonus'), /Super Hard level bonus: \+60/);
      const paid = await h.evaluate(() => Save.get().coins) - before;
      assert.ok(paid >= 60 + 15 + 1, 'base + tip + 60: ' + paid);
      assert.strictEqual(+(await h.textContent('#earnN')), paid - (await h.evaluate(() => recipeCoins)));
      await h.evaluate(() => $('winNext').click()); await h.waitForTimeout(500);
      await h.evaluate(() => { closeScreens(); load(73); }); await h.waitForTimeout(900);
      await solveCurrent(h);
      assert.strictEqual(await h.textContent('#winBonus'), '');
    });
    assert.deepStrictEqual(h.errors, []);
    await h.context().close();
  }
  // ---------------------------------------------------------------------------------------
  // Clarity: refused pours say why when the rule isn't plain to see; stuck with no vials nudges undo
  {
    const c = await open({ save: { ...owned, tutorials: allTips } });
    await step('fat jar: a refused pour says why in a bubble; a plain colour mismatch only shakes', async () => {
      const i = await c.evaluate(() => LEVELS.findIndex((l) => (l.kind || []).includes('pairs') && !l.tutorial));
      await c.evaluate((i) => { closeScreens(); load(i); }, i); await c.waitForTimeout(900);
      const pair = await c.evaluate(() => { // a single matching layer onto the fat jar's flavour, which it refuses
        const f = state.kind.indexOf('pairs');
        for (let a = 0; a < state.cups.length; a++) for (const b of [f]) {
          const src = state.cups[a], dst = state.cups[b];
          if (a === b || !src.length || state.kind[a] || state.lock[a] || state.uses[a] >= 0) continue;
          if (Boba.topRun(src) === 1 && Boba.accepts(dst, src[src.length - 1], state.caps[b])) return [a, b];
        }
        return null;
      });
      assert.ok(pair, 'found a lone layer to try on the fat jar');
      await c.evaluate(([a, b]) => { tap(a); tap(b); }, pair);
      assert.match(await c.evaluate((b) => $('board').children[b].querySelector('.say').textContent, pair[1]), /Fat jar/);
      await c.evaluate(() => { closeScreens(); load(0); }); await c.waitForTimeout(900);
      await c.evaluate(() => { state = { ...state, cups: ['GMT', 'GTM', 'GMGT', 'TM', ''] }; render(); tap(0); tap(1); }); // taro onto matcha
      assert.strictEqual(await c.locator('#board .say').count(), 0);
    });
    await step('stuck with every vial used: undo pulses instead', async () => {
      await c.evaluate(() => { closeScreens(); load(0); }); await c.waitForTimeout(900);
      await c.evaluate(() => { vialsUsed = vialSizes().length; history.push(state); state = { ...state, cups: ['GT', 'TG', 'MT', 'TM', 'GM'].map((x) => x), caps: [2, 2, 2, 2, 2] }; render(); });
      assert.ok(await c.evaluate(() => !Boba.legalMoves(state).length), 'a jammed shelf');
      assert.ok(await c.evaluate(() => $('undo').classList.contains('nudge') && !$('vial').classList.contains('nudge')));
    });
    await step('vault: finishing a cup counts its lock down', async () => {
      const i = await c.evaluate(() => LEVELS.findIndex((l) => l.mode === 'sort' && (l.lock || []).some((n) => n >= 2) && !l.tutorial));
      await c.evaluate((i) => { closeScreens(); load(i); }, i); await c.waitForTimeout(900);
      const read = () => c.evaluate(() => [...document.querySelectorAll('.lockbadge b')].map((b) => +b.textContent));
      const before = await read();
      await c.evaluate(() => { // play the solution until the first cup is finished
        const p0 = Boba.progress(state);
        for (const m of level.solution) { state = Boba.applyMove(state, m); if (Boba.progress(state) > p0) break; }
        render();
      });
      const after = await read();
      assert.ok(after.length && Math.max(...after) < Math.max(...before), `lock count ${before} -> ${after}`);
    });
    assert.deepStrictEqual(c.errors, []);
    await c.context().close();
  }
  // ---------------------------------------------------------------------------------------
  // Layout: the shelf fits above the buttons without squashing the level note or progress bar
  for (const dev of ['iPhone 13', 'iPhone 8', 'iPhone SE']) {
    const ctx = await browser.newContext({ ...devices[dev] });
    const L = await ctx.newPage(); L.errors = []; L.on('pageerror', (e) => L.errors.push(e.message));
    await L.goto(PAGE); await L.evaluate((sv) => localStorage.setItem('boba.save.v1', JSON.stringify(sv)), { ...owned, tutorials: allTips, ageGate: true }); await L.reload(); await L.waitForTimeout(400);
    await step(`layout on ${dev}: note and progress bar keep their size; cups stay above the buttons${dev === 'iPhone SE' ? ' where the shelf fits' : ''}`, async () => {
      const ids = [8, 11, 40, 74, 79, 91, 93, 112, 140, 162, 200];
      const bad = [];
      for (const id of ids) {
        await L.evaluate((i) => { closeScreens(); load(i); }, id - 1); await L.waitForTimeout(700);
        const r = await L.evaluate(() => {
          const m = $('meta'), pr = document.querySelector('.progress');
          const cupsBottom = Math.max(...[...document.querySelectorAll('#board .cup')].map((c) => c.getBoundingClientRect().bottom));
          return { note: m.scrollHeight <= m.clientHeight + 1, bar: pr.offsetHeight >= 8, under: cupsBottom > document.querySelector('.tray').getBoundingClientRect().top + 1, scrolls: document.body.classList.contains('shelf-scrolls') };
        });
        if (!r.note || !r.bar || (r.under && !r.scrolls)) bad.push(id + ':' + JSON.stringify(r));
        if (dev !== 'iPhone SE' && r.scrolls) bad.push(id + ' scrolls');
      }
      assert.deepStrictEqual(bad, []);
    });
    assert.deepStrictEqual(L.errors, []);
    await ctx.close();
  }
  await step('tips wait in the jar the next day, and the app offers a reminder once', async () => {
    const day = (n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() + n); const z = (v) => String(v).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
    const base = { v: 1, coins: 21, wins: 1, current: 1, stars: { 1: 3 }, regulars: { Fox: 2, Owl: 1 } };
    const answer = (t, status) => t.evaluate((st) => { const m = window.__native.filter((x) => x.type === 'remind').pop(); BobaNative.remindResult(m.id, st); return m.ask; }, status);
    // Day one, with one level won: no tips yet, the offer comes on the title screen, and "Not now" is respected.
    let t = await open({ native: true, fresh: true, save: { ...base, tipDay: day(0) } });
    await t.waitForTimeout(700);
    assert.ok(!(await t.isVisible('#tips')));
    assert.strictEqual(await answer(t, 'notDetermined'), false, 'the game asks before iOS does');
    await t.click('#remindNo');
    await t.evaluate(() => showScreen('titleScreen')); await t.waitForTimeout(900);
    assert.ok(!(await t.isVisible('#remind')));
    await t.evaluate(() => BobaNative.pause());
    assert.deepStrictEqual(await t.evaluate(() => window.__native.filter((x) => x.type === 'reminders').pop().items), []);
    await t.context().close();
    // Yes: iOS is asked, and leaving the app plans tomorrow, day 3, 7 and 14.
    t = await open({ native: true, fresh: true, save: { ...base, tipDay: day(0) } });
    await t.waitForTimeout(700); await answer(t, 'notDetermined'); await t.click('#remindYes');
    assert.strictEqual(await answer(t, 'granted'), true); await t.waitForTimeout(100);
    await t.evaluate(() => BobaNative.pause());
    const plan = await t.evaluate(() => window.__native.filter((x) => x.type === 'reminders').pop().items);
    assert.deepStrictEqual(plan.map((x) => Math.round((new Date(x.at).setHours(12) - new Date().setHours(12)) / 864e5)), [1, 3, 7, 14]);
    assert.ok(plan.every((x) => new Date(x.at).getHours() >= 10 && new Date(x.at).getHours() <= 20));
    assert.match(plan[0].body, /^Fox stopped by/);
    await t.context().close();
    // The next day: tips from the two best-known regulars, once, enough for something in the shop.
    t = await open({ fresh: true, save: { ...base, tipDay: day(-1) } });
    await t.waitForSelector('#tips.show'); await t.waitForTimeout(500);
    assert.match(await t.textContent('#tipsText'), /^Fox and Owl stopped by/); assert.match(await t.textContent('#tipsBuy'), /Potted fern/);
    await t.click('#tipsShop'); assert.ok(await t.isVisible('#shopScreen'));
    assert.deepStrictEqual(await t.evaluate(() => [Save.get().coins, Save.get().tipDay]), [81, day(0)]);
    await t.evaluate(() => showScreen('titleScreen')); await t.waitForTimeout(900); assert.ok(!(await t.isVisible('#tips')));
    // Later jars are smaller. Back in the app mid-level: nothing pops up over a started board.
    await t.evaluate((d) => { Save.get().tipDay = d; closeScreens(); load(1); moves = 1; BobaNative.resume(); }, day(-3)); await t.waitForTimeout(200);
    assert.ok(!(await t.isVisible('#tips')));
    await t.evaluate(() => { load(1); BobaNative.resume(); }); assert.ok(await t.isVisible('#tips')); assert.strictEqual(await t.textContent('#tipsN'), '30');
    await t.waitForTimeout(600); await t.click('#tipsDone'); assert.strictEqual(await t.evaluate(() => Save.get().coins), 111);
    assert.deepStrictEqual(t.errors, []); await t.context().close();
    // A brand-new player sees none of it.
    t = await open({ native: true, fresh: true }); await t.waitForTimeout(700);
    assert.ok(!(await t.isVisible('#tips'))); assert.ok(!(await t.isVisible('#remind'))); await t.context().close();
  });
  await browser.close();
  console.log(`${passed} UI checks passed`);
})().catch((e) => { console.error(e); process.exit(1); });
