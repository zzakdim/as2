/* Plum on the Roof: a run. Rounds, tables, rent, tea, guests, the market. Deterministic from its seed, plain JSON state, no drawing.
   A round is three tables: early, late and the landlord's. Eight rounds win the run; after that it goes on until the rent wins. */
(function (root) {
'use strict';
const R = root.Rules || require('./rules.js'), D = root.Data || require('./data.js');
const { CHARMS, PATTERNS, LANDLORDS, GUESTS, STICKS, CRAFTS, BARGAINS, TINS, HOUSE, FAVOURS, CASES, HOUSERULES, POLISH, FINS, CHOPS, PRICE } = D, { suit } = R;
const SLOTS = 5, HANDS = 3, CUPS = 9, REFILL = 4, THROW = 5, ROUNDS = 8, SLEEVE = 2;

/* The first table's rent in each round. The late table costs half as much again, the landlord twice as much.
   Most tables take two or three hands: every hand that leaves rent to pay is followed by REFILL more cups of tea. */
const RENT = [3000, 7000, 13000, 22000, 36000, 55000, 77000, 110000];
const round = v => { const m = Math.pow(10, Math.max(1, Math.floor(Math.log10(v)) - 1)); return Math.round(v / m) * m; };
function baseRent(r) { if (r < ROUNDS) return RENT[r]; let v = RENT[ROUNDS - 1]; for (let i = ROUNDS; i <= r; i++) v *= 2.2 + (i - ROUNDS) * 0.35; return v; }
/* A first run starts softer, and new things arrive a table at a time: know counts the tables beaten so far. */
const TEA = 3;   // cups of tea left over that earn a coin
const SOFT = [0.5, 0.6, 0.8], KNOWN = 99, NEWS = { boxes: 2, plum: 2, ready: 3, early: 3, recipe: 3, carver: 4, sticks: 5, guests: 6, house: 7, knock: 6, midnight: 9 };
const knows = (s, x) => (s.know === undefined ? KNOWN : s.know) >= NEWS[x];
function rentFor(s, r, t) { return round(baseRent(r) * (s.gentle && s.know !== undefined ? SOFT[r] || 1 : 1) * [1, 1.5, 2][t] * s.dear * (s.lamp > 0 ? 1 + 0.07 * r : 1) * ({ rush: 1 / 6, silent: 0.6, storm: 0.55, drought: 0.75 }[s.rule] || 1) * (s.rule === 'heir' ? (r < 3 ? 4 - r : 1.5) : 1) * (t === 2 && s.redmoon ? 2 : 1)); }

const rnd = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const roll = (s, l) => l[Math.floor(rnd(s) * l.length)];
const shuffle = (s, l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const some = (s, l, n) => shuffle(s, l.slice()).slice(0, n);
const has = (s, id) => s.charms.some(c => c.id === id);
/* Doctor Doze sends a charm to sleep for one hand, and The Movers carry one more out before every hand: neither does anything then. */
const down = (n, c) => !!n && (n.nap === c.u || !!n.out && n.out.includes(c.u));
const awake = (s, id) => s.charms.some(c => c.id === id && !down(s.n, c));
/* No (more) grabbing: a silent house, or Mister Hush once this hand has had its one grab. */
const quiet = s => s.rule === 'silent' || !!s.n.dem.hush && !!s.n.took;
const own = (s, id) => s.house[id] || 0;
const slots = s => SLOTS + (own(s, 'shelf') > 1 ? 1 : 0) - (s.rule === 'crowd' ? 2 : 0);
const room = s => slots(s) - s.charms.filter(c => c.fin !== 'light').length;
const sleeve = s => Math.max(0, SLEEVE + (own(s, 'sleeve') ? 1 : 0) - s.tooth);
const boss = s => s.t === 2, last = s => s.r === ROUNDS - 1 && s.t === 2, tableNo = s => s.r * 3 + s.t + 1;

/* o: { box, lamp, rule, gentle }. gentle: a first run, where new things arrive one round at a time. */
function create(seed, o) {
  o = typeof o === 'string' ? { box: o } : o || {}; const box = CASES[o.box] ? o.box : 'garden', B = CASES[box];
  const s = { v: 2, box, lamp: o.lamp || 0, rule: HOUSERULES[o.rule] ? o.rule : null, gentle: !!o.gentle, know: o.gentle && o.know !== undefined ? o.know : KNOWN, guide: null, daily: o.daily || null, rng: seed | 0, seed: seed | 0, id: 1, r: 0, t: 0, coins: B.coins || 4, charms: [], guests: ['regular', 'regular', 'regular', 'regular'], sticks: [], wall: [], level: {}, paid: {}, moon: 1.2, owl: 0,
    house: {}, upgrade: null, boss: null, next: null, seen: [], dear: 1, tooth: 0, ghost: false, nosave: !!B.nosave, morehands: 0, fewercups: 0, redmoon: false, favours: [], debts: 0, keyUsed: false, swapped: false,
    phase: 'door', door: null, market: null, open: null, pick: null, over: false, won: false, stats: { hands: 0, full: 0, best: 0, bestName: '', grabs: 0, throws: 0, tables: 0, skips: 0, ready: 0 }, n: null };
  const kinds = s.rule === 'storm' ? [...new Set(B.kinds.concat([27, 28, 29, 30]))] : B.kinds;
  for (const k of kinds) for (let i = 0; i < 4; i++) s.wall.push(tile(s, k, s.rule === 'paper' ? 'paper' : ''));
  if (s.rule === 'heir') for (const id of some(s, Object.keys(CHARMS).filter(c => CHARMS[c].tier === 3 && fits(s, c)), 5)) addCharm(s, id, '', true);
  if (s.rule === 'paper') s.nosave = true;
  if (canInherit(s, o.heir)) { const cost = passCost(o.heir), now = Math.min(s.coins, cost); addCharm(s, o.heir); s.heir = o.heir; s.coins -= now; s.owed = cost - now; }
  for (let i = 0; i < (B.sticks || 0); i++) giveStick(s);
  s.next = rollBoss(s); newRound(s); door(s); return s;
}
/* A charm passed on from the run before: it comes back plain, and costs a little more than at the market, out of the coins a run starts with and then the first rent's. */
const passCost = id => PRICE[CHARMS[id].tier] + 2, canInherit = (s, id) => !!CHARMS[id] && !has(s, id) && room(s) > 0 && fits(s, id);
const tile = (s, k, fin, chop) => ({ id: s.id++, k, fin: fin || '', chop: chop || '' });
/* A saved run comes back as plain JSON: the rack and the pile must point at the case's own tiles again. */
function wake(s) { s.charms = s.charms.filter(c => CHARMS[c.id]); if (s.market) s.market.charms = s.market.charms.filter(c => CHARMS[c.id]); if (s.open && s.open.kind === 'charm') { s.open.items = s.open.items.filter(c => CHARMS[c.id]); if (!s.open.items.length) shut(s); } if (s.n) { const by = {}; for (const t of s.wall) by[t.id] = t; for (const key of ['pile', 'thrown', 'rack']) s.n[key] = s.n[key].map(t => by[t.id] || t); for (const l of s.n.laid) l.tiles = l.tiles.map(t => by[t.id] || t); } return s; }

/* How many tiles of each suit the case holds. Things that need a suit are not offered without it. */
const suits = s => { const c = [0, 0, 0, 0, 0]; for (const t of s.wall) c[suit(t.k)]++; return c; };
const NEEDS = { pearls: 0, whisk: 1, brush: 2,  envelope: 4, slate: 4, pearl: 0, bo: 1, scribe: 2, sailor: 3, dancer: 4 };
const fits = (s, id) => id === 'chime' || id === 'jade' ? suits(s)[3] + suits(s)[4] > 3 : !(id in NEEDS) || suits(s)[NEEDS[id]] > 3;
function giveStick(s, id) { if (s.sticks.length >= sleeve(s)) return null; id = id || rollStick(s, []); s.sticks.push(id); return id; }
const rollStick = (s, not) => roll(s, Object.keys(STICKS).filter(k => !not.includes(k) && !(k === 'nudge' && s.rule === 'silent') && !(STICKS[k].suit >= 0 && !suits(s)[STICKS[k].suit]) && !(k === 'wind' && !suits(s)[3]) && !(STICKS[k].n && !work(s, STICKS[k], k))));
function addCharm(s, id, fin, stuck) { s.charms.push({ u: s.id++, id, fin: fin || '', extra: 0, ...(stuck ? { stuck: true } : {}) }); }
function learnRecipe(s, id, n) { s.level[id] = (s.level[id] || 0) + (n || 1); }

/* ---------- landlords ---------- */
function suitsBoss(s, d) {
  const c = suits(s); return !(d === 'full' && s.r < 1) && !(d === 'dots' && !c[0]) && !(d === 'bamboo' && !c[1]) && !(d === 'chars' && !c[2]) && !(d === 'ash' && c[3] + c[4] < 8) && !(d === 'hush' && s.rule === 'silent') && !(d === 'toll' && s.r < 1) && !(['nap', 'movers'].includes(d) && s.charms.length < 2) && !(d === 'soot' && s.wall.filter(t => t.fin || t.chop).length < 3) && !(d === 'echo' && s.r < 2);
}
function rollBoss(s, not) {
  const ok = d => suitsBoss(s, d); let l = Object.keys(LANDLORDS).filter(d => ok(d) && !s.seen.includes(d) && !(not || []).includes(d)); if (!l.length) l = Object.keys(LANDLORDS).filter(d => ok(d) && !(not || []).includes(d)); return roll(s, l);
}
function newRound(s) {
  if (s.know < 3 && s.r < 1) s.next = suits(s)[3] + suits(s)[4] > 7 ? 'ash' : s.next;   // the first landlord anyone meets is a mild one
  s.boss = [s.next]; s.seen.push(s.next); if (s.seen.length > 9) s.seen.shift(); if (s.r === ROUNDS - 1 || s.r > ROUNDS && s.r % 4 === 3) s.boss.push(rollBoss(s, [s.next]));
  s.next = rollBoss(s, s.boss); s.owl = 0; s.keyUsed = false; s.swapped = false;
  const left = Object.keys(HOUSE).filter(h => own(s, h) < 2 && !(h === 'safe' && s.nosave)); s.upgrade = left.length ? { id: roll(s, left), sold: false } : null;
}
function swapBoss(s) { if (s.phase !== 'door' || own(s, 'lawyer') < 2 || s.swapped) return false; s.boss[0] = rollBoss(s, s.boss); s.swapped = true; door(s); return true; }

/* ---------- the door: sit down, or close early for a favour ---------- */
function door(s) {
  const dem = boss(s) ? s.boss.slice() : s.t === 1 && s.lamp > 2 ? [s.door && s.door.dem.length && s.door.t === 1 ? s.door.dem[0] : rollBoss(s, s.boss)] : [];
  if (s.dare && s.t === 1 && !dem.includes(s.dare)) dem.push(s.dare);
  s.door = { t: s.t, rent: rentFor(s, s.r, s.t), dem, favour: boss(s) || s.dare || !knows(s, 'early') ? null : s.door && s.door.t === s.t && s.door.favour || roll(s, Object.keys(FAVOURS).filter(f => !(f === 'postman' && s.gentle && s.r < 1) && !(f === 'carpenter' && !s.upgrade) && !(f === 'tailor' && s.sticks.length >= sleeve(s)) && !(f === 'potter' && !s.wall.some(t => !t.fin)))) };
  s.phase = 'door';
}
function closeEarly(s) {
  if (s.phase !== 'door' || !s.door.favour) return false; const f = s.door.favour; s.stats.skips++; (s.shut = s.shut || []).push(s.r + '.' + s.t); s.door = null; s.t++; door(s); favour(s, f); return true;
}
function favour(s, f) {
  if (f === 'fish') s.coins += 8; else if (f === 'lender') { s.coins += 15; s.debts += 2; } else if (f === 'tailor') while (giveStick(s)); else if (f === 'chef') { const l = Object.entries(s.paid).filter(([k]) => PATTERNS[k]).sort((a, b) => b[1] - a[1]); learnRecipe(s, l.length ? l[0][0] : 'quiet', 2); }
  else if (f === 'potter') for (const t of some(s, s.wall.filter(t => !t.fin), 3)) t.fin = roll(s, ['jade', 'gold', 'lacquer', ...(t.k < 27 ? ['glass'] : [])]);
  else if (f === 'postman') openTin(s, { kind: 'boss', items: [s.boss[0], ...pickBosses(s)], picks: 1, back: 'door' }); else s.favours.push(f);
}
const GIFT = 3, MEMOS = 5;   // how many times the rent brings a free box, and how many hands the market remembers
const pickBosses = s => { const a = rollBoss(s, s.boss), b = rollBoss(s, s.boss.concat(a)); return [a, b]; };
const useFavour = (s, f) => { const i = s.favours.indexOf(f); if (i < 0) return false; s.favours.splice(i, 1); return true; };

function enter(s) {
  if (s.phase !== 'door') return false; const d = s.door, dem = {}; for (const x of d.dem) dem[x] = 1; if (s.rule === 'silent') dem.hush = 1;
  const base = s.rule === 'drought' ? 3 : CUPS, cups = Math.max(2, base + (CASES[s.box].cups || 0) + [0, 1, 3][own(s, 'stove')] + (has(s, 'kettle') ? 3 : 0) - (has(s, 'cracker') ? 2 : 0) - (dem.dry ? 3 : 0) - (s.lamp > 1 ? 1 : 0) - s.fewercups + (useFavour(s, 'baker') ? 3 : 0));
  const hands = (s.rule === 'rush' ? 1 : s.rule === 'drought' ? 6 : HANDS) + (has(s, 'license') ? 1 : 0) + s.morehands + (boss(s) && useFavour(s, 'clock') ? 1 : 0);
  const pile = shuffle(s, s.wall.slice()); if (!dem.soot) pile.sort((a, b) => (a.chop === 'red') - (b.chop === 'red'));
  s.n = { rent: d.rent, dem, paid: 0, cups, hands, first: true, pile, thrown: [], rack: [], laid: [], offers: [], warm: false, nap: null, hid: [], ready: null, once: {}, strings: false, brolly: false, dealt: true, done: null, tossed: 0, plum: knows(s, 'plum'), log: [] };
  s.phase = 'play'; s.door = null; dealHand(s); return true;
}
/* The very first table: a set hand, set draws and set throws, so that every new idea turns up on time. s.guide is the step the
   player is on; main.js holds the words. The swaps are always the marked tiles, so the pile below is all that is needed. */
const FIRST = { deal: [10, 11, 12, 17, 17, 5, 6, 0, 2, 31, 31, 32, 33, 14], away: [[32, 33, 14], [32, 15]], draws: [17, 32, 15, 1], throws: [[7, 13, 9], [32, 13, 33]] };
function enterGuided(s) {
  if (!enter(s)) return false; const n = s.n, all = n.pile.concat(n.rack), get = k => all.splice(all.findIndex(t => t.k === k), 1)[0]; n.rack = FIRST.deal.map(get); const next = FIRST.draws.map(get);
  n.pile = all.concat(next.reverse()); sort(n); n.rent = 600; s.guide = 0; return true;
}
/* ---------- playing a hand ---------- */
const size = n => R.HAND + n.laid.filter(l => l.type === 'four').length;
const held = n => n.rack.length + n.laid.reduce((a, l) => a + l.tiles.length, 0);
const sort = n => n.rack.sort((a, b) => a.k - b.k || a.id - b.id);
function draw(s, count) {
  const n = s.n, got = []; for (let i = 0; i < count; i++) {
    if (!n.pile.length) { n.pile = shuffle(s, n.thrown.splice(0)); if (!n.pile.length) break; }
    const t = n.pile.pop(); n.rack.push(t); got.push(t.id); if (!n.dem.soot) { if (t.chop === 'gold') s.coins++; if (t.chop === 'blue' && !(n.poured = n.poured || {})[t.id]) { n.poured[t.id] = 1; n.cups++; } }
  }
  sort(n); return got;
}
function dealHand(s) {
  const n = s.n; n.rack = []; n.laid = []; n.offers = []; n.warm = has(s, 'warm'); n.finish = false; n.ready = null; n.landed = false; n.nap = null; n.dealt = true;
  n.took = 0; if (n.dem.movers) { const l = s.charms.filter(c => c.fin !== 'blessed' && !down(n, c)); if (l.length) (n.out = n.out || []).push(roll(s, l).u); }
  if (n.dem.nap) { const l = s.charms.filter(c => c.fin !== 'blessed'); if (l.length) n.nap = roll(s, l).u; }
  draw(s, R.HAND - n.rack.length); n.hid = n.dem.frost ? some(s, n.rack.map(t => t.id), 7) : [];
}
function ctx(s) {
  const n = s.n, on = { _wind: 27 + s.r % 4, _soot: !!(n && n.dem.soot) }, order = [], grow = {};
  for (const c of s.charms) if (!down(n, c)) { on[c.id] = 1; if (CHARMS[c.id].grow) grow[c.id] = c.g || 0; order.push({ id: c.id, fin: c.fin }); }
  return { on, order, dem: n ? n.dem : {}, cups: n ? n.cups : 0, level: s.level, paid: s.paid, once: n && n.once, moon: s.moon, owl: s.owl, grow, first: !!n && n.first, last: !!n && n.hands === 1, ready: n && n.landed && n.ready ? readyPays(n.ready.kinds.length, on.mask) : 0, ghost: s.ghost, dealt: !!n && n.dealt };
}
const view = s => { const n = s.n, v = R.best(n, { ...ctx(s), whole: !!n.landed || n.rack.some(t => t.finish) }); if (s.n.finish) v.h.finish = true; return v; };
const limit = s => (s.n.dem.short ? 1 : awake(s, 'sleeves') ? 7 : THROW);
const free = s => s.n.warm && awake(s, 'warm');
function canThrow(s, ids) { return s.phase === 'play' && !s.n.done && !s.n.ready && ids.length > 0 && ids.length <= limit(s) && (s.n.cups > 0 || free(s)); }
function toss(s, ids) {
  if (!canThrow(s, ids)) return null; const n = s.n; if (free(s)) n.warm = false; else n.cups--; n.warm = false; n.dealt = false; n.tossed++;
  if (n.dem.toll) { if (s.coins > 0) s.coins--; else if (n.cups > 0) n.cups--; } if (n.dem.creep) n.rent = Math.round(n.rent * 1.05); n.hid = shuffle(s, n.hid.filter(id => !ids.includes(id))).slice(2);
  for (const id of ids) drop(s, id);
  if (n.finish && !view(s).full) { n.finish = false; for (const t of n.rack) delete t.finish; }   // the guest’s tile no longer finishes anything
  s.stats.throws++; const got = draw(s, Math.max(0, size(n) - held(n))); offer(s); return got;
}
function drop(s, id) { const n = s.n, i = n.rack.findIndex(t => t.id === id); if (i < 0) return; const [t] = n.rack.splice(i, 1); if (t.guest || t.fin === 'plum') return; n.thrown.push(t); if (t.fin === 'paper' && !n.dem.soot) s.coins += 2; }
const seats = s => s.guests.slice(0, has(s, 'stool') || s.rule === 'crowd' ? 4 : 3).map((g, i) => (s.ghost && i === 2 ? null : g));
const mine = s => [...new Set(s.wall.map(t => t.k))].sort((a, b) => a - b);
function poolOf(s, g) { const G = GUESTS[g], m = mine(s); if (s.rule === 'storm') return [27, 28, 29, 30]; if (!G.pool) return m; const l = G.pool.filter(k => m.includes(k)); return l.length ? l : G.pool; }
/* The kinds you hold exactly two of: what Grandma likes to throw, whatever her usual tiles are. */
function twos(n) { const two = []; for (let q = 0; q < 34; q++) if (n.rack.filter(t => t.k === q).length === 2) two.push(q); return two; }
function offer(s) {
  const n = s.n, set = s.guide !== null && s.guide !== undefined && FIRST.throws[n.tossed - 1]; n.offers = seats(s).map((g, seat) => {
    if (!g) return { seat, guest: null, gone: true }; const G = GUESTS[g]; let k = set ? set[seat] : roll(s, poolOf(s, g));
    if (G.kind && rnd(s) < 0.5) { const two = twos(n); if (two.length) k = roll(s, two); }
    return { seat, guest: g, k, n: G.two ? 2 : 1, id: s.id++, gone: false };
  });
}
/* A nudge from a stick or the Marionette: this guest throws what you say. */
const canString = s => s.phase === 'play' && awake(s, 'puppet') && !s.n.strings && !quiet(s);
function setThrow(s, seat, k) { const n = s.n, g = seats(s)[seat]; if (!g || !poolOf(s, g).includes(k)) return false; if (!n.offers.length) n.offers = seats(s).map((q, i) => ({ seat: i, guest: q, gone: true })); n.offers[seat] = { seat, guest: g, k, n: GUESTS[g].two ? 2 : 1, id: s.id++, gone: false }; return true; }
function pullString(s, seat, k) { if (!canString(s) || !setThrow(s, seat, k)) return false; s.n.strings = true; return true; }
const guestTile = o => ({ id: o.id, k: o.k, fin: '', chop: '', guest: true });
/* Every way to take offer i. Any guest's tile may finish a full hand; otherwise runs only come from the left seat. */
function options(s, i, now) {
  const n = s.n, o = n.offers[i]; if (!o || o.gone || n.done || quiet(s) || n.ready) return [];
  const c = ctx(s), t = guestTile(o); now = now || view(s); c.dealt = false; const seen = n.hid.length ? { rack: n.rack.filter(x => !n.hid.includes(x.id)), laid: n.laid } : n, out = R.grabs(seen, t, o.n, c, o.seat === 0 || c.on.ears).map(q => ({ ...q, sets: 0 }));
  const tea = o.guest === 'cook' ? 1 : 0, then = q => ({ ...c, cups: c.cups + tea + (q.type === 'four' && c.on.kite ? 2 : 0), grow: c.on.magpie ? { ...c.grow, magpie: (c.grow.magpie || 0) + CHARMS.magpie.grow } : c.grow });   // what the grab itself brings counts too
  for (const q of out) { const st = after(s, q, o, t); if (q.type === 'four' && n.plum) st.rack.push({ id: -7, k: D.PLUM.k, fin: 'plum', chop: '' }); let v = R.best(st, then(q)); if (v.full && (!now.full || n.finish)) v = R.best({ ...st, finish: true }, then(q)); q.view = v; q.better = v.laid.length + v.sets.length > now.laid.length + now.sets.length || (v.full && !now.full) || (q.type === 'four' && v.total > now.total && v.laid.length + v.sets.length === now.laid.length + now.sets.length && !(now.full && !v.full)); }
  if (!now.full && !n.hid.length) { const v = R.best({ rack: n.rack.concat({ ...t, finish: true }), laid: n.laid }, { ...then({}), whole: true }); if (v.full && !out.some(q => q.view.full && q.view.total >= v.total)) out.push({ type: 'finish', as: [o.k], use: [], view: v, better: true }); }
  return out.sort((a, b) => b.view.total - a.view.total);
}
/* The tiles guest i might throw that would help the hand right now, out of everything they throw. */
function hopes(s, i) {
  const g = seats(s)[i]; if (!g || quiet(s) || s.n.ready) return null; const usual = poolOf(s, g), pool = GUESTS[g].kind ? [...new Set(usual.concat(twos(s.n)))].sort((a, b) => a - b) : usual, now = view(s), two = GUESTS[g].two ? 2 : 1;
  return { pool: pool.length, kinds: pool.filter(k => { const offers = s.n.offers.slice(); offers[i] = { seat: i, guest: g, k, n: two, id: -5, gone: false }; return options({ ...s, n: { ...s.n, offers } }, i, now).some(q => q.better); }) };
}
/* The three tiles of a run in the order of the run, whatever wild or bent tiles stand in for. */
function inOrder(l, as, c) { let top = l, score = -1; for (const [x, y, z] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) { const q = [l[x], l[y], l[z]]; if (!q.every((t, i) => R.acts(t, c).includes(as[i]))) continue; const n = q.filter((t, i) => t.k === as[i] && t.fin !== 'plum').length; if (n > score) { score = n; top = q; } } return top; }
function after(s, q, o, t) {
  const n = s.n;
  if (q.type === 'finish') return { rack: n.rack.concat({ ...t, finish: true }), laid: n.laid };
  const ids = new Set(q.use.map(x => x.id)), own = q.use.slice(), tiles = [t]; if (o.n === 2 && q.type !== 'run') tiles.push({ ...t, id: t.id + 0.5 });
  const all = tiles.concat(own), ordered = q.type === 'run' ? inOrder(all, q.as, ctx(s).on) : all;
  return { rack: n.rack.filter(x => !ids.has(x.id)), laid: n.laid.concat({ type: q.type, as: q.as, tiles: ordered, grabbed: true, from: o.guest }) };
}
function grab(s, i, q) {
  const n = s.n, o = n.offers[i]; if (!o || o.gone || !q) return false; const was = view(s).full, st = after(s, q, o, guestTile(o));
  n.rack = st.rack; n.laid = st.laid; n.dealt = false; sort(n); o.gone = true; s.stats.grabs++; if (q.type === 'four' && n.plum) dropPlum(s); if (!was && view(s).full) n.finish = true;
  return tookFrom(s, o, q.type === 'four');
}
/* What the last few hands would pay in all with the charms on the shelf now, and with one more. */
const replay = (s, order) => (s.memos || []).reduce((a, h) => { const on = { _wind: h.c.on._wind, _soot: h.c.on._soot }, grow = {}; for (const c of order) { on[c.id] = 1; if (CHARMS[c.id].grow) grow[c.id] = c.g || 0; } return a + R.best(h.st, { ...h.c, on, grow, order: order.map(c => ({ id: c.id, fin: c.fin || '' })) }).total; }, 0);
/* The charm on the shelf that did the least for those hands, by the share of what they pay. Charms that never add to a hand are left out. */
function weakest(s) {
  const all = replay(s, s.charms); if (!all) return null; const l = s.charms.filter(c => D.IDLE[c.id]).map(c => ({ id: c.id, share: 1 - replay(s, s.charms.filter(q => q !== c)) / all })).sort((a, b) => a.share - b.share); return l.length > 1 ? l[0] : null;
}
function withCharm(s, id, fin) {
  const m = s.memos || []; if (!m.length || has(s, id)) return null; return { n: m.length, was: replay(s, s.charms), now: replay(s, s.charms.concat({ id, fin: fin || '' })) };
}
/* Some charms gain fan for good. */
function grow(s, id, times) { if (times > 0) for (const c of s.charms) if (c.id === id && !down(s.n, c)) c.g = (c.g || 0) + CHARMS[id].grow * times; }
function tookFrom(s, o, four) {
  const c = ctx(s).on, n = s.n; let coins = 0, tea = 0; if (c.cat) coins += 2; if (o.guest === 'broker') coins += 3; if (o.guest === 'cook') tea++; if (four && c.kite) tea += 2; s.coins += coins; n.cups += tea; n.took = (n.took || 0) + 1;
  grow(s, 'magpie', 1); return { coins, tea };
}
/* Which loose tiles to swap away: the ones with the fewest partners, keeping enough to build the sets that are still missing. */
const partners = (k, l, on) => {
  let v = 0; for (const j of l) { if (j === k) { v += 3; continue; } if (k > 26 || j > 26 || suit(j) !== suit(k) && !on.rug) continue;
    const d = Math.abs(j % 9 - k % 9); v += d === 1 ? 2 : d === 2 ? (on.stones ? 2 : 1) : d === 4 && on.stones ? 1 : d > 6 && on.bridge ? d - 6 : 0; } return v;
};
function advice(s, v) {
  const n = s.n, l = v.loose; if (v.full || v.special || !l.length || n.ready || n.hid.length || !(n.cups > 0 || free(s))) return []; const ks = l.map(t => t.k), on = ctx(s).on, need = 4 - v.laid.length - v.sets.length, four = fours(s).map(q => q[0].k);
  if (s.guide !== null && s.guide !== undefined && FIRST.away[n.tossed]) return FIRST.away[n.tossed].map(k => l.find(t => t.k === k)).filter(Boolean).map(t => t.id);
  const rate = l.map((t, i) => { let u = partners(t.k, ks.filter((_, j) => j !== i), on) + (t.fin ? 1 : 0) + (t.k < 27 && t.k % 9 > 1 && t.k % 9 < 7 ? 0.4 : 0); if (!v.pair && ks.filter(k => k === t.k).length > 1) u++; if (four.includes(t.k) || t.fin === 'plum') u += 20; if (on.slate && t.k === R.WHITE) u += 20; else if (n.dem[['dots', 'bamboo', 'chars', 'ash', 'ash'][suit(t.k)]]) u = -1; return { id: t.id, u }; }).sort((a, b) => a.u - b.u);
  const hold = Math.max(0, Math.min(need * 2 + (v.pair ? 0 : 1), l.length - 1)); return rate.slice(0, Math.max(1, Math.min(limit(s), l.length - hold))).map(q => q.id);
}
/* Charms that change what a set is. They count as helping when a set in the hand needs them. */
const BENDS = ['stones', 'bridge', 'rug', 'topsy', 'slate'];
/* What the hand would pay without one of them. A set that was only grabbed thanks to it goes back to loose tiles. */
const without = (s, id) => { const n = s.n, c = ctx(s), gone = n.laid.filter(l => R.bent(l, c.on).includes(id)); return R.best({ laid: n.laid.filter(l => !gone.includes(l)), rack: n.rack.concat(gone.flatMap(l => l.tiles.filter(t => !t.guest))), finish: n.finish }, { ...c, whole: !!n.landed || n.rack.some(t => t.finish), on: { ...c.on, [id]: 0 }, order: c.order.filter(o => o.id !== id) }).total; };
/* What each charm on the shelf does for the hand on the table: { id: { on, p, f, x, coins } } or { why: [short, long] }, or { always }. */
function helping(s, v) {
  const out = {}, got = {}, used = {}; if (!v.dead) for (const q of R.explain(v, ctx(s))) { for (const b of q.by || []) used[b] = (used[b] || 0) + 1; if (q.kind === 'charm' && CHARMS[q.id]) { const g = got[q.id] = got[q.id] || { on: true, p: 0, f: 0, x: 1, coins: 0 }; g.p += q.p || 0; g.f += q.f || 0; g.coins += q.coins || 0; if (q.x) g.x *= q.x; } }
  const jar = s.n.paid + v.total >= s.n.rent * 2 ? { on: true, p: 0, f: 0, x: 1, coins: 6 } : { why: ['at ' + (s.n.rent * 2).toLocaleString('en-US'), `Pay ${(s.n.rent * 2).toLocaleString('en-US')} in all at this table for its 6 coins.`] };
  for (const c of s.charms) out[c.u] = c.id === 'tips' && !down(s.n, c) ? jar : BENDS.includes(c.id) && !down(s.n, c) && used[c.id] ? { on: true, used: used[c.id], p: 0, f: 0, x: 1, coins: 0 } : s.n.nap === c.u ? { why: ['asleep', 'Doctor Doze sent it to sleep for this hand.'] } : down(s.n, c) ? { why: ['gone', 'The Movers carried it out. It is back after this table.'] } : c.id === 'puppet' && s.n.strings ? { why: ['used', 'You chose a throw at this table already.'] } : got[c.id] || (D.IDLE[c.id] ? { why: v.dead ? ['no full', 'Only full hands pay at this table.'] : D.IDLE[c.id] } : { always: true }); return out;
}
/* Four of a kind on the rack, or the fourth of a three that already lies down: lay it down and draw one more. */
function fours(s) {
  const n = s.n; if (!n || n.done || n.ready) return []; const m = {}, out = []; for (const t of n.rack) if (t.fin !== 'plum' && !n.hid.includes(t.id)) (m[t.k] = m[t.k] || []).push(t);
  for (const q of n.laid) if (q.type === 'three' && m[q.as[0]]) out.push(Object.assign([m[q.as[0]][0]], { add: q })); if (n.laid.length < 4) out.push(...Object.values(m).filter(l => l.length >= 4).map(l => l.slice(0, 4))); return out;
}
function dropPlum(s) { const n = s.n, t = tile(s, D.PLUM.k, 'plum'); n.plum = false; n.rack.push(t); sort(n); return t.id; }
function layFour(s, k) {
  const n = s.n, l = fours(s).find(q => q[0].k === k); if (!l) return null; n.rack = n.rack.filter(t => !l.includes(t)); n.dealt = false;
  if (l.add) { l.add.type = 'four'; l.add.as = [k, k, k, k]; l.add.tiles.push(l[0]); } else n.laid.push({ type: 'four', as: [k, k, k, k], tiles: l, grabbed: l.some(t => t.guest) }); if (ctx(s).on.kite) n.cups += 2;
  if (n.plum) return [dropPlum(s)];
  return draw(s, Math.max(0, size(n) - held(n)));
}
/* ---------- calling "Ready!" ----------
   One tile away: throw one tile, lock the hand, and every cup of tea is a draw until it lands or the tea runs out. */
/* The fewer kinds of tile you wait for, the more it pays. */
const readyPays = (kinds, mask) => (kinds < 2 ? 3 : kinds < 3 ? 2 : 1.5) * (mask ? 2 : 1);
const waits = (s, v) => waitList(s, v)[0] || null;
/* What can be called right now: for each rate the wait most likely to come in, safest first. */
function calls(s, v) {
  const on = ctx(s).on, best = {}; for (const w of waitList(s, v)) { const pays = readyPays(w.kinds.length, on.mask), o = { ...w, pays, ...readyOdds(s, w) }; if (!best[pays] || o.odds > best[pays].odds) best[pays] = o; }
  return Object.values(best).sort((a, b) => a.pays - b.pays).filter((o, i, l) => !l.some(q => q !== o && q.pays >= o.pays && q.odds >= o.odds));
}
function waitList(s, v) {
  const n = s.n; if (!knows(s, 'ready') || s.phase !== 'play' || n.done || n.ready || n.hid.length || held(n) !== size(n) || !(n.cups + (awake(s, 'stick') ? 2 : 0))) return []; v = v || view(s); if (v.full) return [];
  const c = ctx(s).on, need = 4 - n.laid.length, kinds = mine(s), seen = {}, sure = v.laid.length + v.sets.length; let pairs = 0; const list = [], cnt = {}; for (const t of n.rack) cnt[t.k] = (cnt[t.k] || 0) + 1; for (const k in cnt) if (cnt[k] > 1) pairs++; const flex = n.rack.filter(t => R.acts(t, c).length > 1).length;
  if (sure < 2 && pairs + flex < 5 && Object.keys(cnt).filter(k => R.ORPHANS.includes(+k)).length + flex < 11) return [];
  for (const t of n.rack) {
    const key = t.k + t.fin; if (seen[key]) continue; seen[key] = 1; const rest = n.rack.filter(x => x !== t), hit = kinds.filter(k => R.complete(rest.concat({ k, fin: '' }), need, c)); if (!hit.length) continue;
    const live = n.pile.concat(n.thrown).filter(x => x !== t && hit.includes(x.k)).length, score = live + hit.length * 0.5 - (t.fin || t.chop ? 0.3 : 0); list.push({ id: t.id, k: t.k, kinds: hit, live, score });
  }
  return list.sort((a, b) => b.score - a.score);
}
/* How likely "Ready!" is to land with the tea that is left. */
function readyOdds(s, w) {
  const n = s.n, draws = n.cups + (awake(s, 'stick') ? 2 : 0); let miss = 1, none = 1; for (const g of quiet(s) ? [] : seats(s)) if (g) { const hit = l => l.filter(k => w.kinds.includes(k)).length / l.length, two = GUESTS[g].kind ? twos({ ...n, rack: n.rack.filter(t => t.id !== w.id) }) : []; miss *= 1 - (two.length ? (hit(two) + hit(poolOf(s, g))) / 2 : hit(poolOf(s, g))); }
  // Draws come off the pile first. Thrown tiles only return once it is empty.
  const count = l => l.filter(t => t.id !== w.id && w.kinds.includes(t.k)).length, off = (hits, size, k) => { for (let i = 0; i < k; i++) none *= Math.max(0, size - hits - i) / (size - i); }, first = Math.min(draws, n.pile.length), back = n.thrown.length + 1 + first, rest = Math.min(draws - first, back);   // back: the pile’s own misses return too
  off(count(n.pile), n.pile.length, first); off(count(n.thrown), back, rest); return { draws, odds: 1 - none * Math.pow(miss, draws) };
}
function callReady(s, w) {
  w = w || waits(s); if (!w) return false; const n = s.n; drop(s, w.id); n.dealt = false; n.hid = []; n.offers = []; n.ready = { kinds: w.kinds, extra: awake(s, 'stick') ? 2 : 0, draws: 0, saw: [] }; s.stats.ready++; return true;
}
/* One draw. Returns { tile, offers, landed: 'draw' | seat | null, lost, back }. */
function readyDraw(s) {
  const n = s.n, y = n.ready; if (!y || n.landed) return null; if (y.extra) y.extra--; else if (n.cups > 0) n.cups--; y.draws++;
  const c = ctx(s), [id] = draw(s, 1), t = n.rack.find(x => x.id === id), out = { tile: t, offers: [], landed: null, lost: false };
  const need = 4 - n.laid.length, fullWith = rack => R.complete(rack, need, c.on);
  if (t && fullWith(n.rack)) { n.landed = true; out.landed = 'draw'; grow(s, 'umbrella', 1); return out; }
  if (t) { drop(s, id); (y.saw = y.saw || []).push(t.k); } offer(s); out.offers = n.offers.slice();
  if (!quiet(s)) for (const o of n.offers) if (!o.gone && y.kinds.includes(o.k)) { const g = { ...guestTile(o), finish: true }; if (!fullWith(n.rack.concat(g))) continue; n.rack.push(g); sort(n); n.finish = true; n.landed = true; o.gone = true; s.stats.grabs++; out.got = tookFrom(s, o, false); out.landed = o.seat; grow(s, 'umbrella', 1); return out; }
  if (!y.extra && n.cups <= 0) { out.lost = true; s.stats.missed = (s.stats.missed || 0) + 1; n.missed = 1; out.back = awake(s, 'stick') && !n.brolly; if (out.back) n.brolly = true; else { n.hands--; n.first = false; note(n, { t: 0, miss: true }); } endHand(s, null); }
  return out;
}

/* Stop waiting: the hand is lost, but the tea that is left stays for the next one. */
const canFold = s => { const n = s.n; return !!(s.phase === 'play' && n.ready && !n.landed && n.hands > 1 && n.cups > 0 && n.ready.draws); };
function foldReady(s) { if (!canFold(s)) return false; s.n.hands--; s.n.first = false; note(s.n, { t: 0, fold: true }); endHand(s, null); return true; }

/* A new hand at the same table comes with more tea. */
const refill = s => (s.rule === 'drought' ? 1 : REFILL);
/* Pay with the hand on the table. */
/* What became of each hand at this table, for the last screen. free: what it would have paid without the landlord's rule. */
const BITES = ['dots', 'bamboo', 'chars', 'full', 'nap', 'ash', 'ruler', 'echo', 'soot', 'movers'], note = (n, x) => (n.log = n.log || []).push(x);
function pay(s) {
  const n = s.n; if (s.phase !== 'play' || n.done || (n.ready && !n.landed)) return null; const c = ctx(s), v = view(s); if (n.finish) v.h.finish = true;
  note(n, { t: v.total, n: title(v), full: v.full, ...(Object.keys(n.dem).some(d => BITES.includes(d)) ? { free: view({ ...s, n: { ...n, dem: {}, nap: null, out: null } }).total } : {}) });
  n.paid += v.total; s.coins += v.coins; n.hands--; s.stats.hands++;
  if (v.full) { s.stats.full++; if (c.on.moon) s.moon = Math.round((s.moon + 0.2) * 10) / 10; for (const p of v.pats) { s.paid[p] = (s.paid[p] || 0) + 1; n.once[p] = 1; } }
  if (v.total > s.stats.best) { s.stats.best = v.total; s.stats.bestName = title(v); }
  s.memos = (s.memos || []).slice(1 - MEMOS).concat(JSON.parse(JSON.stringify({ st: { rack: n.rack, laid: n.laid, finish: !!n.finish }, c, total: v.total })));   // so the market can say what a charm would have done
  if (!n.dem.soot && !v.dead) glazeAfter(s, v);
  if (v.total && !v.h.grabbed) grow(s, 'cage', 1); if (!v.dead) grow(s, 'kite', v.laid.concat(v.sets).filter(q => q.type !== 'run' && !q.void).length);
  n.first = false; endHand(s, v); return v;
}
/* Porcelain wears out, and purple chops copy themselves. */
function glazeAfter(s, v) {
  const used = v.special ? v.special.tiles : v.laid.concat(v.sets, v.pair ? [v.pair] : []).filter(q => !q.void).flatMap(q => q.tiles);
  for (const t of used) { if (t.fin === 'china') { t.hits = (t.hits || 0) + 1; if (t.hits >= 3) { s.wall = s.wall.filter(x => x !== t); t.broken = true; } } if (t.chop === 'purple') { const l = v.loose.filter(x => !x.guest && x.fin !== 'plum' && x.k !== t.k); if (l.length) roll(s, l).k = t.k; } }
}
function endHand(s, v) {
  const n = s.n; for (const t of n.rack.concat(...n.laid.map(l => l.tiles))) if (!t.guest && !t.broken && t.fin !== 'plum') n.thrown.push(t);
  if (n.paid >= n.rent) n.done = 'won'; else if (n.hands <= 0) n.done = 'lost'; else { dealHand(s); n.cups += refill(s); }
  if (n.done) { n.offers = []; close(s); }
}
const ORDER = ['heaven', 'plum', 'gates', 'winds', 'green', 'orphans', 'honors', 'pure', 'dragons', 'threes', 'pairs', 'echoes', 'mixed', 'straight', 'twins', 'runs', 'simple', 'quiet'];
const patName = p => (PATTERNS[p] || D.LEGENDS[p]).name;
const title = v => (v.full ? (v.pats.length ? patName(ORDER.find(p => v.pats.includes(p))) : 'Full hand') : ['Nothing yet', 'One set', 'Two sets', 'Three sets', 'Four sets'][v.laid.length + v.sets.length] + (v.pair ? ' and a pair' : '')).replace('Nothing yet and a pair', 'A pair');

/* ---------- the end of a table ---------- */
const savingsCap = s => 25 + (own(s, 'safe') ? 10 : 0);
const savings = s => (s.nosave ? 0 : Math.floor(Math.min(s.coins, savingsCap(s)) / 5) * (own(s, 'safe') > 1 ? 2 : 1));
function close(s) {
  const n = s.n; if (n.done === 'lost') { s.over = true; s.phase = 'over'; return; }
  const bill = [[boss(s) ? 'Beat the landlord' : 'Rent paid', [4, 5, 8][s.t]]]; if (n.hands) bill.push([`Hands left: ${n.hands}`, n.hands]); const sip = Math.floor(n.cups / TEA); if (sip) bill.push([`Tea left: ${n.cups}`, sip]);
  const save = savings(s); if (save) bill.push([`Savings: ${own(s, 'safe') > 1 ? 2 : 1} per 5 coins`, save]); if (awake(s, 'tips') && n.paid >= n.rent * 2) bill.push(['Tip Jar', 6]); if (s.debts) { s.debts--; bill.push(['The Moneylender', -Math.min(5, s.coins + 4)]); }
  if (s.owed) { const o = Math.min(s.owed, s.coins + bill.reduce((a, b) => a + b[1], 0)); s.owed -= o; bill.push([`For ${CHARMS[s.heir].name}`, -o]); }
  n.bill = bill; n.owe = 0; for (const b of bill) s.coins += b[1]; s.stats.tables++; s.owl++;
  for (const c of s.charms) if (c.fin === 'gilded') c.extra += 2;
  if (awake(s, 'fortune') && n.hands) n.gotStick = giveStick(s);
  if (n.paid >= n.rent * GIFT && knows(s, 'boxes') && !last(s)) s.gift = n.gift = true;
  if (boss(s)) s.beat = s.boss[0]; if (last(s)) s.won = true; s.phase = 'bill';
}
function toMarket(s) {
  if (s.phase !== 'bill') return false; const was = boss(s); s.n = null; s.guide = null; if (s.know < KNOWN) s.know++; s.t++; if (s.t > 2) { s.t = 0; s.r++; newRound(s); }
  s.market = { rerolls: 0, charms: [], tins: [], crafts: [], guest: null }; stock(s, true); if (s.gift) { s.gift = false; gift(s); } s.phase = 'market';
  if (s.know === 1) s.market.charms = ['lantern', 'lion', 'bowl'].filter(c => !has(s, c)).map(id => ({ id, fin: '', cost: PRICE[1], sold: false }));   // three easy ones to start with
  if (s.dare && s.t === 2) { const id = s.dare; s.dare = null; openTin(s, { kind: 'charm', items: draftCharms(s, 3, [0, 0.65], []).map(id => ({ id, fin: '' })), picks: 1, back: 'market', why: LANDLORDS[id].name + ' pays up' }); }
  else if (s.t === 1 && s.r > 0 && s.beat && knows(s, 'knock')) knock(s);
  if (was && s.redmoon) { s.redmoon = false; openTin(s, { kind: 'charm', items: [0, 1, 2].map(() => null), picks: s.rule === 'window' ? 2 : 1, back: 'market', why: 'Red Moon' }); fillRare(s); }
  else if (was && s.rule === 'window') openTin(s, { kind: 'charm', items: draftCharms(s, 3, [0, 0.7], []).map(id => ({ id, fin: '' })), picks: 1, back: 'market', why: 'The landlord left one behind' });
  return true;
}
/* ---------- a knock at the door: the landlord of the round before is back (D.KNOCKS) ---------- */
function knock(s) { const id = s.beat; s.beat = null; if (!D.KNOCKS[id] || !suitsBoss(s, id) && !canDeal(s, id)) return; s.knock = { id, dare: suitsBoss(s, id) }; s.phase = 'knock'; }
const plainTiles = s => s.wall.filter(t => !t.fin), dealFor = (s, c) => { const K = D.KNOCKS[s.knock.id]; return !!K.charm && !c.stuck && (K.do !== 'fin' || !c.fin) && (K.do !== 'trade' || CHARMS[c.id].tier < 3); };
/* Would the deal do anything? The price is a separate question. */
function canDeal(s, id) {
  const K = D.KNOCKS[id], c = suits(s); if (K.charm) return s.charms.some(q => dealFor({ knock: { id } }, q));
  return K.do === 'trim' ? c[K.suit] >= 16 && s.wall.length > 60 : K.do === 'sticks' ? s.sticks.length < sleeve(s) : K.do === 'jade' ? plainTiles(s).some(t => t.k > 26) : K.do === 'glaze' ? plainTiles(s).length > 0 : K.do === 'chop' ? s.wall.some(t => !t.chop) : true;
}
/* what: 'no', 'dare' or 'deal'. u: the charm the deal is about. */
function answer(s, what, u) {
  if (s.phase !== 'knock') return false; const id = s.knock.id, K = D.KNOCKS[id], c = K.charm && s.charms.find(q => q.u === u);
  if (what === 'dare') { if (!s.knock.dare) return false; s.dare = id; }
  else if (what === 'deal') {
    if (!canDeal(s, id) || K.charm && (!c || !dealFor(s, c)) || s.coins < K.cost) return false; s.coins -= K.cost; s.phase = 'market'; s.knock = null; const top = Object.entries(s.paid).filter(([k]) => PATTERNS[k]).sort((a, b) => b[1] - a[1]);
    if (K.do === 'trim') { const gone = new Set(some(s, s.wall.filter(t => suit(t.k) === K.suit), 8)); s.wall = s.wall.filter(t => !gone.has(t)); }
    else if (K.do === 'sticks') while (giveStick(s)); else if (K.do === 'tea') s.fewercups--; else if (K.do === 'fin') c.fin = K.fin; else if (K.do === 'lease') s.dear *= 0.95;
    else if (K.do === 'recipe') learnRecipe(s, K.pattern || (top.length ? top[0][0] : 'quiet'), 2); else if (K.do === 'jade') for (const t of some(s, plainTiles(s).filter(t => t.k > 26), 4)) t.fin = 'jade';
    else if (K.do === 'glaze') for (const t of some(s, plainTiles(s), 6)) t.fin = roll(s, ['jade', 'gold', 'lacquer', ...(t.k < 27 ? ['glass'] : [])]);
    else if (K.do === 'tiles') openTin(s, { kind: 'tile', items: tinItems(s, 'tile', 4), picks: 2, back: 'market', why: LANDLORDS[id].name }); else if (K.do === 'chop') openTray(s, { id: 'red', stick: false, n: 4, min: 1 }, CRAFTS.red);
    else { s.charms = s.charms.filter(q => q !== c); if (K.do === 'buyout') s.coins += 15; else openTin(s, { kind: 'charm', items: some(s, spare(s, CHARMS[c.id].tier + 1, [c.id]), 3).map(q => ({ id: q, fin: '' })), picks: 1, back: 'market', why: 'From the van' }); }
    return true;
  }
  s.phase = 'market'; s.knock = null; return true;
}
/* A free box for paying far more than the rent. */
function gift(s) { const l = knows(s, 'recipe') ? [...new Set(boxes(s))].filter(k => k !== 'midnight') : ['charm']; s.market.tins.unshift({ kind: roll(s, l), big: false, cost: 0, gift: true, sold: false }); }
function fillRare(s) { const got = []; for (let i = 0; i < 3; i++) { const l = spare(s, 3, got); if (l.length) got.push(roll(s, l)); } s.open.items = got.map(id => ({ id, fin: roll(s, Object.keys(POLISH)) })); }
/* ---------- the market ---------- */
const spare = (s, tier, not) => Object.keys(CHARMS).filter(c => CHARMS[c].tier === tier && !has(s, c) && !(s.market && s.market.charms.some(q => q.id === c && !q.sold)) && !(c === 'stool' && s.rule === 'crowd') && fits(s, c) && !not.includes(c) && !(s.rule === 'silent' && ['radio', 'cat', 'ears', 'magpie', 'gong', 'puppet', 'stool'].includes(c)));
function draft(s, w, not) { const r = rnd(s), t = r < w[0] ? 1 : r < w[0] + w[1] ? 2 : 3; for (const q of [t, 2, 1, 3]) { const l = spare(s, q, not); if (l.length) return roll(s, l); } return null; }
function draftCharms(s, n, w, not) { const got = []; for (let i = 0; i < n; i++) { const c = draft(s, w, got.concat(not)); if (c) got.push(c); } return got; }
const odds = s => [Math.max(0.42, 0.74 - tableNo(s) * 0.013), 0.23 + tableNo(s) * 0.006];
const maybeFin = s => { if (s.gentle && s.r < 2) return ''; return rnd(s) < (own(s, 'counter') > 1 ? 0.4 : 0.08) ? roll(s, Object.keys(POLISH)) : ''; };
const cheap = (s, c) => Math.max(1, c - (own(s, 'haggle') || 0));
const charmCost = (s, id, fin) => cheap(s, (CHARMS[id].cost || PRICE[CHARMS[id].tier]) + (fin ? POLISH[fin].cost : 0));
const guestCost = (s, id) => (s.favours.includes('match') ? 0 : cheap(s, GUESTS[id].cost));
const upgradeCost = s => { const c = cheap(s, 10); return s.favours.includes('carpenter') ? Math.ceil(c / 2) : c; };
const craftCost = (s, i) => (own(s, 'carver') > 1 && !s.keyUsed ? 0 : cheap(s, CRAFTS[s.market.crafts[i].id].cost));
/* Which boxes the market may sell; the common ones are listed twice. */
const boxes = s => (s.gentle && s.r < 1 ? (knows(s, 'carver') ? ['tile', 'recipe', 'charm'] : ['recipe', 'charm']) : ['tile', 'tile', 'stick', 'stick', 'recipe', 'recipe', 'charm', 'midnight'].filter(k => !(k === 'charm' && (s.rule === 'window' || room(s) <= 0 && s.charms.length && s.charms.every(c => c.stuck))) && !(k === 'midnight' && (s.gentle && s.r < 2 || !knows(s, 'midnight'))) && !(k === 'stick' && !knows(s, 'sticks')) && !(k === 'tile' && !knows(s, 'carver'))));
function stock(s, all) {
  const m = s.market; m.charms = s.rule === 'window' ? [] : draftCharms(s, 3 + (own(s, 'counter') ? 1 : 0), odds(s), []).map(id => { const fin = maybeFin(s); return { id, fin, cost: charmCost(s, id, fin), sold: false }; }); if (!all) return;
  const early = s.gentle && s.r < 1, kinds = boxes(s);
  const got = []; while (got.length < 2) { const k = roll(s, kinds); if (!got.includes(k)) got.push(k); }
  m.tins = got.map(kind => { const big = kind !== 'midnight' && !early && rnd(s) < 0.25; return { kind, big, cost: cheap(s, TINS[kind].cost + (big ? 3 : 0)), sold: false }; });
  if (!knows(s, 'boxes')) m.tins = []; else if (!knows(s, 'recipe')) m.tins = m.tins.filter(t => t.kind === 'charm').concat({ kind: 'charm', big: false, cost: cheap(s, TINS.charm.cost), sold: false }).slice(0, 1);
  const g = !knows(s, 'guests') ? null : roll(s, Object.keys(GUESTS).filter(x => x !== 'regular' && !s.guests.includes(x) && fits(s, x))); m.guest = g && s.rule !== 'silent' && s.rule !== 'storm' ? { id: g, sold: false } : null;
  const glaze = s.gentle && s.r < 1 ? ['chisel', 'mold', 'paint', 'jade', 'lacquer'] : Object.keys(CRAFTS), left = suits(s);
  m.crafts = !knows(s, 'carver') ? [] : some(s, glaze.filter(c => (c !== 'chisel' || s.wall.length > 50) && (c === 'paint' ? paints(s).length : work(s, CRAFTS[c], c))), 2).map(id => ({ id, sold: false, suit: roll(s, id === 'paint' ? paints(s) : [0, 1, 2].filter(q => left[q])) || 0 }));
  m.stick = own(s, 'sleeve') > 1 ? { id: rollStick(s, s.sticks), cost: cheap(s, 4), sold: false } : null;
}
const rerollCost = s => Math.max(1, 2 + s.market.rerolls);
const spend = (s, c) => { if (s.coins < c) return false; s.coins -= c; return true; };
const inMarket = s => s.phase === 'market';
function reroll(s) { if (!inMarket(s) || s.rule === 'window' || !spend(s, rerollCost(s))) return false; s.market.rerolls++; s.market.charms = []; stock(s, false); return true; }
const sellPrice = (s, c) => { const full = (CHARMS[c.id].cost || PRICE[CHARMS[c.id].tier]) + (c.fin ? POLISH[c.fin].cost : 0); return (own(s, 'shelf') ? cheap(s, full) : Math.floor(full / 2)) + c.extra; };
const canSell = (s, c) => !!c && !c.stuck && s.phase !== 'play' && !(s.n && s.n.ready);
function sell(s, u) { const i = s.charms.findIndex(c => c.u === u), c = s.charms[i]; if (!canSell(s, c)) return false; s.coins += sellPrice(s, c); s.charms.splice(i, 1); if (c.id === 'stool' && s.rule !== 'crowd') s.guests[3] = 'regular'; return true; }
function moveCharm(s, u, to) { const i = s.charms.findIndex(c => c.u === u); if (i < 0) return false; const [c] = s.charms.splice(i, 1); s.charms.splice(Math.max(0, Math.min(to, s.charms.length)), 0, c); return true; }
const fitsShelf = (s, fin) => room(s) > 0 || fin === 'light';
function buyCharm(s, i) { const c = s.market && s.market.charms[i]; if (!inMarket(s) || !c || c.sold || has(s, c.id) || !fitsShelf(s, c.fin) || !spend(s, c.cost)) return false; c.sold = true; addCharm(s, c.id, c.fin); return true; }
function buyGuest(s, seat) { const g = s.market && s.market.guest; if (!inMarket(s) || !g || g.sold || !seats(s)[seat] || !spend(s, guestCost(s, g.id))) return false; useFavour(s, 'match'); g.sold = true; s.guests[seat] = g.id; return true; }
function swapSeats(s, a, b) { [s.guests[a], s.guests[b]] = [s.guests[b], s.guests[a]]; }
function buyUpgrade(s) { const u = s.upgrade; if (!inMarket(s) || !u || u.sold || !spend(s, upgradeCost(s))) return false; useFavour(s, 'carpenter'); u.sold = true; s.house[u.id] = own(s, u.id) + 1; if (u.id === 'haggle') for (const q of s.market.charms.concat(s.market.tins, s.market.stick || [])) q.cost = Math.max(1, q.cost - 1); if (u.id === 'counter' && own(s, 'counter') === 1) { const [id] = draftCharms(s, 1, odds(s), s.market.charms.map(c => c.id)); if (id && s.rule !== 'window') s.market.charms.push({ id, fin: '', cost: charmCost(s, id, ''), sold: false }); } return true; }
function buyStick(s) { const k = s.market && s.market.stick; if (!inMarket(s) || !k || k.sold || s.sticks.length >= sleeve(s) || !spend(s, k.cost)) return false; k.sold = true; s.sticks.push(k.id); return true; }
function leave(s) { if (!inMarket(s)) return false; s.market = null; door(s); return true; }

/* ---------- tins ---------- */
function buyTin(s, i) { const m = s.market && s.market.tins[i]; if (!inMarket(s) || !m || m.sold || !spend(s, m.cost)) return false; m.sold = true; openTin(s, { kind: m.kind, items: tinItems(s, m.kind, TINS[m.kind].show + (m.big ? 1 : 0)), picks: m.big ? 2 : 1, back: 'market' }); return true; }
function openTin(s, o) { s.open = { got: [], ...o }; s.phase = 'open'; }
function tinItems(s, kind, n) {
  if (kind === 'recipe') { const seen = Object.keys(s.paid).filter(p => PATTERNS[p]), all = Object.keys(PATTERNS).filter(p => reach(s, p)), l = some(s, all, n); if (seen.length && !l.some(p => seen.includes(p))) l[0] = roll(s, seen); return l; }
  if (kind === 'stick') { const l = []; for (let i = 0; i < n; i++) l.push(rollStick(s, l.concat('nudge', 'pot').concat(s.sticks))); return l; }
  if (kind === 'charm') return draftCharms(s, n, [0.5, 0.36], []).map(id => ({ id, fin: maybeFin(s) }));
  if (kind === 'midnight') return some(s, Object.keys(BARGAINS).filter(b => !(b === 'ghost' && (s.ghost || s.rule === 'silent')) && !(b === 'debt' && s.nosave) && !(b === 'moon' && (s.redmoon || boss(s) && false)) && !(b === 'tooth' && !sleeve(s)) && !(b === 'burn' && suits(s).slice(0, 3).filter(q => q >= 16).length < 2) && !(b === 'shelf' && s.charms.some(c => c.stuck))), n).map(id => (id === 'burn' ? { id, suit: roll(s, [0, 1, 2].filter(q => suits(s)[q] >= 8)) } : { id }));
  const m = mine(s), out = []; for (let g = 0; out.length < n && g < 200; g++) { const k = roll(s, m), run = k < 27 && k % 9 < 7 && m.includes(k + 1) && m.includes(k + 2) && rnd(s) < 0.5, ks = run ? [k, k + 1, k + 2] : [k, k, k]; if (out.some(o => o.ks.join() === ks.join())) continue; const plain = s.gentle && s.r < 1; out.push({ ks, fin: s.rule === 'paper' ? 'paper' : !plain && rnd(s) < 0.45 ? roll(s, ['jade', 'gold', 'lacquer', 'china', ...(k < 27 ? ['glass'] : [])]) : '', chop: !plain && rnd(s) < 0.2 ? roll(s, Object.keys(CHOPS)) : '' }); } return out;
}
/* Is this pattern possible with what is in the case? */
function reach(s, p) { const c = suits(s), n = c.slice(0, 3).filter(x => x > 8).length; return p === 'dragons' ? c[4] > 7 : p === 'honors' ? c[3] + c[4] > 20 : p === 'mixed' ? c[3] + c[4] > 2 : p === 'echoes' ? n > 2 : p === 'straight' ? [0, 9, 18].some(a => Array.from({ length: 9 }, (_, i) => a + i).every(k => s.wall.some(t => t.k === k))) : true; }
function take(s, i) {
  if (s.phase !== 'open') return false; const o = s.open, x = o.items[i]; if (x === null || x === undefined || o.got.includes(i)) return false;
  if (o.kind === 'charm') { if (!fitsShelf(s, x.fin)) return false; addCharm(s, x.id, x.fin); }
  else if (o.kind === 'tile') for (const k of x.ks) s.wall.push(tile(s, k, x.fin, k === x.ks[0] ? x.chop : ''));
  else if (o.kind === 'recipe') learnRecipe(s, x); else if (o.kind === 'boss') { s.boss[0] = x; }
  else if (o.kind === 'midnight') { bargain(s, x); if (s.open !== o) return true; }
  else if (o.kind === 'stick') { if (s.sticks.length < sleeve(s)) s.sticks.push(x); else return false; }
  o.got.push(i); if (--o.picks <= 0 || o.got.length === o.items.length) shut(s); return true;
}
const useful = (s, id) => !(id === 'friend' && room(s) <= 0) && !(STICKS[id].n && !work(s, STICKS[id], id));
/* Use a stick straight out of the tin, for a full sleeve. */
function takeAndUse(s, i) { if (s.phase !== 'open' || s.open.kind !== 'stick') return false; const o = s.open, id = o.items[i]; if (!id || o.got.includes(i) || STICKS[id].play || !useful(s, id)) return false; o.got.push(i); if (--o.picks <= 0 || o.got.length === o.items.length) { s.phase = o.back; s.open = null; } applyStick(s, id, []); return true; }
function shut(s) { if (s.phase !== 'open') return false; const back = s.open.back; s.open = null; if (back === 'door') door(s); s.phase = back; return true; }

function bargain(s, x) {
  const id = x.id;
  if (id === 'shelf') { if (has(s, 'stool')) s.guests[3] = 'regular'; s.charms = []; const got = []; for (let i = 0; i < 2; i++) { const l = spare(s, 3, got); if (l.length) got.push(roll(s, l)); } got.forEach(c => addCharm(s, c)); }
  else if (id === 'tooth') { s.tooth++; s.sticks.length = Math.min(s.sticks.length, sleeve(s)); for (const p in PATTERNS) learnRecipe(s, p); }
  else if (id === 'burn') { const gone = new Set(some(s, s.wall.filter(t => suit(t.k) === x.suit), D.BURN)); s.wall = s.wall.filter(t => !gone.has(t)); s.dear *= 1.25; } else if (id === 'ghost') s.ghost = true; else if (id === 'moon') s.redmoon = true;
  else if (id === 'cup') { s.morehands++; s.fewercups += 2; } else if (id === 'debt') { s.coins += 30; s.nosave = true; }
  else if (id === 'blank') for (const t of some(s, s.wall.filter(t => t.k !== R.WHITE), 8)) { t.k = R.WHITE; t.fin = ''; t.chop = ''; }
}

/* ---------- changing tiles: sticks and the carver ---------- */
const canUse = (s, i) => { const k = STICKS[s.sticks[i]]; if (!k) return false; if (s.phase === 'play') return !s.n.done && !s.n.ready && !(k.seat && quiet(s)); return s.phase === 'market' && !k.play; };
/* ids: tiles chosen on the rack, in order. In the market a stick opens a tray of tiles from the case instead. */
function useStick(s, i, ids, seat, k) {
  if (!canUse(s, i)) return false; const id = s.sticks[i], S = STICKS[id];
  if (S.seat) { if (!setThrow(s, seat, k)) return false; s.sticks.splice(i, 1); return true; }
  if (s.phase !== 'play' && !useful(s, id) || id === 'friend' && room(s) <= 0) return false;
  if (S.n && s.phase === 'play') { const l = ids.map(q => s.n.rack.find(t => t.id === q)).filter(t => t && !t.guest && t.fin !== 'plum'); if (l.length < (S.min || 1) || l.length > S.n || l.length !== ids.length || !l.every(t => canChange(s, S, id, t))) return false; s.sticks.splice(i, 1); change(s, S, id, l); if (id === 'clean') draw(s, Math.max(0, size(s.n) - held(s.n))); sort(s.n); s.n.dealt = false; return true; }
  s.sticks.splice(i, 1); applyStick(s, id, ids); return true;
}
function applyStick(s, id) {
  const S = STICKS[id]; if (S.n) return openTray(s, { id, stick: true, n: S.n, min: S.min || 1 }, S);
  if (id === 'purse') s.coins += Math.min(15, s.coins); else if (id === 'friend') { const [c] = draftCharms(s, 1, [1, 0], []); if (c && room(s) > 0) addCharm(s, c); } else if (id === 'pot' && s.n) s.n.cups += 3; else if (id === 'bowls') for (const p of tinItems(s, 'recipe', 2)) learnRecipe(s, p);
}
/* Is there a tile in the case this work could change? And the suits that some numbered tile could still be painted into. */
const work = (s, S, id) => s.wall.some(t => canChange(s, S, id, t));
const paints = s => { const left = suits(s); return [0, 1, 2].filter(q => left[q] && [0, 1, 2].some(p => p !== q && left[p])); };
/* Is there anything for this work to do on this tile? */
function canChange(s, S, id, t) { if (S.fin) return !t.fin && (S.fin !== 'glass' || t.k < 27); if (S.chop) return !t.chop; if (S.suit >= 0) return t.k < 27 && suit(t.k) !== S.suit; if (id === 'wind') return t.k !== 27 + s.r % 4; if (id === 'ladder') return t.k < 27 && t.k % 9 < 8; return true; }
function openTray(s, p, S) { const fit = s.wall.filter(t => canChange(s, S, p.id, t)); s.pick = { ...p, tiles: some(s, fit, 10 + (own(s, 'carver') ? 3 : 0)).sort((a, b) => a.k - b.k).map(t => t.id), back: s.open ? 'open' : 'market' }; s.phase = 'pick'; return true; }
function buyCraft(s, i) { const c = s.market && s.market.crafts[i]; if (!inMarket(s) || !c || c.sold) return false; const cost = craftCost(s, i); if (!spend(s, cost)) return false; if (!cost) s.keyUsed = true; c.sold = true; const S = { ...CRAFTS[c.id], ...(c.id === 'paint' ? { suit: c.suit } : {}) }; return openTray(s, { id: c.id, stick: false, n: S.n, min: 1, suit: c.suit }, S); }
function doPick(s, ids) {
  if (s.phase !== 'pick') return false; const p = s.pick, l = ids.filter(q => p.tiles.includes(q)).map(q => s.wall.find(t => t.id === q)); if (l.length && (l.length < p.min || l.length > p.n)) return false;
  const S = p.stick ? STICKS[p.id] : { ...CRAFTS[p.id], ...(p.id === 'paint' ? { suit: p.suit } : {}) }; if (l.length) change(s, S, p.id, l); s.pick = null; s.phase = p.back; return true;
}
function change(s, S, id, l) {
  if (S.fin) for (const t of l) { t.fin = S.fin; t.hits = 0; } else if (S.chop) for (const t of l) t.chop = S.chop; else if (S.suit >= 0) for (const t of l) { if (t.k < 27) t.k = t.k % 9 + S.suit * 9; }
  else if (id === 'wind') for (const t of l) t.k = 27 + s.r % 4; else if (id === 'ladder') for (const t of l) t.k++; else if (id === 'mirror') { const [a, b] = l; a.k = b.k; a.fin = b.fin; a.chop = b.chop; a.hits = b.hits || 0; }
  else if (id === 'mold') for (const t of l) for (let i = 0; i < 2; i++) s.wall.push(tile(s, t.k, t.fin, t.chop));
  else if (id === 'chisel' || id === 'clean') { const gone = new Set(l); s.wall = s.wall.filter(t => !gone.has(t)); if (s.n) for (const key of ['rack', 'pile', 'thrown']) s.n[key] = s.n[key].filter(t => !gone.has(t)); }
}

const Run = { answer, canDeal, dealFor, replay, passCost, canInherit, weakest, down, quiet, GIFT, without, hopes, calls, readyPays, refill, TEA, SOFT, withCharm, knows, enterGuided, advice, helping, SLOTS, HANDS, CUPS, ROUNDS, RENT, rentFor, create, wake, has, awake, own, slots, room, sleeve, boss, last, tableNo, enter, closeEarly, swapBoss, ctx, view, limit, free, canThrow, toss, seats, poolOf, canString, pullString, options, grab, fours, layFour, waits, callReady, readyOdds, readyDraw, canFold, foldReady, pay, title, patName, savings, savingsCap, toMarket, reroll, rerollCost, sell, sellPrice, canSell, moveCharm, fitsShelf, buyCharm, guestCost, buyGuest, swapSeats, upgradeCost, buyUpgrade, buyStick, craftCost, buyCraft, buyTin, take, takeAndUse, shut, canUse, useStick, canChange, doPick, leave, held, size, suits, giveStick, addCharm };
root.Run = Run; if (typeof module !== 'undefined') module.exports = Run;
})(typeof window !== 'undefined' ? window : globalThis);
