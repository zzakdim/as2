// Compares buddy powers on the same games: the greedy bot plays Endless, using the power whenever it's stuck.
// Every power plays the same seeds, so the only difference is the power.
//   node tools/powersim.mjs [games=300] [charges=3]
// Prints, per power: extra moves and score over a pup with no power, and how often a use got the bot moving again.
import { createRequire } from 'node:module';
import { bestMove } from './botlib.mjs';
const require = createRequire(import.meta.url);
const Core = require('../www/js/core.js');
const Powers = require('../www/js/powers.js');
const Pups = require('../www/js/pups.js');
const S = Core.SIZE;
const GAMES = Number(process.argv[2] || 300), CHARGES = Number(process.argv[3] || 3);

// Where to aim a targeted power: the tap that leaves a move, clearing the most cells.
function aim(g, id) {
  const p = Powers.POWERS[id];
  if (!p.target) return [0, 0];
  let best = null;
  for (let r = 0; r < S; r++) for (let c = 0; c < S; c++) {
    if (!Powers.validTarget(id, g, r, c)) continue;
    if (p.target === 'row' && c) continue;
    if (p.target === 'col' && r) continue;
    const n = Powers.previewCells(id, g, r, c).length;
    if (!best || n > best.n) best = { r, c, n };
  }
  return best ? [best.r, best.c] : [0, 0];
}

function play(id, seed) {
  const g = Core.createGame(seed);
  let charges = id ? CHARGES : 0, uses = 0, rescues = 0, moves = 0;
  for (; moves < 2000; moves++) {
    let m = bestMove(g);
    while (!m && charges > 0) {
      charges--;
      if (id === 'guardian') Core.revive(g);
      else if (Powers.canUse(id, g)) { const [r, c] = aim(g, id); Powers.use(id, g, r, c); }
      uses++;
      m = bestMove(g);
      if (m) rescues++;
    }
    if (!m) break;
    Core.placePiece(g, m.t, m.r, m.c);
  }
  return { moves, score: g.score, uses, rescues };
}

const base = { moves: 0, score: 0 };
for (let s = 1; s <= GAMES; s++) { const r = play(null, s); base.moves += r.moves; base.score += r.score; }
const extra = process.env.VARIANTS ? await import(process.env.VARIANTS) : null;
const owner = Object.fromEntries(Pups.ROSTER.map((p) => [p.power, p]));
const rows = [];
for (const [id, p] of Object.entries(Powers.POWERS)) {
  if (p.reserved) continue;
  let moves = 0, score = 0, uses = 0, rescues = 0;
  for (let s = 1; s <= GAMES; s++) { const r = play(id, s); moves += r.moves; score += r.score; uses += r.uses; rescues += r.rescues; }
  rows.push({ id, tier: p.tier, pup: owner[id] ? owner[id].name : '-', moves: (moves - base.moves) / GAMES, score: (score - base.score) / GAMES, rescue: uses ? rescues / uses : 0 });
}
console.log(`${GAMES} games, ${CHARGES} charges, no-power bot: ${(base.moves / GAMES).toFixed(0)} moves, ${(base.score / GAMES).toFixed(0)} points\n`);
console.log('tier  power          pup            +moves  +score  rescues');
rows.sort((a, b) => a.tier - b.tier || b.moves - a.moves);
for (const r of rows) console.log(`${r.tier}     ${r.id.padEnd(14)} ${r.pup.padEnd(14)} ${r.moves.toFixed(1).padStart(6)} ${r.score.toFixed(0).padStart(7)}  ${(r.rescue * 100).toFixed(0).padStart(5)}%`);
