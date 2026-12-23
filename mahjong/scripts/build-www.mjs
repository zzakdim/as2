// Builds www/, the folder Capacitor ships inside the iOS app, from the web game in proto/.
// Run: npm run build   (then: npx cap sync ios)
//
// Differences from the web version:
//  - fonts are bundled (the app must work offline) instead of loaded from Google Fonts;
//  - the online table server is set (window.MJ_SERVER), since the app isn't served from it;
//  - real AdMob units come from the environment (ADMOB_INTERSTITIAL_UNIT, e.g. from fastlane/.env).
//    Without one the build keeps Google's TEST unit and says so.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const proto = path.join(root, 'proto');
const www = path.join(root, 'www');
const SERVER = process.env.MJ_SERVER || 'https://mahjong-night-tables.bonepile-games.workers.dev';

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(path.join(www, 'fonts'), { recursive: true });

for (const f of ['engine.js', 'bots.js', 'room.js', 'meta.js', 'lessons.js', 'tiles.js', 'home-analytics.js', 'i18n.js']) fs.copyFileSync(path.join(proto, f), path.join(www, f));
// translations
fs.mkdirSync(path.join(www, 'lang'), { recursive: true });
for (const f of fs.readdirSync(path.join(proto, 'lang'))) fs.copyFileSync(path.join(proto, 'lang', f), path.join(www, 'lang', f));

// native.js: real ad unit when given
let native = fs.readFileSync(path.join(proto, 'native.js'), 'utf8');
const unit = (process.env.ADMOB_INTERSTITIAL_UNIT || '').trim();
if (unit) {
  const before = native;
  native = native.replace(/(interstitial: \{ unit: ')[^']+(')/, `$1${unit}$2`).replace('testing: true,', 'testing: false,');
  if (native === before || native.includes('testing: true,')) throw new Error('Could not insert the AdMob unit: AD_CONFIG in proto/native.js changed shape');
  console.log('AdMob: real interstitial unit, test mode off');
} else {
  console.log('AdMob: Google TEST unit (set ADMOB_INTERSTITIAL_UNIT for real ads)');
}
fs.writeFileSync(path.join(www, 'native.js'), native);

// fonts
const fonts = [['Fredoka', 'fredoka', [500, 600, 700]], ['Nunito', 'nunito', [600, 700, 800]]];
let css = '';
for (const [family, pkg, weights] of fonts) {
  for (const w of weights) {
    const file = `${pkg}-latin-${w}-normal.woff2`;
    fs.copyFileSync(path.join(root, 'node_modules', '@fontsource', pkg, 'files', file), path.join(www, 'fonts', file));
    css += `@font-face { font-family: '${family}'; font-style: normal; font-weight: ${w}; font-display: swap; src: url(fonts/${file}) format('woff2'); }\n`;
  }
}
fs.writeFileSync(path.join(www, 'fonts.css'), css);

// page
let page = fs.readFileSync(path.join(proto, 'play.html'), 'utf8');
const googleFonts = /<link rel="preconnect"[^>]*>\s*(<link rel="preconnect"[^>]*>\s*)?<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/;
if (!googleFonts.test(page)) throw new Error('Google Fonts links not found in proto/play.html; update scripts/build-www.mjs');
page = page.replace(googleFonts, '<link rel="stylesheet" href="fonts.css">');
page = page.replace(/<title>[^<]*<\/title>/, '<title>Mahjong Night</title>');
page = page.replace('<script src="engine.js"></script>', `<script>window.MJ_SERVER = ${JSON.stringify(SERVER)};</script>\n<script src="engine.js"></script>`);
if (!page.includes('window.MJ_SERVER =')) throw new Error('engine.js script tag not found in proto/play.html');
fs.writeFileSync(path.join(www, 'index.html'), page);
console.log('www/ built, online tables at', SERVER);
