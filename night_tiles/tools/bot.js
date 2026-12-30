/* Bots that play Plum on the Roof, for balance. 'casual' keeps obvious pairs and neighbours and buys what it sees;
   'eye' is a person without hints: it buys like sharp, but misjudges some loose tiles and overlooks some throws.
   'sharp' also leans into one suit, calls Ready when the odds are good, and picks charms by replaying its recent hands with each one. */
'use strict';
const D = require('../game/data.js'), R = require('../game/rules.js'), Run = require('../game/run.js');
/* Ways to build a run. love: charms it looks for, start: the two it is given, style: how it holds tiles. For tools/builds.js. */
const PLANS = {
  runs:   { style: 'runs',   start: ['lantern', 'abacus'],  love: ['lantern', 'abacus', 'loom', 'bowls', 'stones', 'bridge', 'rug', 'ears', 'jar'], pats: ['runs', 'twins', 'straight', 'echoes'] },
  threes: { style: 'threes', start: ['lion', 'kite'],       love: ['lion', 'fish', 'kite', 'radio', 'jade', 'cap'], pats: ['threes'] },
  suit:   { style: 'suit',   start: ['whisk', 'pearls'],    love: ['whisk', 'pearls', 'brush', 'gostones', 'slate', 'broom'], pats: ['pure', 'mixed'] },
  honors: { style: 'honors', start: ['envelope', 'chime'],  love: ['jade', 'envelope', 'chime', 'kite', 'slate', 'lion', 'fish', 'thread'], pats: ['mixed', 'dragons', 'honors'] },
  grabs:  { style: 'grabs',  start: ['radio', 'ears'],      love: ['radio', 'cat', 'ears', 'stool', 'gong', 'puppet', 'magpie', 'lion'], pats: ['runs', 'threes'] },
  quiet:  { style: 'quiet',  start: ['slippers', 'warm'],   love: ['slippers', 'warm', 'kettle', 'buns', 'sleeves', 'moon', 'match', 'cage'], pats: ['quiet'] },
  ready:  { style: 'ready',  start: ['stick', 'umbrella'],  love: ['mask', 'stick', 'umbrella', 'kettle', 'gong', 'empty', 'moon'], pats: ['runs', 'quiet'] },
  pairs:  { style: 'pairs',  start: ['thimble', 'thread'],  love: ['thimble', 'thread', 'kettle', 'warm', 'sleeves', 'slate', 'cap'], pats: ['pairs'] }
};
/* slips for 'eye', from their own seed so that runs repeat */
let slip = 0, dice = 1; const err = () => { dice = Math.imul(dice ^ (dice >>> 15), 2246822519) + 1013904223 | 0; return ((dice ^ (dice >>> 13)) >>> 0) / 4294967296; };
/* how bots answer a landlord at the door: 'dare', 'deal', 'no', or empty to choose by how the last table went */
const KNOCK = { way: process.env.KNOCK || '' };
const clone = x => JSON.parse(JSON.stringify(x));
const useful = (k, l, w) => { w = w || [3, 1]; let v = 0; for (const j of l) { if (j === k) v += w[0]; else if (k < 27 && j < 27 && Math.floor(j / 9) === Math.floor(k / 9)) { const d = Math.abs(j - k); if (d === 1) v += 2 * w[1]; if (d === 2) v += w[1]; } } return v; };
const WEIGH = { runs: [1.6, 1.5], threes: [6, 0.4], honors: [5, 0.6], pairs: [9, 0.1] };
function throws(s, v, sharp, plan) {
  const n = s.n, lim = Run.limit(s), loose = v.loose.slice(); if (!loose.length) return [];
  const ks = loose.map(t => t.k), need = 4 - v.laid.length - v.sets.length, on = Run.ctx(s).on; let keep = -1;
  const st = plan && plan.style, w = WEIGH[st];
  if (sharp) { const c = [0, 0, 0]; for (const t of n.rack) if (t.k < 27) c[R.suit(t.k)]++; for (const l of v.laid) if (l.as[0] < 27) c[R.suit(l.as[0])] += 3; const m = Math.max(...c); if (m >= 8 || (st === 'suit' && m >= 6) || (m >= 7 && (on.whisk || on.pearls || on.brush))) keep = c.indexOf(m); }
  const score = loose.map((t, i) => { let u = useful(t.k, ks.filter((_, j) => j !== i), w) + (st === 'honors' && t.k > 26 ? 2 : 0) + (t.fin ? 1 : 0) + (t.k < 27 && t.k % 9 > 1 && t.k % 9 < 7 ? 0.4 : 0); if (!v.pair && ks.filter(k => k === t.k).length > 1) u += 1; if (on.slate && t.k === 33 || t.fin === 'plum') u += 20; if (keep >= 0) u += t.k < 27 && R.suit(t.k) === keep ? 3 : t.k >= 27 ? 0 : -2; if (slip && err() < slip) u += (err() - 0.5) * 10; return { t, u }; }).sort((a, b) => a.u - b.u);
  const hold = Math.max(0, Math.min(need * 2 + (v.pair ? 0 : 1), loose.length - 1)); return score.slice(0, Math.max(1, Math.min(lim, score.length - hold))).map(q => q.t.id);
}
/* face-down tiles stay unknown to the bot too */
const see = s => { const n = s.n; return n.hid.length ? R.best({ rack: n.rack.filter(t => !n.hid.includes(t.id)), laid: n.laid }, Run.ctx(s)) : Run.view(s); };
function table(s, sharp, log, plan) {
  const st = plan && plan.style;
  let guard = 0; while (s.phase === 'play' && guard++ < 400) {
    if (s.n.ready && !s.n.landed) { Run.readyDraw(s); continue; }
    if (s.n.landed) { log(s, Run.view(s)); Run.pay(s); continue; }
    const f = Run.fours(s); if (f.length) { Run.layFour(s, f[0][0].k); continue; }
    let v = see(s), did = false;
    for (let i = 0; i < s.n.offers.length && !v.full; i++) { const o = Run.options(s, i, v).filter(q => q.better && !(st === 'quiet' && s.n.cups > 2 && !q.view.full) && !(st === 'threes' && q.type === 'run' && s.n.cups > 4) && !(st === 'pairs' && !q.view.full && v.sets.length < 2)); if (o.length && !(slip && !o[0].view.full && err() < slip)) { Run.grab(s, i, o[0]); did = true; break; } }
    if (did) continue;
    for (let i = 0; i < s.sticks.length; i++) { const id = s.sticks[i], S = D.STICKS[id]; if (!Run.canUse(s, i) || S.seat) continue; if (id === 'pot' && s.n.cups < 3 && Run.useStick(s, i, [])) { did = true; break; } if (S.n && id !== 'mirror') { const l = v.loose.filter(t => !t.guest && Run.canChange(s, S, id, t)).slice(0, S.n).map(t => t.id); if (l.length && S.fin && Run.useStick(s, i, l)) { did = true; break; } } }
    if (did) continue; v = see(s);
    const enough = s.n.paid + v.total >= s.n.rent;
    if (sharp && !enough && !v.full) { const low = st === 'ready' ? 0.45 : 0.6, w = Run.calls(s, v).filter(q => q.odds >= low).sort((a, b) => b.odds * b.pays - a.odds * a.pays)[0]; if (w && s.n.cups >= (st === 'ready' ? 2 : 3)) { Run.callReady(s, w); continue; } }
    const ids = throws(s, v, sharp, plan); if (enough || v.full || !ids.length || !Run.canThrow(s, ids)) { log(s, Run.view(s)); Run.pay(s); } else Run.toss(s, ids);
  }
}
/* What a charm is worth: scoring charms by replaying recent hands, the rest by a rough guess. */
const FLAT = { kettle: 1.18, warm: 1.2, sleeves: 1.12, license: 1.3, stool: 1.12, ears: 1.15, stones: 1.2, bridge: 1.08, rug: 1.25, topsy: 1.08, slate: 1.35, cat: 1.05, tips: 1.05, fortune: 1.05, stick: 1.05, puppet: 1.1, mask: 1.2 };
function gain(s, hist, id) {
  if (FLAT[id]) return FLAT[id]; let a = 1, b = 1;
  for (const h of hist.slice(-9)) { a += h.v.total; const c = { ...h.c, on: { ...h.c.on, [id]: 1 }, order: h.c.order.filter(o => o.id !== id).concat({ id, fin: '' }) }; if (id === 'moon') c.moon = 1.8; if (D.CHARMS[id].grow) c.grow = { ...c.grow, [id]: ((s.charms.find(q => q.id === id) || {}).g || 0) + D.CHARMS[id].grow * { cage: 2, magpie: 4, kite: 4, umbrella: 1 }[id] }; if (id === 'owl') c.owl = 1; b += R.best(h.st, c).total; }
  return b / a * (id === 'cracker' ? 0.8 : 1);
}
const without = (hist, id) => hist.slice(-9).map(h => { const c = { ...h.c, on: { ...h.c.on, [id]: 0 }, order: h.c.order.filter(o => o.id !== id) }; return { st: h.st, c, v: R.best(h.st, c) }; });
function shop(s, sharp, hist, plan) {
  const loves = id => (plan && plan.love.includes(id) ? 1.35 : 1), rate = id => (sharp ? gain(s, hist, id) * loves(id) : 1 + D.CHARMS[id].tier * 0.1);
  const worst = () => s.charms.filter(c => !c.stuck && c.fin !== 'light').map(c => ({ u: c.u, v: sharp ? gain(s, FLAT[c.id] ? hist : without(hist, c.id), c.id) * loves(c.id) : rate(c.id) })).sort((a, b) => a.v - b.v)[0];
  const tray = () => { const p = s.pick, l = p.tiles.map(q => s.wall.find(t => t.id === q)), c = Run.suits(s), rare = t => (t.k > 26 ? 3 : 0) + (t.k % 9 % 8 ? 0 : 1) - c[R.suit(t.k)] / 40; const good = ['chisel', 'clean', 'ladder', 'wind', 'pond', 'grove', 'letter', 'paint', 'paper'].includes(p.id) ? l.sort((a, b) => rare(b) - rare(a)) : l.sort((a, b) => rare(a) - rare(b)); if (!Run.doPick(s, good.slice(0, p.n).map(t => t.id))) Run.doPick(s, []); };
  const tin = () => { let g = 0; while (s.phase === 'open' && g++ < 9) { const o = s.open, left = o.items.map((x, i) => i).filter(i => !o.got.includes(i)); let done = false;
    if (o.kind === 'charm') { const l = left.map(i => ({ i, v: rate(o.items[i].id) })).sort((a, b) => b.v - a.v)[0]; if (l && !Run.fitsShelf(s, o.items[l.i].fin)) { const d = worst(); if (d && d.v < l.v) Run.sell(s, d.u); } done = l && Run.take(s, l.i); }
    else if (o.kind === 'recipe') { const worthy = p => ((s.paid[p] || 0) + (plan && plan.pats.includes(p) ? 2 : 0)) * D.PATTERNS[p].up, best = left.sort((a, b) => worthy(o.items[b]) - worthy(o.items[a]))[0]; done = Run.take(s, best); }
    else if (o.kind === 'midnight') { const i = left.find(q => ['tooth', 'cup', 'moon'].includes(o.items[q].id)); done = i !== undefined && Run.take(s, i); }
    else if (o.kind === 'stick') { const i = left.find(q => !D.STICKS[o.items[q]].play); done = i !== undefined && Run.takeAndUse(s, i); if (s.phase === 'pick') tray(); }
    else done = Run.take(s, left[0]); if (!done && s.phase === 'open') Run.shut(s); } };
  if (s.phase === 'knock') { const K = D.KNOCKS[s.knock.id], c = K.charm && s.charms.filter(q => Run.dealFor(s, q)).map(q => ({ u: q.u, v: rate(q.id) })).sort((a, b) => (K.do === 'fin' ? b.v - a.v : a.v - b.v))[0], h = hist[hist.length - 1], how = KNOCK.way || (h && s.memoRatio > 1.4 ? 'dare' : 'deal');
    if (!(how === 'dare' && Run.answer(s, 'dare')) && !(how !== 'no' && !(K.do === 'buyout' && s.charms.length < 5) && Run.answer(s, 'deal', c && c.u))) Run.answer(s, 'no'); while (s.phase === 'pick') tray(); }
  if (s.phase === 'open') tin();
  for (let g = 0; g < 12 && s.phase === 'market'; g++) {
    const l = s.market.charms.map((c, i) => ({ i, c, v: c.sold || c.cost > s.coins ? 0 : rate(c.id) })).sort((a, b) => b.v - a.v)[0];
    if (l && l.v > 1.05) { if (Run.fitsShelf(s, l.c.fin)) { Run.buyCharm(s, l.i); continue; } const d = worst(); if (d && d.v + 0.12 < l.v) { Run.sell(s, d.u); Run.buyCharm(s, l.i); continue; } }
    if (s.upgrade && !s.upgrade.sold && s.charms.length > 2 && s.coins >= Run.upgradeCost(s) + 3) { Run.buyUpgrade(s); continue; }
    const m = s.market.guest; if (m && !m.sold && s.coins >= Run.guestCost(s, m.id) + 2 && s.guests.slice(0, 3).includes('regular') && Run.buyGuest(s, s.guests.indexOf('regular'))) continue;
    const t = s.market.tins.findIndex(q => !q.sold && q.cost <= s.coins - 2 && (q.kind === 'recipe' || q.kind === 'charm' || q.kind === 'midnight' || sharp)); if (t >= 0) { Run.buyTin(s, t); tin(); continue; }
    const k = s.market.crafts.findIndex((c, i) => !c.sold && Run.craftCost(s, i) <= s.coins - (s.charms.length < 5 ? 3 : 0)); if (k >= 0) { Run.buyCraft(s, k); tray(); continue; }
    if (sharp && s.rule !== 'window' && s.coins >= Run.rerollCost(s) + 7) { Run.reroll(s); continue; } break;
  }
  while (s.phase === 'pick') tray(); Run.leave(s);
}
function play(seed, skill, max, o, gift, plan) {
  if (typeof plan === 'string') plan = PLANS[plan]; slip = skill === 'eye' ? 0.3 : 0; dice = seed | 1;
  const s = Run.create(seed, o), sharp = skill !== 'casual', hist = [], tables = []; for (const g of [].concat(gift || [])) Run.addCharm(s, g);
  while (!s.over && Run.tableNo(s) <= (max || 24)) {
    if (s.phase === 'open') { Run.take(s, 0); continue; }
    if (s.phase === 'door') { if (!sharp && s.stats.tables % 7 === 3 && !Run.boss(s) && s.stats.skips < 2) { Run.closeEarly(s); continue; } Run.enter(s); }
    const at = Run.tableNo(s), n = s.n, cups = n.cups; let full = 0, hands = 0, ready = s.stats.ready;
    table(s, sharp, (q, v) => { hands++; if (v.full) full++; hist.push({ st: clone({ rack: q.n.rack, laid: q.n.laid }), c: clone(Run.ctx(q)), v }); }, plan);
    tables.push({ at, rent: n.rent, paid: n.paid, hands, full, cups: cups - n.cups, dem: Object.keys(n.dem).join(), ready: s.stats.ready - ready, coins: s.coins });
    if (s.over || Run.tableNo(s) >= (max || 24)) break; s.memoRatio = n.paid / n.rent; Run.toMarket(s); shop(s, sharp, hist, plan);
  }
  return { s, tables, paid: s.stats.tables };
}
module.exports = { KNOCK, play, table, PLANS };
