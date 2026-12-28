// Weekly trip: every theme deals 3 winnable, different levels; weeks start on Monday.
// Run: node kindred/proto/weekly.test.js
// KINDRED_LANG=es runs the same checks on the Spanish decks and weekly themes
if (process.env.KINDRED_LANG === 'es') { globalThis.WordDecks = require('./decks_es'); globalThis.KINDRED_WEEKLY_THEMES = require('./weekly_es'); }
const assert = require('assert');
const E = require('./engine');
const W = require('./weekly');
const norm = (w) => w.toLowerCase().replace(/[^a-z]/g, '');
for (const t of W.THEMES) {
  const seen = new Map();
  for (const c of t.cats) for (const w of c.words) {
    assert.ok(!seen.has(norm(w)), `${t.id}: "${w}" is in both ${seen.get(norm(w))} and ${c.id}`);
    seen.set(norm(w), c.id);
  }
}
assert.strictEqual(W.weekKey(new Date(2027, 0, 6)), '2027-01-04', 'a Wednesday belongs to that Monday');
assert.strictEqual(W.weekKey(new Date(2027, 0, 4)), '2027-01-04');
assert.strictEqual(W.weekKey(new Date(2027, 0, 10)), '2027-01-04', 'Sunday ends the week');
const weeks = Array.from({ length: W.THEMES.length * 2 }, (_, i) => W.weekKey(new Date(2027, 0, 4 + 7 * i)));
const themes = new Set();
for (const k of weeks) {
  themes.add(W.themeFor(k).id);
  const cats = [];
  for (let i = 0; i < W.LEVELS; i++) {
    const l = W.level(k, i);
    assert.ok(l, `${k} step ${i}`);
    assert.strictEqual(E.solve(l, 200000).solvable, true, `${k} step ${i} winnable`);
    cats.push(l.cats.map((c) => c.name).sort().join());
  }
  assert.strictEqual(new Set(cats).size, W.LEVELS, `${k}: the 3 levels differ`);
  assert.ok(W.level(k, 2).cats.length > W.level(k, 0).cats.length, `${k}: the last level is bigger`);
}
assert.strictEqual(themes.size, W.THEMES.length, 'every theme comes up');
console.log(`weekly tests passed (${weeks.length} weeks, ${W.THEMES.length} themes)`);
