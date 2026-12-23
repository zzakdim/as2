// World 7, Pup Party: goal levels (a goal and a move limit instead of a score target) and lost pups
// hiding under blocks.
const test = require('node:test');
const assert = require('node:assert');
const Core = require('../www/js/core.js');
const Powers = require('../www/js/powers.js');
const Levels = require('../www/js/levels.js');
const { idx, SHAPE_BY_ID } = Core;
const E = '........';
const piece = (g, id) => Core.makePiece(g, SHAPE_BY_ID[id]);
function fillRow(g, r, skip) { for (let c = 0; c < 8; c++) if (!skip.includes(c) && !g.board[idx(r, c)]) g.board[idx(r, c)] = 1; }

test('a lost pup comes out when its block clears, by a line or a power, and scores', () => {
  const g = Core.createGame(1, { start: ['Q.......', E, E, E, E, E, E, '.......Q'], goal: { type: 'pups', moves: 10 } });
  assert.strictEqual(g.buried[idx(0, 0)], Core.PUP_UNDER);
  assert.ok(g.board[idx(0, 0)], "'Q' is a block with a pup under it");
  assert.strictEqual(g.goal.n, 2, 'a goal with no n means every lost pup on the board');
  fillRow(g, 0, [7]);
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  const res = Core.placePiece(g, 0, 0, 7);
  assert.deepStrictEqual(res.saved, [idx(0, 0)]);
  assert.ok(res.points >= Core.SAVE_POINTS);
  assert.strictEqual(g.pupsSaved, 1);
  assert.strictEqual(g.buried[idx(0, 0)], 0);
  // Unlike a buried bone, a power brings a pup out too, and scores it.
  const before = g.score;
  Powers.use('nibble', g, 7, 7);
  assert.strictEqual(g.pupsSaved, 2);
  assert.ok(g.score - before >= Core.SAVE_POINTS);
  assert.ok(Core.goalState(g).done);
});

test('a pup moves with its block when a power slides blocks, and the Leaf Blower leaves it alone', () => {
  const g = Core.createGame(1, { start: ['Q.......', E, E, E, E, E, E, E] });
  Powers.use('avalanche', g);
  assert.strictEqual(g.buried[idx(0, 0)], 0);
  assert.strictEqual(g.buried[idx(7, 0)], Core.PUP_UNDER);
  assert.ok(g.board[idx(7, 0)]);
  Core.blowRow(g, 7, 1);
  assert.strictEqual(g.buried[idx(7, 0)], Core.PUP_UNDER, 'the pup block stays put');
  assert.ok(g.board[idx(7, 0)]);
});

test('goal levels count moves, end on the goal or on the last move, and pay for moves left', () => {
  const g = Core.createGame(1, { start: [E, E, E, E, E, E, E, E], goal: { type: 'lines', n: 1, moves: 3 } });
  let st = Core.goalState(g);
  assert.deepStrictEqual([st.have, st.need, st.left, st.done, st.out], [0, 1, 3, false, false]);
  g.tray = [piece(g, 'dot'), piece(g, 'dot'), piece(g, 'dot')];
  Core.placePiece(g, 0, 3, 3);
  Core.placePiece(g, 1, 5, 5);
  st = Core.goalState(g);
  assert.strictEqual(st.left, 1);
  Core.placePiece(g, 2, 0, 0);
  st = Core.goalState(g);
  assert.ok(st.out && !st.done, 'out of moves with no line');
  // The "Keep playing" ad adds moves.
  g.goal.extra += 5;
  st = Core.goalState(g);
  assert.ok(!st.out && st.left === 5);
  fillRow(g, 1, [7]);
  g.tray = [piece(g, 'dot'), null, null];
  Core.placePiece(g, 0, 1, 7);
  st = Core.goalState(g);
  assert.ok(st.done);
  assert.strictEqual(st.left, 4);
  const score = g.score;
  const pts = Core.goalBonus(g);
  assert.strictEqual(pts, 4 * Core.MOVE_BONUS);
  assert.strictEqual(g.score, score + pts);
  assert.strictEqual(Core.goalBonus(g), 0, 'the bonus is paid once');
});

test('"wash away the soap" counts suds left, and a move can be undone with its progress', () => {
  const g = Core.createGame(1, { start: ['uu......', E, E, E, E, E, E, E], suds: { every: 9 }, goal: { type: 'clean', moves: 9 } });
  assert.strictEqual(g.goal.n, 2);
  fillRow(g, 0, [7]);
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  Core.placePiece(g, 0, 0, 7);
  assert.ok(Core.goalState(g).done);
  Core.restore(g, g.history);
  const st = Core.goalState(g);
  assert.ok(!st.done && st.have === 0 && st.left === 9, 'undo takes back the move and its progress');
});

test('goal level stars: the goal is the first star; the others are scores that need the goal', () => {
  const lvl = { goal: { type: 'lines', n: 5, moves: 20 }, n: 1, stars: [0, 800, 1200] };
  assert.strictEqual(Levels.starsForScore(lvl, 5000, false), 0, 'no goal, no stars, whatever the score');
  assert.strictEqual(Levels.starsForScore(lvl, 100, true), 1);
  assert.strictEqual(Levels.starsForScore(lvl, 800, true), 2);
  assert.strictEqual(Levels.starsForScore(lvl, 1200, true), 3);
});

test('World 7, Pup Party: 20 tuned goal levels after Bath Time 10', () => {
  const Tuning = require('../www/js/tuning.js');
  const w = Levels.WORLDS.find((x) => x.id === 'w7');
  assert.strictEqual(w.name, 'Pup Party');
  assert.strictEqual(w.unlockAfter, 'w6-10');
  assert.strictEqual(w.levels.length, 20);
  const types = new Set();
  for (const l of w.levels) {
    for (const row of l.start) assert.match(row, /^[.#bCPxoOwimSuQ]{8}$/, `${l.id} row "${row}"`);
    assert.ok(l.goal && Core.GOAL_COUNTERS[l.goal.type] && l.goal.moves > 0, `${l.id} has a goal`);
    types.add(l.goal.type);
    const g = Core.createGame(1, { start: l.start, helpers: l.helpers, squirrels: l.squirrels, blower: l.blower, suds: l.suds, goal: l.goal });
    assert.ok(g.goal.n > 0, `${l.id} asks for something`);
    if (l.goal.type === 'pups') assert.ok(g.board.filter((_, i) => g.buried[i] === Core.PUP_UNDER).length >= g.goal.n, `${l.id} has enough lost pups`);
    if (l.goal.type === 'dig') assert.ok(g.buried.filter((v) => v === 1).length >= g.goal.n, `${l.id} has enough buried bones`);
    if (l.goal.type === 'chase') assert.ok(l.squirrels && l.squirrels.returns, `${l.id}'s squirrels come back`);
    const { rows, cols } = Core.fullLines(g.board);
    assert.strictEqual(rows.length + cols.length, 0, `${l.id} starts with a full line`);
    assert.ok(!Core.isGameOver(g), `${l.id} has no legal first move`);
    assert.strictEqual(l.reward.type, l.n % 5 === 0 ? 'dig' : 'bones', l.id);
    assert.ok(Tuning[l.id], `${l.id} is tuned`);
    const [a, b, c] = Levels.starsFor(l);
    assert.ok(a === 0 && b < c, `${l.id} stars: goal, then rising scores`);
  }
  assert.deepStrictEqual([...types].sort(), ['chase', 'clean', 'dig', 'lines', 'pups', 'treats']);
  assert.strictEqual(w.levels[0].note, 'Goals');
});
