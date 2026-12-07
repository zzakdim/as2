// Copies the shipping kit into another Capacitor iOS project.
//   node shipping-kit/install.mjs ../my-new-game            copy what's missing, never overwrite
//   node shipping-kit/install.mjs ../my-new-game --force    also replace kit files already there (scripts/ship, Fastfile)
// Adds: scripts/ship/*, fastlane/Fastfile, fastlane/metadata/en-US/release_notes.txt, ship.config.json (from the
// example, for you to fill in), npm scripts (ship, iaps, ios:setup, bump) and .gitignore lines for the API key.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = dirname(fileURLToPath(import.meta.url));
const target = process.argv.slice(2).find((a) => !a.startsWith('--'));
const force = process.argv.includes('--force');
if (!target || !existsSync(join(target, 'package.json'))) {
  console.error('Usage: node shipping-kit/install.mjs <project folder with package.json> [--force]');
  process.exit(1);
}
const log = (what, f) => console.log(`${what.padEnd(9)} ${f}`);

// 1. Template files.
const TPL = join(KIT, 'templates');
function walk(dir) {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));
}
for (const src of walk(TPL)) {
  const rel = relative(TPL, src);
  const dest = join(target, rel);
  const isKit = rel.startsWith(join('scripts', 'ship')) || rel === join('fastlane', 'Fastfile');
  if (existsSync(dest) && !(force && isKit)) { log('kept', rel); continue; }
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
  log('copied', rel);
}

// 2. ship.config.json, only if there isn't one.
const cfgDest = join(target, 'ship.config.json');
if (existsSync(cfgDest)) log('kept', 'ship.config.json');
else { cpSync(join(KIT, 'ship.config.example.json'), cfgDest); log('created', 'ship.config.json  ← fill this in (it still has Pup Blast\'s values)'); }

// 3. npm scripts (existing ones with the same name are left alone).
const pkgPath = join(target, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
pkg.scripts = pkg.scripts || {};
const SCRIPTS = {
  ship: 'bash scripts/ship/ship.sh',
  iaps: 'node scripts/ship/make-iaps.mjs',
  'ios:setup': 'node scripts/ship/ios-setup.mjs',
  bump: 'node scripts/ship/bump-version.mjs',
};
for (const [name, cmd] of Object.entries(SCRIPTS)) {
  if (pkg.scripts[name] === cmd) continue;
  if (pkg.scripts[name] && !force) { log('kept', `npm script "${name}" (${pkg.scripts[name]}); kit's is: ${cmd}`); continue; }
  pkg.scripts[name] = cmd;
  log('added', `npm script "${name}"`);
}
writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n');

// 4. .gitignore: the API key must never be committed.
const giPath = join(target, '.gitignore');
const gi = existsSync(giPath) ? readFileSync(giPath, 'utf8') : '';
const LINES = ['fastlane/asc_api_key.json', 'fastlane/*.p8', 'fastlane/report.xml', 'fastlane/README.md', 'ios/App/output/'];
const missing = LINES.filter((l) => !gi.split('\n').map((x) => x.trim()).includes(l));
if (missing.length) {
  writeFileSync(giPath, gi.replace(/\n*$/, gi ? '\n\n' : '') + '# Shipping kit: App Store Connect API key, never commit it\n' + missing.join('\n') + '\n');
  log('added', `.gitignore: ${missing.join(' ')}`);
}

console.log(`
Next (see shipping-kit/README.md):
  1. Fill in ship.config.json (bundle ID, App Store Connect app ID, languages, privacy, products).
  2. On the Mac: download an App Store Connect API key (.p8) into fastlane/, then
     node scripts/ship/asc-key.mjs <ISSUER_ID>
  3. npm run ship`);
