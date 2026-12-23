// Builds daily/www/, the daily page: one hub (hub/) and four of our games, each opening straight on today's puzzle.
// Run: node daily/build.mjs   then open daily/www/index.html from a local web server (the frames need http).
//
// The games are copied from their own folders and are not changed there. Each copy gets a small shim (shims/<game>.*)
// that opens the puzzle and sends every exit back to the hub. If a game changes shape, the build or tests/daily.test.js
// fails instead of shipping a page that opens the wrong thing.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), repo = path.join(here, '..'), www = path.join(here, 'www');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');
const shim = (f) => path.join(here, 'shims', f);

const GAMES = {
  mole: { from: 'mole_patch', page: 'index.html', files: ['engine.js', 'levels.js', 'daily.js', 'weekly.js'], needs: ['id="daily"', 'id="toLevels"', 'id="ovBtns"', 'molepatch.progress.v1'] },
  kindred: { from: 'kindred/proto', page: 'play.html', files: ['engine.js', 'levels.js', 'decks.js', 'levelgen.js', 'daily.js', 'postcards.js', 'sound.js'], needs: ['startDaily()', 'function show(id)', 'id="winHome"', 'kindred.save.v1'] },
  mahjong: { from: 'mahjong/proto', page: 'play.html', files: ['engine.js', 'bots.js', 'room.js', 'tiles.js', 'i18n.js', 'native.js', 'lang'], needs: ['const DAILY0', 'function goMenu(', 'function findTable(', 'id="resLeave"', 'mjnight.v1'] },
  wrackline: { from: 'wrackline/game', page: 'index.html', files: ['sim.js', 'run.js', 'art.js', 'audio.js', 'view.js', 'board.js', 'main.js', 'style.css'], needs: ['id="toDaily"', 'id="dyGo"', 'id="title"'] },
};

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
for (const f of fs.readdirSync(path.join(here, 'hub'))) fs.copyFileSync(path.join(here, 'hub', f), path.join(www, f));

for (const [id, g] of Object.entries(GAMES)) {
  const src = path.join(repo, g.from), out = path.join(www, id);
  fs.mkdirSync(out);
  for (const f of g.files) fs.cpSync(path.join(src, f), path.join(out, f), { recursive: true });
  fs.copyFileSync(shim('common.js'), path.join(out, 'today.js'));
  fs.copyFileSync(shim('no-stats.js'), path.join(out, 'no-stats.js'));

  let page = read(src, g.page);
  for (const n of g.needs) if (!page.includes(n)) throw new Error(`${g.from}/${g.page} no longer has ${n}: check daily/shims/${id}.*`);
  if (!/<!doctype/i.test(page)) { // Mole Patch keeps its page as a body; the app build wraps it the same way (mole_patch/tools/build_web.js)
    page = `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, user-scalable=no">\n<meta name="color-scheme" content="light dark">\n<style>body { margin: 0; font: 14px system-ui, -apple-system, sans-serif; } img { max-width: 100%; } [hidden] { display: none !important; }</style>\n</head>\n<body>\n${page}\n</body>\n</html>\n`;
  }
  page = page.replace(/<meta name="claude:[^>]*>\s*/g, '').replace(/<link rel="artifact-thumbnail"[^>]*>\s*/, '');
  // no play statistics from this page
  page = page.replace('<script src="analytics.js"></script>', '');
  if (page.includes('src="home-analytics.js"')) page = page.replace('src="home-analytics.js"', 'src="no-stats.js"');

  const before = ['<script src="today.js"></script>'], after = [];
  if (fs.existsSync(shim(`${id}.before.js`))) { fs.copyFileSync(shim(`${id}.before.js`), path.join(out, 'before.js')); before.push('<script src="before.js"></script>'); }
  fs.copyFileSync(shim(`${id}.after.js`), path.join(out, 'after.js')); after.push('<script src="after.js"></script>');
  fs.copyFileSync(shim(`${id}.css`), path.join(out, 'today.css')); after.unshift('<link rel="stylesheet" href="today.css">');
  const at = page.indexOf('<script'), end = page.lastIndexOf('</body>');
  if (at < 0 || end < 0) throw new Error(`${g.from}/${g.page}: no place for the shim`);
  page = page.slice(0, at) + before.join('\n') + '\n' + page.slice(at, end) + after.join('\n') + '\n' + page.slice(end);

  for (const [, ref] of page.matchAll(/(?:src|href)="([\w./-]+\.(?:js|css))"/g)) if (!fs.existsSync(path.join(out, ref))) { if (fs.existsSync(path.join(src, ref))) fs.cpSync(path.join(src, ref), path.join(out, ref)); else throw new Error(`${id}/index.html loads ${ref}, which is not in the build`); } // a game may load a new file of its own
  fs.writeFileSync(path.join(out, 'index.html'), page);
}
// Mole art for the hub, cut out of the game's page
const mole = read(repo, 'mole_patch/index.html').match(/<symbol id="mole"[\s\S]*?<\/symbol>/);
if (!mole) throw new Error('mole_patch/index.html: the mole drawing (symbol #mole) was not found');
fs.writeFileSync(path.join(www, 'mole-art.js'), `// from mole_patch/index.html\nwindow.MOLE_ART = ${JSON.stringify(mole[0])};\n`);

let size = 0; const files = fs.readdirSync(www, { recursive: true, withFileTypes: true }).filter((f) => f.isFile());
for (const f of files) size += fs.statSync(path.join(f.parentPath || f.path, f.name)).size;
console.log(`daily/www built: ${files.length} files, ${Math.round(size / 1024)} KB`);
