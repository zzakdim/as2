// Renders the 9 Game Center achievement images (1024x1024 PNG) into this folder.
//   node magic_boba/store/gamecenter/make_images.js      (needs Playwright, like store/make_screenshots.js)
// Same look as the app icon: twilight sky, pink glow, sakura stars. Game Center shows them in a circle,
// so everything important sits inside the middle 80%.
const path = require('path');
const { chromium } = require('playwright');

const STAR = '\u2605\uFE0E'; // text-style star, not the emoji
const BADGES = [ // [id, big glyph, label, gold?]
  ['boba.first_win', '1st', 'First Pour'],
  ['boba.level_40', '40', 'Levels'],
  ['boba.level_80', '80', 'Levels'],
  ['boba.level_120', '120', 'Levels'],
  ['boba.level_160', '160', 'Levels'],
  ['boba.perfect_10', STAR, 'Perfect 10', true],
  ['boba.regular', '25', 'Regular'],
  ['boba.golden_tip', '\u2726', 'Golden Tip', true],
  ['boba.all_stars', STAR.repeat(3), 'All Stars', true],
];
const FONT = path.join(__dirname, '../../ios/MagicBoba/Web/fonts/Baloo2-224589.woff2');

const html = (big, label, gold) => `<!doctype html><html><head><style>
@font-face { font-family: Baloo; src: url('file://${FONT}'); font-weight: 400 800; }
html,body { margin:0; width:1024px; height:1024px; overflow:hidden; }
body { background: radial-gradient(circle at 50% 38%, #5a3558 0, #36223a 55%, #1c1220 100%);
  font-family: Baloo, sans-serif; display:flex; align-items:center; justify-content:center; position:relative; }
.glow { position:absolute; inset:0; background: radial-gradient(circle at 50% 55%, rgba(255,143,179,.45), rgba(255,143,179,0) 45%); }
.ring { position:absolute; width:760px; height:760px; border-radius:50%; border:22px solid #ff94b6;
  box-shadow: 0 0 60px rgba(255,148,182,.55), inset 0 0 60px rgba(255,148,182,.35); background: rgba(31,20,34,.55); }
.star { position:absolute; color:#ffe08a; font-size:56px; }
.big { position:relative; font-size:${big.length > 4 ? 210 : big.length > 2 ? 300 : 360}px; font-weight:800; line-height:1;
  color:${gold ? '#ffd84d' : '#fff3f8'}; text-shadow: 0 10px 0 ${gold ? '#c28a1e' : '#b8577d'}, 0 0 40px rgba(255,143,179,.6); margin-top:-60px; }
.label { position:absolute; bottom:250px; font-size:88px; font-weight:800; color:#ffd0e0; letter-spacing:1px; }
</style></head><body><div class="glow"></div><div class="ring"></div>
<div class="star" style="left:170px;top:150px">✦</div><div class="star" style="right:160px;top:200px;font-size:40px">✦</div>
<div class="big" style="font-family:${gold ? '\'Apple Symbols\', \'Helvetica Neue\', sans-serif' : 'Baloo, sans-serif'}">${big}</div><div class="label">${label}</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  for (const [id, big, label, gold] of BADGES) {
    await page.setContent(html(big, label, gold));
    await page.evaluate(() => document.fonts.ready);
    const file = path.join(__dirname, `${id.replace('boba.', '')}.png`);
    await page.screenshot({ path: file, omitBackground: false });
    console.log('wrote', path.basename(file));
  }
  await browser.close();
})();
