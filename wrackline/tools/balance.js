/* Plays bots against each other and prints win rates. node tools/balance.js [matches]
   Each part runs in its own process, side by side. */
const S = require('../game/sim.js');
const N = +process.argv[2] || 60, PART = process.argv[3];
const EVEN = { smart: 1, greed: 0.5, think: 0.7 };
/* Stands in for a quick human: sends the newest thing it can afford or a crab, and saves up once it has six out. */
function tapper(s, m) {
  m.w = (m.w || 0) - S.DT; if (m.w > 0) return; m.w = 0.6; const p = s.sides[0];
  if (S.canGrow(s, 0)) { S.grow(s, 0, p.tier % 2); return; }
  if (s.tide.phase === 'low' && s.tide.left < 3 && S.send(s, 0, 'breakwater')) return;
  if (p.tier < 3 && S.count(s, 0) > 5 && p.shells > S.growCost(s, 0) * 0.5) return;
  const ok = p.hand.filter(k => !S.whyNot(s, 0, k)); if (ok.length) S.send(s, 0, S.rnd(s) < 0.5 ? ok[ok.length - 1] : ok[0]);
}
/* People throw the bucket a little late and a little wide. */
function toss(s) {
  if (s.sides[0].bucket > -1.5) return; const foes = s.units.filter(u => u.side && u.type !== 'breakwater'); if (foes.length < 2) return; const u = foes[Math.floor(S.rnd(s) * foes.length)]; S.splash(s, 0, u.x + (S.rnd(s) - 0.5) * 30, u.y + (S.rnd(s) - 0.2) * 24);
}
const move = (s, side, b) => { if (b.tap || !b.smart) toss(s); if (b.tap) tapper(s, b); else S.think(s, side, b); };
function play(seed, a, b, opt) {
  const s = S.create(seed, opt); let guard = 30 * 900;
  while (!s.over && guard--) { if (seed % 2) { move(s, 0, a); S.think(s, 1, b); } else { S.think(s, 1, b); move(s, 0, a); } S.step(s); s.ev.length = 0; }
  return s;
}
const pct = (w, n) => (100 * w / n).toFixed(0).padStart(3) + '%';
if (!PART) {
  const { spawn } = require('child_process');
  const parts = ['even', ...S.RIVALS.map(r => r.id), 'coast0', 'coast1', 'coast2', 'coast3', 'coast4', 'daily', 'keeps'], out = [];
  let live = parts.length;
  parts.forEach((p, i) => { out[i] = ''; const c = spawn(process.execPath, [__filename, N, p], { stdio: ['ignore', 'pipe', 'inherit'] });
    c.stdout.on('data', d => { out[i] += d; }); c.on('close', () => { if (!--live) process.stdout.write(out.join('')); }); });
}
if (PART === 'even') {
const pool = [...new Set(S.GROW.flatMap(g => g.pick))], zero = () => [0, 0, 0];
const tally = [zero(), zero(), zero()], games = [zero(), zero(), zero()]; let bottom = 0, n = 0, time = [], king = 0, tiers = 0;
for (let m = 0; m < N * 5; m++) {
  const r = { rng: m * 77 + 3 }, a = zero().map(() => Math.floor(S.rnd(r) * 3)), b = zero().map(() => Math.floor(S.rnd(r) * 3)), name = v => v.map((k, g) => S.GROW[g].pick[k]);
  const s = play(1000 + m * 7, S.brain(EVEN, name(a)), S.brain(EVEN, name(b)), { rules: { pool } }); n++;
  const w = s.over ? s.over.winner : -1; if (w === 0) bottom++; time.push(s.t); if (s.tide.n >= S.TIDE.king) king++; tiers += s.sides[0].tier + s.sides[1].tier;
  for (let g = 0; g < 3; g++) if (a[g] !== b[g]) { games[g][a[g]]++; games[g][b[g]]++; if (w === 0) tally[g][a[g]]++; if (w === 1) tally[g][b[g]]++; }
}
time.sort((a, b) => a - b);
console.log(`even bots: ${n} games, bottom wins ${pct(bottom, n)}, length ${time[n * .1 | 0].toFixed(0)}/${time[n >> 1].toFixed(0)}/${time[n * .9 | 0].toFixed(0)}s (10/50/90), reached king tide ${pct(king, n)}, mean tier ${(tiers / n / 2).toFixed(1)}`);
S.GROW.forEach((g, i) => console.log(`  ${g.name}: ` + g.pick.map((p, k) => `${p} ${pct(tally[i][k], games[i][k])}`).join('  ')));
}
const PLAYERS = { beginner: { smart: 0, greed: 0.15, think: 1.8 }, rusher: { smart: 0, greed: 0, think: 0.4 }, decent: { smart: 0.5, greed: 0.4, think: 1.0 }, tapper: null, sharp: { smart: 1, greed: 0.6, think: 0.45 } };
for (const r of S.RIVALS) if (r.id === PART) console.log(r.name.padEnd(14) + Object.entries(PLAYERS).map(([k, p]) => { let w = 0, t = 0; for (let i = 0; i < N; i++) { const s = play(i * 31 + 5, p ? S.brain(p) : { tap: 1 }, S.brain(r), { mult1: r.mult }); if (s.over && s.over.winner === 0) w++; t += s.t; } return `${k} wins ${pct(w, N)} (${(t / N).toFixed(0)}s)`; }).join('   '));
/* The coast, three beaches per process: how often each kind of player wins, and the median winning time. */
if (/^coast/.test(PART || '')) for (let c = PART[5] * 3; c < PART[5] * 3 + 3; c++) {
  const won = S.COAST.slice(0, c).map(x => x.id), row = [];
  for (const k of ['beginner', 'decent', 'tapper']) { let w = 0; const time = [];
    for (let i = 0; i < N; i++) { const { s, foe } = S.beachMatch(c, i * 13 + 2, S.poolFor(won)), me = PLAYERS[k] ? S.brain(PLAYERS[k]) : { tap: 1 }, rival = S.brain(foe); let guard = 27000;
      while (!s.over && guard--) { move(s, 0, me); S.think(s, 1, rival); S.step(s); s.ev.length = 0; } if (s.over && s.over.winner === 0) { w++; time.push(s.t); } }
    time.sort((a, b) => a - b); row.push(`${k} ${pct(w, N)} ${(time[time.length >> 1] || 0).toFixed(0)}s`); }
  console.log(`${c + 1}. ${S.COAST[c].name}`.padEnd(24) + row.join('   ') + `   par ${S.COAST[c].par}`);
}
const outcome = (match, me) => { const { s, foe } = match, rival = S.brain(foe); let guard = 27000; while (!s.over && guard--) { move(s, 0, me); S.think(s, 1, rival); S.step(s); s.ev.length = 0; } return s.over && s.over.winner === 0; };
const mind = k => (PLAYERS[k] ? S.brain(PLAYERS[k]) : { tap: 1 });
/* Sixty days of the Daily Tide, three tries each: is any day hopeless or free? */
if (PART === 'daily') {
  const by = {}, hard = []; let all = 0;
  for (let i = 0; i < 60; i++) { const key = new Date(Date.UTC(2026, 11, 22 + i)).toISOString().slice(0, 10), d = S.daily(key); let w = 0;
    for (const k of ['beginner', 'decent', 'tapper']) if (outcome(S.dailyMatch(key), mind(k))) w++;
    all += w; if (!w) hard.push(key + ' ' + d.twists.join('+')); for (const t of d.twists) { by[t] = by[t] || [0, 0]; by[t][0] += w; by[t][1] += 3; } }
  console.log(`daily: ${pct(all, 180)} won, days nobody won: ${hard.length}`, hard.join(' | ')); console.log('  ' + Object.entries(by).map(([t, [w, n]]) => `${t} ${pct(w, n)}`).join('  '));
}
/* What each keepsake is worth against Captain Brack. */
if (PART === 'keeps') {
  const rate = perks => { let w = 0; for (let i = 0; i < N * 2; i++) if (outcome({ s: S.create(i * 17 + 1, { mult1: 1, perks }), foe: S.RIVALS[1] }, mind(i % 2 ? 'decent' : 'tapper'))) w++; return pct(w, N * 2); };
  console.log(`keepsakes: none ${rate([])}  ` + S.SHELVES.flatMap(h => h.pick).map(k => `${k.id} ${rate([k.id])}`).join('  ') + `  one of each ${rate(S.SHELVES.map(h => h.pick[0].id))} ${rate(S.SHELVES.map(h => h.pick[1].id))}`);
}
