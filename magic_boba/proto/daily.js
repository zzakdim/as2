// Daily Brew: one puzzle a day, the same for everyone.
//
// Each day takes a campaign level (from the middle of the game, so every mechanic is known) and
// recolours it with a date-seeded flavour swap. Swapping liquid flavours one-for-one changes how it
// looks but not how it plays, so the level's proven solution still wins: no solver at runtime, and
// a daily can never be unsolvable. Pearls and soda keep their roles (they have their own rules).
(function (root) {
  const LIQUIDS = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];

  // Small, stable PRNG (mulberry32) so a date gives the same brew on every device.
  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 2166136261);

  // Local calendar date as YYYY-MM-DD: the brew changes at the player's midnight.
  function today(d = new Date()) {
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  // The pool: levels 10–60, skipping lesson levels (they lean on their tutorial text).
  function pool(levels) {
    return levels.slice(9, 60).filter((l) => !l.tutorial);
  }

  function brew(levels, date = today()) {
    const r = rng(hash('boba-daily:' + date));
    const list = pool(levels);
    const base = list[Math.floor(r() * list.length)];
    const used = LIQUIDS.filter((f) => base.cups.some((c) => c.includes(f)) || (base.orders || []).some((o) => o.includes(f)));
    // Lychee and moon milk are both pale: only put them side by side if the original level did.
    let targets = LIQUIDS.slice();
    if (!(used.includes('L') && used.includes('W'))) { const drop = r() < 0.5 ? 'L' : 'W'; targets = targets.filter((f) => f !== drop); }
    for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
    const map = {};
    used.forEach((f, n) => (map[f] = targets[n]));
    const swap = (s) => [...s].map((c) => map[c] || c).join('');
    const level = JSON.parse(JSON.stringify(base));
    level.cups = level.cups.map(swap);
    if (level.orders) level.orders = level.orders.map(swap);
    Object.assign(level, { id: 'daily-' + date, baseId: base.id, date, daily: true, title: 'Daily Brew', note: 'A fresh brew, the same for everyone today.' });
    delete level.tutorial;
    return level;
  }

  // "Mon 3 Dec" style label for the title bar.
  function label(date) {
    const [y, m, d] = date.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  }

  const api = { brew, today, label, pool };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BobaDaily = api;
})(typeof window !== 'undefined' ? window : globalThis);
