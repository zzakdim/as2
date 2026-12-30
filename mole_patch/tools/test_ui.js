// Plays the built game (www/) in a browser: old saves, the look picker, both looks in light and dark, small phones, and a full
// 10×10 win from hints. Run: npm run build && node tools/test_ui.js [folder for screenshots]
const path = require("path"), assert = require("assert"), { chromium } = require("playwright");
const out = process.argv[2], www = path.join(__dirname, "..", "www"), KEY = "molepatch.progress.v1";
const SIZES = { phone: [393, 852], se: [375, 667], mini: [320, 568], ipad: [1032, 1376] };
(async () => {
  // served over http: some browsers forget a file:// page's storage on reload, and the save tests reload
  const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css" };
  const server = require("http").createServer((q, r) => {
    const f = path.join(www, path.normalize(decodeURIComponent(q.url.split("?")[0])).replace(/^\/$/, "index.html"));
    require("fs").readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" }); r.end(e ? "" : d); });
  });
  await new Promise(go => server.listen(0, "127.0.0.1", go));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const b = await chromium.launch();
  const HATS = ["sprout", "straw", "apple", "miner", "acorn", "clover", "nightcap", "wreath", "crown"];
  const open = async ({ size = "phone", dark = false, cleared = 34, settings, scale = 1, hatsSeen = HATS, extra = {}, query = "" } = {}) => {
    const ctx = await b.newContext({ viewport: { width: SIZES[size][0], height: SIZES[size][1] }, deviceScaleFactor: scale, colorScheme: dark ? "dark" : "light", reducedMotion: "reduce" });
    await ctx.route(u => !u.href.startsWith(url) && /^https?:/.test(u.protocol), r => r.abort()); // nothing reaches the analytics server
    const p = await ctx.newPage(); p.errs = []; p.on("pageerror", e => p.errs.push(e.message));
    await p.addInitScript(([KEY, cleared, settings, hatsSeen, extra]) => {
      window.claude = { hot: { snapshot(fn) { window.__state = fn; } } };
      if (localStorage.getItem(KEY)) return;
      const best = {}; for (let l = 1; l <= cleared; l++) best[l] = l % 4 === 3 ? 2 : 3;
      localStorage.setItem(KEY, JSON.stringify({ best, hatsSeen, ...extra, ...(settings ? { settings } : {}) }));
    }, [KEY, cleared, settings, hatsSeen, extra]);
    await p.goto(url + query); await p.waitForTimeout(250); return p;
  };
  const shot = async (p, name) => { if (out) { await p.waitForTimeout(250); await p.screenshot({ path: path.join(out, name + ".png") }); } };
  const isGarden = p => p.evaluate(() => document.documentElement.classList.contains("garden"));
  const done = async p => { assert.deepStrictEqual(p.errs, []); await p.context().close(); };
  const jobs = [];

  jobs.push(["saves and look picker", async () => {
    let p = await open({ settings: { sound: true, classic: false } }); // a 1.2 save, where the planter was the default
    assert.equal(await isGarden(p), false, "old saves open in Classic");
    await p.click("#gearHome"); await p.click(".look:has(input[value=garden])");
    assert.equal(await isGarden(p), true); await p.reload(); await p.waitForTimeout(200);
    assert.equal(await isGarden(p), true, "the planter is remembered");
    await done(p);
  }]);
  jobs.push(["level 100 leads to 101, a 10×10 win at 150", async () => {
    const p = await open({ cleared: 149, scale: 2 });
    assert.match(await p.textContent("#progAll"), /149 of 150/);
    await p.click("#play"); await p.waitForTimeout(200);
    assert.equal(await p.locator(".cell").count(), 100); await shot(p, "level150");
    let slow = 0;
    for (let i = 0; i < 400 && !(await p.evaluate(() => window.__state().S.over)); i++) {
      const t = Date.now(); await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
      slow = Math.max(slow, Date.now() - t);
      if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
      if (i === 14) await shot(p, "level150-mid");
    }
    await p.locator("#overlay").waitFor({ timeout: 4000 }); await shot(p, "level150-win");
    assert.equal(await p.evaluate(() => window.__state().S.lives), 3);
    assert.equal(await p.locator(".pips i.on").count(), 10);
    assert.ok(slow < 1500, `slowest hint ${slow} ms`); console.log(`  slowest hint ${slow} ms`);
    await done(p);
    const q = await open({ cleared: 100 }); assert.match(await q.textContent("#playSub"), /Level 101 · Moonlit Garden/); await done(q);
  }]);
  jobs.push(["finishing a garden shows its hat, and the hat can be worn", async () => {
    const p = await open({ cleared: 11, hatsSeen: [] });
    await p.click("#play"); await p.waitForTimeout(200); // level 12, the last Seedlings level
    for (let i = 0; i < 200 && !(await p.evaluate(() => window.__state().S.over)); i++) {
      await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
      if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
    }
    await p.locator("#gift").waitFor({ timeout: 5000 });
    assert.match(await p.textContent("#giftTitle"), /Sprout/); await shot(p, "hat-card");
    await p.click("#giftOk");
    assert.ok(await p.evaluate(() => document.documentElement.classList.contains("hat-sprout")));
    await p.click("#gearGame"); assert.equal(await p.locator(".hat.on").getAttribute("data-hat"), "sprout"); await shot(p, "hat-settings");
    await done(p);
    const q = await open({ cleared: 70, hatsSeen: [] }); // an existing player: one card for all earned hats
    await q.locator("#gift").waitFor({ timeout: 4000 }); assert.match(await q.textContent("#giftText"), /4 hats/); await done(q);
  }]);
  jobs.push(["the Weekly Hard Garden opens after level 30 and records the week's time", async () => {
    const q = await open({ cleared: 29 }); assert.ok(await q.locator("#weekly").isHidden(), "hidden before level 30"); await done(q);
    const p = await open({ cleared: 30 });
    assert.ok(await p.locator("#weekly").isVisible()); assert.match(await p.textContent("#weeklySub"), /10×10 · (\d days left|last day)/);
    await p.click("#weekly"); await p.waitForTimeout(200);
    assert.equal(await p.locator(".cell").count(), 100); assert.equal(await p.textContent("#toLevels"), "‹ Home");
    for (let i = 0; i < 400 && !(await p.evaluate(() => window.__state().S.over)); i++) {
      await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
      if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
    }
    await p.locator("#overlay").waitFor({ timeout: 5000 }); await shot(p, "weekly-win");
    assert.match(await p.textContent("#overlay"), /Hard Garden cleared!/);
    const week = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).weekly, KEY), keys = Object.keys(week);
    assert.equal(keys.length, 1); assert.equal(new Date(keys[0] + "T12:00:00").getDay(), 1, "keyed by Monday");
    await p.click("#overlay button:has-text('Home')"); await p.waitForTimeout(200);
    assert.match(await p.textContent("#weeklySub"), /Solved in/);
    await done(p);
  }]);
  jobs.push(["Endless Garden opens after level 12, grows a fresh garden and keeps a best time per size", async () => {
    const q = await open({ cleared: 11 }); await q.click("#openLevels");
    assert.match(await q.textContent("#endless"), /Opens after level 12/); assert.equal(await q.locator("#endless .kind").count(), 0); await done(q);
    const p = await open({ cleared: 12 }); await p.click("#openLevels");
    assert.equal(await p.locator("#endless .kind").count(), 4);
    await p.click("#endless .kind[data-kind='0']"); await p.waitForTimeout(300);
    assert.equal(await p.locator(".cell").count(), 49); assert.equal(await p.textContent("#toLevels"), "‹ Levels");
    assert.equal(await p.textContent("#title"), "Endless Garden");
    const first = await p.evaluate(() => window.__state().S.level);
    for (let i = 0; i < 200 && !(await p.evaluate(() => window.__state().S.over)); i++) {
      await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
      if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
    }
    await p.locator("#overlay").waitFor({ timeout: 5000 }); await shot(p, "endless-win");
    assert.match(await p.textContent("#overlay"), /Easy gardens solved: 1/);
    const rec = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).endless, KEY);
    assert.equal(rec.easy.solved, 1); assert.ok(rec.easy.best >= 0);
    await p.waitForTimeout(900); // the next garden grows behind the card
    await p.click("#overlay button:has-text('Next garden')"); await p.waitForTimeout(300);
    const second = await p.evaluate(() => window.__state().S);
    assert.notEqual(second.level, first); assert.equal(second.over, false); assert.equal(second.n, 7);
    await p.click("#toLevels"); await p.waitForTimeout(200);
    assert.match(await p.textContent("#endless .kind[data-kind='0'] .kstat"), /^✓1 · /);
    await done(p);
  }]);
  const dbl = async (p, i) => { const r = await p.locator(".cell").nth(i).boundingBox(), x = r.x + r.width / 2, y = r.y + r.height / 2; await p.mouse.click(x, y); await p.waitForTimeout(80); await p.mouse.click(x, y); };
  const guideAt = p => p.waitForFunction(() => { const i = [...document.querySelectorAll(".cell")].findIndex(c => c.classList.contains("guide")); return i >= 0 && String(i); }, null, { timeout: 5000 }).then(h => h.jsonValue()).then(Number);
  jobs.push(["the first garden is guided, and slips there cost no hearts", async () => {
    const p = await open({ cleared: 0, extra: { hatsSeen: [] } });
    assert.ok(await p.locator("#invite").isHidden()); assert.ok(await p.locator("#openLevels").isHidden());
    await p.click("#play"); await p.waitForTimeout(1000);
    const S = () => p.evaluate(() => { const { S } = window.__state(); return { sol: S.sol, lives: S.lives, mistakes: S.mistakes, found: S.cells.flat().filter(v => v === "mole").length }; });
    const { sol } = await S(), isMole = i => sol[Math.floor(i / 6)] === i % 6;
    const first = await guideAt(p); assert.ok(isMole(first)); await shot(p, "guide1"); await dbl(p, first);
    await p.waitForTimeout(1200); assert.match(await p.textContent("#status"), /never share a row/);
    const second = await guideAt(p); assert.notEqual(second, first); assert.ok(isMole(second));
    await p.locator(".cell").nth(second).click(); await p.waitForTimeout(700); // a single tap puts an X on a mole
    let s = await S(); assert.equal(s.found, 2); assert.equal(s.mistakes, 1); assert.equal(s.lives, 3);
    await p.waitForTimeout(1500); await dbl(p, await guideAt(p)); await p.waitForTimeout(1300);
    assert.match(await p.textContent("#status"), /Your turn/); assert.equal(await p.locator(".guide").count(), 0);
    await done(p);
  }]);
  jobs.push(["in the app, no ad code runs and no age question shows before level 3", async () => {
    const p = await open({ cleared: 1, extra: {} }), calls = () => p.evaluate(() => window.__ads);
    await p.addInitScript(() => { window.__ads = []; const no = async () => ({ value: null });
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Preferences: { get: no, set: no }, AdMob: new Proxy({}, { get: (_, k) => async () => { window.__ads.push(String(k)); return {}; } }) } }; });
    await p.reload(); await p.waitForTimeout(400);
    assert.ok(await p.locator("#age").isHidden()); await p.click("#play"); await p.waitForTimeout(400);
    assert.ok(await p.locator("#age").isHidden(), "level 2 starts without it"); assert.deepEqual(await calls(), []);
    await p.evaluate(KEY => { const d = JSON.parse(localStorage.getItem(KEY)); d.best[2] = 3; localStorage.setItem(KEY, JSON.stringify(d)); }, KEY);
    await p.addInitScript(() => { window.__ads = []; }); await p.reload(); await p.waitForTimeout(500);
    assert.ok(await p.locator("#age").isVisible(), "after level 2"); assert.deepEqual(await calls(), [], "nothing loads until it is answered");
    assert.equal(await p.evaluate(() => document.activeElement.id), "ageTitle", "the year list stays closed until tapped");
    await p.selectOption("#ageYear", "1990"); await p.click("#ageDone"); await p.waitForTimeout(300);
    assert.deepEqual((await calls()).slice(0, 2), ["requestConsentInfo", "initialize"]); await done(p);
  }]);
  // A stand-in that behaves like the iOS plugin: show resolves as the ad opens, and closing it drops whatever is loaded.
  jobs.push(["in the app, between-level ads wait for the ad to close and the next one is still there; a sniff is one ad", async () => {
    const p = await open({ cleared: 14, extra: { ageChild: false } });
    await p.addInitScript(() => {
      const ears = {}, log = window.__log = [], no = async () => ({ value: null }); let loaded = false, open = false;
      const fire = e => (ears[e] || []).slice().forEach(f => f());
      window.__close = () => { open = false; loaded = false; log.push("close"); fire("interstitialAdDismissed"); };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { Preferences: { get: no, set: no }, AdMob: {
        addListener: async (e, f) => { (ears[e] ||= []).push(f); return { remove() { ears[e] = ears[e].filter(g => g !== f); } }; },
        requestConsentInfo: async () => ({ status: "NOT_REQUIRED" }), showConsentForm: async () => ({}), initialize: async () => {},
        prepareInterstitial: async () => { loaded = true; log.push("load"); },
        showInterstitial: async () => { if (open || !loaded) throw new Error("not ready"); open = true; log.push("show"); },
        prepareRewardVideoAd: async () => {}, showRewardVideoAd: async () => { log.push("reward"); return { amount: 1 }; } } } };
    });
    const due = KEY => { const d = JSON.parse(localStorage.getItem(KEY)); d.sinceAd = 5; d.lastAd = 0; localStorage.setItem(KEY, JSON.stringify(d)); };
    await p.evaluate(due, KEY); await p.reload(); await p.waitForTimeout(400);
    const win = async () => {
      for (let i = 0; i < 400 && !(await p.evaluate(() => window.__state().S.over)); i++) {
        await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
        if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
      }
      await p.locator("#overlay").waitFor({ timeout: 5000 }); await p.waitForTimeout(900);
    };
    await p.click("#play"); await p.waitForTimeout(400); const level = () => p.evaluate(() => window.__state().S.level), from = await level();
    await win(); await p.click("#overlay button:has-text('Next level')"); await p.waitForTimeout(300);
    assert.deepEqual(await p.evaluate(() => window.__log), ["load", "show"], "nothing loads while the ad is up");
    assert.equal(await level(), from, "the next level waits for the ad to close");
    await p.evaluate(() => window.__close()); await p.waitForTimeout(300);
    assert.equal(await level(), from + 1); assert.deepEqual(await p.evaluate(() => window.__log), ["load", "show", "close", "load"]);
    await p.click("#tSniff"); await p.waitForTimeout(300);
    assert.equal((await p.evaluate(() => window.__log)).filter(x => x === "reward").length, 1); await done(p);
  }]);
  jobs.push(["a first clear points at today's open Daily Patch once a day", async () => {
    const p = await open({ cleared: 12 });
    const play = async () => {
      for (let i = 0; i < 200 && !(await p.evaluate(() => window.__state().S.over)); i++) {
        await p.evaluate(() => { window.__state().S.freeHints = 1; document.getElementById("tHint").click(); });
        if (/Double-tap/.test(await p.textContent("#status"))) await p.locator(".cell.hint").first().dblclick();
      }
      await p.locator("#overlay").waitFor({ timeout: 5000 });
    };
    await p.click("#play"); await p.waitForTimeout(200); await play();
    assert.ok(await p.locator("#ovDaily").isVisible(), "nudge on the first clear of the day"); await shot(p, "daily-nudge");
    assert.match(await p.textContent("#ovDaily"), /Today's Daily Patch is waiting/);
    await p.click("#overlay button:has-text('Next level')"); await p.waitForTimeout(200); await play();
    assert.ok(await p.locator("#ovDaily").isHidden(), "only once a day");
    await p.evaluate(KEY => { const v = JSON.parse(localStorage.getItem(KEY)); delete v.dailyNudged; localStorage.setItem(KEY, JSON.stringify(v)); }, KEY);
    await p.reload(); await p.waitForTimeout(300); await p.click("#play"); await p.waitForTimeout(200); await play();
    await p.click("#ovDaily"); await p.waitForTimeout(300);
    assert.equal(await p.textContent("#title"), "Daily Patch");
    await done(p);
  }]);
  jobs.push(["the age screen is asked once and keeps only under-13 or not", async () => {
    const p = await open({ query: "?age" });
    await p.locator("#age").waitFor(); assert.ok(await p.locator("#ageDone").isDisabled());
    await shot(p, "age");
    const y = new Date().getFullYear();
    await p.selectOption("#ageYear", String(y - 10)); await p.click("#ageDone");
    assert.ok(await p.locator("#age").isHidden());
    const saved = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)), KEY);
    assert.equal(saved.ageChild, true); assert.ok(!JSON.stringify(saved).includes(String(y - 10)), "the year is not kept");
    await done(p);
  }]);
  jobs.push(["auto-cross marks a found mole's row, column, bed and neighbors, and Undo takes the X's back", async () => {
    const p = await open({ cleared: 20 });
    await p.click("#play"); await p.waitForTimeout(200);
    const st = () => p.evaluate(() => { const { S } = window.__state(); return { n: S.n, sol: S.sol, beds: S.beds, cells: S.cells.map(r => r.join(",")) }; });
    const x0 = (await st()).sol[0]; await p.locator(".cell").nth(x0).dblclick(); await p.waitForTimeout(150);
    let s1 = await st(); const cells = s1.cells.map(r => r.split(","));
    assert.equal(cells[0][x0], "mole");
    for (let r = 0; r < s1.n; r++) for (let c = 0; c < s1.n; c++) {
      const should = !(r === 0 && c === x0) && (r === 0 || c === x0 || s1.beds[r][c] === s1.beds[0][x0] || (Math.abs(r) <= 1 && Math.abs(c - x0) <= 1));
      assert.equal(cells[r][c] === "flag", should, `square ${r},${c}`);
    }
    assert.match(await p.textContent("#status"), /Auto-cross/);
    assert.equal(await p.evaluate(() => window.__state().S.lives), 3, "auto X's never cost a heart");
    await p.click("#tUndo"); await p.waitForTimeout(100);
    const s2 = (await st()).cells.map(r => r.split(","));
    assert.equal(s2[0][x0], "mole", "the mole stays"); assert.ok(s2.flat().every(v => v !== "flag"), "the X's are gone");
    await done(p);
    const q = await open({ cleared: 20, settings: { autoX: false } });
    await q.click("#play"); await q.waitForTimeout(200);
    const y0 = await q.evaluate(() => window.__state().S.sol[0]); await q.locator(".cell").nth(y0).dblclick(); await q.waitForTimeout(150);
    assert.ok((await q.evaluate(() => window.__state().S.cells.flat())).every(v => v !== "flag"), "off: no X's");
    await done(q);
  }]);
  jobs.push(["asking again for the same hint is free; re-tapping an X never digs; an X on a mole shows the mole", async () => {
    const p = await open({ cleared: 20, settings: { autoX: false } });
    await p.click("#play"); await p.waitForTimeout(200);
    // X-marking hints apply themselves; keep asking until one points at a square to dig, which stays on screen
    await p.evaluate(() => { window.__state().S.freeHints = 99; });
    for (let i = 0; i < 40 && !(await p.evaluate(() => !!window.__state().S.lastHint)); i++) { await p.click("#tHint"); await p.waitForTimeout(60); }
    const first = await p.textContent("#status");
    await p.evaluate(() => { window.__state().S.freeHints = 0; });
    await p.click("#tHint"); await p.waitForTimeout(200);
    assert.ok(await p.locator("#ad").isHidden(), "no ad for a hint already on screen");
    assert.match(await p.textContent("#status"), /^Same hint as before/); assert.ok(first.endsWith((await p.textContent("#status")).replace("Same hint as before: ", "")));
    const st = () => p.evaluate(() => { const { S } = window.__state(); return { n: S.n, sol: S.sol, lives: S.lives, cells: S.cells.map(r => [...r]) }; });
    await p.click("#tRestart"); await p.waitForTimeout(150); if (await p.evaluate(() => window.__state().S.cells.flat().some(v => v))) { await p.click("#tRestart"); await p.waitForTimeout(150); }
    let s = await st(); const n = s.n, y = n - 1, x = (s.sol[y] + 2) % n, cell = p.locator(".cell").nth(y * n + x);
    await cell.click(); await p.waitForTimeout(500);
    assert.equal((await st()).cells[y][x], "flag");
    await cell.click(); await p.waitForTimeout(120); await cell.click(); await p.waitForTimeout(500);
    s = await st(); assert.equal(s.lives, 3, "changing your mind about an X costs nothing"); assert.equal(s.cells[y][x], "flag");
    await cell.dblclick(); await p.waitForTimeout(500);
    assert.equal((await st()).lives, 3, "a double-tap on an X doesn't dig it");
    for (let i = 0; i < 3; i++) { await cell.click(); await p.waitForTimeout(100); } await p.waitForTimeout(500);
    assert.equal((await st()).lives, 3, "three quick taps on an X don't dig it");
    const my = n - 2; await p.locator(".cell").nth(my * n + s.sol[my]).click(); await p.waitForTimeout(500);
    s = await st(); assert.equal(s.lives, 2); assert.equal(s.cells[my][s.sol[my]], "mole", "the mole is shown");
    await done(p);
  }]);
  // Every language: walk home, levels, Settings, a game with a hint and a win card, and look for English left behind
  // (a missing line in tools/i18n/<lang>.txt or a string that skips t()).
  for (const lang of ["es", "pt", "fr", "de", "it", "ja", "ko", "zh"]) jobs.push([`the game is fully in ${lang}`, async () => {
    const p = await open({ size: "se", cleared: 40, settings: { lang, look: "garden" } });
    const english = () => p.evaluate(() => {
      const ok = /^(Mole Patch.*|App Store|Apple ID|iPhone|X|Look|Level \d+.*|Timer|Vibration|Sound|Restore|Home|Levels|Top .*|top .*|Garden|Ad|Undo|Clear|Hint|Sniff|out|Left|Time|Use|Year|Continue|English|Español|Português|Français|Deutsch|Italiano)$/;
      const out = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest("script, style, [hidden], option") ? 2 : 1 });
      const en = /\b(the|and|your|you|with|this|that|every|from|moles?|tap|cleared|found|days|new|free|hearts?|garden|hint|squares?|choose|play|invite|friend|settings)\b/i;
      for (let n; (n = w.nextNode());) { const k = n.nodeValue.trim(); if (en.test(k.replace(/Mole Patch/g, ""))) out.push(k); }
      return out.filter(k => !ok.test(k));
    });
    const leaks = new Set();
    const add = async () => (await english()).forEach(k => leaks.add(k));
    assert.equal(await p.evaluate(() => document.documentElement.lang), lang === "zh" ? "zh-Hans" : lang);
    await add();
    await p.click("#openLevels"); await p.waitForTimeout(150); await add();
    await p.click("#gearLevels"); await p.waitForTimeout(150); await p.evaluate(() => document.querySelector(".howto").open = true); await add();
    await p.click("#setClose"); await p.click(".tile.next"); await p.waitForTimeout(200);
    await p.click("#tHint"); await p.waitForTimeout(200); await add();
    assert.ok((await p.textContent("#status")).length > 10, "a translated hint");
    await p.evaluate(() => { const { S } = window.__state(); for (let y = 0; y < S.n; y++) if (S.cells[y][S.sol[y]] !== "mole") { S.cells[y][S.sol[y]] = ""; } });
    const sol = await p.evaluate(() => window.__state().S.sol);
    for (let y = 0; y < sol.length; y++) { await p.locator(".cell").nth(y * sol.length + sol[y]).dblclick(); await p.waitForTimeout(60); }
    await p.waitForTimeout(400); assert.ok(await p.locator("#overlay").isVisible(), "win card"); await add();
    assert.deepEqual([...leaks], [], `English left on screen: ${[...leaks].join(" / ")}`);
    assert.deepEqual(p.errs, []);
    await done(p);
  }]);
  jobs.push(["Remove Ads makes extra hints free and hides the AD badges", async () => {
    const p = await open({ cleared: 20, extra: { noAds: true } });
    await p.click("#play"); await p.waitForTimeout(200);
    assert.equal(await p.textContent("#sniffCount"), "");
    await p.evaluate(() => { window.__state().S.freeHints = 0; }); await p.click("#tHint"); await p.waitForTimeout(200);
    assert.ok(await p.locator("#ad").isHidden(), "no stand-in ad"); assert.doesNotMatch(await p.textContent("#status"), /No hint this time/);
    await done(p);
  }]);
  for (const size of Object.keys(SIZES)) for (const look of ["classic", "garden"]) for (const dark of [false, true])
    jobs.push([`layout ${size} ${look} ${dark ? "dark" : "light"}`, async () => {
      const p = await open({ size, dark, cleared: 139, settings: { look, timer: size === "se" }, scale: size === "phone" ? 2 : 1 }), id = `${size}-${look}-${dark ? "dark" : "light"}`;
      const fits = async sel => p.evaluate(sel => { const r = document.querySelector(sel).getBoundingClientRect(); return r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1 && r.left >= -1; }, sel);
      await shot(p, id + "-home"); assert.ok(await fits("#invite"), "home fits");
      await p.click("#openLevels"); await shot(p, id + "-levels"); await p.click(".tile.next"); await p.waitForTimeout(200);
      await p.click("#tHint"); await shot(p, id + "-game");
      for (const s of [".tray", ".board-wrap", ".hud"]) assert.ok(await fits(s), `${s} fits on ${size}`);
      const cell = await p.evaluate(() => document.querySelector(".cell").getBoundingClientRect().width);
      if (!dark && look === "classic") console.log(`  ${size}: 10×10 squares are ${cell.toFixed(0)} pt`);
      await p.click("#gearGame"); await shot(p, id + "-settings"); await done(p);
    }]);
  let failed = 0; // four pages at a time
  if (process.env.ONLY) jobs.splice(0, jobs.length, ...jobs.filter(j => j[0].includes(process.env.ONLY))); // ONLY=text runs the matching jobs
  await Promise.all([0, 1, 2, 3].map(async () => { for (let j; (j = jobs.shift());) try { await j[1](); console.log("ok   " + j[0]); } catch (e) { failed++; console.log(`FAIL ${j[0]}: ${e.message.split("\n")[0]}`); } }));
  await b.close(); process.exit(failed ? 1 : 0);
})();
