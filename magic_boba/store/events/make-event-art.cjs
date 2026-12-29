// Renders the App Store In-App Event images for a seasonal café event from the real game page.
// Run: NODE_PATH=$(npm root -g) node magic_boba/store/events/make-event-art.cjs hearts 2027-02-10 valentine-2027
// (event id, a date inside the event, output folder under store/events/)
const path = require('path');
const fs = require('fs');
const { chromium, devices } = require('playwright');

const [ev = 'hearts', today = '2027-02-10', out = 'valentine-2027'] = process.argv.slice(2);
const PAGE = 'file://' + path.join(__dirname, '../../proto/play.html');
const DIR = path.join(__dirname, out);
const THEME = {
  hearts: { bg: 'radial-gradient(circle at 30% 20%, #6a2a55, #2a1433 70%)', dot: 'rgba(255,150,190,.55)', title: 'Sweetheart Café', line: '12 sweet brews · a bear and falling petals to win' },
  winter: { bg: 'radial-gradient(circle at 30% 20%, #3b2a66, #1a1433 70%)', dot: 'rgba(255,255,255,.6)', title: 'Winter Café', line: '12 cozy winter brews' },
}[ev];

(async () => {
  fs.mkdirSync(DIR, { recursive: true });
  const browser = await chromium.launch();
  const ten = Object.fromEntries(Array.from({ length: 40 }, (_, n) => [String(n + 1), 3]));
  const tips = Object.fromEntries(['basics', 'counter', 'pearls', 'soda', 'jars', 'tall', 'locked', 'cracked', 'fog', 'layered', 'vial'].map((k) => [k, true]));
  const save = { v: 1, coins: 860, current: 40, wins: 40, stars: ten, tutorials: tips, skin: 'twilight', straw: 'classic',
    owned: { skins: ['twilight'], straws: ['classic'], decor: ['teapot', 'candle'] }, placed: ['teapot', 'candle'], settings: { haptics: true },
    regulars: { Frog: 12, Fox: 9 }, winter: { [ev === 'winter' ? '2026' : `${ev}-${today.slice(0, 4)}`]: [1, 2, 3, 4, 5, 6, 7] } };
  async function shot(fn, file) {
    const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 3 });
    await ctx.addInitScript(({ today }) => { window.__BOBA_TODAY__ = today; }, { today });
    const p = await ctx.newPage();
    await p.goto(PAGE);
    await p.evaluate((s) => localStorage.setItem('boba.save.v1', JSON.stringify(s)), save);
    await p.reload();
    await p.waitForTimeout(1200);
    await fn(p);
    await p.screenshot({ path: file });
    await ctx.close();
  }
  const a = path.join('/tmp', 'ev-title.png'), b = path.join('/tmp', 'ev-brew.png');
  await shot(async (p) => { await p.evaluate(() => { closeScreens(); showScreen('titleScreen'); }); await p.waitForTimeout(800); }, a);
  await shot(async (p) => { await p.click('#winterBtn'); await p.waitForTimeout(1200); await p.evaluate(() => hideCoach()); await p.waitForTimeout(400); }, b);
  const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  const html = (w, h, vertical) => `<body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;background:${THEME.bg};font-family:-apple-system,'Segoe UI',sans-serif">
    <div style="position:absolute;inset:0;background:radial-gradient(circle at 20% 30%, ${THEME.dot} 0 2px, transparent 3px) 0 0/97px 113px, radial-gradient(circle at 70% 60%, ${THEME.dot} 0 1.5px, transparent 2.5px) 0 0/83px 131px"></div>
    ${vertical ? `<div style="position:absolute;top:120px;width:100%;text-align:center;color:#fff;font-weight:800;font-size:96px;text-shadow:0 6px 24px rgba(0,0,0,.4)">${THEME.title}</div>
      <div style="position:absolute;top:250px;width:100%;text-align:center;color:#ffd6e6;font-size:42px">${THEME.line}</div>` : ''}
    <img src="${img(a)}" style="position:absolute;width:${vertical ? 620 : 520}px;border-radius:60px;box-shadow:0 30px 80px rgba(0,0,0,.5);left:${vertical ? 60 : 490}px;top:${vertical ? 520 : 60}px;transform:rotate(-6deg)">
    <img src="${img(b)}" style="position:absolute;width:${vertical ? 620 : 520}px;border-radius:60px;box-shadow:0 30px 80px rgba(0,0,0,.5);left:${vertical ? 420 : 930}px;top:${vertical ? 760 : 100}px;transform:rotate(4deg)">
  </body>`;
  for (const [w, h, name, vertical] of [[1920, 1080, 'event-card-1920x1080.png', false], [1080, 1920, 'event-details-1080x1920.png', true]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    await p.setContent(html(w, h, vertical));
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(DIR, name) });
    await ctx.close();
  }
  await browser.close();
  console.log('wrote', DIR);
})().catch((e) => { console.error(e); process.exit(1); });
