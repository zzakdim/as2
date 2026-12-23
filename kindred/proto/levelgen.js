// Level building blocks, shared by generate.js (the campaign, in Node) and daily.js (in the browser).
(function (root) {
  const E = root.WordEngine || require('./engine');
  const { DECOYS_FROM, HARD_FROM } = root.WordDecks || require('./decks');
  const lerp = (a, b, t) => a + (b - a) * t;

  // difficulty spec for level index i of n (0-based)
  function spec(i, n) {
    const t = n <= 1 ? 0 : i / (n - 1);
    if (i === 0) return { cats: 2, sizes: [3, 3], trays: 2, cols: 3, depth: [1, 2, 2], stuck: [0, 0] }; // first-run lesson
    if (i === 1) return { cats: 3, sizes: [3, 4], trays: 2, cols: 3, depth: [1, 2, 3], stuck: [0, 10] };
    const cats = Math.round(lerp(3, 7, Math.pow(t, 0.8)));
    const lo = Math.round(lerp(3, 5, t));
    const hi = Math.round(lerp(4, 7, t));
    const cols = 4; // four piles keep the cards wide enough for big type
    const trays = cats <= 4 ? 2 : 3;
    const maxDepth = Math.round(lerp(3, 7, t));
    const depth = Array.from({ length: cols }, (_, j) => Math.max(1, Math.min(maxDepth, 1 + Math.round((j * (maxDepth - 1)) / (cols - 1)))));
    // breather every 5th level: a level that feels easy after a hard one
    const breather = i % 5 === 4;
    const target = breather ? [0, 10] : [Math.round(lerp(5, 25, t)), Math.round(lerp(20, 55, t))];
    return { cats: breather ? Math.max(3, cats - 1) : cats, sizes: [lo, hi], trays, cols, depth, stuck: target };
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const norm = (w) => w.toLowerCase().replace(/[^a-z]/g, '');

  // how many knowledge-heavy categories a level should have: none at first, then more as it goes on
  const hardFor = (n) => (n < HARD_FROM ? 0 : n < 25 ? 1 : n < 40 ? 2 : n < 60 ? 3 : n <= 80 ? 4 : 5);
  // choose categories for one level: hard topics first (exactly hardFor(n) where possible), then from
  // DECOYS_FROM a pair that has decoys, then the least used. No clashes.
  const compatible = (a, b) => !(a.clash || []).includes(b.id) && !(b.clash || []).includes(a.id);
  function pickCats(chapter, k, used, rng, n) {
    const order = shuffle(chapter.cats.slice(), rng).sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0));
    const chosen = [];
    const maxHard = Math.min(hardFor(n), k - 1);
    const ok = (c) => !chosen.includes(c) && chosen.every((o) => compatible(o, c)) && !(c.hard && chosen.filter((o) => o.hard).length >= maxHard);
    for (const c of order) if (c.hard && ok(c) && chosen.length < maxHard) chosen.push(c);
    if (n >= DECOYS_FROM && k >= 2) {
      const pairs = [];
      for (const a of chapter.cats) for (const other of Object.keys(a.lures || {})) {
        const b = chapter.cats.find((x) => x.id === other);
        const can = (c) => chosen.includes(c) || ok(c);
        if (b && can(a) && can(b) && compatible(a, b) && !(chosen.includes(a) && chosen.includes(b))) pairs.push([a, b, (used[a.id] || 0) + (used[b.id] || 0)]);
      }
      if (pairs.length) {
        shuffle(pairs, rng).sort((x, y) => x[2] - y[2]);
        for (const c of pairs[0].slice(0, 2)) if (ok(c) && chosen.length < k) chosen.push(c);
      }
    }
    for (const c of order) {
      if (chosen.length === k) break;
      if (ok(c)) chosen.push(c);
    }
    if (chosen.length < k) throw new Error(`${chapter.id}: cannot pick ${k} compatible categories`);
    for (const c of chosen) used[c.id] = (used[c.id] || 0) + 1;
    return chosen;
  }

  // words for each chosen category. Dropped: a word shared by two chosen categories, a word the other
  // category could honestly claim (`avoid`), and decoys before DECOYS_FROM. Decoys aimed at a chosen
  // category go in first (at most 2 per category).
  function pickWords(chosen, sizes, rng, n) {
    const count = {};
    for (const c of chosen) for (const w of new Set(c.words.map(norm))) count[w] = (count[w] || 0) + 1;
    const ids = new Set(chosen.map((c) => c.id));
    return chosen.map((c) => {
      const drop = new Set();
      const decoys = [];
      for (const [other, words] of Object.entries(c.avoid || {})) if (ids.has(other)) words.forEach((w) => drop.add(w));
      for (const [other, list] of Object.entries(c.lures || {})) {
        if (!ids.has(other)) continue;
        for (const [w, why] of list) { if (n < DECOYS_FROM) drop.add(w); else decoys.push({ w, why, looks: other }); }
      }
      const pool = shuffle(c.words.filter((w) => count[norm(w)] === 1 && !drop.has(w)), rng);
      const want = Math.min(pool.length, sizes[0] + Math.floor(rng() * (sizes[1] - sizes[0] + 1)));
      const lure = shuffle(decoys.filter((d) => pool.includes(d.w)), rng).slice(0, 2);
      const words = lure.map((d) => d.w);
      for (const w of pool) { if (words.length >= want) break; if (!words.includes(w) && !decoys.some((d) => d.w === w)) words.push(w); }
      shuffle(words, rng);
      const out = { id: c.id, name: c.name, words };
      if (lure.length) out.tricky = lure.map((d) => ({ w: d.w, why: d.why }));
      // ordinary words of this category that are also decoys for a chosen category
      const extra = decoys.filter((d) => words.includes(d.w) && !lure.includes(d));
      if (extra.length) out.tricky = (out.tricky || []).concat(extra.map((d) => ({ w: d.w, why: d.why })));
      return out;
    });
  }

  function deal(cats, sp, rng) {
    const cards = [];
    cats.forEach((c, ci) => {
      cards.push('c' + ci);
      c.words.forEach((_, wi) => cards.push(`w${ci}.${wi}`));
    });
    shuffle(cards, rng);
    const cols = [];
    const down = [];
    for (const d of sp.depth) {
      cols.push(cards.splice(0, d));
      down.push(d - 1);
    }
    return { cats, trays: sp.trays, cols, down, deck: cards };
  }


  // Deal `tries` seeds of the chosen categories; keep a solver-proven deal whose casual stuck rate is
  // closest to sp.stuck. Returns { lvl, stuck, steps } or null.
  function bestDeal(chosen, sp, seedBase, tries, nodeLimit = 60000) {
    let best = null;
    for (let s = 0; s < tries; s++) {
      const lvl = deal(chosen, sp, E.rngFrom(seedBase + s + 1));
      const r = E.solve(lvl, nodeLimit);
      if (r.solvable !== true) continue;
      const stuck = E.stuckRate(lvl, 40, s + 1);
      const mid = (sp.stuck[0] + sp.stuck[1]) / 2;
      const off = stuck < sp.stuck[0] || stuck > sp.stuck[1] ? 100 + Math.abs(stuck - mid) : Math.abs(stuck - mid);
      if (!best || off < best.off) best = { lvl, stuck, off, steps: r.path.length };
      if (off < 3) break;
    }
    return best;
  }

  const api = { spec, shuffle, norm, hardFor, pickCats, pickWords, deal, bestDeal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LevelGen = api;
})(typeof window !== 'undefined' ? window : globalThis);
