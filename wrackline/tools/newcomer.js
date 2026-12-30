/* Someone's very first run, played badly: every few seconds they tap some creature they can afford, and now and then the bucket.
   The other tools' players almost never lose early levels, so they can't show whether level 1 to 3 is kind to a newcomer.
     node tools/newcomer.js 150          runs per speed
   Prints, for each gap between taps, how often each level is won at the first try, and how long the fight takes. */
const S = require('../game/sim.js'), R = S.run, N = +process.argv[2] || 150;
for (const gap of [2, 3.5, 5, 7]) {
  const L = {};
  for (let i = 0; i < N; i++) {
    const s = R.create(i * 211 + 77, 'pail', 'pip', 0, 'bucket', true), d = { rng: i * 7 + 1 }; let foe = null, tap = 0, pail = 0;
    while (s.run.level < 5) {
      if (s.over) { const l = L[s.run.level] = L[s.run.level] || { n: 0, won: 0, t: [] }, won = s.over.winner === 0; l.n++; if (won) l.won++; l.t.push(s.t); if (won) { R.advance(s, []); continue; } break; }
      if (s.run.phase === 'pick') { R.choose(s, Math.floor(S.rnd(d) * s.run.offer.cards.length)); continue; }
      if (s.run.phase === 'stall') { R.leave(s); continue; }
      if (s.run.phase === 'vs') { foe = S.brain(s.run.foe); R.ready(s); tap = 3 + gap; pail = 20; continue; }
      if (s.t >= tap) { const can = s.sides[0].hand.filter(k => !S.whyNot(s, 0, k)); if (can.length) S.send(s, 0, can[Math.floor(S.rnd(d) * can.length)]); tap = s.t + gap * (0.6 + 0.8 * S.rnd(d)); }
      if (s.t >= pail) { const a = S.aim(s, 0); if (a) S.power(s, 0, a.x, a.y); pail = s.t + 15; }
      S.think(s, 1, foe); S.step(s); s.ev.length = 0; if (s.t > 900) break;
    }
  }
  console.log(`a tap every ${gap} s: ` + Object.entries(L).map(([k, l]) => { l.t.sort((a, b) => a - b); return `L${k} won ${Math.round(100 * l.won / l.n)}% of ${l.n}, ${Math.round(l.t[l.t.length >> 1])} s (longest tenth ${Math.round(l.t[Math.floor(l.t.length * 0.9)])} s)`; }).join(' | '));
}
