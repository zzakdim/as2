/* node tools/lords.js [runs] [first] [skill] [case] [only,these]: how hard each landlord bites. Every landlord's table that a bot run reaches is
   played again from the same state with each landlord in turn, and with none. Prints JSON: { landlord: [tables, lost, hands, coins left] }. */
'use strict';
const Run = require('../game/run.js'), D = require('../game/data.js'), { play, table } = require('./bot.js');
const [, , N = 20, from = 0, skill = 'sharp', box = 'garden', only] = process.argv, ids = ['none'].concat(only ? only.split(',') : Object.keys(D.LANDLORDS)), out = Object.fromEntries(ids.map(d => [d, [0, 0, 0, 0]]));
const enter = Run.enter; let shots = []; Run.enter = s => { if (Run.boss(s) && s.door) shots.push(JSON.stringify(s)); return enter(s); };
for (let i = +from; i < +from + +N; i++) {
  shots = []; play(9000 + i * 7919, skill, 24, { box });
  for (const q of shots) for (const d of ids) { const s = Run.wake(JSON.parse(q)); s.door.dem = d === 'none' ? [] : [d]; enter(s); let h = 0; table(s, skill !== 'casual', () => h++); const o = out[d]; o[0]++; if (s.over) o[1]++; o[2] += h; o[3] += s.coins; }
}
console.log(JSON.stringify(out));
