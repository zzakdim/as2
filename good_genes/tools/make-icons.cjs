// Draws the app icon (1024) and splash (2732) from the game's own pup renderer.
// Usage: node tools/make-icons.cjs  (needs Playwright's Chromium)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const www = path.join(__dirname, '..', 'www');
const out = path.join(__dirname, '..', 'ios', 'App', 'App', 'Assets.xcassets');
const look = { fur: '#7b4a2d', light: '#bd8660', ears: 'drop', muzzle: 'long', tail: 'plume', fluff: 0.75, size: 1, marks: ['chest'],
  eyes: 'husky', eye: '#4fb4f5', mouth: 'pant', tilt: -4, stars: true, aura: false };
const page = (size, bg, scale) => `<!doctype html><html><head><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden}
body{background:${bg};display:grid;place-items:center}svg.pup{width:${scale}px;height:${scale}px}</style></head><body>
<script>${fs.readFileSync(path.join(www, 'js', 'pups.js'), 'utf8')}</script><script>
document.body.innerHTML = PB.Pups.renderPup({ id: 'icon', name: '', breed: 'pup', rarity: 'legendary', look: ${JSON.stringify(look)} }).replace('<svg', '<svg class="pup"');
</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.setContent(page(1024, 'radial-gradient(circle at 50% 38%, #4a3f9e 0%, #262058 55%, #16133a 100%)', 860));
  await p.screenshot({ path: path.join(out, 'AppIcon.appiconset', 'AppIcon-512@2x.png') });
  await p.setViewportSize({ width: 2732, height: 2732 });
  await p.setContent(page(2732, '#16133a', 700));
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await p.screenshot({ path: path.join(out, 'Splash.imageset', f) });
  await b.close();
})();
