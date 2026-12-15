// Inlines www/ into one self-contained HTML page (dist/good-genes.html) for the web playtest build.
// The iOS app will use www/ as-is through Capacitor; this is only for sharing previews.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const www = join(root, 'www');
let html = readFileSync(join(www, 'index.html'), 'utf8');

// Bundled fonts become data URIs so the file needs nothing else.
const inlineFonts = (css) => css.replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(www, 'fonts', f)).toString('base64')})`);
html = html.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, p) => `<style>\n${inlineFonts(readFileSync(join(www, p), 'utf8'))}</style>`);
html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, p) => `<script>\n${readFileSync(join(www, p), 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
const search = 'A playable build of a cozy dog breeding roguelike. You pick founder pups, pair them, and watch real-feeling genes for coat color, fluff, ears, eyes and size shuffle into a surprise litter, then match puppies to families. Cute bean-style pups on a night indigo kennel, like a pet breeding sim or a genetics puzzle game.';
html = html.replace('</title>', `</title>\n<meta name="claude:search" content="${search}">`);

mkdirSync(join(root, 'dist'), { recursive: true });
writeFileSync(join(root, 'dist', 'good-genes.html'), html);
console.log(`dist/good-genes.html ${(html.length / 1024).toFixed(1)} KB`);
