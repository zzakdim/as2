// Weekly Challenge: one fixed board a week, the same for everyone. The week, the starting board and
// the pieces all come from the week number, so every player gets the same board and the same deal
// (the first pieces always match; later deals can drift with the moves played, since the dealer helps
// fill your gaps). Weeks start Monday 00:00 UTC, like the Game Center board the scores go to, so
// everyone in the world plays the same board at the same time.
(function (root) {
  'use strict';

  const DAY = 86400000, WEEK = 7 * DAY;
  const EPOCH = Date.UTC(2021, 0, 4); // a Monday
  const FIRST_BONES = 100; // for finishing the week's challenge once

  // Each week has a twist, in turn. ch: the pattern letter scattered on the board (core.js loadPattern).
  const TWISTS = [
    { id: 'mess', name: 'Messy Yard', note: 'A yard full of blocks. Clear your way out.', ch: '#', n: 14 },
    { id: 'posts', name: 'Fence Posts', note: 'Posts never clear. Build around them.', ch: 'P', n: 5, extra: 8 },
    { id: 'ice', name: 'Ice Rink', note: 'Ice takes two clears to break.', ch: 'i', n: 9, extra: 5 },
    { id: 'bones', name: 'Buried Treasure', note: 'Bones are buried under blocks. Clear them to dig up points.', ch: 'O', n: 10, extra: 4 },
    { id: 'mud', name: 'Mud Pit', note: 'Muddy blocks take three clears.', ch: 'm', n: 6, extra: 6 },
    { id: 'suds', name: 'Bubble Bath', note: "Suds spread if you leave them. Pop them with lines.", ch: 'u', n: 4, extra: 8, suds: { every: 4 } },
  ];

  function week(now) { return Math.floor((now - EPOCH) / WEEK); }
  function weekStart(w) { return EPOCH + w * WEEK; }
  // Whole days left in the week, counting today: 7 on Monday, 1 on Sunday.
  function daysLeft(now) { return Math.max(1, Math.ceil((weekStart(week(now) + 1) - now) / DAY)); }

  // A small seeded generator (the same mulberry32 as core.js, kept here so this file stands alone).
  function rng32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const seedOf = (w) => (Math.imul(w + 1, 2654435761) ^ 0x5bd1e995) >>> 0;

  // The week's challenge: { week, seed, twist, start (8 rows), suds }.
  // Blocks never fill a whole row or column, and the middle 2x2 stays open, so the first move is easy.
  function forWeek(w) {
    const seed = seedOf(w);
    const twist = TWISTS[((w % TWISTS.length) + TWISTS.length) % TWISTS.length];
    const r = rng32(seed);
    const grid = Array.from({ length: 8 }, () => Array(8).fill('.'));
    const free = [];
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (!((y === 3 || y === 4) && (x === 3 || x === 4))) free.push([y, x]);
    const rowN = Array(8).fill(0), colN = Array(8).fill(0);
    const place = (ch, n) => {
      for (let k = 0; k < n && free.length;) {
        const j = Math.floor(r() * free.length);
        const [y, x] = free.splice(j, 1)[0];
        if (rowN[y] >= 5 || colN[x] >= 5) continue;
        grid[y][x] = ch; rowN[y]++; colN[x]++; k++;
      }
    };
    place(twist.ch, twist.n);
    if (twist.extra) place('#', twist.extra);
    return { week: w, seed, twist, start: grid.map((row) => row.join('')), suds: twist.suds || null };
  }
  const current = (now) => forWeek(week(now));

  // The save's record for this week: { week, best, runs, lastPaid }. A new week starts a fresh record.
  // lastPaid is the latest week whose first-finish prize was paid; it only moves forward, so moving the
  // clock back and forth never pays the same week twice.
  function record(state, w) {
    let c = state.challenge;
    const lastPaid = c && Number.isInteger(c.lastPaid) ? c.lastPaid : -1;
    if (!c || typeof c !== 'object' || c.week !== w) c = state.challenge = { week: w, best: 0, runs: 0 };
    c.best = Math.max(0, Math.floor(Number(c.best) || 0));
    c.runs = Math.max(0, Math.floor(Number(c.runs) || 0));
    c.lastPaid = lastPaid;
    return c;
  }
  const prizeWaiting = (state, w) => record(state, w).lastPaid < w;

  // A finished challenge run. Returns { best (new personal best this week), bones (first finish prize) }.
  // quit: the player left mid-run. The score still counts, but only a run played to the end pays the prize.
  function finish(state, w, score, quit) {
    const c = record(state, w);
    c.runs++;
    const best = score > c.best;
    if (best) c.best = score;
    let bones = 0;
    if (c.lastPaid < w && !quit) { c.lastPaid = w; bones = FIRST_BONES; state.bones += bones; }
    return { best, bones };
  }

  const Challenge = { TWISTS, FIRST_BONES, week, weekStart, daysLeft, forWeek, current, record, prizeWaiting, finish };

  root.PB = root.PB || {};
  root.PB.Challenge = Challenge;
  if (typeof module !== 'undefined' && module.exports) module.exports = Challenge;
})(typeof globalThis !== 'undefined' ? globalThis : this);
