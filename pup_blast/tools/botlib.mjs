// Shared bot player for tools/bot.mjs (tuning) and tools/genlevels.mjs (level checks).
// A greedy bot (no lookahead) stands in for an average player.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const Core = require('../www/js/core.js');
const Powers = require('../www/js/powers.js');
const S = Core.SIZE;

// Buddies the bot can bring. bonus = bond score bonus.
export const BUDDIES = {
  starter: { power: 'fetch', charges: 1, bonus: 0 }, // Mochi, level 1, no bond
  mid: { power: 'dig', charges: 3, bonus: 0.12 }, // a rare at level 3, Bond 5
  maxEpic: { power: 'cannonball', charges: 5, bonus: 0 }, // a maxed epic, no bond
  maxBond: { power: 'cannonball', charges: 5, bonus: 0.27 }, // a maxed epic at Bond 10
};

// Empty cells boxed in on 3+ sides are hard to ever fill; the bot avoids making them.
function trapped(board) {
  let n = 0;
  for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
    if (board[r * S + c]) continue;
    let walls = 0;
    if (r === 0 || board[(r - 1) * S + c]) walls++;
    if (r === S - 1 || board[(r + 1) * S + c]) walls++;
    if (c === 0 || board[r * S + c - 1]) walls++;
    if (c === S - 1 || board[r * S + c + 1]) walls++;
    if (walls >= 3) n++;
  }
  return n;
}

export function bestMove(g) {
  let best = null;
  g.tray.forEach((p, t) => {
    if (!p) return;
    for (let r = 0; r <= S - p.h; r++) for (let c = 0; c <= S - p.w; c++) {
      if (!Core.canPlace(g.board, p, r, c)) continue;
      const b = g.board.slice();
      for (const [dr, dc] of p.cells) b[(r + dr) * S + c + dc] = 1;
      const { rows, cols } = Core.fullLines(b);
      const keep = (i) => (Core.isFixed({ board: g.board }, i) ? g.board[i] : 0);
      for (const rr of rows) for (let k = 0; k < S; k++) b[rr * S + k] = keep(rr * S + k);
      for (const cc of cols) for (let k = 0; k < S; k++) b[k * S + cc] = keep(k * S + cc);
      const filled = b.reduce((a, v, i) => a + (v && !Core.isFixed({ board: b }, i) ? 1 : 0), 0);
      const score = (rows.length + cols.length) * 40 - trapped(b) * 12 - filled * 1.5 + p.cells.length;
      if (!best || score > best.score) best = { t, r, c, score };
    }
  });
  return best;
}

// Uses the buddy's power: Fetch re-deals; an area power goes where it clears the most.
function usePower(g, b) {
  if (b.power === 'fetch') { Powers.use('fetch', g); return; }
  let best = null;
  for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
    const n = Powers.previewCells(b.power, g, r, c).length;
    if (!best || n > best.n) best = { r, c, n };
  }
  Powers.use(b.power, g, best.r, best.c);
}

let last = null; // the most recent game, for tools that want more than the score (eventsim.mjs)
export const lastGame = () => last;
export function play(level, kind, seed) {
  const b = BUDDIES[kind];
  const g = Core.createGame(seed, { start: level.start, helpers: level.helpers, squirrels: level.squirrels, blower: level.blower, suds: level.suds, scoreBonus: b.bonus, assist: process.env.ASSIST ? Number(process.env.ASSIST) : undefined }); // ASSIST=0.8 to measure the piece help; tuning runs without it
  let charges = b.charges;
  let moves = 0;
  for (; moves < 3000; moves++) {
    const m = bestMove(g);
    if (!m) {
      if (charges-- > 0) { usePower(g, b); continue; }
      break;
    }
    Core.placePiece(g, m.t, m.r, m.c);
  }
  last = g;
  return { score: g.score, moves, freed: !!(g.crate && g.crate.freed), dug: g.bonesDug, chased: g.squirrelsChased };
}

// Goal levels (level.goal): the bot looks one move ahead and prefers moves that advance the goal,
// then falls back on the usual board-keeping. It stops when the goal is met or the moves run out.
function boardValue(g) {
  const filled = g.board.reduce((a, v, i) => a + (v && !Core.isFixed(g, i) ? 1 : 0), 0);
  return -trapped(g.board) * 12 - filled * 1.5;
}
// Cells the goal wants cleared; the bot likes rows and columns through them that are nearly full.
const GOAL_CELLS = {
  pups: (g, i) => g.buried[i] === Core.PUP_UNDER,
  dig: (g, i) => g.buried[i] === 1,
  suds: (g, i) => g.board[i] === Core.SUDS_COLOR,
  clean: (g, i) => g.board[i] === Core.SUDS_COLOR,
  chase: (g, i) => g.board[i] === Core.SQUIRREL_COLOR,
  treats: (g, i) => !!g.treats[i],
};
function goalPull(g) {
  const want = GOAL_CELLS[g.goal.type];
  if (!want) return 0;
  const rowFill = [], colFill = [];
  for (let k = 0; k < S; k++) {
    let r = 0, c = 0;
    for (let j = 0; j < S; j++) { if (g.board[k * S + j]) r++; if (g.board[j * S + k]) c++; }
    rowFill.push(r / S); colFill.push(c / S);
  }
  let v = 0;
  for (let i = 0; i < S * S; i++) if (want(g, i)) v += Math.max(rowFill[Math.floor(i / S)], colFill[i % S]) ** 3;
  return v;
}
export function bestGoalMove(g) {
  const have0 = Core.goalState(g).have;
  let best = null;
  g.tray.forEach((p, t) => {
    if (!p) return;
    for (let r = 0; r <= S - p.h; r++) for (let c = 0; c <= S - p.w; c++) {
      if (!Core.canPlace(g.board, p, r, c)) continue;
      const snap = Core.snapshot(g);
      const res = Core.placePiece(g, t, r, c);
      const st = Core.goalState(g);
      const score = (st.have - have0) * 300 + (st.done ? 5000 : 0) + res.lines * 40 + boardValue(g) + goalPull(g) * 40 + p.cells.length - (res.gameOver ? 2000 : 0);
      Core.restore(g, snap);
      if (!best || score > best.score) best = { t, r, c, score };
    }
  });
  return best;
}
export function playGoal(level, kind, seed) {
  const b = BUDDIES[kind];
  const g = Core.createGame(seed, { start: level.start, helpers: level.helpers, squirrels: level.squirrels, blower: level.blower, suds: level.suds, goal: level.goal, scoreBonus: b.bonus });
  let charges = b.charges;
  for (let guard = 0; guard < 500; guard++) {
    const st = Core.goalState(g);
    if (st.done || st.out) break;
    const m = bestGoalMove(g);
    if (!m) {
      if (charges-- > 0) { usePower(g, b); continue; }
      break;
    }
    Core.placePiece(g, m.t, m.r, m.c);
  }
  const st = Core.goalState(g);
  if (st.done) Core.goalBonus(g);
  last = g;
  return { score: g.score, done: st.done, left: st.left, have: st.have };
}
