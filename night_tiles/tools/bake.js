/* node tools/bake.js [sheet ...]: prints the drawings in art/ into the WebP sheets the game ships (game/img), writes game/img.js with their grid sizes,
   and prints the app icon to art/icon.png.
   Needs Playwright. Nothing in the game draws SVG filters at run time. */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright'), root = path.join(__dirname, '..');
const SCALE = { charms: 2.7, guests: 2.5, lords: 2.3, faces: 2.3, tins: 2.6, lamps: 2, icons: 2, clouds: 2, lid: 2.6, roof: 3 }, Q = { faces: 0.86, clouds: 0.8 };
(async () => {
  const only = process.argv.slice(2), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 2600, height: 2000 } }); p.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
  await p.goto('file://' + path.join(root, 'art/page.html')); const info = {};
  await p.evaluate(() => Promise.all(['900 20px TC', '20px Slab', '600 20px Osw'].map(f => document.fonts.load(f, f.includes('TC') ? '梅' : 'A'))));
  const panels = await p.evaluate(() => Object.keys(PANELS));   // panels are cut into nine by the page, so each is its own file
  for (const name of Object.keys(SCALE).concat(panels.map(k => 'panel-' + k))) {
    const one = name.startsWith('panel-'); const got = await p.evaluate(([n, z]) => { if (n.startsWith('panel-')) sheet([n.slice(6)], PW, PW, 1, panel, z); else SHEETS[n](z); return SHEET; }, [name, SCALE[name] || 3]); if (!one) info[name] = got; if (only.length && !only.includes(name.split('-')[0])) continue;
    await p.waitForTimeout(150); const png = await (await p.$('svg')).screenshot({ omitBackground: true });
    const web = await p.evaluate(async ([src, q]) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', q); }, ['data:image/png;base64,' + png.toString('base64'), Q[name] || 0.82]);
    const buf = Buffer.from(web.split(',')[1], 'base64'); fs.writeFileSync(path.join(root, 'game/img', name + '.webp'), buf); console.log(name, got.cols + 'x' + got.rows, (buf.length / 1024).toFixed(0) + ' KB');
  }
  fs.writeFileSync(path.join(root, 'game/img.js'), `/* Written by tools/bake.js: how each picture sheet is laid out. */\n(function (root) { root.Sheets = ${JSON.stringify(info)}; if (typeof module !== 'undefined') module.exports = root.Sheets; })(typeof window !== 'undefined' ? window : globalThis);\n`);
  if (!only.length || only.includes('icon')) { await p.evaluate(() => iconSheet()); await p.waitForTimeout(150); await p.locator('svg').screenshot({ path: path.join(root, 'art/icon.png') }); console.log('icon'); }
  await b.close();
})();
