// Balance check: plays bot games and prints who wins and how.
// Run: node hidden_role/tools/sim.js [games per size] [key=value ...]
const E = require('../game/engine.js'), B = require('../game/bots.js'), R = require('../game/rules.js');
function play(n, rules, seed) {
  const S = E.newGame({ n, rules, seed }), r = { rng: seed * 7919 + 1 }, rnd = () => E.rand(r);
  for (let step = 0; S.phase !== 'over'; step++) {
    if (step > 20000) throw new Error('stuck in ' + S.phase + ' seed ' + seed + ' ' + JSON.stringify(rules));
    const order = [...Array(n).keys()].sort(() => rnd() - 0.5);
    for (const p of order) {
      const a = S.out[p] ? null : B.decide(E.view(S, p), rnd);
      if (!a) continue;
      const err = E.act(S, p, a);
      if (err) throw new Error(`bot ${p} ${JSON.stringify(a)} in ${S.phase}: ${err}`);
      break;
    }
  }
  return S;
}
module.exports = { play };
if (require.main === module) {
  const games = +process.argv[2] || 1000, rules = {};
  for (const kv of process.argv.slice(3)) { const [k, v] = kv.split('='); rules[k] = v === 'true' ? true : v === 'false' ? false : isNaN(v) ? v : +v; }
  for (let n = R.MIN; n <= R.MAX; n++) {
    const why = {}; let secret = 0, rounds = 0, eagles = 0;
    for (let i = 0; i < games; i++) {
      const S = play(n, rules, i + 1);
      if (S.result.winner === 'secret') secret++;
      why[S.result.why] = (why[S.result.why] || 0) + 1; rounds += S.round; eagles += S.history.filter((h) => h.letter === 'eagle').length;
    }
    const pc = (x) => Math.round(100 * x / games) + '%';
    console.log(`${n} players: secret side wins ${pc(secret)}, ${(rounds / games).toFixed(1)} rounds, ${(eagles / games).toFixed(1)} eagles |`, Object.entries(why).map(([k, x]) => k + ' ' + pc(x)).join(', '));
  }
}
