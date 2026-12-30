// Draws web/share.png, the 1200x630 picture that shows when the demo's link is shared. Run: node scripts/web-share.mjs (needs playwright)
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 480, height: 860 }, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(path.join(root, 'game', 'index.html')).href); await p.waitForFunction(() => window.Wrackline); await p.evaluate(() => document.fonts.load("40px 'Jersey 10'"));
await p.evaluate(() => {
  const s = Wrackline.s, put = (side, type, x, y) => Sim.add(s, side, type, x, y), M = Sim.MID, X = Sim.LANE.cx; s.units.length = 0; for (const q of s.sides) q.hp = q.max * 0.8;
  [['oldclaw', 0, 34], ['nipper', -34, 22], ['nipper', 34, 20], ['nipper', -52, 48], ['urchin', 40, 58], ['nipper', 6, 70], ['fiddler', -30, 84]].forEach(([t, x, y]) => put(0, t, X + x, M + y));
  [['turtle', 6, -26], ['nipper', -34, -14], ['eel', 40, -22], ['nipper', 38, -52], ['limpet', -36, -48], ['squirt', 0, -70]].forEach(([t, x, y]) => put(1, t, X + x, M + y));
  document.getElementById('title').style.display = 'none';
}); await p.waitForTimeout(350);
const sea = await p.evaluate(() => document.getElementById('sea').toDataURL());
await p.setViewportSize({ width: 600, height: 315 });
await p.evaluate(sea => {
  const big = (c, k) => { const e = document.createElement('canvas'); e.width = c.width; e.height = c.height; e.getContext('2d').drawImage(c, 0, 0); e.style.cssText = `width:${c.width * k}px;display:block`; return e; };
  const box = document.createElement('div'), left = document.createElement('div'), text = document.createElement('b'), shot = new Image(); box.style.cssText = 'position:fixed;inset:0;display:grid;grid-template-columns:270px 1fr;background:#46a9d6';
  left.style.cssText = 'display:grid;place-content:center;justify-items:center;gap:6px;border-right:4px solid #2a1a2e'; text.textContent = 'Play free in your browser'; text.style.cssText = 'margin-top:12px;padding:5px 12px 7px;background:#ffc83d;border:2px solid #2a1a2e;box-shadow:3px 3px #2a1a2e;font-size:23px;font-weight:400;white-space:nowrap';
  left.append(big(Art.logo('AGE OF', 3), 1.5), big(Art.logo('CRAB', 6), 1.5), text); shot.src = sea; shot.style.cssText = 'width:100%;height:315px;object-fit:cover;image-rendering:pixelated;display:block'; box.append(left, shot); document.body.replaceChildren(box); return shot.decode();
}, sea);
await p.screenshot({ path: path.join(root, 'web', 'share.png') }); await b.close(); console.log('web/share.png');
