// Builds as1-intro.js from as1-intro.src.js + launch-sheet.png and copies it into every game.
// Run from anywhere: node shipping-kit/as1-intro/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..', '..');
const sheet = readFileSync(join(here, 'launch-sheet.png')).toString('base64');
const js = readFileSync(join(here, 'as1-intro.src.js'), 'utf8').replace('__SHEET__', sheet);
writeFileSync(join(here, 'as1-intro.js'), js);

// Each game's copy sits next to its other scripts so the game's own build picks it up.
export const TARGETS = [
  'pup_blast/www/js/as1-intro.js',
  'mole_patch/as1-intro.js',
  'kindred/proto/as1-intro.js',
  'magic_boba/proto/as1-intro.js',
  'historical_td/game/as1-intro.js',
  'mogglets/www/js/as1-intro.js',
];
for (const t of TARGETS) writeFileSync(join(repo, t), js);
console.log(`as1-intro.js (${Math.round(js.length / 1024)} KB) -> ${TARGETS.join(', ')}`);
