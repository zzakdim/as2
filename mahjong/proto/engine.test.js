// Run: node mahjong/proto/engine.test.js
const assert = require('assert');
const MJ = require('./engine.js');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const D = (r) => r - 1, B_ = (r) => 8 + r, C = (r) => 17 + r; // dots, bamboo, characters by rank
const EAST = 27, RED = 31;

// Build a state by hand: hands for seats, it's `turn`'s turn with the given drawn tile already in hand.
function rig(step, hands, opts = {}) {
  const s = MJ.newRound(step, 1);
  s.hands = hands.map((h) => h.slice().sort((a, b) => a - b));
  s.melds = [[], [], [], []]; s.flowers = [[], [], [], []]; s.discards = [[], [], [], []];
  s.turn = opts.turn || 0; s.phase = 'turn'; s.drawn = opts.drawn !== undefined ? opts.drawn : s.hands[s.turn][0];
  if (opts.wall) s.wall = opts.wall.slice();
  return s;
}

t('every step deals 3n+1 tiles and the dealer draws one more', () => {
  for (let step = 1; step <= 5; step++) {
    const s = MJ.newRound(step, 99);
    const n = MJ.STEPS[step].sets;
    assert.deepStrictEqual(s.hands.map((h) => h.length), [3 * n + 2, 3 * n + 1, 3 * n + 1, 3 * n + 1]);
    assert.ok(s.hands.flat().every((k) => k < MJ.KINDS), 'no flowers stay in hands');
  }
});
t('same seed, same deal', () => {
  assert.deepStrictEqual(MJ.newRound(4, 5).wall, MJ.newRound(4, 5).wall);
  assert.notDeepStrictEqual(MJ.newRound(4, 5).wall, MJ.newRound(4, 6).wall);
});
t('step 1: a triple and a pair win; runs do not count', () => {
  let s = rig(1, [[D(3), D(3), D(3), D(7), D(7)], [], [], []]);
  assert.ok(MJ.legalActions(s, 0).some((a) => a.type === 'win'));
  s = rig(1, [[D(3), D(4), D(5), D(7), D(7)], [], [], []]);
  assert.ok(!MJ.legalActions(s, 0).some((a) => a.type === 'win'));
});
t('step 2: runs count', () => {
  const s = rig(2, [[D(3), D(4), D(5), B_(1), B_(1), B_(1), D(9), D(9)], [], [], []]);
  assert.ok(MJ.legalActions(s, 0).some((a) => a.type === 'win'));
});
t('step 2: no grabbing discards', () => {
  const s = rig(2, [[D(1), D(2), D(4), D(4), D(6), D(7), D(8), B_(9)], [D(4), D(4), D(5), D(5), D(9), D(9), B_(1)], [D(1)], [D(2)]]);
  MJ.act(s, 0, { type: 'discard', k: D(4) });
  assert.strictEqual(s.phase, 'turn', 'nobody may claim, so play moves on');
  assert.strictEqual(s.turn, 1);
});
t('step 3: pong a discard, then discard without drawing', () => {
  const s = rig(3, [[D(1), D(2), D(4), D(5), D(6), D(7), D(8), B_(2), B_(5), B_(9), B_(9)], [B_(9), B_(9), D(3), D(3), D(5), D(6), B_(1), B_(2), B_(4), B_(7)], [D(1)], [D(2)]]);
  MJ.act(s, 0, { type: 'discard', k: B_(9) });
  assert.strictEqual(s.phase, 'claim');
  assert.ok(MJ.legalActions(s, 1).some((a) => a.type === 'pong'));
  MJ.act(s, 1, { type: 'pong' });
  assert.strictEqual(s.turn, 1);
  assert.strictEqual(s.melds[1][0].type, 'pung');
  assert.strictEqual(s.hands[1].length, 8);
  assert.ok(!MJ.legalActions(s, 1).some((a) => a.type === 'win'), 'no self-drawn win straight after a claim');
  assert.deepStrictEqual(s.discards[0], [], 'the claimed tile leaves the discards');
});
t('step 3: win on a discard beats a pong', () => {
  const s = rig(3, [[D(7), D(1), D(2), D(4), D(5), D(6), D(8), B_(2), B_(5), B_(9), B_(9)],
    [D(7), D(7), B_(1), B_(2), B_(3), B_(4), B_(5), B_(6), B_(8), B_(8)],
    [D(5), D(6), B_(1), B_(2), B_(3), B_(4), B_(5), B_(6), B_(8), B_(8)], [D(2)]]);
  MJ.act(s, 0, { type: 'discard', k: D(7) });
  MJ.act(s, 1, { type: 'pong' });
  assert.strictEqual(s.phase, 'claim', 'waits for the other answer');
  MJ.act(s, 2, { type: 'win' });
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.result.winner, 2);
  assert.deepStrictEqual(s.result.pay, [-2, 0, 2, 0]);
});
t('step 4: chow only from the player before you', () => {
  const s = rig(4, [[C(5), D(1), D(1), D(1), D(2), D(2), D(2), D(3), D(3), D(3), EAST, EAST, RED, RED],
    [C(3), C(4), D(9), D(9), D(9), B_(1), B_(1), B_(1), B_(5), B_(5), B_(5), RED, 30], [C(4), C(6)].concat(new Array(11).fill(B_(7)).map((x, i) => x + (i % 2))), [C(6), C(7)].concat(new Array(11).fill(28))]);
  MJ.act(s, 0, { type: 'discard', k: C(5) });
  assert.ok(MJ.legalActions(s, 1).some((a) => a.type === 'chow' && a.k === C(3)));
  assert.ok(!MJ.legalActions(s, 3).some((a) => a.type === 'chow'), 'seat 3 is not next');
});
t('step 4: concealed kong draws a replacement from the back', () => {
  const s = rig(4, [[D(1), D(1), D(1), D(1), D(5), D(6), D(7), B_(2), B_(3), B_(4), C(9), C(9), EAST, RED], [], [], []]);
  s.wall = [B_(9), C(1), C(2)];
  MJ.act(s, 0, { type: 'kong', k: D(1) });
  assert.strictEqual(s.melds[0][0].type, 'kong');
  assert.ok(s.hands[0].includes(B_(9)), 'replacement came from the back of the wall');
  assert.strictEqual(s.afterKong, true);
});
t('step 5: four winds and all terminals score as limit-type hands', () => {
  const W = (i) => EAST + i;
  // big four winds: four wind sets + a pair of 5 dots
  let s = rig(5, [[W(0), W(0), W(0), W(1), W(1), W(1), W(2), W(2), W(2), W(3), W(3), W(3), D(5), D(5)], [], [], []], { drawn: D(5) });
  let w = MJ.evaluateWin(s, 0, null, { selfDraw: true });
  assert.ok(w.items.some((x) => x[0] === 'Big Four Winds'), JSON.stringify(w.items));
  assert.strictEqual(w.fan, 13);
  // small four winds: three wind sets + wind pair
  s = rig(5, [[W(0), W(0), W(0), W(1), W(1), W(1), W(2), W(2), W(2), W(3), W(3), D(2), D(3), D(4)], [], [], []], { drawn: D(4) });
  w = MJ.evaluateWin(s, 0, null, { selfDraw: true });
  assert.ok(w.items.some((x) => x[0] === 'Small Four Winds'), JSON.stringify(w.items));
  // all terminals: sets of 1s and 9s only
  s = rig(5, [[D(1), D(1), D(1), D(9), D(9), D(9), B_(1), B_(1), B_(1), C(9), C(9), C(9), B_(9), B_(9)], [], [], []], { drawn: B_(9) });
  w = MJ.evaluateWin(s, 0, null, { selfDraw: true });
  assert.ok(w.items.some((x) => x[0] === 'All Terminals'), JSON.stringify(w.items));
  assert.strictEqual(w.fan, 13);
});
t('step 5: fan scoring reads the best hand', () => {
  const s = rig(5, [[RED, RED, RED, D(1), D(2), D(3), D(4), D(5), D(6), D(7), D(8), D(9), D(9), D(9)], [], [], []]);
  s.flowers[0] = [MJ.FLOWER0]; // flower 1 = East's own flower; seat 0 is East when dealer is 0
  s.dealer = 0;
  const w = MJ.evaluateWin(s, 0, null, { selfDraw: true });
  const names = w.items.map((x) => x[0]);
  assert.ok(names.includes('Mixed One Suit'));
  assert.ok(names.includes('Red Dragon set'));
  assert.ok(names.includes('Self-drawn'));
  assert.ok(names.includes('Your Flower'));
  assert.strictEqual(w.fan, 3 + 1 + 1 + 1);
});
t('step 5: thirteen orphans', () => {
  const s = rig(5, [[0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33, 33], [], [], []]);
  assert.strictEqual(MJ.evaluateWin(s, 0, null, { selfDraw: true }).fan, 13);
});
t('shanten: complete is -1, one away is 0', () => {
  const c = MJ.counts([D(1), D(2), D(3), D(5), D(5)]);
  assert.strictEqual(MJ.shanten(c, 1, true), -1);
  assert.strictEqual(MJ.shanten(MJ.counts([D(1), D(2), D(5), D(5)]), 1, true), 0);
});
t('empty wall ends the round with no winner', () => {
  const s = rig(1, [[D(1), D(2), D(4), D(6), D(8)], [D(9)], [D(9)], [D(9)]], { wall: [] });
  MJ.act(s, 0, { type: 'discard', k: D(1) });
  assert.strictEqual(s.phase, 'over');
  assert.strictEqual(s.result.winner, null);
});
t('a full bot round never breaks the tile count', () => {
  const Bots = require('./bots.js');
  for (let step = 1; step <= 5; step++) for (let seed = 0; seed < 6; seed++) {
    const s = MJ.newRound(step, seed);
    const total = s.wall.length + s.hands.flat().length + s.flowers.flat().length;
    while (s.phase !== 'over') {
      for (const p of s.phase === 'turn' ? [s.turn] : [0, 1, 2, 3]) { if (s.phase === 'over') break; const a = Bots.decide(s, p, null); if (a) MJ.act(s, p, a); }
      const melded = s.melds.flat().reduce((a, m) => a + (m.type === 'kong' ? 4 : 3), 0);
      const now = s.wall.length + s.hands.flat().length + s.flowers.flat().length + s.discards.flat().length + melded;
      assert.strictEqual(now, total);
    }
  }
});
console.log(n + ' engine tests passed');
