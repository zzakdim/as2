// Builds ../../i18n.js from keys.json (the English text, in order) and one <lang>.txt per language (one line per key).
// After adding text to the game: node tools/i18n/extract.js (needs the built www/), then add the new lines to every .txt.
const fs = require('fs');
const keys = require('./keys.json');
const META = { es: ["Español", "es-ES"], pt: ["Português", "pt-BR"], fr: ["Français", "fr-FR"], de: ["Deutsch", "de-DE"], it: ["Italiano", "it-IT"], ja: ["日本語", "ja-JP"], ko: ["한국어", "ko-KR"], zh: ["简体中文", "zh-CN"] };
const out = {}; let bad = 0;
const ph = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(",");
for (const [c, [name, locale]] of Object.entries(META)) {
  const f = `${__dirname}/${c}.txt`; if (!fs.existsSync(f)) continue;
  const lines = fs.readFileSync(f, 'utf8').replace(/\n$/, '').split('\n');
  if (lines.length !== keys.length) { console.log(c, 'has', lines.length, 'lines, want', keys.length); bad++; continue; }
  const strings = {};
  keys.forEach((k, i) => {
    const v = lines[i];
    if (ph(k) !== ph(v)) { console.log(`${c} ${i}: placeholders ${ph(k)} vs ${ph(v)}: ${v}`); bad++; }
    for (const e of ['🌱', '❄️', '✓', '‹', '…']) if (k.includes(e) !== v.includes(e)) { console.log(`${c} ${i}: ${e} mismatch: ${v}`); bad++; }
    if (!v.trim() && !["out"].includes(k)) { console.log(`${c} ${i}: empty`); bad++; }
    strings[k] = v;
  });
  out[c] = { name, locale, strings };
}
const body = `// Mole Patch text in other languages, keyed by the English text in index.html and engine.js (English needs no entry).
// Written by machine translation with a hand check; tools/test_i18n.js checks every key and {placeholder}.
window.MOLE_I18N = ${JSON.stringify(out, null, 1)};\n`;
fs.writeFileSync(require('path').join(__dirname, '../../i18n.js'), body);
console.log(Object.keys(out).join(' '), bad ? `${bad} problems` : 'OK');
