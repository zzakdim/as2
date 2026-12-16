// How fast the event track fills: lines cleared per run by the greedy bot (tools/botlib.mjs), which
// plays worse than people do. Usage: node tools/eventsim.mjs [runs per level]
import { createRequire } from 'node:module';
import { play, lastGame } from './botlib.mjs';
const require = createRequire(import.meta.url);
const Levels = require('../www/js/levels.js');
const Event = require('../www/js/event.js');

const N = Number(process.argv[2] || 10);
const ev = Event.EVENTS[0];
const lines = [];
for (const w of Levels.WORLDS.slice(0, 2)) {
  for (const l of w.levels.slice(0, 20)) for (let s = 1; s <= N; s++) { play(l, 'starter', s * 7919 + l.n); lines.push(lastGame().linesCleared); }
}
lines.sort((a, b) => a - b);
const q = (p) => lines[Math.floor(p * (lines.length - 1))];
const mean = lines.reduce((a, b) => a + b, 0) / lines.length;
console.log(`${lines.length} early-level runs: lines per run median ${q(0.5)}, p25 ${q(0.25)}, p75 ${q(0.75)}, mean ${mean.toFixed(1)}`);
for (const st of ev.track) console.log(`${String(st.at).padStart(4)} ${ev.perLine === 1 ? 'snowflakes' : 'points'} ≈ ${Math.ceil(st.at / (mean * ev.perLine))} runs${st.pup ? '  (Flurry copy)' : ''}`);
