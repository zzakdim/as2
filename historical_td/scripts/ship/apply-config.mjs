// Writes ship.config.json into the places Muster reads it from, so every ID and link lives in one file:
//   ios/project.yml            bundle ID, team, links, Remove Ads product ID, AdMob IDs + SDK packages, SKAdNetwork list, iPhone only
//   ios/.../Muster.storekit Remove Ads product ID (local purchase testing)
//   fastlane/metadata          privacy, support and marketing URLs, copyright
//   site/*.html                support email
//   game/ui.js                 default privacy/support links (browser version)
// Run from historical_td/:  npm run apply          (npm run ship runs it too)
//                        npm run apply -- --check   only report TODOs left; exits 1 if any
// Safe to run any number of times.
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { loadConfig } from './config.mjs';

const cfg = loadConfig();
const checkOnly = process.argv.includes('--check');
const ios = cfg.ios || {};
const ads = ios.ads || {};
const links = cfg.links || {};
const products = (cfg.iaps || {}).products || [];
const pass = products.find((p) => p.key === 'noads') || {};
const PASS = `iaps.products.${products.indexOf(pass)}.id`;

// ---- 1. Nothing may still be a placeholder.
const todo = [];
(function scan(v, path) {
  if (typeof v === 'string') { if (/^TODO\b/.test(v)) todo.push(path); return; }
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) if (k !== '_comment') scan(x, path ? `${path}.${k}` : k);
})(cfg, '');
const rules = [
  ['bundleId', cfg.bundleId, /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/, 'com.yourname.muster'],
  ['ascAppId', String(cfg.ascAppId), /^\d+$/, 'digits, from App Store Connect > App Information'],
  ['teamId', cfg.teamId, /^[A-Z0-9]{10}$/, '10 characters, from developer.apple.com > Membership'],
  ['links.privacy', links.privacy, /^https:\/\//, 'an https:// URL'],
  ['links.support', links.support, /^https:\/\//, 'an https:// URL'],
  ['links.supportEmail', links.supportEmail, /^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'an email address'],
  [PASS, pass.id, /^[A-Za-z0-9.-]+$/, 'e.g. <bundleId>.noads'],
];
if (ads.enabled) {
  rules.push(['ios.ads.admobAppId', ads.admobAppId, /^ca-app-pub-\d{16}~\d{10}$/, 'ca-app-pub-1234567890123456~1234567890']);
  rules.push(['ios.ads.rewardedAdUnitId', ads.rewardedAdUnitId, /^ca-app-pub-\d{16}\/\d{10}$/, 'ca-app-pub-1234567890123456/1234567890']);
  if (ads.interstitialAdUnitId) rules.push(['ios.ads.interstitialAdUnitId', ads.interstitialAdUnitId, /^ca-app-pub-\d{16}\/\d{10}$/, 'ca-app-pub-1234567890123456/1234567890']);
}
const bad = rules.filter(([k, v, re]) => !todo.includes(k) && !re.test(v || '')).map(([k, v, , want]) => `${k} = "${v}" (expected ${want})`);
const banned = [[/com\.example/, 'com.example'], [/example\.com/, 'example.com'], [/3940256099942544/, "Google's test ad IDs"]];
for (const [re, what] of banned) if (re.test(JSON.stringify(cfg))) bad.push(`ship.config.json still contains ${what}`);
if (todo.length || bad.length) {
  console.error('ship.config.json isn\'t ready:');
  for (const t of todo) console.error(`  TODO  ${t}`);
  for (const b of bad) console.error(`  ✗     ${b}`);
  if (checkOnly || process.argv.includes('--strict')) process.exit(1);
  console.error('Writing what is filled in; the rest stays as it was.\n');
} else if (checkOnly) { console.log('ship.config.json is complete.'); process.exit(0); }
const ok = (k) => !todo.some((t) => t === k || t.startsWith(k + '.')) && !bad.some((b) => b.startsWith(k + ' '));

// ---- 2. ios/project.yml (line edits, so its comments and layout stay as they are)
const ymlPath = cfg.projectYml || 'ios/project.yml';
let yml = readFileSync(ymlPath, 'utf8');
const done = [];
function setLine(key, value, quote = true) { // replaces the value of the first `key: ...` line, keeps any trailing comment
  const re = new RegExp(`^(\\s*${key.replace(/[.~]/g, '\\$&')}: )("[^"]*"|[^#\\n]*?)(\\s*#.*)?$`, 'm');
  if (!re.test(yml)) throw new Error(`${ymlPath}: no "${key}:" line`);
  yml = yml.replace(re, (_, a, _old, c = '') => `${a}${quote ? JSON.stringify(value) : value}${c}`);
}
function setBlock(name, body) { // fills the region between "# >>> name" and "# <<< name"
  const re = new RegExp(`(^([ \\t]*)# >>> ${name}\\n)[\\s\\S]*?(^[ \\t]*# <<< ${name}$)`, 'm');
  if (!re.test(yml)) throw new Error(`${ymlPath}: no "# >>> ${name}" marker`);
  yml = yml.replace(re, (_, open, ind, close) => open + body.split('\n').filter(Boolean).map((l) => ind + l + '\n').join('') + close);
}
if (ok('bundleId')) {
  setLine('bundleIdPrefix', cfg.bundleId.split('.').slice(0, -1).join('.'), false);
  setLine('PRODUCT_BUNDLE_IDENTIFIER', cfg.bundleId, false);
  done.push(`bundle ${cfg.bundleId}`);
}
if (ok('teamId')) { setLine('DEVELOPMENT_TEAM', cfg.teamId); done.push('team'); }
if (ok('links.privacy')) setLine('MusterPrivacyURL', links.privacy, false);
if (ok('links.support')) setLine('MusterSupportURL', links.support, false);
if (ok(PASS) && pass.id) { setLine('MusterNoAdsProductID', pass.id, false); done.push('Remove Ads ID'); }

// iPhone only: no iPad layout to review and no iPad screenshots (what Pup Blast shipped with).
setLine('TARGETED_DEVICE_FAMILY', ios.iphoneOnly ? '1' : '1,2');
const IPAD = /^(\s*)UISupportedInterfaceOrientations~ipad: .*\n/m;
if (ios.iphoneOnly) yml = yml.replace(IPAD, '');
else if (!IPAD.test(yml)) yml = yml.replace(/^(\s*)(UISupportedInterfaceOrientations: .*\n)/m, '$1$2$1UISupportedInterfaceOrientations~ipad: [UIInterfaceOrientationPortrait, UIInterfaceOrientationPortraitUpsideDown]\n');
done.push(ios.iphoneOnly ? 'iPhone only' : 'iPhone + iPad');

// Ads: Google's SDKs, the app ID, the rewarded unit and the SKAdNetwork list, or none of them.
if (ads.enabled) {
  setBlock('ads packages', `packages:
  GoogleMobileAds:
    url: https://github.com/googleads/swift-package-manager-google-mobile-ads
    from: 12.0.0
  GoogleUserMessagingPlatform:
    url: https://github.com/googleads/swift-package-manager-google-user-messaging-platform
    from: 3.0.0`);
  setBlock('ads dependencies', `- package: GoogleMobileAds
- package: GoogleUserMessagingPlatform`);
  if (ok('ios.ads.admobAppId')) setLine('GADApplicationIdentifier', ads.admobAppId, false);
  if (ok('ios.ads.rewardedAdUnitId')) setLine('MusterRewardedAdUnitID', ads.rewardedAdUnitId);
  if (!ads.interstitialAdUnitId || ok('ios.ads.interstitialAdUnitId')) setLine('MusterInterstitialAdUnitID', ads.interstitialAdUnitId || ''); // empty = Google's test unit
  const ids = readFileSync(ads.skadnetworkFile || 'ios/skadnetwork-ids.txt', 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  if (!ids.every((i) => /^[a-z0-9]+\.skadnetwork$/.test(i))) throw new Error(`${ads.skadnetworkFile}: every line should look like abc123.skadnetwork`);
  yml = yml.replace(/^(\s*)SKAdNetworkItems:\n(?:\1  - SKAdNetworkIdentifier: .*\n)+/m, (_, ind) => `${ind}SKAdNetworkItems:\n${ids.map((i) => `${ind}  - SKAdNetworkIdentifier: ${i}\n`).join('')}`);
  done.push(`AdMob (${ids.length} SKAdNetwork IDs)`);
} else {
  setBlock('ads packages', '');
  setBlock('ads dependencies', '');
  done.push('no ads SDK (simulated ads)');
}
writeFileSync(ymlPath, yml);

// ---- 3. StoreKit test file, so purchases in the simulator use the real product ID.
const skPath = 'ios/Muster/Support/Muster.storekit';
if (ok(PASS) && pass.id && existsSync(skPath)) {
  const sk = readFileSync(skPath, 'utf8');
  const out = sk.replace(/("productID" : ")[^"]*(",\s*"referenceName" : "Remove Ads")/, `$1${pass.id}$2`);
  if (out !== sk) writeFileSync(skPath, out);
}

// ---- 4. Store text: URLs and copyright (fastlane sends these with the rest of the text).
const meta = 'fastlane/metadata';
const put = (f, v) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, v + '\n'); };
// every store language folder gets the same links
import { readdirSync, statSync } from 'node:fs';
const locales = readdirSync(meta).filter((d) => statSync(`${meta}/${d}`).isDirectory() && d !== 'review_information');
for (const [file, key] of [['privacy_url', 'privacy'], ['support_url', 'support'], ['marketing_url', 'marketing']]) {
  if (ok(`links.${key}`) && links[key]) for (const loc of locales) put(`${meta}/${loc}/${file}.txt`, links[key]);
}
if (ok('copyright') && cfg.copyright) put(`${meta}/copyright.txt`, cfg.copyright);

// ---- 5. Contact address on the privacy and support pages; fallback links in the browser build.
if (ok('links.supportEmail')) {
  for (const f of ['site/privacy.html', 'site/support.html']) {
    const s = readFileSync(f, 'utf8');
    const out = s.replace(/mailto:[^"]+">[^<]+<\/a>( <!-- EDIT -->)?/g, `mailto:${links.supportEmail}">${links.supportEmail}</a>`);
    if (out !== s) writeFileSync(f, out);
  }
  done.push('support email');
}
if (ok('links.privacy') && ok('links.support')) {
  const f = 'game/ui.js';
  const s = readFileSync(f, 'utf8');
  const out = s.replace(/(const LINKS = Object\.assign\(\{privacy: )'[^']*', support: '[^']*'/, `$1'${links.privacy}', support: '${links.support}'`);
  if (out !== s) writeFileSync(f, out);
  done.push('links');
}

console.log(`Applied: ${done.join(', ')}`);
if (todo.length || bad.length) process.exitCode = 1;
