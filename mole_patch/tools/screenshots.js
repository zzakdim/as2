// App Store screenshots, rendered from the built game (www/) at Apple's exact sizes.
// Run: npm run build && node tools/screenshots.js   (fastlane's `listing` lane does both)
// Output: fastlane/screenshots/en-US/*.png, opaque RGB (needs Python Pillow).
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const root = path.join(__dirname, ".."), out = path.join(root, "fastlane", "screenshots", "en-US");
const DEVICES = [
  { name: "iphone69", width: 440, height: 956, scale: 3 },  // 1320 × 2868, 6.9" iPhone
  { name: "ipad13", width: 1032, height: 1376, scale: 2 },  // 2064 × 2752, 13" iPad
];
// Looks like the iOS app: native layer present (keyboard tip hidden), ads granted instantly.
const fakeNative = () => {
  const ok = v => () => Promise.resolve(v);
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Haptics: { impact: ok(), notification: ok() },
    Preferences: { get: ok({ value: null }), set: ok() },
    AdMob: { initialize: ok(), requestConsentInfo: ok({ status: "NOT_REQUIRED" }), showConsentForm: ok(),
      trackingAuthorizationStatus: ok({ status: "authorized" }), requestTrackingAuthorization: ok(),
      prepareRewardVideoAd: ok({}), showRewardVideoAd: ok({ amount: 1 }) },
  } };
  // a player partway through the game
  const best = {}; for (let l = 0; l <= 37; l++) best[l] = l % 5 === 3 ? 2 : 3;
  localStorage.setItem("molepatch.progress.v1", JSON.stringify({ best }));
  // lets the script set a realistic solve time for the win screen
  window.claude = { hot: { snapshot(fn) { window.__state = fn; } } };
};

(async () => {
  if (!fs.existsSync(path.join(root, "www", "index.html"))) throw new Error("Run `npm run build` first");
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const d of DEVICES) {
    const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.scale, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript(fakeNative);
    const p = await ctx.newPage();
    const errors = []; p.on("pageerror", e => errors.push(e.message));
    await p.goto("file://" + path.join(root, "www", "index.html"));
    await p.evaluate(() => document.fonts.ready);
    const shot = async name => {
      await p.waitForTimeout(250);
      const file = path.join(out, `${name}_${d.name}.png`);
      await p.screenshot({ path: file });
      execFileSync("python3", ["-c", `from PIL import Image; Image.open(${JSON.stringify(file)}).convert("RGB").save(${JSON.stringify(file)})`]);
    };
    const hint = async () => { await p.locator("#tHint").click(); await p.waitForTimeout(80); return p.locator("#status").textContent(); };
    const solveSteps = async count => { // follow the game's own hints, digging when told to
      for (let i = 0; i < count; i++) {
        const text = await hint();
        if (/Double-tap/.test(text)) await p.locator(".cell.hint").first().dblclick();
      }
    };

    await shot("1_home");

    // a 9×9 puzzle in progress, then a hint explaining a squeeze
    await p.locator("#openLevels").click(); await p.locator('.tile[data-level="38"]').click();
    await solveSteps(9);
    await p.locator("#status").evaluate(el => { el.textContent = ""; });
    await shot("2_puzzle");
    for (let i = 0; i < 30; i++) { const t = await hint(); if (/fit only in|only touch/.test(t)) break; if (/Double-tap/.test(t)) await p.locator(".cell.hint").first().dblclick(); }
    await shot("3_hint");

    // level select, scrolled to where this player is
    await p.locator("#toLevels").click();
    await shot("4_levels");

    // a cleared garden
    await p.locator('.tile[data-level="12"]').click();
    await p.evaluate(() => { window.__state().S.elapsed = 134; });
    await solveSteps(60).catch(() => {});
    await p.locator("#overlay").waitFor({ state: "visible", timeout: 5000 });
    await shot("5_win");

    if (errors.length) throw new Error(errors.join("\n"));
    await ctx.close();
  }
  await browser.close();
  console.log("screenshots:", fs.readdirSync(out).join(", "));
})();
