/* Finds the days of the Daily Tide that are too hard, and shuffles those again until they are fair.
     node tools/days.js 2026-12-31 500        from this date, this many days
   Each day gets six tries from two kinds of test player (tools/spender.js). It is fair when someone takes three castles and the six take
   two on average. Prints the line for AGAIN in game/run.js. Run it again after any change to charms, creatures or opponents. */
const { execFile } = require('child_process'), os = require('os'), [,, from, count] = process.argv, DAY = 864e5, SIZE = 25;
const keys = Array.from({ length: +count }, (_, i) => new Date(Date.parse(from) + i * DAY).toISOString().slice(0, 10));
const play = (list, who, again) => new Promise((done, fail) => execFile(process.execPath, [__dirname + '/spender.js', 'days', String(list.length), who], { maxBuffer: 1e8, env: { ...process.env, DAILY: 1, LIST: 1, MAXL: 8, TRY: again, DAYS: list.join(',') } }, (e, out) => (e ? fail(e) : done(out.split('\n').filter(l => /^20/.test(l)).map(l => l.split(' '))))));
async function rate(list) { // list of key:shuffles
  const jobs = [], got = {}; for (let i = 0; i < list.length; i += SIZE) for (const who of ['avg', 'lin']) for (const t of [1, 2, 3]) jobs.push([list.slice(i, i + SIZE), who, t]);
  await Promise.all(Array.from({ length: os.cpus().length }, async () => { while (jobs.length) for (const [k, n] of await play(...jobs.shift())) (got[k] = got[k] || []).push(+n); })); return got;
}
(async () => {
  const again = {}, end = {}; let left = keys;
  for (let n = 0; left.length && n < 8; n++) { const got = await rate(left.map(k => `${k}:${n}`)), bad = left.filter(k => Math.max(...got[k]) < 3 || got[k].reduce((a, b) => a + b, 0) < 12); for (const k of left) { again[k] = n; end[k] = got[k]; } console.error(`shuffle ${n}: ${bad.length} of ${left.length} too hard`); left = bad; }
  const all = Object.values(end).flat(); console.error([0, 1, 2, 3, 4].map(c => `${c} castles ${(100 * all.filter(x => x === c).length / all.length).toFixed(0)}%`).join('  '), left.length ? `never fair: ${left}` : '');
  console.log(`  const AGAIN = { ${keys.filter(k => again[k]).map(k => `'${k}': ${again[k]}`).join(', ')} };`);
})();
