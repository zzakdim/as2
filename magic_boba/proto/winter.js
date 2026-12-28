// Seasonal café events. Each one is a short run of brews that are campaign levels recoloured one-for-one into
// the event's six flavours. Swapping liquid flavours changes how a level looks but not how it plays, so every
// brew keeps its proven solution: no solver at runtime, and none can be unsolvable. Pearls and soda keep their
// roles. Only levels with at most six liquid flavours are used, so every event colour on a shelf is distinct.
//
//   Winter Café      1 Dec – 18 Jan   cocoa, peppermint, eggnog, spiced plum, frost mint, snowberry
//   Sweetheart Café  1 Feb – 21 Feb   strawberry milk, rose, dark chocolate, vanilla cream, lavender, cherry
//
// The events never overlap, so at most one is on (BobaEvents.current()).
(function (root) {
  const LIQUIDS = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];

  function rng(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const hash = (text) => [...text].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 2166136261);
  const pad = (n) => String(n).padStart(2, '0');
  // Events run on the player's local calendar. (tests pin it with window.__BOBA_TODAY__ = 'YYYY-MM-DD')
  const localDate = (d = new Date()) => root.__BOBA_TODAY__ || `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const liquidsOf = (l) => LIQUIDS.filter((f) => l.cups.some((c) => c.includes(f)) || (l.orders || []).some((o) => o.includes(f)));

  // cfg: id, name, icon, noun (one brew), codes (6 flavour letters), flavors, titles (COUNT), rewards
  // ({ n: décor id }), start/end ([month, day]; an event may run over New Year), seedKey.
  function makeEvent(cfg) {
    const COUNT = cfg.titles.length;
    const wraps = cfg.end[0] < cfg.start[0];
    const md = (m, d) => m * 100 + d;
    // A season is named by the year the event starts in.
    function season(date = localDate()) {
      const [y, m, d] = date.split('-').map(Number), x = md(m, d), a = md(...cfg.start), b = md(...cfg.end);
      if (!wraps) return x >= a && x <= b ? String(y) : null;
      if (x >= a) return String(y);
      if (x <= b) return String(y - 1);
      return null;
    }
    // Days left, counting today (for "ends in N days").
    function daysLeft(date = localDate()) {
      const s = season(date);
      if (!s) return 0;
      const end = Date.UTC(+s + (wraps ? 1 : 0), cfg.end[0] - 1, cfg.end[1]), [y, m, d] = date.split('-').map(Number);
      return Math.round((end - Date.UTC(y, m - 1, d)) / 864e5) + 1;
    }
    // Where a season's progress is saved (Winter keeps the plain year it shipped with in 1.3).
    const key = (s) => (cfg.id === 'winter' ? s : `${cfg.id}-${s}`);
    // The pool: levels 15–130, no lesson levels, at most six liquid flavours. Picked from three bands so the
    // event climbs: a third gentle, a third middling, a third tougher.
    function pool(levels) {
      return levels.slice(14, 130).filter((l) => !l.tutorial && liquidsOf(l).length <= cfg.codes.length);
    }
    function levels(all, s) {
      if (!s) return [];
      const r = rng(hash(cfg.seedKey + s));
      const list = pool(all), bands = [list.filter((l) => +l.id < 50), list.filter((l) => +l.id >= 50 && +l.id < 90), list.filter((l) => +l.id >= 90)];
      const picked = [];
      for (const band of bands) {
        const b = band.slice();
        for (let n = 0; n < COUNT / 3 && b.length; n++) picked.push(b.splice(Math.floor(r() * b.length), 1)[0]);
        picked.sort((a, c) => +a.id - +c.id);
      }
      return picked.map((base, k) => {
        const used = liquidsOf(base), targets = cfg.codes.slice();
        for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
        const map = {};
        used.forEach((f, n) => (map[f] = targets[n]));
        const swap = (x) => [...x].map((c) => map[c] || c).join('');
        const level = JSON.parse(JSON.stringify(base));
        level.cups = level.cups.map(swap);
        if (level.orders) level.orders = level.orders.map(swap);
        Object.assign(level, { id: `${cfg.id}-${s}-${k + 1}`, baseId: base.id, event: cfg.id, winter: true, step: k + 1, title: cfg.titles[k] });
        delete level.tutorial;
        return level;
      });
    }
    return { id: cfg.id, name: cfg.name, short: cfg.short, icon: cfg.icon, noun: cfg.noun, FLAVORS: cfg.flavors, CODES: cfg.codes, WINTER: cfg.codes, COUNT, REWARDS: cfg.rewards,
      opens: cfg.opens, closed: cfg.closed, season, daysLeft, key, localDate, levels, pool };
  }

  const winter = makeEvent({
    id: 'winter', name: 'Winter Café', short: 'Winter Café', icon: '❄️', noun: 'winter brew', seedKey: 'boba-winter:', start: [12, 1], end: [1, 18],
    codes: ['C', 'N', 'E', 'U', 'Y', 'Z'],
    flavors: {
      C: { name: 'Hot Cocoa', color: '#7a4630' }, N: { name: 'Peppermint', color: '#ff5f7a' }, E: { name: 'Eggnog', color: '#f6e4a6' },
      U: { name: 'Spiced Plum', color: '#9a5cc8' }, Y: { name: 'Frost Mint', color: '#4fd8c4' }, Z: { name: 'Snowberry', color: '#6f9dff' },
    },
    titles: ['First Snow', 'Cocoa Corner', 'Mitten Mug', 'Peppermint Swirl', 'Frosty Window', 'Eggnog Eve',
      'Snowball Fizz', 'Plum Pudding', 'Fireside Sip', 'Twinkle Lights', 'Midwinter Moon', 'Snow Globe'],
    rewards: { 6: 'snowman', 12: 'snow' },   // décor unlocked after that many brews
    closed: 'The Winter Café is closed for now. It comes back every December.',
  });
  const hearts = makeEvent({
    id: 'hearts', name: 'Sweetheart Café', short: 'Sweetheart', icon: '💗', noun: 'sweetheart brew', seedKey: 'boba-hearts:', start: [2, 1], end: [2, 21],
    codes: ['A', 'O', 'D', 'V', 'H', 'J'],
    flavors: {
      A: { name: 'Strawberry Milk', color: '#ffa8c5' }, O: { name: 'Rose', color: '#e2457c' }, D: { name: 'Dark Chocolate', color: '#4b2a20' },
      V: { name: 'Vanilla Cream', color: '#fff1d2' }, H: { name: 'Lavender', color: '#b58cff' }, J: { name: 'Cherry', color: '#b5122f' },
    },
    titles: ['First Crush', 'Love Letter', 'Pink Ribbon', 'Rose Petal', 'Cocoa Kiss', 'Sweet Nothing',
      'Heart Sprinkles', 'Cherry Blush', 'Cupid\'s Cup', 'Lavender Date', 'Candlelit Table', 'Forever Float'],
    rewards: { 6: 'teddy', 12: 'petals' },
    closed: 'The Sweetheart Café is closed for now. It comes back every February.',
  });
  const LIST = [winter, hearts];
  const BobaEvents = { list: LIST, byId: Object.fromEntries(LIST.map((e) => [e.id, e])), current: (date) => LIST.find((e) => e.season(date)) || null, localDate };

  if (typeof module !== 'undefined' && module.exports) module.exports = Object.assign({}, winter, { BobaEvents, winter, hearts });
  else { root.BobaWinter = winter; root.BobaHearts = hearts; root.BobaEvents = BobaEvents; }
})(typeof window !== 'undefined' ? window : globalThis);
