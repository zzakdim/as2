// Run: node kindred/proto/engine.test.js
const assert = require('assert');
const E = require('./engine');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const cats = [{ name: 'Fruit', words: ['apple', 'pear', 'plum'] }, { name: 'Birds', words: ['owl', 'wren'] }];
const L = (cols, down, deck = [], trays = 2) => ({ cats, trays, cols, down, deck });

t('a category card opens an empty tray', () => {
  const s = E.applyMove(E.initState(L([['c0']], [0])), [0, 'T']);
  assert.deepStrictEqual(s.trays[0], { c: 0, n: 0 });
});
t('words file into their open tray; a full tray finishes and empties', () => {
  let s = E.initState(L([['c0'], ['w0.0', 'w0.1', 'w0.2']], [0, 0]));
  s = E.applyMove(s, [0, 'T']);
  const info = {};
  s = E.applyMove(s, [1, 'T'], info); // the whole run of three
  assert.strictEqual(info.finished, 0);
  assert.strictEqual(s.trays[0], null);
  assert.strictEqual(s.done, 1);
});
t('words cannot go in a tray of another category', () => {
  const s = E.applyMove(E.initState(L([['c0'], ['w1.0']], [0, 0])), [0, 'T']);
  assert.ok(!E.isLegal(s, [1, 'T']));
});
t('a word stacks on a same-category word or its category card, not others', () => {
  const s = E.initState(L([['w0.0'], ['w0.1'], ['w1.0'], ['c0']], [0, 0, 0, 0]));
  assert.ok(E.isLegal(s, [0, 1]));
  assert.ok(E.isLegal(s, [0, 3]));
  assert.ok(!E.isLegal(s, [0, 2]));
  assert.ok(!E.isLegal(s, [3, 0]), 'a category card never goes on top of anything');
});
t('a run on its category card opens a tray in one move', () => {
  let s = E.initState(L([['w1.0', 'c0', 'w0.0', 'w0.1']], [1]));
  assert.deepStrictEqual(E.runOf(s, 0), { start: 1, c: 0, hasCat: true });
  s = E.applyMove(s, [0, 'T']);
  assert.deepStrictEqual(s.trays[0], { c: 0, n: 2 });
  assert.deepStrictEqual(s.down, [0], 'the face-down card turned up');
});
t('face-down cards are not part of a run', () => {
  const s = E.initState(L([['w0.0', 'w0.1']], [1]));
  assert.deepStrictEqual(E.runOf(s, 0), { start: 1, c: 0, hasCat: false });
});
t('the deck turns over endlessly', () => {
  let s = E.initState(L([[]], [0], ['w0.0', 'w1.0']));
  s = E.applyMove(s, ['draw']); s = E.applyMove(s, ['draw']);
  assert.deepStrictEqual(s.waste, ['w1.0', 'w0.0']);
  s = E.applyMove(s, ['draw']);
  assert.deepStrictEqual(s.deck, ['w0.0', 'w1.0']);
  assert.deepStrictEqual(s.waste, []);
});
t('solver solves a small deal and its path replays with real taps', () => {
  const lvl = L([['w0.2', 'c1'], ['w1.1', 'w0.0'], ['c0']], [1, 1, 0], ['w0.1', 'w1.0'], 1);
  const r = E.solve(lvl);
  assert.strictEqual(r.solvable, true);
  let s = E.initState(lvl);
  for (const m of r.path) for (const real of E.realMoves(s, m)) { assert.ok(E.isLegal(s, real), JSON.stringify(real)); s = E.applyMove(s, real); }
  assert.ok(E.isWon(s));
});
t('solver proves a dead deal unsolvable', () => {
  // one tray, both category cards buried under each other's words
  const lvl = L([['c0', 'w1.0'], ['c1', 'w0.0']], [1, 1], [], 1);
  lvl.cats = [{ name: 'A', words: ['a'] }, { name: 'B', words: ['b'] }];
  lvl.cols = [['c0', 'w1.0', 'w1.0'], ['c1', 'w0.0', 'w0.0']];
  lvl.down = [2, 2];
  lvl.cats = [{ name: 'A', words: ['a', 'a2'] }, { name: 'B', words: ['b', 'b2'] }];
  lvl.cols = [['c0', 'w1.0', 'w1.1'], ['c1', 'w0.0', 'w0.1']];
  lvl.down = [1, 1];
  // no empty column, no tray-able card: words of 1 sit on c0's column, nowhere to go
  assert.strictEqual(E.solve(lvl).solvable, false);
});
console.log(`${n} engine tests passed`);
