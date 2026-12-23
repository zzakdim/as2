// Long-word line breaks: every word in the game that can be split gets a readable break.
// Run: node kindred/proto/hyphen.test.js
const assert = require('assert');
const fs = require('fs');
const src = fs.readFileSync(__dirname + '/play.html', 'utf8');
const code = src.match(/const VOW[\s\S]*?\nfunction fitWord/)[0].replace(/function fitWord$/, '');
const { hyphenate, SPLITS } = new Function(code + '; return { hyphenate, SPLITS };')();
const D = require('./decks'), W = require('./weekly');
const words = new Set();
for (const c of D.CHAPTERS) for (const k of c.cats) k.words.forEach((w) => words.add(w));
for (const t of W.THEMES) for (const k of t.cats) k.words.forEach((w) => words.add(w));
let n = 0;
for (const w of words) {
  const r = hyphenate(w);
  if (!r) continue;
  n++;
  const [a, b] = [r[0].slice(0, -1), r[1]];
  assert.strictEqual(a + b, w, w);
  assert.ok(a.length >= 2 && b.length >= 3, `${w}: parts too short`);
  // never break inside a digraph (sket-chbook, typew-riter), except the hand-made compound breaks
  const handMade = w.toLowerCase() in SPLITS;
  assert.ok(handMade || !(/^h/i.test(b) && /[cgstpw]$/i.test(a)), `${w}: bad break ${r.join('')}`);
  assert.ok(handMade || !/^(ck|ng)/i.test(b), `${w}: bad break ${r.join('')}`);
}
for (const [w, want] of [['lighthouse', 'light-house'], ['typewriter', 'type-writer'], ['sketchbook', 'sketch-book'], ['smorgasbord', 'smor-gasbord'], ['portobello', 'porto-bello']])
  assert.strictEqual(hyphenate(w).join(''), want, w);
console.log(`hyphen tests passed (${n} splittable words)`);
