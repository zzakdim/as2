// Raises the app version in ios/project.yml (MARKETING_VERSION), the one place it lives.
// Use it when App Store Connect says a version is already approved or in review ("train is closed").
//   npm run bump              1.0 → 1.1
//   npm run bump -- 2.0       sets 2.0
import { readFileSync, writeFileSync } from 'node:fs';
import { loadConfig } from './config.mjs';

const cfg = loadConfig();
const path = cfg.projectYml || 'ios/project.yml';
const yml = readFileSync(path, 'utf8');
const versions = [...new Set([...yml.matchAll(/MARKETING_VERSION: "?([\d.]+)"?/g)].map((m) => m[1]))];
if (versions.length !== 1) { console.error(`Expected one MARKETING_VERSION in ${path}, found: ${versions.join(', ') || 'none'}`); process.exit(1); }
const from = versions[0];
let to = process.argv[2];
if (!to) { const parts = from.split('.').map(Number); parts[parts.length - 1]++; to = parts.join('.'); }
if (!/^\d+(\.\d+){0,2}$/.test(to)) { console.error(`"${to}" isn't a version like 1.1`); process.exit(1); }
writeFileSync(path, yml.replace(/MARKETING_VERSION: "?[\d.]+"?/g, `MARKETING_VERSION: "${to}"`));
console.log(`${path}: ${from} → ${to}`);
console.log(`\nNow update fastlane/metadata/en-US/release_notes.txt, commit (git commit -am "Magic Boba ${to}" && git push), and run npm run ship.`);
