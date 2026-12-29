// Builds www/, the folder inside the iPhone app, from the web game in game/ and the app parts in app/.
// Run: npm run build   (then: npx cap sync ios)
// app/app.js puts saves back first and then loads audio.js, ui.js, screens.js and main.js itself.
// The real AdMob unit comes from ADMOB_INTERSTITIAL_UNIT (fastlane/.env). Without one it keeps Google's test unit and says so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), game = path.join(root, 'game'), www = path.join(root, 'www');
const swap = (text, from, to, what) => { const out = text.replace(from, to); if (out === text) throw new Error(`${what} was not found: update scripts/build-www.mjs`); return out; };

fs.rmSync(www, { recursive: true, force: true }); fs.cpSync(game, www, { recursive: true });
fs.copyFileSync(path.join(root, 'app', 'app.css'), path.join(www, 'app.css'));

let app = fs.readFileSync(path.join(root, 'app', 'app.js'), 'utf8'); const unit = (process.env.ADMOB_INTERSTITIAL_UNIT || '').trim();
if (unit) {
  if (!/^ca-app-pub-\d+\/\d+$/.test(unit)) throw new Error('ADMOB_INTERSTITIAL_UNIT should look like ca-app-pub-123/456');
  app = swap(app, /testing: true, unit: '[^']+'/, `testing: false, unit: '${unit}'`, 'The AdMob unit in app/app.js');
}
console.log(unit ? 'AdMob: real unit, test mode off' : 'AdMob: Google TEST unit (set ADMOB_INTERSTITIAL_UNIT for real ads)');
fs.writeFileSync(path.join(www, 'app.js'), app);

let page = fs.readFileSync(path.join(game, 'index.html'), 'utf8');
page = swap(page, '<link rel="stylesheet" href="style.css">', '<link rel="stylesheet" href="style.css">\n<link rel="stylesheet" href="app.css">', 'style.css');
page = swap(page, /<meta name="claude:search"[^>]*>\n/, '', 'The search text');
page = swap(page, 'user-scalable=no"', 'user-scalable=no,viewport-fit=cover"', 'The viewport');
page = swap(page, /<script src="audio\.js"><\/script>\n<script src="ui\.js"><\/script>\n<script src="screens\.js"><\/script>\n<script src="main\.js"><\/script>/, '<script src="app.js"></script>', 'The last four scripts');
fs.writeFileSync(path.join(www, 'index.html'), page);
console.log('www/ built');
