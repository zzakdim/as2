// Builds the free web demo: the game in game/ plus the demo layer in web/.
// Run: node scripts/build-web.mjs [out dir]   (default web/dist; the live one is ageofcrab/play/ in zzakdim.github.io)
//
// What differs from the game:
//  - one script file, its own font and a share picture, so it opens fast and asks nobody else for anything;
//  - saves under `crabweb.` instead of `wrackline.`, away from our other pages on the same site;
//  - web/stats.js counts its plays apart from the app's, web/demo.js stops it after three castles and links the App Store.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), game = path.join(root, 'game'), web = path.join(root, 'web'), out = path.resolve(process.argv[2] || path.join(web, 'dist'));
const STORE = 'https://apps.apple.com/app/id6851340672', HOME = 'https://zzakdim.github.io/ageofcrab/';
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const swap = (text, from, to, what) => { const now = text.replace(from, () => to); if (now === text) throw new Error(`${what} was not found: update scripts/build-web.mjs`); return now; };
const tag = text => createHash('sha256').update(text).digest('hex').slice(0, 8);

const own = f => { const t = read(game, f).replaceAll("'wrackline.", "'crabweb."); if (t.includes('wrackline.') && /['"`]wrackline\./.test(t)) throw new Error(`${f} still saves under wrackline.`); return t; };
const js = [read(game, 'home-analytics.js'), read(web, 'stats.js'), ...['run.js', 'sim.js', 'art.js', 'audio.js', 'view.js', 'board.js', 'main.js'].map(own), read(web, 'demo.js')].join('\n;\n');
const css = "@font-face{font-family:'Jersey 10';font-weight:400;font-display:block;src:url(jersey-10.woff2) format('woff2')}\n" + read(game, 'style.css') + '\n' + read(web, 'demo.css');
const about = 'Two sandcastles, one beach, and a tide that sweeps small creatures home. Send crabs, build a breakwater, knock down the other castle. Free to play in your browser.';

let page = read(game, 'index.html');
page = swap(page, /<title>[^]*?<link rel="stylesheet" href="style\.css">/, `<title>Age of Crab: play the free demo</title>
<meta name="description" content="${about}">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<meta name="theme-color" content="#7a4f3c">
<link rel="canonical" href="${HOME}play/">
<link rel="icon" href="icon.png">
<meta property="og:type" content="website"><meta property="og:site_name" content="Age of Crab"><meta property="og:url" content="${HOME}play/">
<meta property="og:title" content="Age of Crab: play the free demo"><meta property="og:description" content="${about}">
<meta property="og:image" content="${HOME}play/share.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Crabs marching up a pixel-art beach between two sandcastles">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="jersey-10.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="style.css?v=${tag(css)}">`, 'The head');
page = swap(page, '<b>Tide Run</b>', '<b>Play now</b>', 'The Tide Run button');
page = swap(page, '<button class="btn snd">Sound on</button></div></div>\n  </section>', `<button class="btn snd">Sound on</button></div><p class="fine"><a class="store" data-place="title" href="${STORE}" target="_blank" rel="noopener">Full game on iPhone</a><a href="${HOME}privacy.html" target="_blank" rel="noopener">Privacy</a></p></div>\n  </section>`, 'The title menu');
page = swap(page, '</main>', read(web, 'parts.html').replaceAll('STORE', STORE) + '</main>\n' + read(web, 'sides.html').replaceAll('STORE', STORE), 'The end of the page');
page = swap(page, /<script src="home-analytics\.js">.*<\/script>/, `<script src="game.js?v=${tag(js)}"></script>`, 'The scripts');

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), page); fs.writeFileSync(path.join(out, 'game.js'), js); fs.writeFileSync(path.join(out, 'style.css'), css);
fs.copyFileSync(path.join(root, 'node_modules', '@fontsource', 'jersey-10', 'files', 'jersey-10-latin-400-normal.woff2'), path.join(out, 'jersey-10.woff2'));
for (const f of ['qr.svg', 'icon.png', 'share.png']) fs.copyFileSync(path.join(web, f), path.join(out, f));
console.log(`web demo built in ${out}`);
