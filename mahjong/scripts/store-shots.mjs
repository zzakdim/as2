// App Store screenshots (iPhone 6.9", landscape 2868x1320) taken from the real game, with a caption on top.
// Run: node scripts/store-shots.mjs   → store/screenshots/en-US/*.png  (raw game frames in store/screenshots/raw/)
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'store', 'screenshots', 'en-US');
const rawDir = path.join(root, 'store', 'screenshots', 'raw');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(rawDir, { recursive: true });
const page = 'file://' + path.join(root, 'proto', 'play.html') + '?offline&fast';

const SHOTS = [
  { id: '1-learn', cap: 'Learn real mahjong', sub: 'from your very first hand' },
  { id: '2-coach', cap: 'A coach at your side', sub: 'the glowing tile is a good throw' },
  { id: '3-grab', cap: 'Grab the tile you need', sub: 'Pong, Chow and Kong, one table at a time' },
  { id: '4-win', cap: 'Up to real Hong Kong rules', sub: 'flowers, winds and fan scoring' },
  { id: '5-friends', cap: 'Play with friends', sub: 'send a five-letter table code' },
  { id: '6-looks', cap: 'Unlock new table looks', sub: 'as you win' },
];

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 956, height: 440 }, deviceScaleFactor: 3 });
const errs = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(page);
const fresh = async (save) => {
  await p.evaluate((sv) => { localStorage.setItem('mjnight.v1', JSON.stringify(sv)); }, save);
  await p.goto(page);
};
const raw = (id) => p.screenshot({ path: path.join(rawDir, id + '.png') });
const base = { introDone: true, unlocked: 5, wins: { 2: 3, 3: 2, 4: 1 }, played: { 2: 5, 3: 4, 4: 3 }, seen: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, hints: true, corners: true, sound: false, name: 'You', history: {}, targets: {} };

// menu
await fresh({ ...base, unlocked: 3, wins: { 2: 1 } });
await p.evaluate(() => { window.__mj.renderLadder(); window.__mj.show('ladder'); });
await p.waitForTimeout(500); await raw('1-learn');

// drive a table until `want(view)` is true; plays sensibly otherwise
async function playUntil(step, want, opts = {}) {
  await p.evaluate((st) => window.__mj.findTable(st), step);
  await p.waitForSelector('#table.show', { timeout: 20000 });
  for (let g = 0; g < 8000; g++) {
    await p.waitForTimeout(25);
    if (await p.evaluate(want)) return true;
    if (await p.isVisible('#resultBg.show')) { await p.click('#resNext', { force: true }).catch(() => {}); continue; }
    const act = await p.evaluate((o) => {
      const v = window.__mj.Game.view; if (!v || v.phase === 'over' || !v.options.length) return null;
      if (v.options.some((x) => x.type === 'win')) return o.noWin ? null : { btn: '.act.win' };
      if (v.phase === 'claim') return { btn: '.act.pass' };
      const s = { step: v.step, hands: [v.hand, [], [], []], melds: v.melds, discards: v.discards, flowers: v.flowers };
      const k = window.MJBots.rankDiscards(s, 0)[0].k;
      return { tile: [...document.querySelectorAll('#hand .tile')].findIndex((t) => t.dataset.k == k) };
    }, opts);
    if (!act) continue;
    if (act.btn) await p.click(act.btn, { force: true }).catch(() => {});
    else { const t = p.locator('#hand .tile').nth(act.tile); await t.click().catch(() => {}); await t.click().catch(() => {}); }
  }
  return false;
}
// coach + glowing tile on Table 1, a few turns in
await fresh(base);
await playUntil(2, () => { const v = window.__mj.Game.view; return v && v.phase === 'turn' && v.turn === v.you && v.discards[v.you].length >= 3 && document.querySelector('#hand .tile.tip') && !document.getElementById('coach').hidden; });
await p.waitForTimeout(300); await raw('2-coach');
// a Pong / Chow offer at the full hand table
await fresh({ ...base, hints: true });
await playUntil(4, () => { const v = window.__mj.Game.view; return v && v.phase === 'claim' && v.options.some((o) => o.type === 'pong' || o.type === 'chow') && v.discards.flat().length > 10; });
await p.waitForTimeout(300); await raw('3-grab');
// a Hong Kong win sheet with fan
await fresh({ ...base, corners: false });
await playUntil(5, () => { const v = window.__mj.Game.view; return v && v.phase === 'over' && v.result.winner === v.you && v.result.fan >= 2 && document.querySelector('#resultBg.show'); });
await p.waitForTimeout(1600); await raw('4-win');
// friends sheet with a code
await fresh(base);
await p.evaluate(() => { window.__mj.renderLadder(); window.__mj.show('ladder'); });
await p.evaluate(() => { document.getElementById('friendsBtn').hidden = false; });
await p.click('#friendsBtn'); await p.fill('#codeIn', 'TQ4KM'); await p.waitForTimeout(400); await raw('5-friends');
// settings, table looks
await fresh({ ...base, wins: { 2: 6, 3: 5, 4: 4, 5: 2 }, played: { 2: 9, 3: 9, 4: 8, 5: 5 }, look: 'plum' });
await p.evaluate(() => { window.__mj.renderLadder(); window.__mj.show('ladder'); });
await p.click('#setBtn'); await p.waitForTimeout(300);
await p.locator('.sheet').evaluate((e) => { e.scrollTop = e.querySelector('h3').offsetTop - 10; });
await p.waitForTimeout(300); await raw('6-looks');

// compose
const c = await b.newPage({ viewport: { width: 2868, height: 1320 }, deviceScaleFactor: 1 });
const fonts = 'file://' + path.join(root, 'www', 'fonts.css');
for (const s of SHOTS) {
  const img = 'file://' + path.join(rawDir, s.id + '.png');
  const tmp = path.join(rawDir, '_frame.html');
  fs.writeFileSync(tmp, `<!doctype html><html><head><link rel="stylesheet" href="${fonts}"><style>
    body{margin:0;width:2868px;height:1320px;background:radial-gradient(ellipse at 50% 30%,#2a8a73,#17544a 75%);font-family:Fredoka,sans-serif;color:#fff4dc;overflow:hidden}
    h1{margin:0;padding-top:48px;text-align:center;font-weight:700;font-size:104px;letter-spacing:1px}
    p{margin:8px 0 0;text-align:center;font-family:Nunito,sans-serif;font-weight:800;font-size:52px;color:#f2b636}
    img{position:absolute;left:50%;bottom:0;transform:translateX(-50%);width:2300px;border-radius:56px 56px 0 0;box-shadow:0 0 0 14px #0f2f29,0 30px 80px rgba(0,0,0,.5)}
  </style></head><body><h1>${s.cap}</h1><p>${s.sub}</p><img src="${img}"></body></html>`);
  await c.goto('file://' + tmp);
  await c.waitForTimeout(400);
  await c.screenshot({ path: path.join(outDir, s.id + '.png') });
}
fs.rmSync(path.join(rawDir, '_frame.html'), { force: true });
await b.close();
console.log('screenshots in', outDir, errs.length ? 'page errors: ' + errs.join('; ') : '');
