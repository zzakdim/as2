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
    const n = kind === 'icon' ? 35 : 228, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = n; const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
    if (kind === 'icon') {
      box(0, 0, n, n, '#5cc2ea'); for (const [x, y, w] of [[1, 3, 6], [26, 5, 6], [3, 10, 3], [28, 13, 4]]) box(x, y, w, 1, '#a5e2f6');
      box(0, 19, n, n, '#f2d28b'); box(0, 18, n, 1, '#fff'); box(0, 19, n, 1, '#e0b66c'); for (const [x, y] of [[1, 27], [31, 25], [4, 33], [28, 33]]) box(x, y, 2, 1, '#d09a55');
      const keep = Art.icon('castle'), k = Art.sprite('nipper', 0, 0), top = 32 - k.height;
      g.drawImage(keep, (n - keep.width) >> 1, top + 5 - keep.height); g.drawImage(k, (n - k.width) >> 1, top); // the crab wears its castle
    } else { box(0, 0, n, n, '#46a9d6'); const a = Art.logo('AGE OF', 3), d = Art.logo('CRAB', 6); g.drawImage(a, (n - a.width) >> 1, 92); g.drawImage(d, (n - d.width) >> 1, 94 + a.height); }
    c.style.cssText = `width:${size}px;height:${size}px;image-rendering:pixelated;display:block`; document.body.replaceChildren(c); document.body.style.cssText = 'margin:0;overflow:hidden';
  }, { size, kind });
  await p.screenshot({ path: path.join(root, 'store', 'art', file), omitBackground: false }); console.log(file);
  await p.reload(); await p.waitForFunction(() => window.Wrackline);
};
await draw('icon.png', 1024, 'icon'); await draw('splash.png', 2732, 'splash'); await b.close();
