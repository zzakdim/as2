// Lists every piece of English text the game shows (t()/tr() calls, worlds, hats, and the page text) into keys.json.new.
const fs = require('fs'), { chromium } = require('playwright');
const root = require('path').join(__dirname, '../../') + '/';
const keys = new Set();
const lit = /\b(?:t|tr)\(\s*(?:[^"()]*\?\s*)?"((?:[^"\\]|\\.)*)"/g;
for (const f of ['index.html', 'engine.js']) {
  const src = fs.readFileSync(root + f, 'utf8');
  // every "..." string inside a t( / tr( call, including both arms of a ?: 
  const re = /\b(?:t|tr)\(/g; let m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length, depth = 1, buf = '';
    while (depth && i < src.length) { const c = src[i]; if (c === '(') depth++; else if (c === ')') depth--; if (depth) buf += c; i++; }
    // only top-level strings before the first comma at depth 0 (the key), but ?: arms may hold several
    let d = 0, key = '', q = false; for (let j = 0; j < buf.length; j++) { const c = buf[j]; if (q) { if (c === '\\') { key += c + buf[++j]; continue; } if (c === '"') q = false; } else if (c === '"') q = true; else if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) d--; else if (c === ',' && d === 0) break; key += c; }
    for (const s of key.matchAll(/"((?:[^"\\]|\\.)*)"/g)) if (/[A-Za-z]/.test(s[1])) keys.add(JSON.parse('"' + s[1] + '"'));
  }
}
// indirect: win titles, invite messages, worlds, hats
const src = fs.readFileSync(root + 'index.html', 'utf8');
for (const s of src.match(/const WIN_TITLES = \[([^\]]*)\]/)[1].matchAll(/"([^"]+)"/g)) keys.add(s[1]);
const mm = src.match(/const m = \{ ok: ""([\s\S]*?)\}\[r\] \?\? "([^"]+)"/); for (const s of mm[1].matchAll(/: "([^"]+)"/g)) keys.add(s[1]); keys.add(mm[2]);
for (const s of src.matchAll(/name: "([^"]+)" \}/g)) keys.add(s[1]);
global.window = {}; require(root + 'levels.js'); for (const w of window.MOLE_WORLDS) { keys.add(w.name); keys.add(w.desc); }
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + root + 'www/index.html'); await p.waitForTimeout(300);
  const st = await p.evaluate(() => { const out = new Set(); const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('script, style') ? 2 : 1 });
    for (let n; (n = w.nextNode());) { const k = n.nodeValue.trim().replace(/\s+/g, ' '); if (/[A-Za-z]{2}/.test(k)) out.add(k); }
    for (const el of document.querySelectorAll('[aria-label], [placeholder]')) for (const a of ['aria-label', 'placeholder']) { const v = el.getAttribute(a); if (v && /[A-Za-z]{2}/.test(v)) out.add(v.trim().replace(/\s+/g, ' ')); }
    return [...out]; });
  st.forEach(k => keys.add(k)); await b.close();
  const drop=/^(Row \d|Level 1 ·|Wed,|Thu,|10×10 ·|🌱 Seedlings|0 of 150|Mole Patch( 1\.4)?$|Level 1$|Seedlings · |Reward in 5s|English$)/;
  const all = [...keys].filter(k => !drop.test(k)); all.push("X's");
  fs.writeFileSync(__dirname + '/keys.json.new', JSON.stringify(all, null, 1)); console.log(all.length);
})();
