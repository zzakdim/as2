// Endless mode: customers keep coming and every drink served brings a delivery.
//
// It's an ordinary customer level whose order list keeps growing. When customers take jars, each
// empty coaster they leave gets a delivered cup: a scramble of layers for upcoming customers.
//
// Fairness: everything a customer needs has been delivered before they reach the counter, so a run
// is never lost to a missing ingredient, only to how the layers got stacked.
// Difficulty: the delivery horizon. Early on a delivery carries what the next customer needs; later,
// deliveries mix in layers for customers further and further down the line (up to 8 ahead), so the
// layer you need now is more and more often buried under drinks for later. The menu also widens:
// more flavours, then pearls, layered drinks and sparkle soda.
(function (root) {
  const PLAIN = ['T', 'M', 'G', 'S', 'B', 'R', 'L', 'K', 'W'];
  const CAP = 4, START_CUPS = 4, SPARE = 3, SLOTS = 2;

  function rng(seed) { // mulberry32: a seed gives the same run everywhere
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // pearls rest at the bottom, sparkle soda floats on top
  const settle = (cup) => cup.replace(/[^P]/g, '') + cup.replace(/[PF]/g, '') + cup.replace(/[^F]/g, '');

  // What the café serves after `served` drinks.
  function stage(served) {
    return {
      flavours: Math.min(PLAIN.length, 4 + Math.floor(served / 8)),   // 4 → 9 flavours
      horizon: Math.min(8, 1 + Math.floor(served / 5)),             // how far ahead deliveries reach
      pearls: served >= 10, layered: served >= 18, soda: served >= 28,
      plain: served < 40 ? 2 : served < 70 ? 1 : 0,                 // late on, almost every drink is a special
      spare: served < 60 ? 3 : served < 100 ? 2 : 1,                // the café gets busier: spare room shrinks
    };
  }
  // Menu milestones, announced in the game.
  const NEWS = [[10, 'Pearls are on the menu!'], [18, 'Layered drinks are on the menu!'], [28, 'Sparkle soda is on the menu!'],
    [40, 'Fancier orders from now on!'], [60, 'Busy night! A delivery fills one spare cup.'], [70, 'Only specials now!'], [100, 'Rush hour! Down to one spare cup.']];

  function makeOrder(r, st) {
    const pool = PLAIN.slice(0, st.flavours);
    const f = pool[Math.floor(r() * pool.length)];
    const kinds = [...Array(st.plain).fill('plain'), ...(st.pearls ? ['pearls'] : []), ...(st.layered ? ['layered'] : []), ...(st.soda ? ['soda'] : [])];
    const kind = kinds[Math.floor(r() * kinds.length)];
    if (kind === 'pearls') return 'P' + f.repeat(3);
    if (kind === 'soda') return r() < 0.5 ? f.repeat(3) + 'F' : f.repeat(2) + 'FF';
    if (kind === 'layered') { const others = pool.filter((x) => x !== f); const g = others[Math.floor(r() * others.length)]; return f + f + g + g; }
    return f.repeat(4);
  }

  // A new run. Returns { level, run }: `level` is a normal customer level for the engine; `run`
  // holds the generator (pass it to `deliver`).
  function start(seed = Date.now()) {
    const r = rng(seed | 0);
    const run = { r, seed, orders: [], owed: [] };
    const st = stage(0);
    // the first customers each want a different flavour, so the opening deal is a real scramble
    for (const f of shuffle(PLAIN.slice(0, st.flavours), r).slice(0, START_CUPS)) run.orders.push(f.repeat(CAP));
    let cups;
    for (let tries = 0; tries < 50; tries++) { // deal the first customers' layers; never hand out a finished drink
      const bag = shuffle(run.orders.join('').split(''), r);
      cups = Array.from({ length: START_CUPS }, (_, k) => settle(bag.slice(k * CAP, k * CAP + CAP).join('')));
      if (!cups.some((c) => run.orders.includes(c))) break;
    }
    run.orders.forEach(() => run.owed.push([]));          // dealt: nothing owed
    plan(run, { next: SLOTS, open: [] }, START_CUPS + 2);  // a few customers already in the queue
    const level = {
      id: 'endless', title: 'Endless', endless: true, mode: 'orders', cap: CAP, slots: SLOTS,
      note: 'Customers keep coming, and every drink served brings a delivery.',
      cups: cups.concat(Array(SPARE).fill('')), caps: Array(START_CUPS + SPARE).fill(CAP),
      orders: run.orders, bonusVials: [2],
    };
    return { level, run };
  }

  const servedOf = (s) => s.next - s.open.length;

  // Make sure orders exist (and are owed) up to index `upto`.
  function plan(run, s, upto) {
    const st = stage(servedOf(s));
    while (run.orders.length <= upto) {
      const o = makeOrder(run.r, st);
      run.orders.push(o); run.owed.push(o.split(''));
    }
  }

  // Fill every empty coaster (a spot a customer emptied) with a delivery. Mutates and returns `s`
  // (call it on the state right after serving); returns the indices that got a cup in `filled`.
  // `s.orders` is the run's growing order list, shared with the level.
  function deliver(run, s) {
    const coasters = s.caps.map((c, i) => i).filter((i) => s.caps[i] === 0);
    if (!coasters.length) return { state: s, filled: [] };
    const st = stage(servedOf(s));
    // busier café: while there's more spare room than this stage allows, a delivery also fills an empty cup
    const free = s.caps.reduce((n, c, i) => n + c - s.cups[i].length, 0);
    const empties = s.cups.map((c, i) => i).filter((i) => !s.cups[i].length && s.caps[i] === CAP && !(s.vial && s.vial[i]));
    if (free > st.spare * CAP && empties.length) coasters.push(empties[Math.floor(run.r() * empties.length)]);
    plan(run, s, s.next + st.horizon + 1);
    const room = coasters.length * CAP;
    // 1) due now: the customer who steps up next must have everything on the shelf
    const tokens = [];
    for (let k = 0; k <= s.next; k++) while (run.owed[k] && run.owed[k].length) tokens.push(run.owed[k].pop());
    // 2) the rest of the room: layers for customers within the horizon, chosen at random
    const ahead = [];
    for (let k = s.next + 1; k <= s.next + st.horizon; k++) for (let n = 0; n < (run.owed[k] || []).length; n++) ahead.push(k);
    shuffle(ahead, run.r);
    for (const k of ahead) { if (tokens.length >= room) break; tokens.push(run.owed[k].pop()); }
    // deal them out, scrambled; never hand over a drink someone at the counter (or next in line) wants
    const wanted = new Set([...s.open.map((o) => s.orders[o.i]), s.orders[s.next]]);
    let cups;
    for (let tries = 0; tries < 30; tries++) {
      const bag = shuffle(tokens.slice(), run.r);
      cups = coasters.map((_, n) => settle(bag.slice(n * CAP, n * CAP + CAP).join('')));
      if (!cups.some((c) => wanted.has(c))) break;
    }
    coasters.forEach((i, n) => { s.cups[i] = cups[n]; s.caps[i] = CAP; s.uses[i] = -1; s.lock[i] = 0; s.kind[i] = ''; });
    s.orders = run.orders; // keep the queue topped up
    return { state: s, filled: coasters };
  }

  // The menu news for reaching `served` drinks (or null).
  const news = (served) => (NEWS.find(([n]) => n === served) || [])[1] || null;

  const api = { start, deliver, stage, news, servedOf, unlockAt: 20 };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BobaEndless = api;
})(typeof window !== 'undefined' ? window : globalThis);
