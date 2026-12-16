// Renders the App Store icon (1024x1024, no transparency) from the game's own pup art, and copies it
// into the iPhone project's AppIcon.
//   PW=$(npm root -g)/playwright node store/make-icon.cjs            (winter: Flurry in the snow, from 1.8)
//   ICON=mochi PW=$(npm root -g)/playwright node store/make-icon.cjs (the original Mochi icon)
const path = require('path');
const { chromium } = require(process.env.PW || 'playwright');
const Pups = require('../www/js/pups.js');

const WINTER = (process.env.ICON || 'flurry') === 'flurry';
// The icon shows the pup without its glow ring (plain), so the face reads at small sizes.
const pup = Pups.renderPup(Pups.BY_ID[WINTER ? 'flurry' : 'mochi'], { style: 'bean', plain: WINTER });
const flakes = WINTER ? [[90, 330, 26], [930, 380, 20], [200, 60, 18], [800, 250, 30], [60, 600, 16], [960, 600, 24], [520, 40, 16], [330, 210, 14], [700, 120, 14]]
  .map(([x, y, r]) => `<i style="left:${x - r}px;top:${y - r}px;width:${r * 2}px;height:${r * 2}px"></i>`).join('') : '';
const block = (x, y, c, r) => `<div class="b" style="left:${x}px;top:${y}px;background:${c};transform:rotate(${r}deg)"></div>`;
const html = `<!doctype html><html><head><style>
  html,body{margin:0;width:1024px;height:1024px;overflow:hidden}
  .bg{position:absolute;inset:0;background:${WINTER ? 'radial-gradient(90% 80% at 50% 30%,#4d6fd0 0%,#2d3a8f 55%,#1c1f55 100%)' : 'radial-gradient(90% 80% at 50% 30%,#4a3fa8 0%,#2c2763 55%,#1f1b45 100%)'}}
  .glow{position:absolute;left:162px;top:150px;width:700px;height:700px;border-radius:50%;background:radial-gradient(circle,${WINTER ? 'rgba(191,230,255,.5)' : 'rgba(255,143,171,.45)'},transparent 65%)}
  i{position:absolute;border-radius:50%;background:radial-gradient(circle,#fff 45%,#fff0 72%)}
  .drift{position:absolute;left:-80px;right:-80px;bottom:-120px;height:300px;border-radius:50%;background:#eef6ff}
  .b{position:absolute;width:150px;height:150px;border-radius:30px;box-shadow:inset 0 -16px 0 rgba(0,0,0,.2),inset 0 12px 0 rgba(255,255,255,.35)}
  .pup{position:absolute;left:142px;top:110px;width:740px;height:740px;filter:drop-shadow(0 22px 0 rgba(0,0,0,.25))}
  .pup svg{width:100%;height:100%}
</style></head><body><div class="bg"></div><div class="glow"></div>
${flakes}${WINTER ? '<div class="drift"></div>' : ''}${block(-30, 760, '#5fd98a', -8)}${block(118, 812, '#4fc0f5', 4)}${block(756, 800, '#ffd84d', -6)}${block(900, 740, '#ff6f6f', 9)}
${block(-40, 90, '#9a86ff', 12)}${block(884, 70, '#ff86cf', -10)}
<div class="pup">${pup}</div></body></html>`;

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
  await page.setContent(html);
  const out = path.join(__dirname, 'icon-1024.png');
  await page.screenshot({ path: out, omitBackground: false });
  await browser.close();
  require('fs').copyFileSync(out, path.join(__dirname, '../ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png'));
  console.log('wrote', out, 'and the iPhone AppIcon');
})();
