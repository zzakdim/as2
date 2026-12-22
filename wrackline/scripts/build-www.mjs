// Builds www/, the folder inside the iPhone app, from the web game in game/ and the app parts in app/.
// Run: npm run build   (then: npx cap sync ios)
//
// What differs from the web version:
//  - the font is bundled, so the game works offline;
//  - app/app.js puts saves back, adds settings, ads and purchases, and then loads main.js itself;
//  - the real AdMob unit comes from ADMOB_INTERSTITIAL_UNIT (fastlane/.env). Without one it keeps Google's test unit and says so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), game = path.join(root, 'game'), www = path.join(root, 'www');
const swap = (text, from, to, what) => { const out = text.replace(from, to); if (out === text) throw new Error(`${what} was not found: update scripts/build-www.mjs`); return out; };

fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(www, { recursive: true });
for (const f of ['home-analytics.js', 'run.js', 'sim.js', 'art.js', 'audio.js', 'view.js', 'board.js', 'main.js', 'style.css']) fs.copyFileSync(path.join(game, f), path.join(www, f));
fs.copyFileSync(path.join(root, 'app', 'app.css'), path.join(www, 'app.css'));
fs.copyFileSync(path.join(root, 'node_modules', '@fontsource', 'jersey-10', 'files', 'jersey-10-latin-400-normal.woff2'), path.join(www, 'jersey-10.woff2'));
fs.writeFileSync(path.join(www, 'font.css'), "@font-face{font-family:'Jersey 10';font-weight:400;font-display:block;src:url(jersey-10.woff2) format('woff2')}\n");

let app = fs.readFileSync(path.join(root, 'app', 'app.js'), 'utf8'); const unit = (process.env.ADMOB_INTERSTITIAL_UNIT || '').trim();
if (unit) {
  if (!/^ca-app-pub-\d+\/\d+$/.test(unit)) throw new Error('ADMOB_INTERSTITIAL_UNIT should look like ca-app-pub-123/456');
  app = swap(app, /testing: true, unit: '[^']+'/, `testing: false, unit: '${unit}'`, 'The AdMob unit in app/app.js');
}
console.log(unit ? 'AdMob: real unit, test mode off' : 'AdMob: Google TEST unit (set ADMOB_INTERSTITIAL_UNIT for real ads)');
fs.writeFileSync(path.join(www, 'app.js'), app);

let page = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
page = swap(page, /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link rel="stylesheet" href="font.css">', 'The web font link');
page = swap(page, '<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="app.css">', 'style.css');
page = swap(page, /<link rel="artifact-thumbnail"[^>]*>\n/, '', 'The thumbnail'); page = swap(page, /<meta name="claude:search"[^>]*>\n/, '', 'The search text');
page = swap(page, 'maximum-scale=1"', 'maximum-scale=1,viewport-fit=cover"', 'The viewport');
page = swap(page, '<script src="main.js"></script>', '<script src="app.js"></script>', 'main.js');
fs.writeFileSync(path.join(www, 'index.html'), page);
console.log('www/ built');
