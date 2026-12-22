// Bot-vs-bot simulation: how often does the helped seat win at each step and assist setting?
// Run: node mahjong/proto/sim.js [rounds=300] [steps=12345]
const MJ = require('./engine.js');
const B = require('./bots.js');
function playRound(step, seed, assistOf) {
  const s = MJ.newRound(step, seed, { dealer: seed % 4 });
  const a = assistOf ? assistOf() : null;
  if (a) s.assist = { seat: 0, luck: a.luck };
  let guard = 0;
  while (s.phase !== 'over' && guard++ < 2000) {
    const seats = s.phase === 'turn' ? [s.turn] : [0, 1, 2, 3];
    for (const p of seats) {
      if (s.phase === 'over') break;
      const isHuman = p === 0;
      const act = B.decide(s, p, isHuman ? null : (a ? { ...a, seat: 0 } : null));
      if (act) MJ.act(s, p, act);
    }
  }
  if (guard >= 2000) throw new Error('stuck');
  return s;
}
module.exports = { playRound };
if (require.main === module) {
  const N = +(process.argv[2] || 300);
  for (const step of (process.argv[3] || '12345').split('').map(Number)) {
    const t0 = Date.now();
    let w0 = 0, draws = 0, moves = 0, fans = 0, wins = 0;
    for (let i = 0; i < N; i++) { const s = playRound(step, 1000 + i); if (s.result.winner === 0) w0++; if (s.result.winner === null) draws++; else { wins++; fans += s.result.fan; } moves += s.moves; }
    // with the controller chasing the target
    const target = B.TARGETS[step]; const hist = []; let wa = 0;
    for (let i = 0; i < N; i++) { const s = playRound(step, 5000 + i, () => B.assistFor(hist, target)); const won = s.result.winner === 0 ? 1 : 0; hist.push(won); wa += won; }
    console.log(`step ${step}: even ${(w0 / N * 100).toFixed(0)}% seat0, draws ${(draws / N * 100).toFixed(0)}%, ${(moves / N).toFixed(0)} moves, avg fan ${(fans / Math.max(1, wins)).toFixed(1)} | assisted ${(wa / N * 100).toFixed(0)}% (target ${target * 100}%) | ${((Date.now() - t0) / N / 2).toFixed(1)} ms/round`);
  }
}
