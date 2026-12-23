/* node tools/charms.js [runs] [part/of] [case]: what each charm is worth, as extra tables paid when a run starts with it for free. */
'use strict';
const { play } = require('./bot.js'), D = require('../game/data.js');
const N = +process.argv[2] || 60, [part, of] = (process.argv[3] || '0/1').split('/').map(Number), box = process.argv[4] || 'full';
const avg = c => { let a = 0; for (let i = 0; i < N; i++) a += play(5 + i * 104729, 'sharp', 24, { box }, c).paid; return a / N; };
const zero = avg(null); Object.keys(D.CHARMS).filter((_, i) => i % of === part).forEach(c => { const v = avg(c); console.log(`${D.CHARMS[c].tier} ${c.padEnd(9)} ${(v - zero >= 0 ? '+' : '') + (v - zero).toFixed(1)}  (${zero.toFixed(1)})`); });
