// Daily puzzle: one fresh level per local calendar day, the same for everyone on that date.
// Built in the browser from the category decks: the day picks a trip (in rotation), mid-campaign
// difficulty, and the solver proves the deal winnable before it is shown.
(function (root) {
  const E = root.WordEngine || require('./engine');
  const { CHAPTERS } = root.WordDecks || require('./decks');
  const G = root.LevelGen || require('./levelgen');

  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayNumber = (key) => { const [y, m, d] = key.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };

  const cache = {};
  function level(key = dayKey()) {
    if (cache[key]) return cache[key];
    const day = dayNumber(key);
    // trips 3 onward: a new player has only just played the first two, so the daily feels fresh
    const pool = CHAPTERS.slice(2);
    const ch = pool[((day % pool.length) + pool.length) % pool.length];
    const rng = E.rngFrom(day * 2654435761);
    const sp = G.spec(27, 60); // a mid-game level (not a breather): 5-6 categories, a decoy or two
    sp.stuck = [15, 40];
    const n = 25; // difficulty rules (decoys, one or two hard topics) of a level-25 player
    for (let attempt = 0; attempt < 6; attempt++) {
      const chosen = G.pickWords(G.pickCats(ch, sp.cats, {}, rng, n), sp.sizes, rng, n);
      const best = G.bestDeal(chosen, sp, day * 100 + attempt * 20, 20, 40000);
      if (best) return (cache[key] = { n: 'daily', daily: key, chapter: ch.id, chapterName: ch.name, ...best.lvl });
    }
    return null;
  }

  // streak: consecutive days with the daily puzzle solved, ending today or yesterday
  function streak(doneDays, key = dayKey()) {
    let d = dayNumber(key), k = 0;
    const has = (num) => doneDays.some((x) => dayNumber(x) === num);
    if (!has(d)) d--;
    while (has(d)) { k++; d--; }
    return k;
  }

  const api = { dayKey, dayNumber, level, streak };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Daily = api;
})(typeof window !== 'undefined' ? window : globalThis);
