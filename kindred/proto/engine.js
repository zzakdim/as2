// Kindred: rules engine + solver. Works in Node and the browser. Deterministic, no globals.
//
// Cards are strings:  "c3"   = the category card of category 3
//                     "w3.5" = word 5 of category 3
// A level:
//   { cats: [{ name, words: [..] }], trays: 3,
//     cols: [[card, ...bottom -> top], ...], down: [face-down count per column],
//     deck: [card, ...] }            deck[deck.length-1] is drawn first
//
// Rules
//  - Trays (top row) start empty. A category card opens an empty tray. Words of that category then go
//    into it; when every word of the category is in, the tray is finished and empties again.
//  - Columns: only face-up cards can move. A word can sit on a word of the same category, or on its
//    own category card. Only a category card (alone or with its words on it) can start an empty column.
//  - A run is the top of a column that is all one category (words, optionally sitting on that
//    category's card). Runs move together. Moving a run into its open tray files every word at once;
//    a run sitting on its category card can open an empty tray in one go.
//  - When the last face-up card leaves a column, the next face-down card turns up.
//  - The deck: tap to turn a card onto the waste pile; when empty, the waste turns back over. There is
//    no limit on passes, so any card in the deck can always be reached. The solver therefore treats
//    the deck plus waste as one freely reachable set.
//  - Win: every category finished. No move limit.
(function (root) {
  const isCat = (card) => card[0] === 'c';
  const catOf = (card) => (isCat(card) ? +card.slice(1) : +card.slice(1, card.indexOf('.')));

  function initState(level) {
    const size = level.cats.map((c) => c.words.length);
    return {
      size,
      trays: Array.from({ length: level.trays }, () => null), // null | { c, n }
      cols: level.cols.map((c) => c.slice()),
      down: level.down.slice(),
      deck: level.deck.slice(), // draw from the end
      waste: [],
      done: 0, // finished categories
      ncat: level.cats.length,
    };
  }

  const clone = (s) => ({
    size: s.size,
    trays: s.trays.map((t) => (t ? { ...t } : null)),
    cols: s.cols.map((c) => c.slice()),
    down: s.down.slice(),
    deck: s.deck.slice(),
    waste: s.waste.slice(),
    done: s.done,
    ncat: s.ncat,
  });

  // the movable run on top of column i: { start, c, hasCat } or null
  function runOf(s, i) {
    const col = s.cols[i];
    if (!col.length) return null;
    const top = col[col.length - 1];
    const c = catOf(top);
    let k = col.length - 1;
    if (isCat(top)) return { start: k, c, hasCat: true };
    while (k - 1 >= s.down[i] && !isCat(col[k - 1]) && catOf(col[k - 1]) === c) k--;
    if (k - 1 >= s.down[i] && isCat(col[k - 1]) && catOf(col[k - 1]) === c) return { start: k - 1, c, hasCat: true };
    return { start: k, c, hasCat: false };
  }

  const trayOf = (s, c) => s.trays.findIndex((t) => t && t.c === c);
  const emptyTray = (s) => s.trays.findIndex((t) => !t);

  // can `cards` (one category, optional cat card first) land on column j?
  function fitsCol(s, j, c, hasCat) {
    const col = s.cols[j];
    if (!col.length) return hasCat; // only a category card (with its words) starts a new pile
    if (hasCat) return false;
    const top = col[col.length - 1];
    return catOf(top) === c; // a word of c, or c's own category card
  }

  // Moves: ['draw'] | [from, to, tray?]; from = 'W' (waste) or column index; to = 'T' (the tray that
  // takes it: the open one for its category; a category card goes to the empty tray `tray` if given,
  // else the first empty one) or column index.
  function legalMoves(s) {
    const out = [];
    const C = s.cols.length;
    const srcs = [];
    if (s.waste.length) {
      const card = s.waste[s.waste.length - 1];
      srcs.push({ from: 'W', c: catOf(card), hasCat: isCat(card), whole: false });
    }
    for (let i = 0; i < C; i++) {
      const r = runOf(s, i);
      if (r) srcs.push({ from: i, c: r.c, hasCat: r.hasCat, whole: r.start === 0 });
    }
    for (const src of srcs) {
      if (src.hasCat ? emptyTray(s) >= 0 : trayOf(s, src.c) >= 0) out.push([src.from, 'T']);
      for (let j = 0; j < C; j++) {
        if (j === src.from) continue;
        if (!s.cols[j].length && src.whole) continue; // whole column into an empty one: pointless
        if (fitsCol(s, j, src.c, src.hasCat)) out.push([src.from, j]);
      }
    }
    if (s.deck.length || s.waste.length > 1) out.push(['draw']);
    return out;
  }

  function isLegal(s, m) {
    return legalMoves(s).some((x) => x[0] === m[0] && x[1] === m[1]);
  }

  function fileIntoTray(s, cards, pref) {
    // cards: one category, optional category card first; pref: the empty tray the player chose
    const c = catOf(cards[0]);
    let t = trayOf(s, c);
    let words = cards;
    if (isCat(cards[0])) {
      t = pref != null && pref >= 0 && !s.trays[pref] ? pref : emptyTray(s);
      s.trays[t] = { c, n: 0 };
      words = cards.slice(1);
    }
    s.trays[t].n += words.length;
    if (s.trays[t].n >= s.size[c]) {
      s.trays[t] = null;
      s.done++;
      return { tray: t, finished: c };
    }
    return { tray: t, finished: -1 };
  }

  // Apply a legal move; returns the new state. `info` (optional object) gets what happened.
  function applyMove(s0, m, info = {}) {
    const s = clone(s0);
    if (m[0] === 'draw') {
      if (s.deck.length) s.waste.push(s.deck.pop());
      else { s.deck = s.waste.reverse(); s.waste = []; info.recycled = true; }
      return s;
    }
    const [from, to] = m;
    let cards;
    if (from === 'W') cards = [s.waste.pop()];
    else {
      const r = runOf(s, from);
      cards = s.cols[from].splice(r.start);
      const len = s.cols[from].length;
      if (s.down[from] > 0 && s.down[from] >= len) { s.down[from] = Math.max(0, len - 1); if (len) info.flipped = from; }
    }
    info.cards = cards;
    if (to === 'T') Object.assign(info, fileIntoTray(s, cards, m[2]));
    else s.cols[to].push(...cards);
    return s;
  }

  const isWon = (s) => s.done === s.ncat;
  const cardsLeft = (s) => s.cols.reduce((a, c) => a + c.length, 0) + s.deck.length + s.waste.length;

  // ---- solver: deck + waste is a freely reachable set ------------------------------------------
  // Solver moves: [from, to] with from = column index or 'D:card' (take that card from the deck).
  function sKey(s) {
    const cols = s.cols.map((c, i) => s.down[i] + ':' + c.join(',')).sort().join('|');
    const trays = s.trays.map((t) => (t ? t.c + '/' + t.n : '-')).sort().join(',');
    const deck = s.deck.concat(s.waste).sort().join(',');
    return trays + '#' + cols + '#' + deck;
  }

  function solverMoves(s) {
    const out = [];
    const C = s.cols.length;
    const pool = [...new Set(s.deck.concat(s.waste))];
    const srcs = [];
    // deck cards cost draws to reach: prefer the ones a player would reach first
    const draws = (card) => {
      if (s.waste.length && s.waste[s.waste.length - 1] === card) return 0;
      const k = s.deck.lastIndexOf(card);
      if (k >= 0) return s.deck.length - k;
      return s.deck.length + 1 + s.waste.indexOf(card) + 1;
    };
    for (const card of pool) srcs.push({ from: 'D:' + card, c: catOf(card), hasCat: isCat(card), whole: false, reveal: 0, cost: draws(card) });
    for (let i = 0; i < C; i++) {
      const r = runOf(s, i);
      if (r) srcs.push({ from: i, c: r.c, hasCat: r.hasCat, whole: r.start === 0, reveal: r.start > 0 && r.start <= s.down[i] ? 1 : 0 });
    }
    for (const src of srcs) {
      const pen = (src.cost || 0) * 0.4;
      if (src.hasCat ? emptyTray(s) >= 0 : trayOf(s, src.c) >= 0) out.push({ m: [src.from, 'T'], score: 10 + src.reveal * 5 - pen });
      let emptyDone = false;
      for (let j = 0; j < C; j++) {
        if (j === src.from) continue;
        const empty = !s.cols[j].length;
        if (empty && (src.whole || emptyDone)) continue; // one empty column is as good as another
        if (fitsCol(s, j, src.c, src.hasCat)) {
          if (empty) emptyDone = true;
          out.push({ m: [src.from, j], score: (empty ? 0 : 3) + src.reveal * 6 - pen });
        }
      }
    }
    out.sort((a, b) => b.score - a.score);
    return out.map((o) => o.m);
  }

  function applySolverMove(s, m) {
    if (typeof m[0] === 'string' && m[0].startsWith('D:')) {
      const card = m[0].slice(2);
      const t = clone(s);
      let k = t.waste.lastIndexOf(card);
      if (k >= 0) t.waste.splice(k, 1);
      else { k = t.deck.lastIndexOf(card); t.deck.splice(k, 1); }
      t.waste.push(card);
      return applyMove(t, ['W', m[1]]);
    }
    return applyMove(s, m);
  }

  // Depth-first search with a visited set. Returns { solvable: true, path, nodes } |
  // { solvable: false, nodes } | { solvable: null, nodes } (gave up at the node limit).
  function solve(level, limit = 200000, start) {
    const s0 = start || initState(level);
    const seen = new Set();
    let nodes = 0;
    const path = [];
    let gaveUp = false;
    function dfs(s) {
      if (isWon(s)) return true;
      if (++nodes > limit) { gaveUp = true; return false; }
      const k = sKey(s);
      if (seen.has(k)) return false;
      seen.add(k);
      for (const m of solverMoves(s)) {
        path.push(m);
        if (dfs(applySolverMove(s, m))) return true;
        path.pop();
        if (gaveUp) return false;
      }
      return false;
    }
    const ok = dfs(s0);
    if (ok) return { solvable: true, path: path.slice(), nodes };
    return { solvable: gaveUp ? null : false, nodes };
  }

  // Is there any move that isn't just turning the deck? (false = truly stuck)
  function hasPlay(s) {
    return solverMoves(s).length > 0;
  }

  // Convert one solver move into the real taps from state s: draws until the card is on the waste.
  function realMoves(s, m) {
    if (!(typeof m[0] === 'string' && m[0].startsWith('D:'))) return [m];
    const card = m[0].slice(2);
    const out = [];
    let t = s;
    for (let guard = 0; guard < 500; guard++) {
      if (t.waste.length && t.waste[t.waste.length - 1] === card) { out.push(['W', m[1]]); return out; }
      out.push(['draw']);
      t = applyMove(t, ['draw']);
    }
    throw new Error('card not in deck: ' + card);
  }

  // A seeded PRNG (mulberry32): deterministic levels and play-outs.
  function rngFrom(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // How often a casual player who never plans ahead ends up truly stuck (0-100). They file anything
  // they can, otherwise make a random useful-looking move.
  function stuckRate(level, runs = 60, seed = 1) {
    const rng = rngFrom(seed);
    let stuck = 0;
    for (let r = 0; r < runs; r++) {
      let s = initState(level);
      for (let step = 0; step < 400 && !isWon(s); step++) {
        const ms = solverMoves(s);
        if (!ms.length) { stuck++; break; }
        const tray = ms.filter((m) => m[1] === 'T');
        const pick = tray.length && rng() < 0.8 ? tray : ms;
        s = applySolverMove(s, pick[Math.floor(rng() * pick.length)]);
      }
    }
    return Math.round((100 * stuck) / runs);
  }

  const api = { isCat, catOf, initState, clone, runOf, legalMoves, isLegal, applyMove, isWon, cardsLeft, solve, solverMoves, applySolverMove, realMoves, hasPlay, stuckRate, rngFrom, sKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.WordEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
