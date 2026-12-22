// Wires the Capacitor iOS project the way ship.config.json says (run from the project root; ship.sh runs it
// after every `npx cap sync ios`, so the settings survive Xcode and Capacitor resets). Safe to run any number of times.
//   node scripts/ship/ios-setup.mjs
// Does: Info.plist keys (encryption, status bar, orientation, AdMob + tracking prompt + SKAdNetwork when
// ios.admobAppId is set), iPhone only, the privacy manifest (built from config.privacy), Game Center entitlement,
// app languages + translated tracking prompt, launch screen color, and your own Swift files (ios.swiftFiles).
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { loadConfig } from './config.mjs';

const cfg = loadConfig();
const ios = cfg.ios || {};
const app = join('ios', 'App', 'App');
if (!existsSync(app)) { console.error('No ios/App/App folder. Run `npx cap add ios` first.'); process.exit(1); }
const pbxPath = join(cfg.xcodeproj || 'ios/App/App.xcodeproj', 'project.pbxproj');
const plistPath = join(app, 'Info.plist');
let pbx = readFileSync(pbxPath, 'utf8');
let plist = readFileSync(plistPath, 'utf8');
const xid = (s) => createHash('md5').update(s).digest('hex').slice(0, 24).toUpperCase();
const q = (v) => (/^[\w./]+$/.test(v) ? v : `"${v}"`); // Xcode quotes values with a dash (pt-BR)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const done = [];

// ---- Xcode project helpers (anchored next to files every Capacitor template has)
const AD_REF = /(\t*\w{24} \/\* AppDelegate\.swift \*\/ = \{isa = PBXFileReference;[^\n]*\n)/;
const AD_GROUP = /(\n(\t+)\w{24} \/\* AppDelegate\.swift \*\/,\n)/;
const AD_BUILD = /(\t*\w{24} \/\* AppDelegate\.swift in Sources \*\/ = \{isa = PBXBuildFile;[^\n]*\n)/;
const AD_SOURCES = /(\n(\t+)\w{24} \/\* AppDelegate\.swift in Sources \*\/,\n)/;
const LS_BUILD = /(\t*\w{24} \/\* LaunchScreen\.storyboard in Resources \*\/ = \{isa = PBXBuildFile;[^\n]*\n)/;
const LS_RES = /(\n(\t+)\w{24} \/\* LaunchScreen\.storyboard in Resources \*\/,\n)/;
function addFile(f, type, phase) { // phase: 'Sources' | 'Resources' | null (in the project, not built)
  if (pbx.includes(`/* ${f} */ = {isa = PBXFileReference`)) return true;
  const ref = xid('ref:' + f), build = xid('build:' + f);
  const steps = [[AD_REF, `$1\t\t${ref} /* ${f} */ = {isa = PBXFileReference; lastKnownFileType = ${type}; path = ${f}; sourceTree = "<group>"; };\n`],
    [AD_GROUP, `$1$2${ref} /* ${f} */,\n`]];
  if (phase === 'Sources') steps.push([AD_BUILD, `$1\t\t${build} /* ${f} in Sources */ = {isa = PBXBuildFile; fileRef = ${ref} /* ${f} */; };\n`], [AD_SOURCES, `$1$2${build} /* ${f} in Sources */,\n`]);
  if (phase === 'Resources') steps.push([LS_BUILD, `$1\t\t${build} /* ${f} in Resources */ = {isa = PBXBuildFile; fileRef = ${ref} /* ${f} */; };\n`], [LS_RES, `$1$2${build} /* ${f} in Resources */,\n`]);
  if (!steps.every(([re]) => re.test(pbx))) { console.warn(`! Couldn't add ${f} to the Xcode project. Drag it into the App folder in Xcode (target: App).`); return false; }
  for (const [re, to] of steps) pbx = pbx.replace(re, to);
  return true;
}
// ---- Info.plist helpers
const END = /<\/dict>\s*<\/plist>\s*$/;
function setKey(key, value) { // value is the plist XML, e.g. '<false/>'
  const re = new RegExp(`(<key>${key}</key>\\s*)(<array>[\\s\\S]*?</array>|<array/>|<[^>]+/>|<(string|integer|real)>[^<]*</\\3>)`);
  plist = re.test(plist) ? plist.replace(re, `$1${value}`) : plist.replace(END, `\t<key>${key}</key>\n\t${value}\n</dict>\n</plist>\n`);
}
const arr = (items) => `<array>\n${items.map((i) => `\t\t<string>${esc(i)}</string>`).join('\n')}\n\t</array>`;
function plistFile(body) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n${body}</dict>\n</plist>\n`;
}

// 1. Your own Swift files (plugins, a custom view controller), copied in and built with the App target.
for (const src of ios.swiftFiles || []) {
  const f = basename(src);
  copyFileSync(src, join(app, f));
  if (addFile(f, 'sourcecode.swift', 'Sources')) done.push(f);
}
if (ios.rootViewController) { // e.g. "AppViewController": a subclass of CAPBridgeViewController that registers local plugins
  const vc = ios.rootViewController;
  const sdPath = join(app, 'SceneDelegate.swift');
  if (existsSync(sdPath)) {
    const sd = readFileSync(sdPath, 'utf8');
    writeFileSync(sdPath, sd.replace(/rootViewController = CAPBridgeViewController\(\)/, `rootViewController = ${vc}()`));
  }
  const sbPath = join(app, 'Base.lproj', 'Main.storyboard');
  if (existsSync(sbPath)) {
    const sb = readFileSync(sbPath, 'utf8');
    writeFileSync(sbPath, sb.replace(/customClass="CAPBridgeViewController" customModule="Capacitor"/, `customClass="${vc}" customModule="App" customModuleProvider="target"`));
  }
  done.push(`root view controller ${vc}`);
}

// 2. Info.plist.
setKey('ITSAppUsesNonExemptEncryption', ios.usesNonExemptEncryption ? '<true/>' : '<false/>');
if (ios.statusBar) {
  setKey('UIStatusBarStyle', `<string>${ios.statusBar === 'light' ? 'UIStatusBarStyleLightContent' : ios.statusBar === 'dark' ? 'UIStatusBarStyleDarkContent' : 'UIStatusBarStyleDefault'}</string>`);
}
if (ios.portraitOnly) setKey('UISupportedInterfaceOrientations', arr(['UIInterfaceOrientationPortrait']));
if (ios.landscapeOnly) setKey('UISupportedInterfaceOrientations', arr(['UIInterfaceOrientationLandscapeRight', 'UIInterfaceOrientationLandscapeLeft']));
if (ios.iphoneOnly) plist = plist.replace(/\t*<key>UISupportedInterfaceOrientations~ipad<\/key>\s*<array>[\s\S]*?<\/array>\n?/, '');
setKey('UIRequiredDeviceCapabilities', arr(['arm64']));
const track = ios.trackingText || {};
if (ios.admobAppId) {
  if (!/^ca-app-pub-\d+~\d+$/.test(ios.admobAppId)) { console.error(`ios.admobAppId should look like ca-app-pub-123~456 (got "${ios.admobAppId}")`); process.exit(1); }
  setKey('GADApplicationIdentifier', `<string>${ios.admobAppId}</string>`);
  if (ios.skadnetworkFile) { // Google's SKAdNetwork list, replaced every run so it stays current
    const skan = readFileSync(ios.skadnetworkFile, 'utf8').trimEnd();
    const skanRe = /\t*<key>SKAdNetworkItems<\/key>\s*<array>[\s\S]*?<\/array>\n?/;
    plist = skanRe.test(plist) ? plist.replace(skanRe, skan + '\n') : plist.replace(END, `${skan}\n</dict>\n</plist>\n`);
  }
  done.push('AdMob');
}
if (track.en) setKey('NSUserTrackingUsageDescription', `<string>${esc(track.en)}</string>`);
const LANGS = (ios.languages || Object.keys(track)).slice().sort();
if (LANGS.length) setKey('CFBundleLocalizations', arr(LANGS));
writeFileSync(plistPath, plist);
done.push('Info.plist');

// 3. Translated tracking prompt: one InfoPlist.strings per language, added as one localized file.
const trackLangs = Object.keys(track).sort();
if (trackLangs.length) {
  for (const code of trackLangs) {
    mkdirSync(join(app, `${code}.lproj`), { recursive: true });
    writeFileSync(join(app, `${code}.lproj`, 'InfoPlist.strings'),
      `/* The App Tracking Transparency prompt, in ${code}. */\n"NSUserTrackingUsageDescription" = "${track[code].replace(/\\/g, '\\\\').replace(/"/g, '\\"')}";\n`);
  }
  const VG = xid('variant:InfoPlist.strings'), VB = xid('build:InfoPlist.strings');
  for (const code of trackLangs) {
    const ref = xid('lproj:' + code);
    if (!pbx.includes(`${ref} /* ${code} */`)) pbx = pbx.replace(AD_REF, `$1\t\t${ref} /* ${code} */ = {isa = PBXFileReference; lastKnownFileType = text.plist.strings; name = ${q(code)}; path = ${q(code + '.lproj/InfoPlist.strings')}; sourceTree = "<group>"; };\n`);
  }
  const kids = trackLangs.map((code) => `\t\t\t\t${xid('lproj:' + code)} /* ${code} */,\n`).join('');
  const group = `\t\t${VG} /* InfoPlist.strings */ = {\n\t\t\tisa = PBXVariantGroup;\n\t\t\tchildren = (\n${kids}\t\t\t);\n\t\t\tname = InfoPlist.strings;\n\t\t\tsourceTree = "<group>";\n\t\t};\n`;
  const groupRe = new RegExp(`\\t*${VG} /\\* InfoPlist\\.strings \\*/ = \\{\\n[\\s\\S]*?\\n\\t*\\};\\n`);
  pbx = groupRe.test(pbx) ? pbx.replace(groupRe, group) : pbx.replace('/* End PBXVariantGroup section */', `${group}/* End PBXVariantGroup section */`);
  if (!pbx.includes(`${VB} /* InfoPlist.strings in Resources */`)) {
    pbx = pbx.replace(LS_BUILD, `$1\t\t${VB} /* InfoPlist.strings in Resources */ = {isa = PBXBuildFile; fileRef = ${VG} /* InfoPlist.strings */; };\n`);
    pbx = pbx.replace(LS_RES, `$1$2${VB} /* InfoPlist.strings in Resources */,\n`);
    pbx = pbx.replace(AD_GROUP, `$1$2${VG} /* InfoPlist.strings */,\n`);
  }
}
if (LANGS.length) {
  pbx = pbx.replace(/knownRegions = \([\s\S]*?\);/, `knownRegions = (\n${['en', 'Base', ...LANGS.filter((c) => c !== 'en')].map((c) => `\t\t\t\t${q(c)},`).join('\n')}\n\t\t\t);`);
  done.push(`languages ${LANGS.join(' ')}`);
}

// 4. Privacy manifest (Apple requires one), built from config.privacy.
const p = cfg.privacy || {};
const B = (v) => (v ? '<true/>' : '<false/>');
const list = (items, ind) => (items.length ? `<array>\n${items.map((i) => `${ind}\t<string>${i}</string>`).join('\n')}\n${ind}</array>` : '<array/>');
const collected = (p.collected || []).map((c) => `\t\t<dict>
\t\t\t<key>NSPrivacyCollectedDataType</key>
\t\t\t<string>NSPrivacyCollectedDataType${c.type}</string>
\t\t\t<key>NSPrivacyCollectedDataTypeLinked</key>
\t\t\t${B(c.linked)}
\t\t\t<key>NSPrivacyCollectedDataTypeTracking</key>
\t\t\t${B(c.tracking)}
\t\t\t<key>NSPrivacyCollectedDataTypePurposes</key>
\t\t\t${list((c.purposes || []).map((x) => `NSPrivacyCollectedDataTypePurpose${x}`), '\t\t\t')}
\t\t</dict>\n`).join('');
const apis = (p.apis || []).map((a) => `\t\t<dict>
\t\t\t<key>NSPrivacyAccessedAPIType</key>
\t\t\t<string>NSPrivacyAccessedAPICategory${a.type}</string>
\t\t\t<key>NSPrivacyAccessedAPITypeReasons</key>
\t\t\t${list(a.reasons || [], '\t\t\t')}
\t\t</dict>\n`).join('');
writeFileSync(join(app, 'PrivacyInfo.xcprivacy'), plistFile(`\t<key>NSPrivacyTracking</key>
\t${B(p.tracking)}
\t<key>NSPrivacyTrackingDomains</key>
\t${list(p.trackingDomains || [], '\t')}
\t<key>NSPrivacyCollectedDataTypes</key>
\t${collected ? `<array>\n${collected}\t</array>` : '<array/>'}
\t<key>NSPrivacyAccessedAPITypes</key>
\t${apis ? `<array>\n${apis}\t</array>` : '<array/>'}
`));
if (addFile('PrivacyInfo.xcprivacy', 'text.xml', 'Resources')) done.push('privacy manifest');

// 4b. Links: ios.urlScheme (e.g. "mahjongnight") opens the app, and SceneDelegate hands each link to LinksPlugin.
if (ios.urlScheme) {
  const sch = ios.urlScheme;
  plist = readFileSync(plistPath, 'utf8');
  const urlTypes = `<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>${esc(cfg.bundleId)}</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${esc(sch)}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>`;
  if (!plist.includes('<key>CFBundleURLTypes</key>')) { plist = plist.replace(END, `\t${urlTypes}\n</dict>\n</plist>\n`); writeFileSync(plistPath, plist); done.push(`${sch}:// links`); }
  else if (!plist.includes(`<string>${sch}</string>`)) console.warn(`! Info.plist already has CFBundleURLTypes: add the ${sch} scheme to it by hand.`);
  const sdPath = join(app, 'SceneDelegate.swift');
  if (existsSync(sdPath)) {
    let sd = readFileSync(sdPath, 'utf8');
    if (!sd.includes('LinksPlugin.open')) {
      sd = sd.replace(/(\n([ \t]+)SceneDelegateProxy\.shared\.scene\(scene, willConnectTo:[^\n]*\n)/, '$1$2connectionOptions.urlContexts.forEach { LinksPlugin.open($0.url) }\n');
      sd = sd.replace(/(\n([ \t]+)SceneDelegateProxy\.shared\.scene\(scene, openURLContexts:[^\n]*\n)/, '$1$2URLContexts.forEach { LinksPlugin.open($0.url) }\n');
      if (sd.split('LinksPlugin.open').length === 3) { writeFileSync(sdPath, sd); done.push('SceneDelegate passes links to LinksPlugin'); }
      else console.warn('! Could not wire SceneDelegate.swift to LinksPlugin: see native/ios/LinksPlugin.swift.');
    }
  }
}

// 5. Entitlements (Game Center) and iPhone only, on every App target configuration.
if (ios.gameCenter) {
  writeFileSync(join(app, 'App.entitlements'), plistFile('\t<key>com.apple.developer.game-center</key>\n\t<true/>\n'));
  if (addFile('App.entitlements', 'text.plist.entitlements', null)) {
    pbx = pbx.replace(/(\n(\t+)INFOPLIST_FILE = App\/Info\.plist;\n)(?![\s\S]{0,400}CODE_SIGN_ENTITLEMENTS)/g, '$1$2CODE_SIGN_ENTITLEMENTS = App/App.entitlements;\n');
    done.push('Game Center');
  }
}
if (ios.iphoneOnly) { pbx = pbx.replace(/TARGETED_DEVICE_FAMILY = "1,2";/g, 'TARGETED_DEVICE_FAMILY = 1;'); done.push('iPhone only'); }
writeFileSync(pbxPath, pbx);

// 6. Launch screen background (instead of white behind the splash).
const lsPath = join(app, 'Base.lproj', 'LaunchScreen.storyboard');
const hex = /^#?([0-9a-f]{6})$/i.exec(ios.launchBackground || '');
if (hex && existsSync(lsPath)) {
  const [r, g, b] = [0, 2, 4].map((i) => (parseInt(hex[1].slice(i, i + 2), 16) / 255).toFixed(3));
  const color = `<color key="backgroundColor" red="${r}" green="${g}" blue="${b}" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>`;
  const ls = readFileSync(lsPath, 'utf8');
  const out = ls.replace(/<color key="backgroundColor" (systemColor="systemBackgroundColor"|red="[^"]*" green="[^"]*" blue="[^"]*" alpha="1" colorSpace="custom" customColorSpace="sRGB")\/>/, color);
  if (out !== ls) writeFileSync(lsPath, out);
  done.push('launch color');
}

console.log(`iOS setup: ${done.join(', ')}`);
console.log(`
First time only, in Xcode (npx cap open ios): Signing & Capabilities → pick your team${cfg.iaps ? ', add + In-App Purchase' : ''}.`);
