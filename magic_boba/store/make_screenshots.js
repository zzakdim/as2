// Generates App Store screenshots (6.9" iPhone, 1320×2868) from the real game, with captions.
// Run: node magic_boba/store/make_screenshots.js
const path = require('path');
const fs = require('fs');
const { chromium } = require('playwright');

const GAME = 'file://' + path.join(__dirname, '..', 'proto', 'play.html');
const OUT = path.join(__dirname, 'screenshots');
const VIEW = { width: 440, height: 956 }, DPR = 3; // 1320 × 2868
const SHOTS = [
  { name: '1-title', caption: 'Bubble tea<br>sorting puzzle' },
  { name: '2-pour', caption: 'Pour and sort<br>every flavor' },
  { name: '3-customers', caption: 'Serve cute<br>café regulars' },
  { name: '4-win', caption: '200 cozy levels,<br>no timers' },
  { name: '5-themes', caption: 'Decorate your<br>own café' },
  { name: '6-recipes', caption: 'Collect every<br>recipe' },
];

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: VIEW, deviceScaleFactor: DPR, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(GAME);
  await page.evaluate(() => localStorage.setItem('boba.save.v1', JSON.stringify({ v: 1, tipDay: '2999-01-01', coins: 340, current: 6, wins: 6,
    stars: { '1': 3, '2': 3, '3': 2, '4': 3, '5': 3, '6': 2 }, skin: 'twilight', straw: 'classic',
    owned: { skins: ['twilight', 'cafe'], straws: ['classic', 'rainbow'] }, settings: { haptics: true }, tutorials: { basics: 1, counter: 1, pearls: 1, soda: 1, jars: 1, vial: 1, layered: 1, tall: 1, locked: 1, cracked: 1, fog: 1 } })));
  await page.reload(); await page.waitForTimeout(1500);
  const raw = {};
  const snap = async (name) => { raw[name] = await page.screenshot(); };
  const go = async (id) => { await page.evaluate((id) => { closeScreens(); load(LEVELS.findIndex((l) => l.id === id)); }, id); await page.waitForTimeout(1600); };
  const move = async (m) => { await page.locator('#board .cup').nth(m[0]).click(); await page.locator('#board .cup').nth(m[1]).click(); };

  await snap('1-title');
  // mid-pour on a pearl level
  // pick levels by content, so the campaign can be reordered freely
  const pick = (fn) => page.evaluate((src) => LEVELS.find(new Function('l', 'return ' + src)).id, fn);
  await go(await pick("l.mode !== 'orders' && !l.tutorial && l.cups.join('').includes('P') && l.cups.length <= 8"));
  let sol = await page.evaluate(() => LEVELS[idx].solution);
  await move(sol[0]); await page.waitForFunction(() => !busy); await page.waitForTimeout(300);
  await move(sol[1]); await page.waitForTimeout(330); await snap('2-pour');
  await page.waitForFunction(() => !busy);
  // a customer level, caught as a jar flies to its customer
  await go(await pick("l.mode === 'orders' && !l.tutorial && l.orders.length >= 4"));
  sol = await page.evaluate(() => LEVELS[idx].solution);
  for (const m of sol) {
    const serving = await page.evaluate((m) => Boba.serveStep(Boba.pour(state, m)).taken.length > 0, m);
    await move(m);
    if (serving) { await page.waitForTimeout(1000); await snap('3-customers'); break; }
    await page.waitForFunction(() => !busy); await page.waitForTimeout(80);
  }
  await page.waitForFunction(() => !busy);
  // a win
  await go('6');
  sol = await page.evaluate(() => LEVELS[idx].solution);
  for (const m of sol) { await move(m); await page.waitForFunction(() => !busy || document.querySelector('#win.show')); await page.waitForTimeout(60); }
  await page.waitForTimeout(2600); await snap('4-win');
  await page.waitForFunction(() => !busy);
  // shop
  await page.evaluate(() => { $('win').classList.remove('show'); screenStack = ['titleScreen']; showScreen('shopScreen'); });
  await page.waitForTimeout(700); await snap('5-themes');
  // the recipe book, part way through
  await page.evaluate(() => {
    const sv = Save.get();
    sv.recipes = { 'classic:T': 6, 'pearl:T': 3, 'fizz:T': 1, 'layer:T': 2, 'classic:M': 5, 'fizz:M': 2, 'classic:G': 8, 'pearl:G': 1, 'layer:G': 1, 'classic:S': 4, 'pearl:S': 2 };
    sv.recipesSeen = 9; Save.write();
    screenStack = ['titleScreen']; showScreen('guestScreen'); setBookTab('recipes');
    sv.recipesSeen = 9; // keep the two newest glowing for the picture
    renderRecipes();
  });
  await page.waitForTimeout(700); await snap('6-recipes');

  // frame each with a caption
  const fontCSS = fs.readFileSync(path.join(__dirname, '..', 'ios', 'MagicBoba', 'Web', 'fonts', 'fonts.css'), 'utf8')
    .replace(/url\(fonts\//g, 'url(file://' + path.join(__dirname, '..', 'ios', 'MagicBoba', 'Web', 'fonts') + '/');
  for (const s of SHOTS) {
    const img = 'data:image/png;base64,' + raw[s.name].toString('base64');
    await page.setContent(`<style>${fontCSS}
      html,body{margin:0;width:440px;height:956px;overflow:hidden}
      body{background:radial-gradient(70% 40% at 30% 0%,#6a3a63,transparent 70%),linear-gradient(180deg,#3b263c,#1f1422);font-family:'Baloo 2',sans-serif;color:#fff;
        display:flex;flex-direction:column;align-items:center}
      h1{margin:44px 0 0;font-size:40px;line-height:1.02;text-align:center;font-weight:800;letter-spacing:.2px;
        background:linear-gradient(180deg,#fff,#ffc2d6);-webkit-background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 rgba(120,40,80,.6))}
      .phone{margin-top:26px;width:340px;height:739px;border-radius:44px;overflow:hidden;box-shadow:0 0 0 9px #120b14,0 0 0 11px #ff9fc055,0 30px 60px rgba(0,0,0,.55)}
      .phone img{width:100%;height:100%;display:block}
    </style><h1>${s.caption}</h1><div class="phone"><img src="${img}"></div>`);
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, s.name + '.jpg'), type: 'jpeg', quality: 90 });
  }
  await browser.close();
  console.log('wrote', SHOTS.length, 'screenshots to', OUT);
})();
