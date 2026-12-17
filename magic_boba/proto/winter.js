// Winter Café: a seasonal event, every year from 1 December to 18 January.
//
// Twelve winter brews, the same for everyone in a season. Like the Daily Brew, each one is a campaign level
// recoloured one-for-one, here into six winter flavours (cocoa, peppermint, eggnog, spiced plum, frost mint,
// snowberry). Swapping liquid flavours changes how a level looks but not how it plays, so every brew keeps
// its proven solution: no solver at runtime, and none can be unsolvable. Pearls and soda keep their roles.
// Only levels with at most six liquid flavours are used, so every winter colour on a shelf is distinct.
(function (root) {
  const LIQUIDS = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];
  const WINTER = ['C', 'N', 'E', 'U', 'Y', 'Z'];
  const FLAVORS = {
    C: { name: 'Hot Cocoa', color: '#7a4630' },
    N: { name: 'Peppermint', color: '#ff5f7a' },
    E: { name: 'Eggnog', color: '#f6e4a6' },
    U: { name: 'Spiced Plum', color: '#9a5cc8' },
    Y: { name: 'Frost Mint', color: '#4fd8c4' },
    Z: { name: 'Snowberry', color: '#6f9dff' },
  };
  const COUNT = 12;
  const REWARDS = { 6: 'snowman', 12: 'snow' };   // décor unlocked after that many winter brews
  const TITLES = ['First Snow', 'Cocoa Corner', 'Mitten Mug', 'Peppermint Swirl', 'Frosty Window', 'Eggnog Eve',
    'Snowball Fizz', 'Plum Pudding', 'Fireside Sip', 'Twinkle Lights', 'Midwinter Moon', 'Snow Globe'];

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 2166136261);

  // The event runs on the player's local calendar: 1 Dec to 18 Jan. A season is named by its December's year.
  const pad = (n) => String(n).padStart(2, '0');
  // (tests pin the event calendar with window.__BOBA_TODAY__ = 'YYYY-MM-DD')
  const localDate = (d = new Date()) => root.__BOBA_TODAY__ || `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function season(date = localDate()) {
    const [y, m, d] = date.split('-').map(Number);
    if (m === 12) return String(y);
    if (m === 1 && d <= 18) return String(y - 1);
    return null;
  }
  // Days left, counting today (for "ends in N days").
  function daysLeft(date = localDate()) {
    const s = season(date);
    if (!s) return 0;
    const end = Date.UTC(+s + 1, 0, 18), [y, m, d] = date.split('-').map(Number);
    return Math.round((end - Date.UTC(y, m - 1, d)) / 864e5) + 1;
  }

  const liquidsOf = (l) => LIQUIDS.filter((f) => l.cups.some((c) => c.includes(f)) || (l.orders || []).some((o) => o.includes(f)));
  // The pool: levels 15–130, no lesson levels, at most six liquid flavours. Picked from three bands so the
  // event climbs: four gentle, four middling, four tougher brews.
  function pool(levels) {
    return levels.slice(14, 130).filter((l) => !l.tutorial && liquidsOf(l).length <= WINTER.length);
  }
  function levels(all, s) {
    if (!s) return [];
    const r = rng(hash('boba-winter:' + s));
    const list = pool(all), bands = [list.filter((l) => +l.id < 50), list.filter((l) => +l.id >= 50 && +l.id < 90), list.filter((l) => +l.id >= 90)];
    const picked = [];
    for (const band of bands) {
      const b = band.slice();
      for (let n = 0; n < COUNT / 3 && b.length; n++) picked.push(b.splice(Math.floor(r() * b.length), 1)[0]);
      picked.sort((a, c) => +a.id - +c.id);
    }
    return picked.map((base, k) => {
      const used = liquidsOf(base), targets = WINTER.slice();
      for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
      const map = {};
      used.forEach((f, n) => (map[f] = targets[n]));
      const swap = (x) => [...x].map((c) => map[c] || c).join('');
      const level = JSON.parse(JSON.stringify(base));
      level.cups = level.cups.map(swap);
      if (level.orders) level.orders = level.orders.map(swap);
      Object.assign(level, { id: `winter-${s}-${k + 1}`, baseId: base.id, winter: true, step: k + 1, title: TITLES[k] });
      delete level.tutorial;
      return level;
    });
  }

  const api = { FLAVORS, WINTER, COUNT, REWARDS, season, daysLeft, localDate, levels, pool };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BobaWinter = api;
})(typeof window !== 'undefined' ? window : globalThis);
