// Daily puzzle: same date gives the same winnable level; streaks count right.
// Run: node kindred/proto/daily.test.js
// KINDRED_LANG=es runs the same checks on the Spanish decks and weekly themes
if (process.env.KINDRED_LANG === 'es') { globalThis.WordDecks = require('./decks_es'); globalThis.KINDRED_WEEKLY_THEMES = require('./weekly_es'); }
const assert = require('assert');
const E = require('./engine');
const D = require('./daily');
const keys = Array.from({ length: 30 }, (_, i) => D.dayKey(new Date(2027, 0, 1 + i)));
for (const k of keys) {
  const l = D.level(k);
  assert.ok(l, 'a level for ' + k);
  assert.strictEqual(E.solve(l, 200000).solvable, true, k + ' winnable');
  assert.ok(l.cats.length >= 4, k + ' has enough categories');
}
assert.deepStrictEqual(JSON.stringify(D.level(keys[3])), JSON.stringify(require('./daily').level(keys[3])));
assert.strictEqual(D.streak(['2027-01-01', '2027-01-02', '2027-01-03'], '2027-01-03'), 3);
assert.strictEqual(D.streak(['2027-01-01', '2027-01-02'], '2027-01-03'), 2, 'today not yet solved keeps yesterday\'s streak');
assert.strictEqual(D.streak(['2027-01-01'], '2027-01-03'), 0);
assert.strictEqual(D.streak(['2026-12-31', '2027-01-01'], '2027-01-01'), 2, 'across a year');
console.log('daily tests passed (30 days winnable)');
