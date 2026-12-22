const test = require('node:test');
const assert = require('node:assert');
const Core = require('../www/js/core.js');
const Powers = require('../www/js/powers.js');
const { idx, SHAPE_BY_ID } = Core;
const E = '........';
const piece = (g, id) => Core.makePiece(g, SHAPE_BY_ID[id]);
// Fills row r except the given columns, then the test places the last piece.
function fillRow(g, r, skip) { for (let c = 0; c < 8; c++) if (!skip.includes(c) && !g.board[idx(r, c)]) g.board[idx(r, c)] = 1; }

test('buried bones dig up on a line clear, not on a power', () => {
  const g = Core.createGame(1, { start: ['o.......', E, E, E, E, E, E, 'O.......'] });
  assert.strictEqual(g.buried[idx(0, 0)], 1);
  assert.ok(g.board[idx(7, 0)], "'O' is a block over a bone");
  fillRow(g, 0, [7]);
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  const before = g.treatsCollected;
  const res = Core.placePiece(g, 0, 0, 7);
  assert.deepStrictEqual(res.dug, [idx(0, 0)]);
  assert.ok(res.points >= Core.DUG_POINTS);
  assert.strictEqual(g.treatsCollected - before, 2);
  // A power clearing the block over the other bone does not dig it.
  Powers.use('nibble', g, 7, 0);
  assert.strictEqual(g.buried[idx(7, 0)], 1);
});

test('puddles block placement, survive powers, and dry on a line clear', () => {
  const g = Core.createGame(1, { start: ['w.......', E, E, E, E, E, E, E] });
  assert.ok(!Core.canPlace(g.board, SHAPE_BY_ID.dot, 0, 0));
  Powers.use('tailwag', g, 0, 0);
  assert.strictEqual(g.board[0], Core.PUDDLE_COLOR);
  fillRow(g, 0, [7]);
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  Core.placePiece(g, 0, 0, 7);
  assert.strictEqual(g.board[0], 0);
});

test('ice takes one extra clear, mud two', () => {
  const g = Core.createGame(1, { start: ['i.......', 'm.......', E, E, E, E, E, E] });
  for (let round = 1; round <= 3; round++) {
    fillRow(g, 0, [7]); fillRow(g, 1, [7]);
    g.tray = [piece(g, 'i2v'), null, piece(g, 'dot')];
    Core.placePiece(g, 0, 0, 7);
    if (round === 1) { assert.notStrictEqual(g.board[idx(0, 0)], 0); assert.strictEqual(g.armor[idx(0, 0)], 0); assert.strictEqual(g.armor[idx(1, 0)], 1); }
    if (round === 2) { assert.strictEqual(g.board[idx(0, 0)], 0); assert.notStrictEqual(g.board[idx(1, 0)], 0); assert.strictEqual(g.armor[idx(1, 0)], 0); }
    if (round === 3) assert.strictEqual(g.board[idx(1, 0)], 0);
  }
});

test('squirrels warn, then hop; a line through one chases it off', () => {
  const g = Core.createGame(9, { start: ['S.......', E, E, E, E, E, E, E], squirrels: { every: 3, acorns: true } });
  const place = () => { g.tray = [piece(g, 'dot'), null, piece(g, 'dot')]; const free = g.board.findIndex((v, i) => !v && i >= 32); return Core.placePiece(g, 0, Math.floor(free / 8), free % 8); };
  place();
  const warn = place(); // placement 2: warning
  assert.strictEqual(warn.hazard.warned.length, 1);
  const target = warn.hazard.warned[0].to;
  const hop = place(); // placement 3: hop
  assert.strictEqual(hop.hazard.hopped.length, 1);
  assert.strictEqual(g.board[idx(0, 0)], Core.ACORN_COLOR, 'leaves an acorn');
  const at = g.squirrels[0].at;
  assert.strictEqual(g.board[at], Core.SQUIRREL_COLOR);
  // It lands where it warned, unless that cell filled up in the meantime.
  if (g.board[target] === Core.SQUIRREL_COLOR) assert.strictEqual(at, target);
  // Chase it: fill its row around it.
  const r = Math.floor(at / 8);
  for (let c = 0; c < 8; c++) if (!g.board[idx(r, c)]) g.board[idx(r, c)] = 1;
  const k = [...Array(8).keys()].find((c) => g.board[idx(r, c)] === 1);
  g.board[idx(r, k)] = 0;
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  const res = Core.placePiece(g, 0, r, k);
  assert.deepStrictEqual(res.chased, [at]);
  assert.strictEqual(g.squirrels[0].at, -1);
});

test('the Leaf Blower gusts, then pushes a row one cell; the edge block falls off', () => {
  const g = Core.createGame(4, { start: [E, E, E, E, E, E, E, '###.....'], blower: { every: 3 } });
  g.tray = [piece(g, 'dot'), piece(g, 'dot'), piece(g, 'dot')];
  Core.placePiece(g, 0, 0, 0);
  const gust = Core.placePiece(g, 1, 0, 7);
  assert.ok(gust.hazard.gust);
  const before = g.board.filter((v) => v).length;
  const row = gust.hazard.gust.row, dir = gust.hazard.gust.dir;
  const blow = Core.placePiece(g, 2, 3, 3);
  assert.ok(blow.hazard.blown && blow.hazard.blown.row === row && blow.hazard.blown.dir === dir);
  const after = g.board.filter((v) => v).length;
  assert.strictEqual(after, before + 1 - blow.hazard.blown.lost.length);
});

test('blowRow keeps blocks against posts and moves armor with the block', () => {
  const g = Core.createGame(1, { start: [E, E, E, E, E, E, E, 'i#..P#..'] });
  Core.blowRow(g, 7, 1);
  assert.strictEqual(g.board[idx(7, 1)], Core.ICE_COLOR);
  assert.strictEqual(g.armor[idx(7, 1)], 1);
  assert.ok(g.board[idx(7, 2)]);
  assert.strictEqual(g.board[idx(7, 4)], Core.POST_COLOR);
  assert.ok(g.board[idx(7, 6)], 'block after the post moves too');
});

test('Do-Over restores hazards, buried bones and armor', () => {
  const g = Core.createGame(2, { start: ['S..o....', 'i.......', E, E, E, E, E, E], squirrels: { every: 3 } });
  g.tray = [piece(g, 'dot'), piece(g, 'dot'), piece(g, 'dot')];
  const snap = Core.snapshot(g);
  Core.placePiece(g, 0, 5, 5);
  Core.placePiece(g, 1, 5, 6);
  // Change everything the snapshot should bring back.
  g.buried[idx(0, 3)] = 0; g.armor[idx(1, 0)] = 0; g.squirrels[0].at = -1;
  Core.restore(g, snap);
  assert.strictEqual(g.squirrels[0].target, -1);
  assert.strictEqual(g.squirrels[0].at, idx(0, 0));
  assert.strictEqual(g.buried[idx(0, 3)], 1);
  assert.strictEqual(g.armor[idx(1, 0)], 1);
});

test('a chased squirrel comes back after the set number of moves', () => {
  const g = Core.createGame(3, { start: ['S.......', E, E, E, E, E, E, E], squirrels: { every: 3, returns: 6 } });
  fillRow(g, 0, [7]);
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  Core.placePiece(g, 0, 0, 7); // chases it
  assert.strictEqual(g.squirrels[0].at, -1);
  let back = 0;
  for (let k = 1; k <= 6 && !back; k++) {
    g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
    const free = g.board.findIndex((v, i) => !v && i >= 40);
    const res = Core.placePiece(g, 0, Math.floor(free / 8), free % 8);
    if (res.hazard.back.length) back = k;
  }
  assert.strictEqual(back, 6);
  assert.strictEqual(g.board[g.squirrels[0].at], Core.SQUIRREL_COLOR);
});

test('soap suds: they block placing, warn, then spread next to themselves; popping any resets the clock', () => {
  const g = Core.createGame(3, { start: [E, E, E, '...u....', E, E, E, E], suds: { every: 3 } });
  const su = idx(3, 3);
  assert.strictEqual(g.board[su], Core.SUDS_COLOR);
  g.tray = [piece(g, 'dot'), null, null];
  assert.strictEqual(Core.placePiece(g, 0, 3, 3).ok, false, "can't build on suds");
  const place = (r, c) => { g.tray = [piece(g, 'dot'), null, piece(g, 'dot')]; return Core.placePiece(g, 0, r, c); };
  place(7, 0);
  const warn = place(7, 2); // move 2 of 3: the warning
  assert.ok(warn.hazard.foam >= 0);
  const spread = place(7, 4); // move 3: they spread where they warned
  assert.strictEqual(spread.hazard.spread, warn.hazard.foam);
  assert.strictEqual(g.board[warn.hazard.foam], Core.SUDS_COLOR);
  assert.strictEqual(Core.countSuds(g), 2);
  const [a, b] = [Math.floor(spread.hazard.spread / 8), spread.hazard.spread % 8];
  assert.strictEqual(Math.abs(a - 3) + Math.abs(b - 3), 1, 'next to the first suds');
  // A line through suds pops them (points) and the clock starts over.
  place(0, 0);
  for (let c = 0; c < 8; c++) if (!g.board[idx(3, c)]) g.board[idx(3, c)] = 1;
  const k = [...Array(8).keys()].find((c) => g.board[idx(3, c)] === 1);
  g.board[idx(3, k)] = 0;
  const pop = place(3, k);
  assert.ok(pop.popped.includes(su));
  assert.strictEqual(g.suds.timer, 0);
  assert.ok(pop.points >= Core.SUDS_POINTS);
});

test('popping the last suds is squeaky clean (+bonus); powers pop suds too', () => {
  const g = Core.createGame(5, { start: [E, E, E, E, E, E, E, '#######u'], suds: { every: 4 } });
  g.tray = [piece(g, 'dot'), null, piece(g, 'dot')];
  g.board[idx(7, 6)] = 0;
  const res = Core.placePiece(g, 0, 7, 6);
  assert.ok(res.sparkle, 'all suds gone');
  assert.ok(res.points >= Core.CLEAN_POINTS + Core.SUDS_POINTS);
  const h = Core.createGame(5, { start: [E, E, E, '..uu....', E, E, E, E], suds: { every: 4 } });
  const before = h.score;
  const pr = Powers.use('dig', h, 3, 3);
  assert.strictEqual(Core.countSuds(h), 0);
  assert.ok(pr.sparkle, 'a power that pops the last suds is squeaky clean too');
  assert.strictEqual(h.score - before, 2 * Core.SUDS_POINTS + Core.CLEAN_POINTS, 'suds points + clean bonus from a power');
});

test('suds never spread on a move that popped some, and stop once none are left', () => {
  const g = Core.createGame(8, { start: [E, E, E, E, E, E, E, 'u.......'], suds: { every: 2 } });
  g.board[idx(7, 0)] = 0; // gone (as if a power popped it)
  for (let k = 0; k < 6; k++) { g.tray = [piece(g, 'dot'), null, piece(g, 'dot')]; const res = Core.placePiece(g, 0, 0, k); assert.strictEqual(res.hazard.spread, -1); }
});
