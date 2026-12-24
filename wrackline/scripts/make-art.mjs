// Draws the app icon and launch image from the game's own sprites into store/art/. Run: node scripts/make-art.mjs (needs playwright)
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
await p.goto(pathToFileURL(path.join(root, 'game', 'index.html')).href); await p.waitForFunction(() => window.Wrackline);
const draw = async (file, size, kind) => {
  await p.setViewportSize({ width: size, height: size });
  await p.evaluate(({ size, kind }) => {
    const INK = Art.INK, SIDES = [-1, 1];
    /* The Nipper from game/art.js (walk frame 0), same shape at 2.45 times the pixels, claws held lower to clear the hat. */
    function crab() {
      const S = Art.sheet(64, 64), k = 2.45, X = x => 32 + (x - 13) * k, Y = y => 46 + (y - 12) * k;
      const cap = (a, b, c, d, r, q, t) => S.cap(X(a), Y(b), X(c), Y(d), r * k, q * k, t), ell = (a, b, r, q, t) => S.ell(X(a), Y(b), r * k, q * k, t);
      for (let i = 0; i < 3; i++) for (const d of SIDES) cap(13 + d * 4, 13, 13 + d * (9 - i * 1.8), 16 + i * 0.7, 0.7, 0.7, 'coral');
      for (const d of SIDES) {
        cap(13 + d * 5, 11.5, 13 + d * 9, 11.3, 1, 1, 'coral'); ell(13 + d * 9.4, 9.6, 2.9, 3.3, 'coral');
        const sx = X(13 + d * 9.6), slit = (y0, y1, w, paint) => { for (let y = Math.round(Y(y0)); y < Y(y1); y++) paint(Math.round(sx - w(y) / 2), y, w(y)); };
        slit(6, 9.7, y => Math.max(1, Math.round((Y(10.2) - y) / 3.2)), (x, y, w) => S.rect(x, y, w, 1, INK));
        slit(5.8, 8, y => Math.round((Y(8.4) - y) / 3.2) - 1, (x, y, w) => { for (let i = 0; i < w; i++) S.clear(x + i, y); }); // open tip
      }
      ell(13, 12, 6.6, 4.6, 'coral');
      for (const d of SIDES) {
        cap(13 + d * 2.5, 8.3, 13 + d * 2.5, 6.2, 1.6, 1.9, 'shell');
        const x = Math.round(X(13.45 + d * 2.5)), y = Math.round(Y(5.2)); S.rect(x - 2, y, 5, 8, INK); S.rect(x - 2, y, 2, 3, '#ffffff');
      }
      S.rect(27, Math.round(Y(13)), 10, 2, INK); for (const x of [19, 41]) S.rect(x, Math.round(Y(13)), 4, 2, '#ffb7b0');
      for (const d of SIDES) { // gold epaulettes
        const x = 32 + d * 13.5; for (let i = -2; i <= 2; i++) S.rect(x + i * 2 - (d < 0 ? 1 : 0), 43, 1, 4, Art.R.gold[i % 2 ? 1 : 0]);
        S.ell(x, 41.5, 4.6, 2.2, 'gold');
      }
      return S.canvas();
    }
    /* Admiral's hat: resting on the eyes, its tips clear of the claws, so it reads as worn and not held up. */
    function hat() {
      const S = Art.sheet(64, 64), W = 21, top = x => 3 + 17 * Math.pow(Math.abs(x - 32) / W, 1.8), brim = x => 27 - 5 * Math.pow(Math.abs(x - 32) / W, 3), pts = [], star = [];
      for (let x = 32 - W; x <= 32 + W; x += 2) pts.push([x, top(x)]);
      for (let x = 32 + W; x >= 32 - W; x -= 2) pts.push([x, brim(x)]);
      S.poly(pts, 'plum');
      for (let x = 34 - W; x < 31 + W; x++) S.rect(x, Math.round(top(x)), 1, 2, Art.R.gold[x % 4 < 2 ? 1 : 2]);
      for (const d of SIDES) S.ell(32 + d * W, 21.5, 2.2, 2.2, 'gold');
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.7 : 6; star.push([32 + Math.cos(a) * r, 16 + Math.sin(a) * r]); }
      S.poly(star, 'gold'); return S.canvas();
    }
    const n = kind === 'icon' ? 64 : 228, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    if (kind === 'icon') {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) box(x, y, 1, 1, Math.floor(Math.atan2(y - 39.7, x - 31.5) / Math.PI * 10 + 100.5) % 2 ? '#7bd2f2' : '#5cc2ea'); // sun rays
      g.drawImage(crab(), 0, 0); g.drawImage(hat(), 0, 2);
    } else { box(0, 0, n, n, '#46a9d6'); const a = Art.logo('AGE OF', 3), d = Art.logo('CRAB', 6); g.drawImage(a, (n - a.width) >> 1, 92); g.drawImage(d, (n - d.width) >> 1, 94 + a.height); }
    c.style.cssText = `width:${size}px;height:${size}px;image-rendering:pixelated;display:block`; document.body.replaceChildren(c); document.body.style.cssText = 'margin:0;overflow:hidden';
  }, { size, kind });
  await p.screenshot({ path: path.join(root, 'store', 'art', file), omitBackground: false }); console.log(file);
  await p.reload(); await p.waitForFunction(() => window.Wrackline);
};
await draw('icon.png', 1024, 'icon'); await draw('splash.png', 2732, 'splash'); await b.close();
