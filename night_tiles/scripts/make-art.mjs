// Puts the icon (art/icon.png) and a launch image drawn from art/ into the iPhone project. Run: node scripts/make-art.mjs (needs playwright)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), assets = path.join(root, 'ios/App/App/Assets.xcassets');
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1366, height: 1366 }, deviceScaleFactor: 2 });
await p.goto(pathToFileURL(path.join(root, 'art', 'page.html')).href); await p.evaluate(() => document.fonts.ready);
await p.evaluate(() => { SHEETS.lid(560 / LIDW); const pic = document.querySelector('svg'); document.body.style.cssText = 'margin:0;height:1366px;display:grid;place-items:center;background:#14304a'; pic.style.filter = 'none'; });   // 560 points wide: it fits the narrowest phone, which shows the middle 616
await p.waitForTimeout(300); fs.mkdirSync(path.join(root, 'store/art'), { recursive: true }); const splash = path.join(root, 'store/art/splash.png'); await p.screenshot({ path: splash }); await b.close();
for (const n of ['', '-1', '-2']) fs.copyFileSync(splash, path.join(assets, 'Splash.imageset', `splash-2732x2732${n}.png`));
fs.copyFileSync(path.join(root, 'art', 'icon.png'), path.join(assets, 'AppIcon.appiconset', 'AppIcon-512@2x.png')); console.log('icon and launch image in place');
