/* node tools/balance.js [runs] [casual|sharp]: how far bots get, and what each night looks like. */
'use strict';
const { play } = require('./bot.js'), Run = require('../game/run.js');
const N = +process.argv[2] || 60, skills = process.argv[3] ? [process.argv[3]] : ['casual', 'sharp'];
const med = l => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
for (const skill of skills) {
  const rs = []; for (let i = 0; i < N; i++) rs.push(play(1000 + i * 7919, skill, 24, process.argv[4])); const beat = rs.map(r => r.s.night - 1);
  console.log(`\n${skill}: nights paid median ${med(beat)}, best ${Math.max(...beat)}, reached the end ${(beat.filter(b => b >= Run.LAST).length / N * 100).toFixed(0)}%, tougher doors ${(rs.reduce((a, r) => a + r.brave, 0) / N).toFixed(1)}`);
  for (let n = 1; n <= 20; n++) { const l = rs.flatMap(r => r.nights.filter(q => q.at === n)); if (l.length < 3) break; const f = k => (l.reduce((a, q) => a + q[k], 0) / l.length).toFixed(1); console.log(`night ${String(n).padStart(2)}  played ${String(l.length).padStart(3)}  lost ${String(Math.round(l.filter(q => q.paid < q.rent).length / l.length * 100)).padStart(3)}%  median paid/rent ${(med(l.map(q => q.paid / q.rent))).toFixed(2)}  per hand ${Math.round(med(l.map(q => q.paid / q.hands)))}  hands ${f('hands')}  full ${f('fulls')}  cups ${f('cups')}`); }
  const c = {}; for (const r of rs) for (const x of r.s.charms) (c[x] = c[x] || []).push(r.s.night - 1); console.log(Object.entries(c).filter(([, l]) => l.length > 2).map(([k, l]) => [k, l.length, l.reduce((a, b) => a + b, 0) / l.length]).sort((a, b) => b[2] - a[2]).map(q => `${q[0]} ${q[1]}x ${q[2].toFixed(1)}`).join(', '));
}
