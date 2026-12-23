// Bot playtester: plays every level many times and reports pass and 3-star rates.
// The bot (tools/botlib.mjs) is greedy, with no lookahead, and brings one of these buddies:
//   starter = Mochi at level 1 (Fetch x1)            mid     = a level-3 rare at Bond 5 (Dig x3, +12%)
//   maxEpic = a maxed epic (Cannonball x5)           maxBond = a maxed epic at Bond 10 (Cannonball x5, +27%)
// Usage: node tools/bot.mjs [games per level] [world id] [first level] [last level]
//        node tools/bot.mjs tune [games per level] [world id ...]  -> updates www/js/tuning.js
// Tuning sets each level's stars from bot score percentiles. Worlds 1 and 2 are set so basic pups
// and patience clear them; from World 3 on, 3 stars assume a maxed, fully bonded pup, and from
// World 4 on, even 1 star assumes a leveled rare.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { play, playGoal } from './botlib.mjs';
const require = createRequire(import.meta.url);
const Levels = require('../www/js/levels.js');
const Tuning = require('../www/js/tuning.js');

const TUNE = process.argv[2] === 'tune';
const N = Number(process.argv[TUNE ? 3 : 2] || 30);
const TUNE_WORLDS = TUNE ? (process.argv.slice(4).length ? process.argv.slice(4) : Levels.WORLDS.map((w) => w.id)) : [];
const WORLD = TUNE ? null : process.argv[3] || 'w1';
const FROM = Number(process.argv[4] || 1), TO = Number(process.argv[5] || 40);

// Share of bot runs that should FAIL each star, and which buddy each star is measured against.
// Humans plan ahead and beat this greedy bot, so real pass rates will run higher than the bot's.
function quantiles(level) {
  const n = level.n;
  const band = (a, b, c, d) => (n <= 10 ? a : n <= 20 ? b : n <= 30 ? c : d);
  // Dig-reward levels a touch harder, the level after a breather. 1 star stays easy: the share of
  // bot runs that miss it is small everywhere. 3 stars is the real challenge.
  const nudge = (one) => Math.max(0.02, n % 5 === 0 ? one + 0.04 : n % 5 === 1 && n > 1 ? one - 0.03 : one);
  switch (level.world) {
    case 'w1': // Living Room: 1 star almost a given; 3 stars reachable for most runs with a starter
      if (n === 1) return { one: 0.02, oneFrom: 'starter', three: 0.2, threeFrom: 'starter' }; // the first level is a quick win
      return { one: nudge(band(0.04, 0.06, 0.1, 0.13)), oneFrom: 'starter', three: n < 40 ? band(0.3, 0.42, 0.5, 0.6) : 0.72, threeFrom: n <= 30 ? 'starter' : 'mid' };
    case 'w2': // Dog Park opens after Living Room 10, with a starter pup
      return { one: nudge(band(0.05, 0.08, 0.11, 0.14)), oneFrom: 'starter', three: n < 40 ? band(0.35, 0.45, 0.55, 0.65) : 0.75, threeFrom: n <= 20 ? 'starter' : 'mid' };
    case 'w3': // Beach: 1 star still a starter's; 3 stars want a leveled pup
      return { one: nudge(band(0.07, 0.1, 0.14, 0.18)), oneFrom: 'starter', three: n < 40 ? band(0.4, 0.5, 0.6, 0.68) : 0.8, threeFrom: 'mid' };
    case 'w4': // Snowy Hill: 1 star assumes a leveled rare
      return { one: nudge(band(0.09, 0.12, 0.16, 0.2)), oneFrom: 'mid', three: n < 40 ? band(0.45, 0.55, 0.65, 0.72) : 0.85, threeFrom: 'mid' };
    default: // Autumn Backyard, Bath Time
      return { one: nudge(band(0.1, 0.14, 0.18, 0.22)), oneFrom: 'mid', three: n < 40 ? band(0.5, 0.6, 0.7, 0.78) : 0.88, threeFrom: n <= 20 ? 'mid' : 'maxEpic' };
  }
}
const at = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))];
const r50 = (x) => Math.max(50, Math.round(x / 50) * 50);
const runs = (level, kind) => Array.from({ length: N }, (_, k) => play(level, kind, 1000 + k * 7919).score).sort((a, b) => a - b);
const rate = (arr, t) => Math.round((100 * arr.filter((x) => x >= t).length) / arr.length);
// Goal levels (World 7): 1 star is reaching the goal at all; stars 2 and 3 are scores (with the
// moves-left bonus) among runs that reached it. 2 stars: a typical starter win. 3 stars: a good
// win with a leveled pup. Failed runs count as 0.
const goalRuns = (level, kind) => Array.from({ length: N }, (_, k) => { const r = playGoal(level, kind, 1000 + k * 7919); return r.done ? r.score : 0; }).sort((a, b) => a - b);
function goalStars(level) {
  const s = goalRuns(level, 'starter'), m = goalRuns(level, 'mid');
  const won = (arr) => arr.filter((x) => x > 0);
  const two = r50(at(won(s), 0.5)), three = Math.max(r50(at(won(m), 0.8)), two + 100);
  return { stars: [0, two, three], s, m };
}
const goalLine = (level, g) => `${String(level.n).padStart(2)} ${level.name.padEnd(22)} ${level.goal.type.padEnd(6)} ${String(level.goal.moves).padStart(2)} moves  2★ ${String(g.stars[1]).padStart(5)} 3★ ${String(g.stars[2]).padStart(5)}  starter win ${String(rate(g.s, 1)).padStart(3)}% 3★ ${String(rate(g.s, g.stars[2])).padStart(3)}%  mid win ${String(rate(g.m, 1)).padStart(3)}% 3★ ${String(rate(g.m, g.stars[2])).padStart(3)}%`;

if (TUNE) {
  const out = Object.assign({}, Tuning);
  for (const world of Levels.WORLDS.filter((w) => TUNE_WORLDS.includes(w.id))) {
    console.log(`== ${world.name}`);
    for (const level of world.levels) {
      if (level.goal) { const g = goalStars(level); out[level.id] = g.stars; console.log(goalLine(level, g)); continue; }
      const q = quantiles(level);
      const scores = {};
      for (const kind of new Set([q.oneFrom, q.threeFrom, 'starter'])) scores[kind] = runs(level, kind);
      const t1 = r50(at(scores[q.oneFrom], q.one));
      const t3 = Math.max(r50(at(scores[q.threeFrom], q.three)), t1 + 100);
      const t2 = Math.min(Math.max(r50(Math.sqrt(t1 * t3)), t1 + 50), t3 - 50);
      out[level.id] = [t1, t2, t3];
      const s = scores.starter, m = scores[q.threeFrom];
      console.log(`${String(level.n).padStart(2)} ${level.name.padEnd(22)} ${String(t1).padStart(5)} / ${String(t2).padStart(5)} / ${String(t3).padStart(5)}  starter pass ${String(rate(s, t1)).padStart(3)}% 3★ ${String(rate(s, t3)).padStart(2)}%  ${q.threeFrom} pass ${String(rate(m, t1)).padStart(3)}% 3★ ${String(rate(m, t3)).padStart(3)}%${q.oneFrom !== 'starter' && q.oneFrom !== q.threeFrom ? `  ${q.oneFrom} pass ${rate(scores[q.oneFrom], t1)}%` : ''}`);
    }
  }
  const order = Levels.LEVELS.map((l) => l.id).filter((id) => out[id]);
  const body = order.map((id) => `    '${id}': [${out[id].join(', ')}],`).join('\n');
  writeFileSync(new URL('../www/js/tuning.js', import.meta.url), `// Generated by tools/bot.mjs tune (${N} bot runs per level per buddy). Do not edit by hand:
// re-run the tuner after changing a level. [1 star, 2 stars, 3 stars]
(function (root) {
  'use strict';
  const LevelTuning = {
${body}
  };
  root.PB = root.PB || {};
  root.PB.LevelTuning = LevelTuning;
  if (typeof module !== 'undefined' && module.exports) module.exports = LevelTuning;
})(typeof globalThis !== 'undefined' ? globalThis : this);
`);
  console.log('wrote www/js/tuning.js');
  process.exit(0);
}

const reportWorld = Levels.WORLDS.find((w) => w.id === WORLD);
if (!reportWorld) {
  console.error(`Unknown world "${WORLD}". Worlds: ${Levels.WORLDS.map((w) => w.id).join(', ')}`);
  process.exit(1);
}
for (const level of reportWorld.levels.slice(FROM - 1, TO)) {
  if (level.goal) { const g = goalStars(level); g.stars = Levels.starsFor(level); console.log(goalLine(level, g)); continue; }
  const [t1, , t3] = Levels.starsFor(level);
  const cols = ['starter', 'mid', 'maxBond'].map((kind) => {
    const s = runs(level, kind);
    return `${kind} ${String(rate(s, t1)).padStart(3)}% pass ${String(rate(s, t3)).padStart(3)}% 3★ med ${String(s[Math.floor(N / 2)]).padStart(6)}`;
  });
  console.log(`${String(level.n).padStart(2)} ${level.name.padEnd(22)} 1★ ${String(t1).padStart(5)} 3★ ${String(t3).padStart(6)} | ${cols.join(' | ')}`);
}
