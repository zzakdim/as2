// Raises the app version everywhere it lives: Xcode (MARKETING_VERSION) and each file in ship.config.json
// "versionFiles". Use it when App Store Connect says a version is already approved or the train is closed.
//   node scripts/ship/bump-version.mjs          1.4 → 1.5
//   node scripts/ship/bump-version.mjs 2.0      sets 2.0
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.mjs';

const cfg = loadConfig();
const pbxPath = join(cfg.xcodeproj || 'ios/App/App.xcodeproj', 'project.pbxproj');
const pbx = readFileSync(pbxPath, 'utf8');
const versions = [...new Set([...pbx.matchAll(/MARKETING_VERSION = ([\d.]+);/g)].map((m) => m[1]))];
if (versions.length !== 1) { console.error(`Expected one MARKETING_VERSION in ${pbxPath}, found: ${versions.join(', ') || 'none'}`); process.exit(1); }
const from = versions[0];
let to = process.argv[2];
if (!to) { const parts = from.split('.').map(Number); parts[parts.length - 1]++; to = parts.join('.'); }
if (!/^\d+(\.\d+){0,2}$/.test(to)) { console.error(`"${to}" isn't a version like 1.5`); process.exit(1); }

writeFileSync(pbxPath, pbx.replace(/MARKETING_VERSION = [\d.]+;/g, `MARKETING_VERSION = ${to};`));
console.log(`${pbxPath}: ${from} → ${to}`);
for (const { file, pattern } of cfg.versionFiles || []) {
  const src = readFileSync(file, 'utf8');
  const re = new RegExp(pattern);
  const m = re.exec(src);
  if (!m) { console.error(`! ${file}: pattern not found (${pattern}). Change the version there by hand.`); process.exitCode = 1; continue; }
  const start = m.index + m[0].indexOf(m[1]);
  writeFileSync(file, src.slice(0, start) + to + src.slice(start + m[1].length));
  console.log(`${file}: ${m[1]} → ${to}`);
}
console.log(`\nNow commit it (git commit -am "Version ${to}" && git push), update fastlane/metadata/*/release_notes.txt, and run npm run ship.`);
