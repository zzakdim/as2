/* node tools/builds.js [runs] [part/of] [case]: how far a sharp bot gets when it commits to one way of building, starting with two of its charms.
   'none' is the same bot with two ordinary charms and no plan. */
'use strict';
const { play, PLANS } = require('./bot.js'); const N = +process.argv[2] || 100, [part, of] = (process.argv[3] || '0/1').split('/').map(Number), box = process.argv[4] || 'full';
[['none', { start: ['match', 'soup'] }], ...Object.entries(PLANS)].filter((_, i) => i % of === part).forEach(([k, P]) => {
  const l = []; for (let i = 0; i < N; i++) l.push(play(31 + i * 104729, 'sharp', 24, { box }, P.start, k === 'none' ? null : k)); const paid = l.map(r => r.paid).sort((a, b) => a - b), pats = {}; for (const r of l) for (const p in r.s.paid) pats[p] = (pats[p] || 0) + r.s.paid[p];
  console.log(k.padEnd(7), 'mean', (paid.reduce((a, b) => a + b, 0) / N).toFixed(1), 'median', paid[N >> 1], 'top tenth', paid[Math.floor(N * 0.9)], 'won', (l.filter(r => r.s.won).length / N * 100).toFixed(0) + '%', ' pays with', Object.entries(pats).sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => q.join(' ')).join(', '));
});
