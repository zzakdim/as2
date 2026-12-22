/* Night Tiles: a run. Nights, rent, tea, guests, the market. Deterministic from its seed, plain JSON state, no drawing. */
(function (root) {
'use strict';
const R = root.Rules || require('./rules.js');
const { CHARMS, FINS, DEMANDS, PATTERNS, WHITE, suit } = R;

const SLOTS = 5, HANDS = 3, CUPS = 9, THROW = 5, LAST = 12, BOSS_EVERY = 3;
/* Who can sit at your table. pick(rand, run) gives the kind they throw. The first seat is on your left: runs may be grabbed from it. */
const any = (rand, l) => l[Math.floor(rand() * l.length)], span = (a, n) => Array.from({ length: n }, (_, i) => a + i);
const GUESTS = {   // no pool: they throw whatever kinds are in your wall
  regular:  { cost: 0, name: 'A regular',       text: 'Throws anything.' },
  pearl:    { cost: 5, name: 'Auntie Pearl',    text: 'Only throws Dots.', pool: span(0, 9) },
  bo:       { cost: 5, name: 'Gardener Bo',     text: 'Only throws Bamboo.', pool: span(9, 9) },
  scribe:   { cost: 5, name: 'The Scribe',      text: 'Only throws Characters.', pool: span(18, 9) },
  sailor:   { cost: 5, name: 'Old Sailor',      text: 'Only throws winds.', pool: span(27, 4) },
  dancer:   { cost: 6, name: 'Lion Dancer',     text: 'Only throws dragons.', pool: span(31, 3) },
  student:  { cost: 5, name: 'Night Student',   text: 'Only throws 4s, 5s and 6s.', pool: [3, 4, 5, 12, 13, 14, 21, 22, 23] },
  watchman: { cost: 4, name: 'Night Watchman',  text: 'Only throws 1s and 9s.', pool: [0, 8, 9, 17, 18, 26] },
  broker:   { cost: 5, name: 'Pawnbroker',      text: 'Throws anything. Every grab from them pays 3 coins.' },
  cook:     { cost: 5, name: 'Midnight Cook',   text: 'Throws anything. Every grab from them pours a cup of tea.' },
  twins:    { cost: 7, name: 'The Twins',       text: 'Throw two of the same tile. You need only one more to grab both.', two: true },
  grandma:  { cost: 8, name: 'Grandma',         text: 'Half the time, throws a tile you already have two of.', kind: true }
};
/* The case of tiles a run starts with. */
const CASES = {
  garden: { name: 'Garden case', text: 'Dots, Bamboo and dragons.', kinds: [...span(0, 18), 31, 32, 33], cups: 0 },
  harbor: { name: 'Harbor case', text: 'Bamboo, Characters and winds.', kinds: span(9, 22), cups: 0 },
  full:   { name: 'Old master\u2019s case', text: 'The whole set, all 136 tiles. Harder to finish, so you get 4 more cups of tea a night.', kinds: span(0, 34), cups: 4 }
};
/* Work the carver does on your wall. n: how many of the ten shown tiles you may choose. */
const CRAFTS = {
  jade:    { cost: 4, n: 2, fin: 'jade',    name: 'Jade glaze',  text: 'Glaze 2 tiles in jade: 3 more fan each when they pay.' },
  gold:    { cost: 3, n: 2, fin: 'gold',    name: 'Gold leaf',   text: 'Gild 2 tiles: 2 coins each when they pay.' },
  lacquer: { cost: 3, n: 2, fin: 'lacquer', name: 'Red lacquer', text: 'Lacquer 2 tiles: 30 more points each when they pay.' },
  glass:   { cost: 5, n: 2, fin: 'glass',   name: 'Glasswork',   text: 'Turn 2 tiles to glass. They count as any suit.' },
  chisel:  { cost: 3, n: 5, name: 'Chisel',  text: 'Take up to 5 tiles out of your wall.' },
  mold:    { cost: 4, n: 1, name: 'Mold',    text: 'Pick a tile and add 2 copies to your wall.' },
  paint:   { cost: 4, n: 4, name: 'Repaint', text: 'Turn up to 4 tiles into {suit}.' }
};
const PRIZES = { charm: 'a fine charm', coins: '8 coins', craft: 'free work from the carver' };
const PRICE = [0, 5, 7, 10];

/* What each night costs. The first nights can be paid with unfinished hands; later ones need a real engine.
   After the last night the rent climbs faster every night, so an endless run always ends. */
const RENT = [0, 500, 1400, 2800, 4800, 7500, 11500, 17000, 25000, 38000, 55000, 80000, 120000];
const rentFor = n => { if (n <= LAST) return RENT[n]; let r = RENT[LAST]; for (let i = LAST + 1; i <= n; i++) r *= 1.55 + (i - LAST) * 0.07; return round(r); };
const round = v => { const m = Math.pow(10, Math.max(1, Math.floor(Math.log10(v)) - 1)); return Math.round(v / m) * m; };

const rnd = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const roll = (s, l) => l[Math.floor(rnd(s) * l.length)];
const shuffle = (s, l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const boss = n => n % BOSS_EVERY === 0;
const has = (s, id) => s.charms.includes(id);

function create(seed, box) {
  box = CASES[box] ? box : 'garden'; const s = { v: 1, box, rng: seed | 0, seed: seed | 0, id: 1, night: 1, coins: 4, charms: [], guests: ['regular', 'regular', 'regular'], wall: [], special: {}, moon: 1.2, phase: 'door', doors: null, market: null, gift: null, craft: null, over: false, won: false, stats: { hands: 0, full: 0, best: 0, bestName: '', grabs: 0, throws: 0 }, n: null, lastDemand: null };
  for (const k of CASES[box].kinds) for (let i = 0; i < 4; i++) s.wall.push({ id: s.id++, k, fin: '' });
  doors(s); return s;
}
/* How many tiles of each suit the wall holds. Things that need a suit are not offered without it. */
const suits = s => { const c = [0, 0, 0, 0, 0]; for (const t of s.wall) c[suit(t.k)]++; return c; };
const NEEDS = { pearls: 0, whisk: 1, brush: 2, chime: 3, envelope: 4, jade: 4, slate: 4, pearl: 0, bo: 1, scribe: 2, sailor: 3, dancer: 4 };
const fits = (s, id) => !(id in NEEDS) || suits(s)[NEEDS[id]] > 3;
/* ---------- the choice in front of each night ---------- */
function doors(s) {
  const rent = rentFor(s.night), mk = (r, prize, demand) => ({ rent: r, prize, demand });
  if (boss(s.night)) {
    const open = Object.keys(DEMANDS).filter(d => d !== s.lastDemand && (d !== 'full' || s.night > 3) && (d !== 'nap' || s.charms.length > 1) && !({ dots: 0, bamboo: 1, chars: 2 }[d] >= 0 && !suits(s)[{ dots: 0, bamboo: 1, chars: 2 }[d]]));
    s.doors = [mk(rent, null, roll(s, open))];
  } else s.doors = [mk(rent, null, null), mk(round(rent * 1.6), roll(s, Object.keys(PRIZES)), null)];
  s.phase = 'door';
}
function enter(s, i) {
  if (s.phase !== 'door' || !s.doors[i]) return false; const d = s.doors[i]; s.lastDemand = d.demand || s.lastDemand;
  const cups = Math.max(2, CUPS + CASES[s.box].cups + (has(s, 'kettle') ? 3 : 0) - (has(s, 'cracker') ? 3 : 0) - (d.demand === 'dry' ? 3 : 0));
  s.n = { rent: d.rent, prize: d.prize, demand: d.demand, paid: 0, cups, hands: HANDS + (has(s, 'license') ? 1 : 0), pile: shuffle(s, s.wall.slice()), thrown: [], rack: [], laid: [], offers: [], warm: has(s, 'warm'), nap: null, done: null };
  s.phase = 'play'; s.doors = null; dealHand(s); return true;
}
/* ---------- playing a hand ---------- */
const size = n => R.HAND + n.laid.filter(l => l.type === 'four').length;
const held = n => n.rack.length + n.laid.reduce((a, l) => a + l.tiles.length, 0);
function draw(s, count) {
  const n = s.n, got = []; for (let i = 0; i < count; i++) { if (!n.pile.length) { n.pile = shuffle(s, n.thrown.splice(0)); if (!n.pile.length) break; } const t = n.pile.pop(); n.rack.push(t); got.push(t.id); }
  sort(n); return got;
}
const sort = n => n.rack.sort((a, b) => a.k - b.k || a.id - b.id);
function dealHand(s) {
  const n = s.n; n.rack = []; n.laid = []; n.offers = []; n.warm = has(s, 'warm'); n.finish = false;
  n.nap = n.demand === 'nap' && s.charms.length ? roll(s, s.charms) : null; draw(s, R.HAND);
}
function ctx(s) {
  const on = {}; for (const c of s.charms) if (!s.n || s.n.nap !== c) on[c] = true;
  return { on, demand: s.n && s.n.demand, cups: s.n ? s.n.cups : 0, special: s.special, moon: s.moon };
}
const view = s => R.best(s.n, ctx(s));
const limit = s => (s.n.demand === 'short' ? 3 : has(s, 'sleeves') && s.n.nap !== 'sleeves' ? 7 : THROW);
const free = s => s.n.warm && s.n.nap !== 'warm';
function canThrow(s, ids) { return s.phase === 'play' && !s.n.done && ids.length > 0 && ids.length <= limit(s) && (s.n.cups > 0 || free(s)); }
function toss(s, ids) {
  if (!canThrow(s, ids)) return null; const n = s.n; if (free(s)) n.warm = false; else n.cups--; n.warm = false;
  if (n.demand === 'toll' && s.coins > 0) s.coins--;
  for (const id of ids) { const i = n.rack.findIndex(t => t.id === id); if (i < 0) continue; const [t] = n.rack.splice(i, 1); if (!t.guest) n.thrown.push(t); }
  s.stats.throws++; const got = draw(s, Math.max(0, size(n) - held(n))); offer(s); return got;
}
function offer(s) {
  const n = s.n, list = s.guests.slice(0, 3); if (has(s, 'stool') && n.nap !== 'stool') list.push(s.guests[3] || 'regular');
  const mine = [...new Set(s.wall.map(t => t.k))].sort((a, b) => a - b);
  n.offers = list.map((g, seat) => {
    const G = GUESTS[g]; let k = any(() => rnd(s), G.pool ? G.pool.filter(q => mine.includes(q)).concat(G.pool.some(q => mine.includes(q)) ? [] : G.pool) : mine);
    if (G.kind && rnd(s) < 0.5) { const two = []; for (let q = 0; q < 34; q++) if (n.rack.filter(t => t.k === q).length === 2) two.push(q); if (two.length) k = roll(s, two); }
    return { seat, guest: g, k, n: G.two ? 2 : 1, id: s.id++, gone: false };
  });
}
/* Every way to take offer i. Any guest's tile may finish a full hand; otherwise runs only come from the left seat. */
function options(s, i) {
  const n = s.n, o = n.offers[i]; if (!o || o.gone || n.done || n.demand === 'hush') return [];
  const c = ctx(s), now = view(s), tile = { id: o.id, k: o.k, fin: '', guest: true }, out = R.grabs(n, tile, o.n, c, o.seat === 0 || c.on.ears).map(q => ({ ...q, sets: 0 }));
  for (const q of out) { const v = R.best(after(n, q, o, tile), c); q.view = v; q.better = v.laid.length + v.sets.length > now.laid.length + now.sets.length || (v.full && !now.full); }
  if (!now.full) { const v = R.best({ rack: n.rack.concat({ ...tile, finish: true }), laid: n.laid }, c); if (v.full && !out.some(q => q.view.full && q.view.total >= v.total)) out.push({ type: 'finish', as: [o.k], use: [], view: v, better: true }); }
  return out.sort((a, b) => b.view.total - a.view.total);
}
function after(n, q, o, tile) {
  if (q.type === 'finish') return { rack: n.rack.concat({ ...tile, finish: true }), laid: n.laid };
  const ids = new Set(q.use.map(t => t.id)), mine = q.use.slice(), tiles = [tile]; if (o.n === 2) tiles.push({ ...tile, id: tile.id + 0.5 });
  /* keep a run in order: each tile sits where it acts */
  const all = tiles.concat(mine), ordered = q.type === 'run' ? q.as.map(k => { const j = all.findIndex(t => t.k === k); return all.splice(j < 0 ? 0 : j, 1)[0]; }) : all;
  const laid = n.laid.concat({ type: q.type, as: q.as, tiles: ordered, grabbed: true, from: o.guest }), st = { rack: n.rack.filter(t => !ids.has(t.id)), laid }; return st;
}
function grab(s, i, q) {
  const n = s.n, o = n.offers[i], was = view(s).full; if (!o || o.gone || !q) return false; const st = after(n, q, o, { id: o.id, k: o.k, fin: '', guest: true });
  n.rack = st.rack; n.laid = st.laid; sort(n); o.gone = true; s.stats.grabs++; if (!was && view(s).full) n.finish = true;
  const c = ctx(s).on; let coins = 0; if (c.cat) coins += 2; if (o.guest === 'broker') coins += 3; s.coins += coins; if (o.guest === 'cook') n.cups++;
  if (q.type === 'four' && c.kite) n.cups += 2;
  if (c.magpie) for (let j = 0; j < o.n; j++) s.wall.push({ id: s.id++, k: o.k, fin: '' });
  return { coins, tea: (o.guest === 'cook' ? 1 : 0) + (q.type === 'four' && c.kite ? 2 : 0) };
}
/* Four of a kind on the rack: lay it down and draw one more. */
function fours(s) { const n = s.n; if (!n || n.done || n.laid.length >= 4) return []; const m = {}; for (const t of n.rack) (m[t.k] = m[t.k] || []).push(t); return Object.values(m).filter(l => l.length >= 4).map(l => l.slice(0, 4)); }
function layFour(s, k) {
  const n = s.n, l = fours(s).find(q => q[0].k === k); if (!l) return null; n.rack = n.rack.filter(t => !l.includes(t));
  n.laid.push({ type: 'four', as: [k, k, k, k], tiles: l, grabbed: false }); if (ctx(s).on.kite) n.cups += 2; return draw(s, Math.max(0, size(n) - held(n)));
}
/* Pay with the hand on the table. */
function pay(s) {
  const n = s.n; if (s.phase !== 'play' || n.done) return null; const c = ctx(s), v = view(s); if (n.finish) { v.h.finish = true; }
  n.paid += v.total; s.coins += v.coins; n.hands--; s.stats.hands++;
  if (v.full) { s.stats.full++; s.moon = Math.round((s.moon + (c.on.moon ? 0.2 : 0)) * 10) / 10; for (const p of v.pats) s.special[p] = (s.special[p] || 0) + 1; }
  if (v.total > s.stats.best) { s.stats.best = v.total; s.stats.bestName = title(v); }
  for (const t of n.rack.concat(...n.laid.map(l => l.tiles))) if (!t.guest) n.thrown.push(t);
  if (n.paid >= n.rent) n.done = 'won'; else if (n.hands <= 0) n.done = 'lost'; else dealHand(s);
  if (n.done) { n.offers = []; close(s); } return v;
}
const ORDER = ['orphans', 'honors', 'pure', 'dragons', 'threes', 'pairs', 'mixed', 'straight', 'runs', 'simple', 'quiet'];
const title = v => (v.full ? (v.pats.length ? PATTERNS[ORDER.find(p => v.pats.includes(p))].name : 'Full hand') : v.laid.length + v.sets.length + (v.pair ? 1 : 0) ? 'Unfinished hand' : 'Nothing yet');
/* ---------- the end of a night ---------- */
function close(s) {
  const n = s.n; if (n.done === 'lost') { s.over = true; s.phase = 'over'; return; }
  const bill = [['Night\u2019s takings', 4 + (boss(s.night) ? 4 : 0)]]; if (n.cups) bill.push([`Tea left: ${n.cups}`, Math.min(5, n.cups)]); if (n.hands) bill.push([`Hands left: ${n.hands}`, n.hands * 2]);
  if (has(s, 'tips') && n.paid >= n.rent * 2) bill.push(['Tip Jar', 6]); if (n.prize === 'coins') bill.push(['Busy night prize', 8]);
  n.bill = bill; for (const b of bill) s.coins += b[1]; if (s.night === LAST) s.won = true; s.phase = 'bill';
}
function toMarket(s) {
  if (s.phase !== 'bill') return false; const prize = s.n.prize, was = boss(s.night); s.night++; s.n = null; s.market = { rerolls: 0, charms: [], guest: null, crafts: [] }; stock(s, true);
  s.phase = 'market'; if (was) { s.gift = { cards: deal3(s, true), rare: true }; s.phase = 'gift'; } else if (prize === 'charm') { s.gift = { cards: deal3(s, false) }; s.phase = 'gift'; } else if (prize === 'craft') openCraft(s, roll(s, ['jade', 'gold', 'lacquer', 'glass', 'mold']), 0);
  return true;
}
const spare = (s, tier, not) => Object.keys(CHARMS).filter(c => CHARMS[c].tier === tier && !has(s, c) && fits(s, c) && !not.includes(c));
function draft(s, w, not) { let r = rnd(s), t = r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3; for (const q of [t, 2, 1, 3]) { const l = spare(s, q, not); if (l.length) return roll(s, l); } return null; }
function deal3(s, rare) { const out = [], not = s.market.charms.map(c => c.id); for (let i = 0; i < 3; i++) { const c = draft(s, rare && i === 0 ? [0, 0] : [0, rare ? 0.8 : 0.9], out.concat(not)); if (c) out.push(c); } return out; }
function stock(s, all) {
  const m = s.market, w = [Math.max(0.35, 0.8 - s.night * 0.04), 0.27 + s.night * 0.015], got = []; for (let i = 0; i < 3; i++) { const c = draft(s, w, got); if (c) got.push(c); }
  m.charms = got.map(id => ({ id, cost: PRICE[CHARMS[id].tier], sold: false })); if (!all) return;
  const g = roll(s, Object.keys(GUESTS).filter(x => x !== 'regular' && !s.guests.includes(x) && fits(s, x))); m.guest = g ? { id: g, cost: GUESTS[g].cost, sold: false } : null;
  m.crafts = shuffle(s, Object.keys(CRAFTS)).slice(0, 2).map(id => ({ id, cost: CRAFTS[id].cost, sold: false, suit: roll(s, [0, 1, 2].filter(q => suits(s)[q])) || 0 }));
}
const rerollCost = s => 2 + s.market.rerolls;
function reroll(s) { if (s.phase !== 'market' || s.coins < rerollCost(s)) return false; s.coins -= rerollCost(s); s.market.rerolls++; stock(s, false); return true; }
const sellPrice = id => Math.floor(PRICE[CHARMS[id].tier] / 2);
function sell(s, i) { if (!s.charms[i] || s.phase === 'play') return false; s.coins += sellPrice(s.charms[i]); s.charms.splice(i, 1); return true; }
function buyCharm(s, i) { const c = s.market.charms[i]; if (s.phase !== 'market' || !c || c.sold || s.coins < c.cost || s.charms.length >= SLOTS) return false; s.coins -= c.cost; c.sold = true; s.charms.push(c.id); return true; }
function buyGuest(s, seat) { const g = s.market.guest; if (s.phase !== 'market' || !g || g.sold || s.coins < g.cost) return false; s.coins -= g.cost; g.sold = true; s.guests[seat] = g.id; return true; }
function swapSeats(s, a, b) { [s.guests[a], s.guests[b]] = [s.guests[b], s.guests[a]]; }
function takeGift(s, i) { if (s.phase !== 'gift') return false; if (i === null) s.coins += 4; else { if (s.charms.length >= SLOTS) return false; s.charms.push(s.gift.cards[i]); } s.gift = null; s.phase = 'market'; return true; }
function buyCraft(s, i) { const c = s.market.crafts[i]; if (s.phase !== 'market' || !c || c.sold || s.coins < c.cost) return false; s.coins -= c.cost; c.sold = true; openCraft(s, c.id, c.suit); return true; }
function openCraft(s, id, to) {
  const fit = s.wall.filter(t => (CRAFTS[id].fin ? !t.fin && (id !== 'glass' || t.k < 27) : id === 'paint' ? t.k < 27 && suit(t.k) !== to : true));
  s.craft = { id, suit: to, tiles: shuffle(s, fit).slice(0, 10).sort((a, b) => a.k - b.k).map(t => t.id) }; s.phase = 'craft';
}
function craft(s, ids) {
  if (s.phase !== 'craft') return false; const c = CRAFTS[s.craft.id]; ids = ids.filter(id => s.craft.tiles.includes(id)).slice(0, c.n); const l = s.wall.filter(t => ids.includes(t.id));
  if (c.fin) for (const t of l) t.fin = c.fin; else if (s.craft.id === 'chisel') s.wall = s.wall.filter(t => !ids.includes(t.id));
  else if (s.craft.id === 'mold') { for (const t of l) for (let i = 0; i < 2; i++) s.wall.push({ id: s.id++, k: t.k, fin: t.fin }); } else for (const t of l) t.k = t.k % 9 + s.craft.suit * 9;
  s.craft = null; s.phase = 'market'; return true;
}
function leave(s) { if (s.phase !== 'market') return false; s.market = null; doors(s); return true; }

const Run = { CASES, SLOTS, HANDS, CUPS, LAST, GUESTS, CRAFTS, PRIZES, RENT, rentFor, boss, has, create, enter, ctx, view, limit, free, canThrow, toss, options, grab, fours, layFour, pay, title, toMarket, reroll, rerollCost, sell, sellPrice, buyCharm, buyGuest, swapSeats, takeGift, buyCraft, craft, leave, stock, held, size };
root.Run = Run; if (typeof module !== 'undefined') module.exports = Run;
})(typeof window !== 'undefined' ? window : globalThis);
