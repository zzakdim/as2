// Renders the app icon (1024) from tools/icon.svg and draws the splash (2732) with the game's own mogglet renderer.
// The icon is an original character. Keep it that way: never a likeness of a real person.
// Usage: node tools/make-icons.cjs  (needs Playwright's Chromium)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const www = path.join(__dirname, '..', 'www');
const out = path.join(__dirname, '..', 'ios', 'App', 'App', 'Assets.xcassets');
// A smug Chad with a halo: max jaw, wide clavs, hunter eyes, golden tone.
const look = { sex: 'm', jaw: 8, clav: 6, height: 5, hair: 1, curtains: true, mullet: false, eyes: 4, ipd: 3, skin: 4, weight: 1,
  gonial: 1, hairline: 4, midface: 4, lips: 1, frame: 4, color: 't2', aura: true };
const js = ['genes.js', 'draw.js'].map((f) => fs.readFileSync(path.join(www, 'js', f), 'utf8')).join('\n');
const page = (size, bg, w, top) => `<!doctype html><html><head><style>html,body{margin:0;width:${size}px;height:${size}px;overflow:hidden}
body{background:${bg};position:relative}svg.mog{position:absolute;left:50%;top:${top}px;width:${w}px;transform:translateX(-50%)}</style></head><body>
<script>${js}</script><script>document.body.innerHTML = MG.Draw.mogglet(${JSON.stringify(look)}, { mood: 'win' });</script></body></html>`;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  await p.setContent(`<!doctype html><body style="margin:0">${fs.readFileSync(path.join(__dirname, 'icon.svg'), 'utf8')}`);
  await p.screenshot({ path: path.join(out, 'AppIcon.appiconset', 'AppIcon-512@2x.png') });
  await p.setViewportSize({ width: 2732, height: 2732 });
  await p.setContent(page(2732, '#1b1640', 900, 760));
  for (const f of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) await p.screenshot({ path: path.join(out, 'Splash.imageset', f) });
  await b.close();
})();
