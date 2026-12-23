/* node tools/balance.js [runs] [casual|sharp] [case]: how far bots get, and what each table looks like. */
'use strict';
const { play } = require('./bot.js');
const N = +process.argv[2] || 60, skills = process.argv[3] ? [process.argv[3]] : ['casual', 'sharp'], box = process.argv[4], rule = process.argv[5], lamp = +process.argv[6] || 0;
const med = l => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const skill of skills) {
  const t0 = Date.now(), rs = []; for (let i = 0; i < N; i++) rs.push(play(1000 + i * 7919, skill, 24, { box, rule, lamp })); const beat = rs.map(r => r.paid);
  console.log(`\n${skill} ${box || 'garden'} ${rule || ''}: tables paid median ${med(beat)}, best ${Math.max(...beat)}, won ${(rs.filter(r => r.s.won).length / N * 100).toFixed(0)}%  (${((Date.now() - t0) / N).toFixed(0)} ms a run)`); if (process.argv[7]) continue;
  for (let n = 1; n <= 24; n++) { const l = rs.flatMap(r => r.tables.filter(q => q.at === n)); if (l.length < 3) break; const f = k => (l.reduce((a, q) => a + q[k], 0) / l.length).toFixed(1); console.log(`table ${String(n).padStart(2)}  played ${String(l.length).padStart(3)}  lost ${String(Math.round(l.filter(q => q.paid < q.rent).length / l.length * 100)).padStart(3)}%  rent ${String(med(l.map(q => q.rent))).padStart(6)}  paid/rent ${(med(l.map(q => q.paid / q.rent))).toFixed(2)}  per hand ${Math.round(med(l.map(q => q.paid / Math.max(1, q.hands))))}  hands ${f('hands')}  full ${f('full')}  ready ${f('ready')}  cups ${f('cups')}  coins ${f('coins')}`); }
}
