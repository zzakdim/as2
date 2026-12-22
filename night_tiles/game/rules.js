/* Night Tiles: what a hand of tiles is worth. Pure functions, no drawing and no randomness.
   Kinds 0..33, the same numbering as Mahjong Night: 0-8 dots, 9-17 bamboo, 18-26 characters, 27-30 winds E S W N,
   31-33 dragons red green white. A tile is { id, k, fin } where fin is a finish from the carver ('' for plain). */
(function (root) {
'use strict';
const KINDS = 34, HAND = 14;
const suit = k => (k < 27 ? Math.floor(k / 9) : k < 31 ? 3 : 4), rank = k => (k < 27 ? k % 9 + 1 : k < 31 ? k - 26 : k - 30);
const SUITS = ['Dots', 'Bamboo', 'Characters', 'Winds', 'Dragons'];
const HONOR = ['East Wind', 'South Wind', 'West Wind', 'North Wind', 'Red Dragon', 'Green Dragon', 'White Dragon'];
const name = k => (k < 27 ? `${rank(k)} ${SUITS[suit(k)]}` : HONOR[k - 27]);
const worth = k => (k < 27 ? rank(k) : 10);
const WHITE = 33;

/* What each kind of set pays before charms. */
const BASE = { run: { p: 10, f: 1 }, three: { p: 20, f: 2 }, four: { p: 60, f: 6 }, pair: { p: 0, f: 0 } };
const FULL = { p: 40, f: 3 };

/* Patterns only count on a full hand. Every time one is paid it becomes more of a house special: +GROW fan next time. */
const GROW = 1;
const PATTERNS = {
  quiet:    { f: 2,  name: 'Quiet hand',        text: 'Nothing grabbed from a guest.' },
  simple:   { f: 2,  name: 'Middle tiles',      text: 'Only 2 to 8. No 1s, 9s, winds or dragons.' },
  runs:     { f: 3,  name: 'All runs',          text: 'Four runs and a pair.' },
  straight: { f: 5,  name: 'Long road',         text: '1 to 9 of one suit, as three runs.' },
  mixed:    { f: 6,  name: 'One suit and honors', text: 'One suit plus winds or dragons.' },
  pairs:    { f: 7,  name: 'Seven pairs',       text: 'Seven different pairs and nothing else.' },
  threes:   { f: 8,  name: 'All threes',        text: 'Four threes (or fours) of a kind and a pair.' },
  dragons:  { f: 10, name: 'Dragon court',      text: 'Two sets of dragons and a pair of the third, or all three sets.' },
  pure:     { f: 13, name: 'One suit',          text: 'Every tile from the same suit.' },
  honors:   { f: 20, name: 'All honors',        text: 'Only winds and dragons.' },
  orphans:  { f: 26, name: 'Thirteen orphans',  text: 'One of every 1, 9, wind and dragon, and a second of any of them.' }
};

/* Charms. tier 1 common, 2 fine, 3 rare. The numbers live here so the text and the maths stay together. */
const CHARMS = {
  kettle:   { tier: 1, name: 'Big Kettle',     text: '3 more cups of tea every night.' },
  warm:     { tier: 1, name: 'Warm Pot',       text: 'The first throw of every hand costs no tea.' },
  lantern:  { tier: 1, name: 'Paper Lantern',  text: 'Runs pay 2 more fan each.' },
  lion:     { tier: 1, name: 'Stone Lion',     text: 'Threes and fours of a kind pay 4 more fan each.' },
  pearls:   { tier: 1, name: 'Pearl String',   text: 'Dots sets pay 35 more points each.' },
  whisk:    { tier: 1, name: 'Bamboo Whisk',   text: 'Bamboo sets pay 4 more fan each.' },
  brush:    { tier: 1, name: 'Ink Brush',      text: 'Characters sets pay 25 more points and 1 coin each.' },
  chime:    { tier: 1, name: 'Wind Chime',     text: 'Sets and pairs of winds pay 6 more fan each.' },
  slippers: { tier: 1, name: 'Soft Slippers',  text: '8 more fan if you grabbed nothing this hand.' },
  radio:    { tier: 1, name: 'Loud Radio',     text: 'Sets you grabbed pay 5 more fan each.' },
  sleeves:  { tier: 1, name: 'Long Sleeves',   text: 'Throw up to 7 tiles at a time.' },
  buns:     { tier: 1, name: 'Sweet Buns',     text: '12 more points for every cup of tea left.' },
  abacus:   { tier: 1, name: 'Bent Abacus',    text: 'Every tile in a run pays as much as its highest tile.' },
  cat:      { tier: 1, name: 'Lucky Cat',      text: 'Every grab pays 2 coins.' },
  tips:     { tier: 1, name: 'Tip Jar',        text: 'Make double the rent and earn 6 coins.' },
  bowl:     { tier: 1, name: 'Cracked Bowl',   text: 'Unfinished hands pay 6 more fan.' },
  thread:   { tier: 2, name: 'Red Thread',     text: 'Your pair adds its number to the fan. A pair of 9s adds 9. Winds and dragons add 5.' },
  stones:   { tier: 2, name: 'Stepping Stones', text: 'Runs can climb by twos, like 2-4-6.' },
  bridge:   { tier: 2, name: 'Moon Bridge',    text: 'Runs can go around the end, like 8-9-1.' },
  rug:      { tier: 3, name: 'Patchwork Rug',  text: 'Runs can mix suits.' },
  topsy:    { tier: 2, name: 'Topsy Cup',      text: 'A 6 can be a 9, and a 9 can be a 6.' },
  stool:    { tier: 2, name: 'Folding Stool',  text: 'A fourth guest sits at your table.' },
  ears:     { tier: 2, name: 'Big Ears',       text: 'Grab runs from any guest, not only the one on your left.' },
  magpie:   { tier: 2, name: 'Magpie',         text: 'Tiles you grab stay in your wall for good.' },
  stamps:   { tier: 2, name: 'Stamp Book',     text: '3 more fan for every different pattern you have paid with.' },
  gong:     { tier: 2, name: 'Brass Gong',     text: 'Double fan when a guest\u2019s tile finishes a full hand.' },
  cracker:  { tier: 2, name: 'Firecracker',    text: 'Double fan, but 3 fewer cups of tea a night.' },
  envelope: { tier: 2, name: 'Red Envelope',   text: 'Dragons you pay with give 2 coins each.' },
  kite:     { tier: 2, name: 'Long Kite',      text: 'Fours of a kind pay 10 more fan and pour 2 cups of tea.' },
  license:  { tier: 2, name: 'Late License',   text: 'One more hand every night.' },
  slate:    { tier: 3, name: 'Clean Slate',    text: 'White Dragons stand in for any tile.' },
  jade:     { tier: 3, name: 'Jade Dragon',    text: 'Every set of dragons doubles the fan.' },
  fish:     { tier: 3, name: 'Twin Fish',      text: 'Threes and fours of a kind pay twice.' },
  loom:     { tier: 3, name: 'Silk Loom',      text: 'Double fan with three runs or more.' },
  empty:    { tier: 3, name: 'Empty Pot',      text: 'Triple fan when there is no tea left.' },
  moon:     { tier: 3, name: 'Growing Moon',   text: 'Multiplies fan. Starts at 1.2 and grows by 0.2 with every full hand you pay.' }
};

const FINS = {
  jade:    { name: 'Jade',    text: '3 more fan when it pays.' },
  gold:    { name: 'Gold',    text: '2 coins when it pays.' },
  lacquer: { name: 'Lacquer', text: '30 more points when it pays.' },
  glass:   { name: 'Glass',   text: 'Counts as any suit.' }
};

/* The landlord comes every third night with a demand. */
const DEMANDS = {
  dots:   { name: 'Landlord Grubb',  text: 'Dots sets pay nothing.', nice: 'No dots' },
  bamboo: { name: 'Madam Thorne',    text: 'Bamboo sets pay nothing.' },
  chars:  { name: 'Inspector Quill', text: 'Characters sets pay nothing.' },
  hush:   { name: 'Mister Hush',     text: 'No grabbing from the guests.' },
  dry:    { name: 'The Plumber',     text: '3 fewer cups of tea.' },
  short:  { name: 'Tight Cuffs',     text: 'Throw at most 3 tiles at a time.' },
  toll:   { name: 'Penny Pike',      text: 'Every throw also costs a coin, if you have one.' },
  full:   { name: 'Judge Marrow',    text: 'Only full hands pay.' },
  nap:    { name: 'Doctor Doze',     text: 'One of your charms sleeps through each hand.' }
};

/* ---------- which tiles can act as which ---------- */
const memoActs = {};
function acts(t, c) {
  const key = t.k + (t.fin === 'glass' ? 'g' : '') + (c.topsy ? 't' : '') + (c.slate ? 's' : '');
  if (memoActs[key]) return memoActs[key];
  let l = [t.k];
  if (c.slate && t.k === WHITE) { l = []; for (let i = 0; i < KINDS; i++) l.push(i); }
  else if (t.k < 27) {
    const r = t.k % 9, rs = c.topsy && (r === 5 || r === 8) ? [r, r === 5 ? 8 : 5] : [r];
    l = []; for (const x of rs) if (t.fin === 'glass') l.push(x, x + 9, x + 18); else l.push(t.k - r + x);
  }
  return (memoActs[key] = l);
}
const memoRuns = {};
function runShapes(c) {
  const key = (c.stones ? 's' : '') + (c.bridge ? 'b' : '') + (c.rug ? 'r' : ''); if (memoRuns[key]) return memoRuns[key];
  const ranks = []; for (let r = 0; r < 7; r++) ranks.push([r, r + 1, r + 2]);
  if (c.stones) for (let r = 0; r < 5; r++) ranks.push([r, r + 2, r + 4]);
  if (c.bridge) ranks.push([7, 8, 0], [8, 0, 1]);
  const out = []; for (const q of ranks) {
    for (let s = 0; s < 3; s++) out.push(q.map(r => r + s * 9));
    if (c.rug) for (let m = 0; m < 27; m++) { const p = [m % 3, Math.floor(m / 3) % 3, Math.floor(m / 9)]; if (p[0] !== p[1] || p[1] !== p[2]) out.push(q.map((r, i) => r + p[i] * 9)); }
  }
  return (memoRuns[key] = out);
}

/* ---------- what one set pays. as: the kinds its tiles act as, fins: their finishes ---------- */
function paySet(type, as, fins, grabbed, ctx, log) {
  const c = ctx.on, b = BASE[type], s = suit(as[0]), one = as.every(k => suit(k) === s); let p = b.p, f = b.f, coins = 0;
  if (ctx.demand && one && ((ctx.demand === 'dots' && s === 0) || (ctx.demand === 'bamboo' && s === 1) || (ctx.demand === 'chars' && s === 2))) return { p: 0, f: 0, coins: 0, void: true };
  const top = type === 'run' && c.abacus ? Math.max(...as.map(worth)) : 0; let plain = 0;
  for (const k of as) { plain += worth(k); p += top || worth(k); }
  const hit = (id, dp, df, dc) => { p += dp; f += df; coins += dc || 0; if (log) log.push({ id, p: dp, f: df, coins: dc || 0 }); };
  if (log) { log.base = { p: b.p + plain, f: b.f }; if (top) log.push({ id: 'abacus', p: p - b.p - plain, f: 0, coins: 0 }); }
  for (const x of fins) { if (x === 'jade') hit('fin:jade', 0, 3); else if (x === 'gold') hit('fin:gold', 0, 0, 2); else if (x === 'lacquer') hit('fin:lacquer', 30, 0); }
  const kindSet = type === 'three' || type === 'four';
  if (type === 'run' && c.lantern) hit('lantern', 0, 2);
  if (kindSet && c.lion) hit('lion', 0, 4);
  if (type !== 'pair' && one) { if (s === 0 && c.pearls) hit('pearls', 35, 0); if (s === 1 && c.whisk) hit('whisk', 0, 4); if (s === 2 && c.brush) hit('brush', 25, 0, 1); }
  if (s === 3 && c.chime) hit('chime', 0, 6);
  if (type === 'four' && c.kite) hit('kite', 0, 10);
  if (grabbed && c.radio) hit('radio', 0, 5);
  if (type === 'pair' && c.thread) hit('thread', 0, s < 3 ? worth(as[0]) : 5);
  if (s === 4 && c.envelope) hit('envelope', 0, 0, 2 * as.length);
  if (kindSet && c.fish) hit('fish', p, f, coins);
  return { p, f, coins };
}

/* The patterns in a full hand, given its sets and pair. */
function patterns(sets, pair, grabbed) {
  const out = [], all = sets.concat(pair ? [pair] : []); let mask = 0, ends = false, runs = 0, dr = 0;
  for (const s of all) for (const k of s.as) { mask |= 1 << suit(k); if (k >= 27 || k % 9 === 0 || k % 9 === 8) ends = true; }
  for (const s of sets) { if (s.type === 'run') runs++; else if (suit(s.as[0]) === 4) dr++; }
  if (!grabbed) out.push('quiet'); if (!ends) out.push('simple');
  if (runs === 4) out.push('runs'); if (runs === 0) out.push('threes');
  if (runs >= 3) for (let s = 0; s < 3; s++) if ([0, 3, 6].every(r => sets.some(q => q.type === 'run' && q.as[0] === s * 9 + r && q.as[1] === s * 9 + r + 1 && q.as[2] === s * 9 + r + 2))) { out.push('straight'); break; }
  if (dr === 3 || (dr === 2 && pair && suit(pair.as[0]) === 4)) out.push('dragons');
  suits(mask, out); return out;
}
function suits(mask, out) { const m = mask & 7, h = mask & 24, one = m && !(m & (m - 1)); if (one) out.push(h ? 'mixed' : 'pure'); if (!m) out.push('honors'); }

/* Charms that look at the whole hand, then everything that multiplies. */
function payHand(h, ctx, log) {
  const c = ctx.on; let p = 0, f = 1, x = 1;
  const add = (id, dp, df) => { p += dp; f += df; if (log) log.push({ id, p: dp, f: df }); }, mul = (id, m) => { x *= m; if (log) log.push({ id, x: m }); };
  if (h.full) { add('full', FULL.p, FULL.f); for (const q of h.pats) add('pat:' + q, 0, PATTERNS[q].f + GROW * (ctx.special[q] || 0)); }
  if (h.any) {
    if (c.slippers && !h.grabbed) add('slippers', 0, 8); if (c.buns && ctx.cups) add('buns', 12 * ctx.cups, 0);
    if (c.bowl && !h.full) add('bowl', 0, 6);
    if (c.stamps) { const n = new Set(Object.keys(ctx.special).concat(h.pats)).size; if (n) add('stamps', 0, 3 * n); }
    if (c.cracker) mul('cracker', 2); if (c.gong && h.full && h.finish) mul('gong', 2);
    if (c.jade) for (let i = 0; i < h.dragons; i++) mul('jade', 2);
    if (c.loom && h.runs >= 3) mul('loom', 2); if (c.empty && !ctx.cups) mul('empty', 3); if (c.moon) mul('moon', ctx.moon);
  }
  return { p, f, x };
}

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
/* ---------- the best way to read a hand ----------
   st: { rack: tiles, laid: [{ type, as, tiles, grabbed }] }, ctx: { on: {charm:true}, demand, cups, special, moon }
   Returns { total, p, f, x, coins, full, pats, sets, pair, loose, steps }. */
function best(st, ctx) {
  const c = ctx.on, types = [], at = {};
  for (const t of st.rack) { const key = t.k * 8 + ['', 'jade', 'gold', 'lacquer', 'glass'].indexOf(t.fin || ''); if (!(key in at)) { at[key] = types.length; types.push({ k: t.k, fin: t.fin || '', n: 0, tiles: [] }); } const y = types[at[key]]; y.n++; y.tiles.push(t); }
  const can = Array.from({ length: KINDS }, () => []); types.forEach((t, i) => { for (const k of acts(t, c)) can[k].push(i); });
  const cands = [], seen = new Set(), wild = i => (c.slate && types[i].k === WHITE ? 1 : 0);
  function put(type, as, use) {
    const need = {}; for (const i of use) { need[i] = (need[i] || 0) + 1; if (need[i] > types[i].n) return; }
    if (use.length > 2 && use.reduce((a, i) => a + wild(i), 0) > 2 && as[0] !== WHITE) return;
    const key = type + as.join() + '|' + use.slice().sort((a, b) => a - b).join(); if (seen.has(key)) return; seen.add(key);
    cands.push(Object.assign({ type, as, use }, paySet(type, as, use.map(i => types[i].fin), false, ctx)));
  }
  for (let k = 0; k < KINDS; k++) { const l = can[k]; for (let a = 0; a < l.length; a++) for (let b = a; b < l.length; b++) for (let d = b; d < l.length; d++) put('three', [k, k, k], [l[a], l[b], l[d]]); }
  for (const q of runShapes(c)) if (can[q[0]].length && can[q[1]].length && can[q[2]].length) for (const a of can[q[0]]) for (const b of can[q[1]]) for (const d of can[q[2]]) put('run', q, [a, b, d]);
  cands.sort((a, b) => b.f * 20 + b.p - a.f * 20 - a.p); if (cands.length > 90) cands.length = 90;
  const pairs = []; for (let k = 0; k < KINDS; k++) { const l = can[k]; for (let a = 0; a < l.length; a++) for (let b = a; b < l.length; b++) if ((a !== b || types[l[a]].n > 1) && (wild(l[a]) + wild(l[b]) < 2 || k === WHITE)) pairs.push(Object.assign({ type: 'pair', as: [k, k], use: [l[a], l[b]] }, paySet('pair', [k, k], [types[l[a]].fin, types[l[b]].fin], false, ctx))); }

  const laid = st.laid.map(s => Object.assign({}, s, paySet(s.type, s.as, s.tiles.map(t => t.fin || ''), s.grabbed, ctx)));
  const grabbed = st.laid.some(s => s.grabbed) || st.rack.some(t => t.guest), room = 4 - laid.length, left = types.map(t => t.n), pick = []; let top = null, steps = 0;
  function judge(sets, pair, special) {
    const all = laid.concat(sets), full = !!special || (all.length === 4 && !!pair); let p = 0, f = 0, coins = 0, runs = 0, dragons = 0;
    for (const s of all) { p += s.p; f += s.f; coins += s.coins; if (s.type === 'run') runs++; else if (suit(s.as[0]) === 4) dragons++; }
    if (pair) { p += pair.p; f += pair.f; coins += pair.coins; } if (special) { p += special.p; f += special.f; coins += special.coins; }
    const pats = !full ? [] : special ? special.pats : patterns(all, pair, grabbed), any = all.length > 0 || !!pair || !!special;
    const h = { full, pats, grabbed, finish: st.rack.some(t => t.guest && t.finish) || !!st.finish, runs, dragons, any }, w = payHand(h, ctx);
    const P = p + w.p, F = f + w.f, dead = ctx.demand === 'full' && !full, total = dead ? 0 : Math.round(P * F * w.x);
    if (!top || total > top.total || (total === top.total && all.length + (pair ? 0.5 : 0) > top.weight)) top = { total, p: P, f: F, x: w.x, coins: dead ? 0 : coins, full, pats, sets: sets.slice(), pair, special, h, dead, weight: all.length + (pair ? 0.5 : 0) };
  }
  (function dig(from) {
    if (++steps > 6000) return;
    judge(pick, null); if (!top.h || pairs.length) for (const q of pairs) { if (q.use[0] === q.use[1] ? left[q.use[0]] < 2 : left[q.use[0]] < 1 || left[q.use[1]] < 1) continue; judge(pick, q); }
    if (pick.length >= room) return;
    for (let i = from; i < cands.length; i++) {
      const u = cands[i].use; left[u[0]]--; left[u[1]]--; left[u[2]]--;
      if (left[u[0]] >= 0 && left[u[1]] >= 0 && left[u[2]] >= 0) { pick.push(cands[i]); dig(i); pick.pop(); }
      left[u[0]]++; left[u[1]]++; left[u[2]]++;
    }
  })(0);
  if (!laid.length) {
    const n = new Array(KINDS).fill(0); for (const t of st.rack) n[t.k]++;
    const two = []; for (let k = 0; k < KINDS; k++) if (n[k] >= 2) two.push(k);
    const whole = (ks, id) => {                                  // hands that are not made of sets
      const s = { ks, pats: [id], p: 0, f: 0, coins: 0, tiles: [] }; let mask = 0, ends = false; const pool = st.rack.slice();
      for (const k of ks) { const i = pool.findIndex(t => t.k === k); s.tiles.push(pool[i]); const y = paySet('pair', [k], [pool[i].fin || ''], false, Object.assign({}, ctx, { on: c.envelope ? { envelope: 1 } : {} })); s.p += y.p; s.f += y.f; s.coins += y.coins; pool.splice(i, 1); mask |= 1 << suit(k); if (k >= 27 || k % 9 % 8 === 0) ends = true; }
      if (!grabbed) s.pats.push('quiet'); if (id === 'pairs') { if (!ends) s.pats.push('simple'); suits(mask, s.pats); } judge([], null, s);
    };
    if (two.length >= 7) whole(two.sort((a, b) => worth(b) - worth(a)).slice(0, 7).flatMap(k => [k, k]), 'pairs');
    if (ORPHANS.every(k => n[k]) && ORPHANS.some(k => n[k] > 1)) whole(ORPHANS.concat(ORPHANS.find(k => n[k] > 1)), 'orphans');
  }
  /* hand the real tiles back */
  const pool = types.map(t => t.tiles.slice()), deal = s => Object.assign({}, s, { tiles: s.use.map(i => pool[i].shift()) });
  const r = top; if (r.special) { const ids = new Set(r.special.tiles.map(t => t.id)); r.loose = st.rack.filter(t => !ids.has(t.id)); r.sets = []; r.pair = null; }
  else { r.sets = r.sets.map(deal); r.pair = r.pair && deal(r.pair); r.loose = pool.flat(); }
  r.laid = laid; return r;
}

/* The same hand again, as a list of steps for the counting-up show. */
function explain(r, ctx) {
  const out = [], one = (s, i, where) => { const log = []; paySet(s.type, s.as, s.tiles.map(t => t.fin || ''), s.grabbed, ctx, log); out.push(s.void ? { kind: 'set', where, i, ids: s.tiles.map(t => t.id), p: 0, f: 0, void: true } : { kind: 'set', where, i, ids: s.tiles.map(t => t.id), p: log.base.p, f: log.base.f, type: s.type }); for (const l of log) out.push(Object.assign({ kind: l.id.startsWith('fin:') ? 'fin' : 'charm', ids: s.tiles.map(t => t.id) }, l)); };
  r.laid.forEach((s, i) => one(s, i, 'laid')); r.sets.forEach((s, i) => one(s, i, 'rack')); if (r.pair) one(r.pair, 0, 'rack');
  if (r.special) out.push({ kind: 'set', where: 'rack', ids: r.special.tiles.map(t => t.id), p: r.special.p, f: r.special.f, type: 'pair' });
  const log = []; payHand(r.h, ctx, log); for (const l of log) out.push(Object.assign({ kind: l.id === 'full' ? 'full' : l.id.startsWith('pat:') ? 'pat' : 'charm' }, l)); return out;
}

/* Ways to take one of a guest's tiles with what is on the rack. n: how many copies the guest threw. */
function grabs(st, t, n, ctx, runsToo) {
  if (st.laid.length >= 4) return []; const c = ctx.on, out = [], seen = new Set();
  const free = st.rack, put = (type, as, use) => { const key = type + as.join() + use.map(x => x.k + (x.fin || '')).sort().join(); if (!seen.has(key)) { seen.add(key); out.push({ type, as, use }); } };
  for (const k of acts(t, c)) {
    if (c.slate && t.k === WHITE && k !== WHITE) continue;
    const same = free.filter(x => acts(x, c).includes(k)).sort((a, b) => (a.k === WHITE) - (b.k === WHITE));
    if (n === 2) { if (same.length >= 2) put('four', [k, k, k, k], same.slice(0, 2)); if (same.length >= 1) put('three', [k, k, k], same.slice(0, 1)); }
    else { if (same.length >= 3) put('four', [k, k, k, k], same.slice(0, 3)); if (same.length >= 2) put('three', [k, k, k], same.slice(0, 2)); }
    if (runsToo) for (const q of runShapes(c)) { const i = q.indexOf(k); if (i < 0) continue; const need = q.filter((_, j) => j !== i), a = free.find(x => acts(x, c).includes(need[0]) && !(c.slate && x.k === WHITE)) || free.find(x => acts(x, c).includes(need[0])), b = free.find(x => x !== a && acts(x, c).includes(need[1])); if (a && b) put('run', q, [a, b]); }
  }
  return out;
}

const Rules = { KINDS, HAND, SUITS, FULL, BASE, GROW, PATTERNS, CHARMS, FINS, DEMANDS, WHITE, ORPHANS, suit, rank, name, worth, best, explain, grabs, acts };
root.Rules = Rules; if (typeof module !== 'undefined') module.exports = Rules;
})(typeof window !== 'undefined' ? window : globalThis);
