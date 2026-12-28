// App Store screenshots, rendered from the built game (www/) at Apple's exact sizes.
// Run: npm run build && node tools/screenshots.js   (fastlane's `listing` lane does both)
// Output: fastlane/screenshots/en-US/*.png, opaque RGB (needs Python Pillow).
// Each screen is framed under a caption: theme first, then the rules, hints and level count.
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");

const root = path.join(__dirname, ".."), out = path.join(root, "fastlane", "screenshots", "en-US");
const DEVICES = [
  { name: "iphone69", width: 440, height: 956, scale: 3 },  // 1320 × 2868, 6.9" iPhone
  { name: "ipad13", width: 1032, height: 1376, scale: 2 },  // 2064 × 2752, 13" iPad
];
const CAPTIONS = { // file names set the App Store order; the first three show in search results
  "1_puzzle": "Find the moles<br>hiding in the garden",
  "2_hint": "Hints that explain<br>the logic",
  "3_levels": "150 gardens,<br>no guessing",
  "4_win": "Calm puzzles,<br>playable offline",
  "5_home": "Rules that fit<br>on one line",
};
// Looks like the iOS app: native layer present (keyboard tip hidden), ads granted instantly.
const fakeNative = () => {
  const ok = v => () => Promise.resolve(v);
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Haptics: { impact: ok(), notification: ok() },
    Preferences: { get: ok({ value: null }), set: ok() },
    AdMob: { initialize: ok(), requestConsentInfo: ok({ status: "NOT_REQUIRED" }), showConsentForm: ok(),
      prepareRewardVideoAd: ok({}), showRewardVideoAd: ok({ amount: 1 }) },
  } };
  // a player partway through the game
  const best = {}; for (let l = 1; l <= 37; l++) best[l] = l % 5 === 3 ? 2 : 3;
  localStorage.setItem("molepatch.progress.v1", JSON.stringify({ best }));
  // lets the script set a realistic solve time for the win screen
  window.claude = { hot: { snapshot(fn) { window.__state = fn; } } };
};

// Puts each raw screen in a phone/tablet frame under its caption, at the device's own size.
const frame = async (p, d, raw) => {
  const fonts = "file://" + path.join(root, "www") + "/";
  const u = d.width / 440, tablet = d.width > 600; // scale from the iPhone layout
  const phoneW = Math.round(d.width * (tablet ? 0.66 : 0.77)), phoneH = Math.round(phoneW * d.height / d.width);
  for (const [name, png] of Object.entries(raw)) {
    await p.setContent(`<base href="${fonts}"><link rel="stylesheet" href="fonts.css"><style>
      html,body{margin:0;width:${d.width}px;height:${d.height}px;overflow:hidden}
      body{background:radial-gradient(90% 45% at 50% 0%,#fbfdf0,transparent 70%),linear-gradient(180deg,#dfeccb,#b9d39a);
        font-family:Fredoka,sans-serif;color:#2f3a22;display:flex;flex-direction:column;align-items:center}
      h1{margin:${Math.round(44 * u)}px 0 0;font-size:${Math.round(40 * u)}px;line-height:1.05;text-align:center;font-weight:600}
      .dev{margin-top:${Math.round(24 * u)}px;width:${phoneW}px;height:${phoneH}px;border-radius:${Math.round(44 * u)}px;overflow:hidden;
        box-shadow:0 0 0 ${Math.round(9 * u)}px #2f3a22,0 ${Math.round(30 * u)}px ${Math.round(60 * u)}px rgba(47,58,34,.35)}
      .dev img{width:100%;height:100%;display:block}
    </style><h1>${CAPTIONS[name]}</h1><div class="dev"><img src="data:image/png;base64,${png.toString("base64")}"></div>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    const file = path.join(out, `${name}_${d.name}.png`);
    await p.screenshot({ path: file });
    execFileSync("python3", ["-c", `from PIL import Image; Image.open(${JSON.stringify(file)}).convert("RGB").save(${JSON.stringify(file)})`]);
  }
};

(async () => {
  if (!fs.existsSync(path.join(root, "www", "index.html"))) throw new Error("Run `npm run build` first");
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  for (const d of DEVICES) {
    const ctx = await browser.newContext({ viewport: { width: d.width, height: d.height }, deviceScaleFactor: d.scale, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript(fakeNative);
    // the page pretends to be the iOS app, so keep it off the network: its stats and ranking scores would count as real
    await ctx.route(/^https?:/, r => r.abort());
    const p = await ctx.newPage();
    const errors = []; p.on("pageerror", e => errors.push(e.message));
    await p.goto("file://" + path.join(root, "www", "index.html"));
    await p.evaluate(() => document.fonts.ready);
    await p.addStyleTag({ content: ".badge.ad { display: none !important; }" }); // no "AD" badges on the store page
    const raw = {};
    const shot = async name => { await p.waitForTimeout(250); raw[name] = await p.screenshot(); };
    const hint = async () => { await p.locator("#tHint").click(); await p.waitForTimeout(80); return p.locator("#status").textContent(); };
    const solveSteps = async count => { // follow the game's own hints, digging when told to
      for (let i = 0; i < count; i++) {
        const text = await hint();
        if (/Double-tap/.test(text)) await p.locator(".cell.hint").first().dblclick();
      }
    };

    await shot("5_home");

    // a 9×9 puzzle in progress, then a hint explaining a squeeze
    await p.locator("#openLevels").click(); await p.locator('.tile[data-level="38"]').click();
    await solveSteps(9);
    await p.locator("#status").evaluate(el => { el.textContent = ""; });
    await shot("1_puzzle");
    for (let i = 0; i < 30; i++) { const t = await hint(); if (/fit only in|only touch/.test(t)) break; if (/Double-tap/.test(t)) await p.locator(".cell.hint").first().dblclick(); }
    await shot("2_hint");

    // level select, scrolled to where this player is
    await p.locator("#toLevels").click();
    await shot("3_levels");

    // a cleared garden
    await p.locator('.tile[data-level="12"]').click();
    await p.evaluate(() => { window.__state().S.elapsed = 134; });
    await solveSteps(60).catch(() => {});
    await p.locator("#overlay").waitFor({ state: "visible", timeout: 5000 });
    await shot("4_win");

    if (errors.length) throw new Error(errors.join("\n"));
    await frame(p, d, raw);
    await ctx.close();
  }
  await browser.close();
  console.log("screenshots:", fs.readdirSync(out).join(", "));
})();
