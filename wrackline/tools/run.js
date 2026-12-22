/* Plays Tide Runs with bots and prints how far they get. node tools/run.js [runs] [kind of player] [pail or gull]
   casual thinks slowly and picks at random; keen thinks fast, aims the bucket well, prefers rank-ups once its hand is good, and takes the tougher opponents.
   casual never throws the bucket.
   masher taps whatever lights up, which is how many people really play. */
const S = require('../game/sim.js'), N = +process.argv[2] || 40, R = S.run, only = process.argv[3];
const MINDS = { casual: { think: 1.7, smart: 0, greed: 0.3 }, steady: { think: 1, smart: 0.6, greed: 0.3 }, keen: { think: 0.5, smart: 1, greed: 0.3, bold: true }, masher: { think: 0.35, smart: 0.5, greed: 0, mash: true } };
if (!only || only === 'all') { // one process per kind of player
  const { spawn } = require('child_process'); for (const k of Object.keys(MINDS)) spawn(process.execPath, [__filename, N, k, process.argv[4]], { stdio: 'inherit' }); return;
}
const m = MINDS[only], got = [], mins = [], reach = {}, fell = {}, lengths = []; let stuck = 0;
for (let i = 0; i < N; i++) {
  const s = R.create(i * 101 + 9, process.argv[4]), dice = { rng: i * 7 + 1 }; let me = S.brain(m), foe = null;
  while (s.run.level < 40) {
    if (s.over) { if (s.over.winner) break; lengths.push(s.t); R.advance(s); continue; }
    if (s.run.phase === 'pick') { const o = s.run.offer; let k = Math.floor(S.rnd(dice) * o.cards.length); if (o.kind === 'unit' && s.run.hand.length > 3 && S.rnd(dice) < m.smart) { const j = o.cards.findIndex(c => s.run.hand.includes(c)); if (j >= 0) k = j; } R.choose(s, k); continue; }
    if (s.run.phase === 'stall') { for (let k = 0; k < s.run.stock.length; k++) if (S.rnd(dice) < 0.6) R.buy(s, k); R.leave(s); continue; }
    if (s.run.phase === 'vs') { if (m.bold) R.path(s, 1); foe = S.brain(s.run.foe); me = S.brain(m); R.ready(s); }
    if (S.count(s, 0) > 2 && R.canChest(s) && S.rnd(dice) < 0.03) { R.chest(s); continue; }
    if (m.mash) { if ((me.wait -= S.DT) <= 0) { me.wait = m.think; const ok = s.sides[0].hand.filter(k => !S.whyNot(s, 0, k)); if (ok.length) S.send(s, 0, ok[Math.floor(S.rnd(dice) * ok.length)]); } } else S.think(s, 0, me); S.think(s, 1, foe); S.step(s); s.ev.length = 0; if (s.t > 900) { stuck++; break; }
  }
  const c = R.beaten(s), f = s.run.foe, key = f.boss || f.style; got.push(c); mins.push((s.run.time + s.t) / 60); fell[key] = (fell[key] || 0) + 1;
  for (const k of [...Object.keys(s.run.mods[0]), ...s.run.hand]) (reach[k] = reach[k] || []).push(c);
}
const sort = l => l.sort((a, b) => a - b), q = (l, f) => l[Math.min(l.length - 1, Math.floor(l.length * f))], mean = l => l.reduce((a, b) => a + b, 0) / l.length; sort(got); sort(mins); sort(lengths);
console.log(`${only}: ${got.join(' ')}\n  levels beaten ${q(got, .1)}/${q(got, .5)}/${q(got, .9)} (10/50/90), run ${q(mins, .5).toFixed(1)} min, level ${Math.round(q(lengths, .5))} s (90%: ${Math.round(q(lengths, .9))} s), stuck ${stuck}\n  lost to ${JSON.stringify(fell)}`);
if (only === 'steady') console.log(Object.entries(reach).sort((a, b) => mean(b[1]) - mean(a[1])).map(([k, l]) => `${k} ${mean(l).toFixed(1)} (${l.length})`).join('  '));
