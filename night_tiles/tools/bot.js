/* Bots that play Night Tiles, for balance. Skill: 'casual' keeps obvious pairs and neighbours and buys what it sees;
   'sharp' also leans into one suit when dealt it and picks charms by replaying its recent hands with each one. */
'use strict';
const R = require('../game/rules.js'), Run = require('../game/run.js');
const useful = (k, l) => { let v = 0; for (const j of l) { if (j === k) v += 3; else if (k < 27 && j < 27 && Math.floor(j / 9) === Math.floor(k / 9)) { const d = Math.abs(j - k); if (d === 1) v += 2; if (d === 2) v += 1; } } return v; };
function throws(s, v, sharp) {
  const n = s.n, lim = Run.limit(s), loose = v.loose.slice(); if (!loose.length) return [];
  const ks = loose.map(t => t.k), need = 4 - v.laid.length - v.sets.length; let keepSuit = -1, on = Run.ctx(s).on;
  if (sharp) { const c = [0, 0, 0]; for (const t of n.rack) if (t.k < 27) c[R.suit(t.k)]++; for (const l of v.laid) if (l.as[0] < 27) c[R.suit(l.as[0])] += 3; const m = Math.max(...c); if (m >= 8 || (m >= 7 && (on.whisk || on.pearls || on.brush))) keepSuit = c.indexOf(m); }
  const score = loose.map((t, i) => { let u = useful(t.k, ks.filter((_, j) => j !== i)) + (t.fin ? 1 : 0) + (t.k < 27 && t.k % 9 > 1 && t.k % 9 < 7 ? 0.4 : 0); if (!v.pair && ks.filter(k => k === t.k).length > 1) u += 1; if (on.slate && t.k === 33) u += 20; if (keepSuit >= 0) u += t.k < 27 && R.suit(t.k) === keepSuit ? 3 : t.k >= 27 ? 0 : -2; return { t, u }; }).sort((a, b) => a.u - b.u);
  const keep = Math.max(0, Math.min(need * 2 + (v.pair ? 0 : 1), loose.length - 1)); let out = score.slice(0, Math.max(1, Math.min(lim, score.length - keep))).map(q => q.t.id);
  return out;
}
function night(s, sharp, log) {
  let guard = 0; while (s.phase === 'play' && guard++ < 200) {
    const f = Run.fours(s); if (f.length && s.n.laid.length < 4) { Run.layFour(s, f[0][0].k); continue; }
    let v = Run.view(s), did = false;
    for (let i = 0; i < s.n.offers.length && !v.full; i++) { const o = Run.options(s, i).filter(q => q.better); if (o.length) { Run.grab(s, i, o[0]); did = true; break; } }
    if (did) continue; v = Run.view(s);
    const enough = s.n.paid + v.total >= s.n.rent, ids = throws(s, v, sharp);
    if (enough || v.full || !ids.length || !Run.canThrow(s, ids)) { log && log(s, v); Run.pay(s); } else Run.toss(s, ids);
  }
}
/* Snapshots of recent paid hands; a charm is judged by how much more they would have paid with it. */
function gain(s, hist, id) {
  const base = { kettle: 1.18, warm: 1.2, sleeves: 1.12, license: 1.3, stool: 1.12, ears: 1.15, magpie: 1.02, stones: 1.2, bridge: 1.08, rug: 1.25, topsy: 1.08, slate: 1.35, cat: 1.05, tips: 1.05 }[id]; if (base) return base;
  let a = 1, b = 1; for (const h of hist.slice(-9)) { a += h.v.total; const c = Object.assign({}, h.c, { on: Object.assign({}, h.c.on, { [id]: true }) }); if (id === 'moon') c.moon = 1.8; b += R.best(h.st, c).total; } return b / a * (id === 'cracker' ? 0.8 : 1);
}
function shop(s, sharp, hist) {
  const rate = id => (sharp ? gain(s, hist, id) : 1 + R.CHARMS[id].tier * 0.1);
  const drop = () => { const l = s.charms.map((c, i) => { let v; if (sharp) { const rest = hist.map(h => ({ st: h.st, v: h.v, c: Object.assign({}, h.c, { on: Object.fromEntries(Object.entries(h.c.on).filter(([k]) => k !== c)) }) })).map(h => ({ ...h, v: R.best(h.st, h.c) })); v = gain(s, rest, c); } else v = rate(c); return { i, v }; }).sort((a, b) => a.v - b.v); return l[0]; };
  if (s.phase === 'gift') { const l = s.gift.cards.map((c, i) => ({ i, v: rate(c) })).sort((a, b) => b.v - a.v)[0]; if (s.charms.length >= Run.SLOTS) { const d = drop(); if (d.v < l.v) { Run.sell(s, d.i); Run.takeGift(s, l.i); } else Run.takeGift(s, null); } else Run.takeGift(s, l.i); }
  const work = () => { const w = s.craft, l = s.wall.filter(t => w.tiles.includes(t.id)), cnt = {}; for (const t of s.wall) cnt[R.suit(t.k)] = (cnt[R.suit(t.k)] || 0) + 1; Run.craft(s, (w.id === 'chisel' ? l.filter(t => t.k >= 27 && !(t.k === 33)).concat(l.filter(t => t.k < 27 && (t.k % 9) % 8 === 0)) : l.filter(t => t.k < 27).concat(l)).map(t => t.id)); };
  if (s.phase === 'craft') work();
  for (let g = 0; g < 6; g++) {
    const l = s.market.charms.map((c, i) => ({ i, c, v: c.sold || c.cost > s.coins ? 0 : rate(c.id) })).sort((a, b) => b.v - a.v)[0];
    if (l && l.v > 1.05) { if (s.charms.length < Run.SLOTS) { Run.buyCharm(s, l.i); continue; } const d = drop(); if (d.v + 0.12 < l.v) { Run.sell(s, d.i); Run.buyCharm(s, l.i); continue; } }
    const m = s.market.guest; if (m && !m.sold && s.coins >= m.cost + 2 && s.guests.includes('regular') ) { Run.buyGuest(s, s.guests.indexOf('regular')); continue; }
    const k = s.market.crafts.findIndex(c => !c.sold && c.cost <= s.coins - (s.charms.length < 5 ? 3 : 0)); if (k >= 0) { Run.buyCraft(s, k); work(); continue; }
    if (sharp && s.coins >= Run.rerollCost(s) + 7) { Run.reroll(s); continue; } break;
  }
  Run.leave(s);
}
function play(seed, skill, max, box, gift) {
  const s = Run.create(seed, box); if (gift) s.charms.push(gift); const sharp = skill === 'sharp', hist = [], nights = [], clone = x => JSON.parse(JSON.stringify(x)); let brave = 0;
  while (!s.over && s.night <= (max || 30)) {
    if (s.phase === 'door') { const h = hist.slice(-3), avg = h.reduce((a, x) => a + x.v.total, 0); Run.enter(s, s.doors[1] && avg > s.doors[1].rent * 1.3 && ++brave ? 1 : 0); }
    const at = s.night, used = s.n.cups, rent = s.n.rent; let fulls = 0, hands = 0; const n = s.n;
    night(s, sharp, (q, v) => { hands++; if (v.full) fulls++; hist.push({ st: clone({ rack: q.n.rack, laid: q.n.laid }), c: clone(Run.ctx(q)), v }); });
    nights.push({ at, rent, paid: n.paid, hands, fulls, cups: used - n.cups, demand: n.demand });
    if (s.over) break; Run.toMarket(s); shop(s, sharp, hist);
  }
  return { s, nights, brave };
}
module.exports = { play };
