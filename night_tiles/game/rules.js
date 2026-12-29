/* Plum on the Roof: what a hand of tiles is worth. Pure functions, no drawing and no randomness.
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

const { BASE, FULL, WIND, PATTERNS, LEGENDS, CHARMS, FINS } = root.Data || require('./data.js');

const isPlum = t => t.fin === 'plum';   // the wild tile from the roof

/* ---------- which tiles can act as which ---------- */
/* c: the charms that are on, as { id: how many times }. It also carries c._wind (the round's wind) and c._soot. */
const memoActs = {}, ANY = Array.from({ length: KINDS }, (_, i) => i);
function acts(t, c) {
  if (t.fin === 'plum') return ANY;
  const glass = t.fin === 'glass' && !c._soot, key = t.k + (glass ? 'g' : '') + (c.topsy ? 't' : '') + (c.slate ? 's' : '');
  if (memoActs[key]) return memoActs[key];
  let l = [t.k];
  if (c.slate && t.k === WHITE) { l = []; for (let i = 0; i < KINDS; i++) l.push(i); }
  else if (t.k < 27) {
    const r = t.k % 9, rs = c.topsy && (r === 5 || r === 8) ? [r, r === 5 ? 8 : 5] : [r];
    l = []; for (const x of rs) if (glass) l.push(x, x + 9, x + 18); else l.push(t.k - r + x);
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

/* ---------- what one set pays. as: the kinds its tiles act as, fins: their glazes ----------
   ctx: { on, order, dem, cups, level, paid, once, moon, owl, grow, first, last, ready, ghost, dealt } */
const VOID = { p: 0, f: 0, coins: 0, china: 0, void: true };
/* Does a landlord make this kind of tile worthless? */
const banned = (k, d) => !!((d.dots && suit(k) === 0) || (d.bamboo && suit(k) === 1) || (d.chars && suit(k) === 2) || (d.ash && suit(k) > 2));
function paySet(type, as, fins, grabbed, ctx, log) {
  const c = ctx.on, d = ctx.dem, b = BASE[type], s = suit(as[0]), one = as.every(k => suit(k) === s); let p = b.p, f = b.f, coins = 0, china = 0;
  if ((d.dots && one && s === 0) || (d.bamboo && one && s === 1) || (d.chars && one && s === 2) || (d.ash && s > 2)) return VOID;
  const top = type === 'run' && c.abacus ? Math.max(...as.map(worth)) : 0; let plain = 0;
  for (const k of as) { plain += worth(k); p += top || worth(k); }
  const hit = (id, dp, df, dc) => { p += dp; f += df; coins += dc || 0; if (log) log.push({ id, p: dp, f: df, coins: dc || 0 }); };
  const by = (id, dp, df, dc) => { for (let i = 0; i < c[id]; i++) hit(id, dp, df, dc); };
  if (log) { log.base = { p: b.p + plain, f: b.f }; if (top) log.push({ id: 'abacus', p: p - b.p - plain, f: 0, coins: 0 }); }
  if (!d.soot) for (const x of fins) { if (x === 'jade') hit('fin:jade', 0, 3); else if (x === 'gold') hit('fin:gold', 0, 0, 2); else if (x === 'lacquer') hit('fin:lacquer', 30, 0); else if (x === 'china') china++; }
  const same = type === 'three' || type === 'four';
  if (same && as[0] === c._wind) hit('wind', WIND.p, WIND.f);
  if (type === 'run') by('lantern', 0, 2);
  if (same) by('lion', 0, 4);
  if (type !== 'pair' && one) { if (s === 0) by('pearls', 35, 0); if (s === 1) by('whisk', 0, 4); if (s === 2) by('brush', 25, 0, 1); }
  if (s > 2) by('chime', 0, 6);
  if (grabbed) by('radio', 0, 7);
  if (type === 'pair') { by('thread', 0, s < 3 ? worth(as[0]) : 5); by('thimble', 15, 0); }
  if (c.cap || c.jar) { let e = 0, m = 0; for (const k of as) if (k < 27) { const r = k % 9; if (r === 0 || r === 8) e++; else if (r > 2 && r < 6) m++; } if (e) by('cap', 20 * e, 0); if (m) by('jar', 0, m); }
  if (s === 4) by('envelope', 0, 0, 2 * as.length);
  if (same && c.fish) for (let i = 0; i < c.fish; i++) hit('fish', p, f, coins);
  if (grabbed && ctx.ghost) hit('ghost', p, f, coins);
  if (d.ruler && type === 'run') hit('ruler', -Math.floor(p / 2), -Math.floor(f / 2));
  return { p, f, coins, china };
}

/* The patterns in a full hand, given its sets and pair. */
const GREENS = new Set([10, 11, 12, 14, 16, 32]);
function patterns(sets, pair, grabbed, ctx) {
  const out = [], all = sets.concat(pair ? [pair] : []); let mask = 0, ends = false, runs = 0, dr = 0, wi = 0, green = true;
  for (const s of all) for (const k of s.as) { mask |= 1 << suit(k); if (k >= 27 || k % 9 === 0 || k % 9 === 8) ends = true; if (!GREENS.has(k)) green = false; }
  const own = new Set(); for (const s of sets) { if (s.type === 'run') runs++; else if (suit(s.as[0]) > 2 && !own.has(s.as[0])) { own.add(s.as[0]); if (suit(s.as[0]) === 4) dr++; else wi++; } }
  if (ctx.dealt) out.push('heaven'); if (green) out.push('green'); if (wi === 4) out.push('winds');
  if (!grabbed) out.push('quiet'); if (!ends) out.push('simple');
  if (runs === 4) out.push('runs'); if (runs === 0) out.push('threes');
  if (matching(sets)) out.push('twins');
  if (runs >= 3) {
    // Runs that a charm bent (2-4-6, 8-9-1) count here like any other, as long as they stay in one suit.
    const l = sets.filter(q => q.type === 'run' && q.as.every(k => suit(k) === suit(q.as[0]))).map(q => ({ s: suit(q.as[0]), r: q.as.map(k => k % 9).sort((a, b) => a - b) })); let road = false, echo = false;
    for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) for (let d = b + 1; d < l.length; d++) { const t = [l[a], l[b], l[d]], n = new Set(t.map(q => q.s)).size; if (n === 1 && new Set(t.flatMap(q => q.r)).size === 9) road = true; if (n === 3 && new Set(t.map(q => q.r.join())).size === 1) echo = true; }
    if (road) out.push('straight'); if (echo) out.push('echoes');
  }
  if (dr === 3 || (dr === 2 && pair && suit(pair.as[0]) === 4 && !own.has(pair.as[0]))) out.push('dragons');
  suits(mask, out);
  if (out.includes('pure') && !grabbed) { const n = new Array(9).fill(0); for (const s of all) for (const k of s.as) n[k % 9]++; if (n[0] > 2 && n[8] > 2 && n.every(x => x)) out.push('gates'); }
  return out;
}
function suits(mask, out) { const m = mask & 7, h = mask & 24, one = m && !(m & (m - 1)); if (one) out.push(h ? 'mixed' : 'pure'); if (!m) out.push('honors'); }
/* How many pairs of runs are the same run. */
function matching(sets) { let n = 0; const seen = {}; for (const s of sets) if (s.type === 'run') { const k = s.as.slice().sort((a, b) => a - b).join(); if (seen[k]) { n++; seen[k] = 0; } else seen[k] = 1; } return n; }
const patFan = (id, level) => (PATTERNS[id] ? PATTERNS[id].f + PATTERNS[id].up * ((level && level[id]) || 0) : LEGENDS[id].f);

/* The whole hand: the full-hand bonus and its patterns first, then the charms from left to right. */
function payHand(h, P, F, ctx, log) {
  const c = ctx.on, w = { p: P, f: F };
  const add = (id, dp, df) => { w.p += dp; w.f += df; if (log) log.push({ id, p: dp, f: df }); }, mul = (id, m) => { w.f *= m; if (log) log.push({ id, x: m }); };
  if (h.full) { add('full', FULL.p, FULL.f); for (const q of h.pats) if (!(ctx.dem.echo && ctx.once && ctx.once[q])) add('pat:' + q, 0, patFan(q, ctx.level)); }
  if (!h.any) return w;
  for (let i = 0; i < h.china; i++) mul('fin:china', 2);
  for (const o of ctx.order) {
    const id = o.id, fire = HAND_CHARMS[id];
    if (fire) for (let i = 0; i < (c[id] || 0); i++) fire(h, ctx, add, mul);
    if (o.fin === 'shiny') add('shiny:' + id, 40, 0);
  }
  if (ctx.ready) mul('ready', ctx.ready);
  return w;
}
/* Charms that grow keep their count in the run: x.grow = { id: fan }. */
const grown = (id, x, add) => { if (x.grow && x.grow[id]) add(id, 0, x.grow[id]); };
const HAND_CHARMS = {
  slippers: (h, x, add) => { if (!h.grabbed) add('slippers', 0, 8); },
  buns: (h, x, add) => { if (x.cups) add('buns', 12 * x.cups, 0); },
  bowl: (h, x, add) => { if (!h.full) add('bowl', 0, 6); },
  match: (h, x, add) => { if (x.first) add('match', 0, 6); },
  soup: (h, x, add) => { if (h.rest) add('soup', h.rest, 0); },
  stamps: (h, x, add) => { const n = new Set(Object.keys(x.paid).concat(h.pats)).size; if (n) add('stamps', 0, 3 * n); },
  owl: (h, x, add) => { if (x.owl) add('owl', 0, 4 * x.owl); },
  gostones: (h, x, add) => { if (h.two) add('gostones', 0, 10); },
  magpie: (h, x, add) => grown('magpie', x, add), cage: (h, x, add) => grown('cage', x, add), kite: (h, x, add) => grown('kite', x, add), umbrella: (h, x, add) => grown('umbrella', x, add),
  broom: (h, x, add, mul) => { if (h.swept) mul('broom', 2); },
  cracker: (h, x, add, mul) => mul('cracker', 2),
  gong: (h, x, add, mul) => { if (h.full && h.finish) mul('gong', 2); },
  jade: (h, x, add, mul) => { for (let i = 0; i < h.honors; i++) mul('jade', 2); },
  loom: (h, x, add, mul) => { if (h.runs >= 3) mul('loom', h.runs > 3 ? 3 : 2); },
  bowls: (h, x, add, mul) => { for (let i = 0; i < h.match; i++) mul('bowls', 3); },
  empty: (h, x, add, mul) => { if (!x.cups) mul('empty', 3); },
  moon: (h, x, add, mul) => mul('moon', x.moon),
  train: (h, x, add, mul) => { if (x.last) mul('train', 3); }
};

const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
/* ---------- hands that are not made of sets ----------
   Seven pairs and Thirteen Orphans: what each of the 14 tiles stands for, so that glass, bent and wild tiles count there too.
   Returns up to `max` ways, each a list of kinds in the order of the tiles. */
function specials(tiles, c, id, max) {
  const out = []; if (tiles.length !== HAND) return out; const l = tiles.map(t => acts(t, c)), as = new Array(HAND).fill(-1), n = new Array(KINDS).fill(0), flex = []; let steps = 0;
  l.forEach((q, i) => { if (q.length === 1) { as[i] = q[0]; n[q[0]]++; } else flex.push(i); }); const wild = i => isPlum(tiles[i]) || tiles[i].k === WHITE;
  if (n.some(x => x > 2)) return out; const orphans = id === 'orphans'; if (orphans && (n.some((x, k) => x && !ORPHANS.includes(k)) || n.filter(x => x > 1).length > 1)) return out;
  const gaps = () => (orphans ? ORPHANS.filter(k => !n[k]) : n.flatMap((x, k) => (x === 1 ? [k] : []))); if (gaps().length > flex.length) return out;
  const set = (i, k, go) => { as[i] = k; n[k]++; flex.splice(flex.indexOf(i), 1); go(); flex.push(i); flex.sort((a, b) => a - b); n[k]--; as[i] = -1; };
  const each = (k, not, f) => { const seen = new Set(); for (const i of flex.slice().sort((a, b) => (tiles[b].k === k) - (tiles[a].k === k) || wild(a) - wild(b))) { const key = tiles[i].k + tiles[i].fin; if (i !== not && !seen.has(key) && l[i].includes(k)) { seen.add(key); f(i); } } };
  (function go() {
    if (out.length >= max || ++steps > 4000) return; const g = gaps(); if (g.length > flex.length) return;
    if (g.length) return each(g[0], -1, i => set(i, g[0], go));
    if (!flex.length) { out.push(as.slice()); return; }
    if (orphans) { if (flex.length === 1) for (const k of l[flex[0]]) if (ORPHANS.includes(k)) set(flex[0], k, go); return; }
    const a = flex[0]; for (const k of l[a].slice().sort((x, y) => (y === tiles[a].k) - (x === tiles[a].k) || worth(y) - worth(x))) if (!n[k]) set(a, k, () => each(k, a, b => { if (!(wild(a) && wild(b)) || k === WHITE) set(b, k, go); }));
  })();
  return out;
}

/* ---------- the best way to read a hand ----------
   st: { rack: tiles, laid: [{ type, as, tiles, grabbed }] }, ctx: { on: {charm:true}, demand, cups, special, moon }
   ctx.whole: a full hand comes first, even when the same tiles read as an unfinished one would pay more ("Ready!", finishing with a guest's tile).
   Returns { total, p, f, x, coins, full, pats, sets, pair, loose, steps }. */
function best(st, ctx) {
  const c = ctx.on, types = [], at = {};
  for (const t of st.rack) { const key = t.k * 8 + ['', 'jade', 'gold', 'lacquer', 'glass', 'china', 'paper', 'plum'].indexOf(t.fin || '') + (t.guest ? 1000 : 0); if (!(key in at)) { at[key] = types.length; types.push({ k: t.k, fin: t.fin || '', guest: !!t.guest, n: 0, tiles: [] }); } const y = types[at[key]]; y.n++; y.tiles.push(t); }
  const can = Array.from({ length: KINDS }, () => []); types.forEach((t, i) => { for (const k of acts(t, c)) can[k].push(i); });
  const cands = [], seen = new Set(), wild = i => (types[i].fin === 'plum' || c.slate && types[i].k === WHITE ? 1 : 0);
  function put(type, as, use) {
    const need = {}; for (const i of use) { need[i] = (need[i] || 0) + 1; if (need[i] > types[i].n) return; }
    if (use.length > 2 && use.reduce((a, i) => a + wild(i), 0) > 2 && as[0] !== WHITE) return;
    const key = type + as.join() + '|' + use.slice().sort((a, b) => a - b).join(); if (seen.has(key)) return; seen.add(key);
    const mine = use.some(i => types[i].guest); cands.push(Object.assign({ type, as, use, grabbed: mine, odd: use.filter((i, j) => types[i].k !== as[j]).length }, paySet(type, as, use.map(i => types[i].fin), mine, ctx)));   // the guest’s tile that finishes a hand makes its set a grabbed one
  }
  for (let k = 0; k < KINDS; k++) { const l = can[k]; for (let a = 0; a < l.length; a++) for (let b = a; b < l.length; b++) for (let d = b; d < l.length; d++) put('three', [k, k, k], [l[a], l[b], l[d]]); }
  for (const q of runShapes(c)) if (can[q[0]].length && can[q[1]].length && can[q[2]].length) for (const a of can[q[0]]) for (const b of can[q[1]]) for (const d of can[q[2]]) put('run', q, [a, b, d]);
  cands.sort((a, b) => b.f * 20 + b.p - a.f * 20 - a.p || a.odd - b.odd); const every = cands.slice();
  if (cands.length > 90) {                                       // the best 90, and the best few for each tile so that none is left out
    const keep = new Set(every.slice(0, 90)), per = types.map(() => 0); for (const q of every) { let few = false; for (const i of new Set(q.use)) if (per[i]++ < 9) few = true; if (few) keep.add(q); }
    cands.length = 0; for (const q of every) if (keep.has(q)) cands.push(q);
  }
  const pairs = []; for (let k = 0; k < KINDS; k++) { const l = can[k]; for (let a = 0; a < l.length; a++) for (let b = a; b < l.length; b++) if ((a !== b || types[l[a]].n > 1) && (wild(l[a]) + wild(l[b]) < 2 || k === WHITE)) pairs.push(Object.assign({ type: 'pair', as: [k, k], use: [l[a], l[b]] }, paySet('pair', [k, k], [types[l[a]].fin, types[l[b]].fin], false, ctx))); }

  const plum = st.rack.some(isPlum) || st.laid.some(s => s.tiles.some(isPlum));
  const laid = st.laid.map(s => Object.assign({}, s, paySet(s.type, s.as, s.tiles.map(t => t.fin || ''), s.grabbed, ctx)));
  const grabbed = st.laid.some(s => s.grabbed) || st.rack.some(t => t.guest), room = 4 - laid.length, left = types.map(t => t.n), pick = [], loose = k => (banned(k, ctx.dem) ? 0 : worth(k)), held = st.rack.reduce((a, t) => a + loose(t.k), 0); let top = null, steps = 0;
  function judge(sets, pair, special) {
    const all = laid.concat(sets), full = !!special || (all.length === 4 && !!pair); let p = 0, f = 1, coins = 0, runs = 0, honors = 0, china = 0, used = 0;
    for (const s of all) { p += s.p; f += s.f; coins += s.coins; china += s.china; if (s.type === 'run') runs++; else if (suit(s.as[0]) > 2 && !s.void) honors++; }
    if (pair) { p += pair.p; f += pair.f; coins += pair.coins; china += pair.china; } if (special) { p += special.p; f += special.f; coins += special.coins; china += special.china; }
    const pats = !full ? [] : special ? special.pats : patterns(all, pair, grabbed, ctx).concat(plum ? 'plum' : []), any = all.length > 0 || !!pair || !!special;
    if (c.soup) { for (const s of sets) for (const i of s.use) used += loose(types[i].k); if (pair) for (const i of pair.use) used += loose(types[i].k); if (special) for (const t of special.tiles) used += loose(t.k); }
    let two = false; if (c.gostones) { let m = 0; for (const s of all.concat(pair ? [pair] : [])) for (const k of s.as) if (k < 27) m |= 1 << suit(k); if (special) for (const k of special.ks) if (k < 27) m |= 1 << suit(k); two = m === 3 || m === 5 || m === 6; }
    const h = { full, pats, grabbed, finish: st.rack.some(t => t.guest && t.finish) || !!st.finish, runs, honors, swept: all.length > 1 && all.every(q => suit(q.as[0]) === suit(all[0].as[0]) && q.as.every(k => suit(k) === suit(q.as[0]))), china, two, match: c.bowls ? matching(all) : 0, rest: held - used, any }, w = payHand(h, p, f, ctx);
    const dead = !!ctx.dem.full && !full, total = dead ? 0 : Math.round(w.p * w.f), weight = all.length + (pair ? 0.5 : 0), better = !top || (ctx.whole && full !== top.full ? full : total > top.total || (total === top.total && weight > top.weight));
    if (better) top = { total, p: w.p, f: w.f, coins: dead ? 0 : coins, full, pats, sets: sets.slice(), pair, special, h, dead, weight };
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
  /* Bending charms make too many sets to try them all above, so also look for full hands tile by tile: a full hand has to use each one. */
  if ((every.length > 90 || steps > 6000) && st.rack.length === room * 3 + 2) {
    const using = types.map((_, i) => every.filter(q => q.use.includes(i))), twos = types.map((_, i) => pairs.filter(q => q.use.includes(i)).sort((a, b) => b.f * 20 + b.p - a.f * 20 - a.p)), dead = new Set(); let tries = 0;
    const fill = pair => {                                       // true if any full hand was found from here
      const i = left.findIndex(x => x > 0); if (i < 0) { if (pair) judge(pick, pair); return !!pair; }
      const key = left.join() + (pair ? 1 : 0); if (dead.has(key)) return false; let any = false;
      const tryOut = (q, two) => { if (any && tries > 4000) return; tries++; for (const u of q.use) left[u]--; if (q.use.every(u => left[u] >= 0)) { if (two) any = fill(q) || any; else { pick.push(q); any = fill(pair) || any; pick.pop(); } } for (const u of q.use) left[u]++; };
      if (pick.length < room) for (const q of using[i]) tryOut(q, false);
      if (!pair) for (const q of twos[i]) tryOut(q, true);
      if (!any) dead.add(key); return any;
    };
    fill(null);
  }
  if (!laid.length) {
    const bare = { ...ctx, on: { envelope: c.envelope || 0, cap: c.cap || 0, jar: c.jar || 0 } };   // single tiles: only charms that look at tiles
    const whole = (tiles, ks, id) => {
      const s = { ks, tiles, pats: [id], p: 0, f: 0, coins: 0, china: 0 }; let mask = 0, ends = false;
      ks.forEach((k, i) => { const y = paySet('pair', [k], [tiles[i].fin || ''], false, bare); s.p += y.p; s.f += y.f; s.coins += y.coins; s.china += y.china; mask |= 1 << suit(k); if (k >= 27 || k % 9 % 8 === 0) ends = true; });
      if (ctx.dealt) s.pats.push('heaven'); if (!grabbed) s.pats.push('quiet'); if (id === 'pairs') { if (!ends) s.pats.push('simple'); suits(mask, s.pats); s.extra = pairCharms([...new Set(ks)], c); for (const q of s.extra) { s.p += q.p; s.f += q.f; } } judge([], null, s);
    };
    const tried = new Set(); if (st.rack.length === HAND) tried.add(-1); else if (st.rack.length === HAND + 1) types.forEach((_, i) => tried.add(i));   // one tile too many: leave out each in turn
    for (const i of tried) { const l = i < 0 ? st.rack : st.rack.filter(t => t !== types[i].tiles[0]); for (const id of ['pairs', 'orphans']) for (const ks of specials(l, c, id, 40)) whole(l, ks, id); }
  }
  /* hand the real tiles back */
  const pool = types.map(t => t.tiles.slice()), deal = s => Object.assign({}, s, { tiles: s.use.map(i => pool[i].shift()) });
  const r = top; if (r.special) { const ids = new Set(r.special.tiles.map(t => t.id)); r.loose = st.rack.filter(t => !ids.has(t.id)); r.sets = []; r.pair = null; }
  else { r.sets = r.sets.sort((a, b) => Math.min(...a.as) - Math.min(...b.as)).map(deal); r.pair = r.pair && deal(r.pair); r.loose = pool.flat(); }
  r.laid = laid; return r;
}

/* Seven pairs: the charms that look at pairs. Red Thread speaks of one pair, so it takes the best of the seven. */
function pairCharms(ks, c) {
  const out = [], by = (id, p, f) => { for (let i = 0; i < (c[id] || 0); i++) if (p || f) out.push({ id, p, f }); }, honors = ks.filter(k => k > 26).length;
  by('thimble', 15 * ks.length, 0); by('thread', 0, Math.max(...ks.map(k => (k < 27 ? worth(k) : 5)))); by('chime', 0, 6 * honors); return out;
}

/* The charms without which these tiles would not make this set. */
function bent(s, c) {
  const out = new Set(); if (s.type === 'run') { const r = s.as.map(k => k % 9).sort((a, b) => a - b); if (!s.as.every(k => suit(k) === suit(s.as[0]))) out.add('rug'); if (r[1] - r[0] === 2 && r[2] - r[1] === 2) out.add('stones'); else if (r[2] - r[0] !== 2) out.add('bridge'); }
  s.tiles.forEach((t, i) => { const k = s.as[i]; if (t.k === k || t.fin === 'plum') return; if (t.k === WHITE) out.add('slate'); else if (k < 27 && k % 9 !== t.k % 9) out.add('topsy'); }); return [...out].filter(x => c[x]);
}

/* The same hand again, as a list of steps for the counting-up show. */
function explain(r, ctx) {
  const sum = (l, k) => (l || []).reduce((a, q) => a + q[k], 0);
  const out = [], one = (s, i, where) => { const log = []; paySet(s.type, s.as, s.tiles.map(t => t.fin || ''), s.grabbed, ctx, log); const by = bent(s, ctx.on); out.push(s.void ? { kind: 'set', where, i, ids: s.tiles.map(t => t.id), p: 0, f: 0, void: true } : { kind: 'set', where, i, ids: s.tiles.map(t => t.id), p: log.base.p, f: log.base.f, type: s.type, by }); for (const l of log) out.push(Object.assign({ kind: l.id.startsWith('fin:') ? 'fin' : 'charm', ids: s.tiles.map(t => t.id) }, l)); };
  r.laid.forEach((s, i) => one(s, i, 'laid')); r.sets.forEach((s, i) => one(s, i, 'rack')); if (r.pair) one(r.pair, 0, 'rack');
  if (r.special) out.push({ kind: 'set', where: 'rack', ids: r.special.tiles.map(t => t.id), p: r.special.p - sum(r.special.extra, 'p'), f: r.special.f - sum(r.special.extra, 'f'), type: 'pair', by: bent({ type: 'pair', as: r.special.ks, tiles: r.special.tiles }, ctx.on) }, ...(r.special.extra || []).map(q => ({ kind: 'charm', ids: r.special.tiles.map(t => t.id), coins: 0, ...q })));
  const P = out.reduce((a, q) => a + (q.p || 0), 0), F = 1 + out.reduce((a, q) => a + (q.f || 0), 0), log = []; payHand(r.h, P, F, ctx, log);
  for (const l of log) { const [a, b] = l.id.split(':'); out.push(Object.assign({ kind: a === 'full' ? 'full' : a === 'pat' ? 'pat' : a === 'fin' ? 'china' : a === 'ready' ? 'ready' : 'charm' }, l, a === 'shiny' ? { id: b, shiny: true } : {})); }
  return out;
}

/* Would these tiles make a full hand? need: sets still to make. Much quicker than best(), for spotting hands that are one tile away. */
function complete(tiles, need, c) {
  if (tiles.length !== need * 3 + 2) return false;
  if (need === 4 && (specials(tiles, c, 'pairs', 1).length || specials(tiles, c, 'orphans', 1).length)) return true;
  const types = [], at = {}; for (const t of tiles) { const l = acts(t, c), key = l.join(); if (!(key in at)) { at[key] = types.length; types.push({ l: new Set(l), n: 0 }); } types[at[key]].n++; }
  const n = types.map(t => t.n), dead = new Set(), shapes = runShapes(c);
  const go = (sets, pair) => {
    const a = n.findIndex(x => x); if (a < 0) return !sets && !pair; const key = n.join() + sets + pair; if (dead.has(key)) return false; n[a]--;
    for (const k of types[a].l) {
      for (let b = a; b < types.length; b++) if (n[b] && types[b].l.has(k)) {
        n[b]--; if (pair && go(sets, false)) return true;
        if (sets) for (let d = b; d < types.length; d++) if (n[d] && types[d].l.has(k)) { n[d]--; if (go(sets - 1, pair)) return true; n[d]++; } n[b]++;
      }
      if (sets && k < 27) for (const q of shapes) { const i = q.indexOf(k); if (i < 0) continue; const x = q[(i + 1) % 3], y = q[(i + 2) % 3];
        for (let b = a; b < types.length; b++) if (n[b] && types[b].l.has(x)) { n[b]--; for (let d = a; d < types.length; d++) if (n[d] && types[d].l.has(y)) { n[d]--; if (go(sets - 1, pair)) return true; n[d]++; } n[b]++; } }
    }
    n[a]++; dead.add(key); return false;
  };
  return go(need, true);
}

/* Ways to take one of a guest's tiles with what is on the rack. n: how many copies the guest threw. */
function grabs(st, t, n, ctx, runsToo) {
  if (st.laid.length >= 4) return []; const c = ctx.on, out = [], seen = new Set();
  const wild = x => isPlum(x) || c.slate && x.k === WHITE, free = st.rack, put = (type, as, use) => { const key = type + as.join() + use.map(x => x.k + (x.fin || '')).sort().join(); if (!seen.has(key)) { seen.add(key); out.push({ type, as, use }); } };
  for (const k of acts(t, c)) {
    if (c.slate && t.k === WHITE && k !== WHITE) continue;
    const same = free.filter(x => acts(x, c).includes(k)).sort((a, b) => (a.k === WHITE || isPlum(a)) - (b.k === WHITE || isPlum(b)));
    if (n === 2) { if (same.length >= 2) put('four', [k, k, k, k], same.slice(0, 2)); if (same.length >= 1) put('three', [k, k, k], same.slice(0, 1)); }
    else { if (same.length >= 3) put('four', [k, k, k, k], same.slice(0, 3)); if (same.length >= 2) put('three', [k, k, k], same.slice(0, 2)); }
    if (runsToo) for (const q of runShapes(c)) { const i = q.indexOf(k); if (i < 0) continue; const need = q.filter((_, j) => j !== i), a = free.find(x => acts(x, c).includes(need[0]) && !wild(x)) || free.find(x => acts(x, c).includes(need[0])), b = free.find(x => x !== a && acts(x, c).includes(need[1])); if (a && b) put('run', q, [a, b]); }
  }
  return out;
}

const Rules = { KINDS, HAND, SUITS, FULL, BASE, WHITE, ORPHANS, suit, rank, name, worth, patFan, best, explain, banned, grabs, acts, bent, complete };
root.Rules = Rules; if (typeof module !== 'undefined') module.exports = Rules;
})(typeof window !== 'undefined' ? window : globalThis);
