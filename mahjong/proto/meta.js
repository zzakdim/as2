// Long-term goals around the table: player rank, the weekly league, round stats, badges,
// the weekly challenge and seasonal events. Pure logic over the save object, so it runs
// (and is tested) in node as well as the browser. Nothing here talks to a server.
(function (root) {
  'use strict';

  // ---------- small helpers ----------
  const DAY = 864e5;
  function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Weeks run Monday 00:00 UTC to Monday 00:00 UTC, like the Daily Deal's UTC days.
  function weekStart(now) { const d = new Date(now); const day = (d.getUTCDay() + 6) % 7; return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - day * DAY; }
  const weekKey = (now) => new Date(weekStart(now)).toISOString().slice(0, 10);

  // ---------- points ----------
  // Every round earns points. Hong Kong counts in full; the learning tables count less.
  // A win is worth more the bigger the hand. Points never go down.
  function roundPoints(r) {
    const base = r.won ? 10 + 2 * clamp(r.fan || 0, 0, 13) : r.draw ? 2 : r.dealtIn ? 0 : 1;
    return r.hk ? base : Math.ceil(base / 2);
  }

  // ---------- rank ----------
  const RANKS = [
    { name: 'Newcomer', at: 0, icon: '🌱' },
    { name: 'Regular', at: 120, icon: '🍵' },
    { name: 'Shark', at: 450, icon: '🦈' },
    { name: 'Master', at: 1200, icon: '🏮' },
    { name: 'Grandmaster', at: 3000, icon: '🐉' },
  ];
  // Each rank has three steps (I, II, III) except the last, which counts stars past its start.
  function rankOf(points) {
    let i = 0; while (i + 1 < RANKS.length && points >= RANKS[i + 1].at) i++;
    const R = RANKS[i];
    if (i === RANKS.length - 1) {
      const stars = Math.floor((points - R.at) / 1000);
      return { i, name: R.name, icon: R.icon, title: R.name + (stars ? ' ' + '★'.repeat(Math.min(stars, 5)) : ''), tier: 0, progress: ((points - R.at) % 1000) / 1000, next: null, toNext: 1000 - ((points - R.at) % 1000) };
    }
    const span = RANKS[i + 1].at - R.at, into = points - R.at, tier = Math.min(2, Math.floor(into / (span / 3)));
    const tierEnd = R.at + Math.round((span / 3) * (tier + 1));
    const tierStart = R.at + Math.round((span / 3) * tier);
    return { i, name: R.name, icon: R.icon, title: R.name + ' ' + ['I', 'II', 'III'][tier], tier, progress: (points - tierStart) / (tierEnd - tierStart),
      next: tier < 2 ? R.name + ' ' + ['I', 'II', 'III'][tier + 1] : RANKS[i + 1].name + ' I', toNext: tierEnd - points };
  }
  // Players from before ranks existed start with credit for what they already played.
  function backfill(sv) {
    if (sv.rp != null) return false;
    let rp = 0;
    for (const [step, n] of Object.entries(sv.played || {})) { const w = (sv.wins || {})[step] || 0, hk = +step >= 5; rp += roundPoints({ won: true, fan: hk ? 2 : 0, hk }) * w + roundPoints({ hk }) * Math.max(0, n - w); }
    sv.rp = rp;
    return true;
  }

  // ---------- round stats (Hong Kong only: the learning tables are practice) ----------
  function blankStats() { return { played: 0, won: 0, draws: 0, dealtIn: 0, selfDrawn: 0, fanSum: 0, bestFan: 0, bestItems: null, handCount: {} }; }

  // Call once per finished round. r: { won, draw, dealtIn, selfDraw, fan, items: [[name, fan]], hk, daily }
  // Returns what changed so the result screen can show it.
  function recordRound(sv, r, now = Date.now()) {
    backfill(sv);
    const before = rankOf(sv.rp);
    let pts = roundPoints(r);
    const ev = activeEvent(now, sv);
    if (ev && r.daily) pts = Math.round(pts * ev.dailyBoost);
    sv.rp += pts;
    const L = league(sv, now);
    L.pts += pts;
    if (r.hk) {
      const s = sv.stats = Object.assign(blankStats(), sv.stats);
      s.played++;
      if (r.won) {
        s.won++; s.fanSum += r.fan || 0; if (r.selfDraw) s.selfDrawn++;
        if ((r.fan || 0) > s.bestFan) { s.bestFan = r.fan; s.bestItems = (r.items || []).map((x) => x[0]); }
        for (const [n] of r.items || []) s.handCount[n] = (s.handCount[n] || 0) + 1;
      } else if (r.draw) s.draws++;
      else if (r.dealtIn) s.dealtIn++;
    }
    let envelopes = 0;
    if (ev && r.won) { sv.events = sv.events || {}; const e = sv.events[ev.id] = sv.events[ev.id] || { wins: 0, env: 0 }; e.wins++; envelopes = r.daily ? 2 : 1; e.env = (e.env || 0) + envelopes; }
    const ch = r.hk && r.won ? challengeCheck(sv, r, now) : null;
    const after = rankOf(sv.rp);
    return { pts, rankUp: after.title !== before.title ? after : null, challenge: ch, event: ev, envelopes, envTotal: ev ? envelopesOf(sv, ev) : 0 };
  }
  function statsView(sv) {
    const s = Object.assign(blankStats(), sv.stats);
    const top = Object.entries(s.handCount).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    return {
      played: s.played, won: s.won,
      winRate: s.played ? Math.round((s.won / s.played) * 100) : null,
      avgFan: s.won ? Math.round((s.fanSum / s.won) * 10) / 10 : null,
      bestFan: s.bestFan || null, bestItems: s.bestItems,
      dealInRate: s.played ? Math.round((s.dealtIn / s.played) * 100) : null,
      selfDrawnRate: s.won ? Math.round((s.selfDrawn / s.won) * 100) : null,
      topHand: top ? { name: top[0], n: top[1] } : null,
    };
  }

  // ---------- weekly league ----------
  // You and 19 table regulars. The regulars' points build up through the week at their own pace,
  // the same way each time you look (seeded by week, tier and your install), so the board is
  // steady and needs no server. Top 5 move up on Monday, bottom 5 move down (only if you played).
  const TIERS = [
    { name: 'Bronze', icon: '🥉', color: '#b07a45' },
    { name: 'Silver', icon: '🥈', color: '#9aa4ad' },
    { name: 'Gold', icon: '🥇', color: '#d9a92e' },
    { name: 'Jade', icon: '💠', color: '#2f9c7c' },
  ];
  const GROUP = 20, UP = 5, DOWN = 5;
  // A typical week of points for the regulars, per tier: [quiet player, busy player].
  const PACE = [[3, 70], [8, 120], [20, 190], [40, 290]];

  function league(sv, now = Date.now()) {
    const wk = weekKey(now);
    if (!sv.league) sv.league = { week: wk, tier: 0, pts: 0, best: 0, history: [] };
    if (sv.league.week !== wk) settle(sv, now);
    return sv.league;
  }
  // Called when a new week starts: decides the old week's result. Leaves it on sv.league.last for the result card.
  function settle(sv, now) {
    const L = sv.league, wk = weekKey(now);
    const end = Date.parse(L.week + 'T00:00:00Z') + 7 * DAY;
    const board = standings(sv, L, end);
    const place = board.findIndex((x) => x.you) + 1;
    const played = L.pts > 0;
    let move = 0;
    if (played && place <= UP && L.tier < TIERS.length - 1) move = 1;
    else if (played && place > GROUP - DOWN && L.tier > 0) move = -1;
    const last = { week: L.week, tier: L.tier, place, pts: L.pts, move, played, seen: false };
    L.history = (L.history || []).concat([{ week: L.week, tier: L.tier, place, pts: L.pts }]).slice(-12);
    L.best = Math.max(L.best || 0, L.tier + move);
    if (move > 0) L.ups = (L.ups || 0) + 1;
    if (played && place === 1) L.firsts = (L.firsts || 0) + 1;
    Object.assign(L, { week: wk, tier: L.tier + move, pts: 0, last: played ? last : null });
  }
  function regulars(seed, week, tier, nameOf) {
    const r = rng(hash(`mj-league:${seed}:${week}:${tier}`));
    const [lo, hi] = PACE[tier];
    const out = [];
    for (let i = 0; i < GROUP - 1; i++) {
      // most players are casual, a few grind: skew toward the low end
      const busy = Math.pow(r(), 1.7);
      const total = Math.round(lo + (hi - lo) * busy * (0.8 + 0.4 * r()));
      // which days they play: a spread-out habit or a weekend binge
      const days = []; let sum = 0;
      for (let d = 0; d < 7; d++) { const w = r() < 0.25 ? 0 : 0.4 + r() + (d >= 5 ? r() * 0.8 : 0); days.push(w); sum += w; }
      out.push({ name: nameOf(r), total, days: days.map((w) => (sum ? w / sum : 1 / 7)), start: r() });
    }
    return out;
  }
  // a regular's points at time t into the week (0..7 days), growing through each day they play
  function regularAt(g, t) {
    let pts = 0;
    for (let d = 0; d < 7; d++) {
      const dayIn = clamp((t - d * DAY) / DAY, 0, 1);
      // they play in a window that opens at a fixed hour each day
      const open = 0.35 + g.start * 0.4;
      pts += g.days[d] * g.total * clamp((dayIn - open) / 0.25, 0, 1);
    }
    return Math.floor(pts);
  }
  function standings(sv, L = sv.league, now = Date.now()) {
    const seed = sv.installSeed || 1;
    const t = clamp(now - Date.parse(L.week + 'T00:00:00Z'), 0, 7 * DAY);
    const nameOf = root.MJRoom ? (r) => root.MJRoom.makeName({ rng: Math.floor(r() * 2 ** 31) || 1 }).slice(0, 14) : (r) => 'player' + Math.floor(r() * 1000);
    const rows = regulars(seed, L.week, L.tier, nameOf).map((g) => ({ name: g.name, pts: regularAt(g, t), you: false }));
    rows.push({ name: sv.name && sv.name !== 'You' ? sv.name : 'You', pts: L.pts, you: true });
    // ties go to you: you earned it while they were asleep
    rows.sort((a, b) => b.pts - a.pts || (a.you ? -1 : b.you ? 1 : 0));
    return rows;
  }
  function leagueView(sv, now = Date.now()) {
    const L = league(sv, now);
    const board = standings(sv, L, now);
    const place = board.findIndex((x) => x.you) + 1;
    const end = Date.parse(L.week + 'T00:00:00Z') + 7 * DAY;
    const left = end - now;
    return { tier: TIERS[L.tier], tierNo: L.tier, top: L.tier === TIERS.length - 1, pts: L.pts, place, board, up: UP, down: L.tier > 0 ? DOWN : 0, group: GROUP,
      left: left > DAY ? `${Math.floor(left / DAY)}d ${Math.floor((left % DAY) / 36e5)}h` : `${Math.max(1, Math.floor(left / 36e5))}h`,
      toUp: place > UP ? Math.max(1, board[UP - 1].pts - L.pts + 1) : 0, last: L.last && !L.last.seen ? L.last : null };
  }

  // ---------- weekly challenge: one special goal each week, won at the Hong Kong table ----------
  const CHALLENGES = [
    { id: 'dragon', name: 'Dragon week', goal: 'Win with a Dragon set', test: (r) => r.items.some(([n]) => /Dragon/.test(n)) },
    { id: 'pongs', name: 'Pong week', goal: 'Win with All Sets of a Kind (no runs)', test: (r) => has(r, 'All Sets of a Kind') },
    { id: 'self', name: 'Steady hands', goal: 'Win by drawing the tile yourself', test: (r) => r.selfDraw },
    { id: 'flower', name: 'Flower week', goal: 'Win holding your own flower', test: (r) => has(r, 'Your Flower') },
    { id: 'three', name: 'Big hands', goal: 'Win with 3 fan or more', test: (r) => (r.fan || 0) >= 3 },
    { id: 'concealed', name: 'Hidden hand', goal: 'Win without grabbing any tile', test: (r) => has(r, 'Concealed Hand') || r.concealed },
    { id: 'runs', name: 'Run week', goal: 'Win with All Runs', test: (r) => has(r, 'All Runs') },
    { id: 'wind', name: 'Wind week', goal: 'Win with your seat wind or the round wind set', test: (r) => has(r, 'Your Seat Wind') || has(r, 'Round Wind') },
    { id: 'mixed', name: 'One-suit week', goal: 'Win with Mixed One Suit or Pure One Suit', test: (r) => has(r, 'Mixed One Suit') || has(r, 'Pure One Suit') },
  ];
  function has(r, name) { return (r.items || []).some(([n]) => n === name); }
  function challengeFor(now = Date.now()) {
    const n = Math.floor(weekStart(now) / (7 * DAY));
    return CHALLENGES[((n % CHALLENGES.length) + CHALLENGES.length) % CHALLENGES.length];
  }
  function challengeDone(sv, now = Date.now()) { return !!(sv.challenges || {})[weekKey(now)]; }
  function challengeCheck(sv, r, now) {
    const c = challengeFor(now);
    if (challengeDone(sv, now) || !c.test(Object.assign({ items: [] }, r))) return null;
    sv.challenges = sv.challenges || {};
    sv.challenges[weekKey(now)] = c.id;
    const keys = Object.keys(sv.challenges).sort(); while (keys.length > 60) delete sv.challenges[keys.shift()];
    return c;
  }

  // ---------- seasonal events ----------
  // Lunar New Year: the red-and-gold table, lantern win screen and the Fortune Deal run from
  // ten days before New Year's Day to the Lantern Festival (day 15).
  const LNY = { 2027: '2027-02-06', 2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23' };
  const ANIMALS = { 2027: 'Goat', 2028: 'Monkey', 2029: 'Rooster', 2030: 'Dog', 2031: 'Pig' };
  function activeEvent(now = Date.now(), sv) {
    const force = sv && sv.forceEvent;
    for (const [y, day] of Object.entries(LNY)) {
      const d0 = Date.parse(day + 'T00:00:00Z');
      if (force === 'lny' || (now >= d0 - 10 * DAY && now < d0 + 15 * DAY)) {
        // the event runs on UTC days (like the App Store event card), but the countdown follows the
        // player's own calendar, so New Year's morning in Hong Kong doesn't still say "in 1 day"
        const [Y, Mo, Dd] = day.split('-').map(Number), today = new Date(now); today.setHours(0, 0, 0, 0);
        const daysTo = Math.round((new Date(Y, Mo - 1, Dd).getTime() - today.getTime()) / DAY);
        return { id: 'lny' + y, kind: 'lny', year: +y, name: 'Lunar New Year', animal: ANIMALS[y], day: d0, dailyBoost: 2,
          before: daysTo > 0, daysTo, ends: d0 + 15 * DAY };
      }
    }
    return null;
  }

  // Red envelopes: one per win during the event, two for a Fortune Deal win. Eight keep the New Year table.
  const ENVELOPE_GOAL = 8;
  function envelopesOf(sv, ev) { return ((sv.events || {})[ev.id] || {}).env || 0; }
  function envelopeGoalMet(sv) { return Object.entries(sv.events || {}).some(([k, e]) => /^lny/.test(k) && (e.env || 0) >= ENVELOPE_GOAL); }

  // ---------- badges (they replace the old Game Center achievements; kept on the phone) ----------
  const tw = (sv) => Object.values(sv.wins || {}).reduce((a, b) => a + b, 0);
  const nh = (sv) => Object.keys(sv.hands || {}).length;
  const dd = (sv) => Object.values(sv.daily || {}).filter((x) => x && x.done).length;
  const drillsRight = (sv) => Object.values(sv.drills || {}).reduce((a, d) => a + ((d && d.answers) || []).filter((x) => x && x.right).length, 0);
  const BADGES = [
    { id: 'first', icon: '🀄', name: 'First win', how: 'Win any round', test: (sv) => tw(sv) >= 1 },
    { id: 'ladder', icon: '🪜', name: 'All tables open', how: 'Open Hong Kong, Table 4', test: (sv) => sv.unlocked >= 5 },
    { id: 'hk1', icon: '🏮', name: 'Hong Kong winner', how: 'Win at the Hong Kong table', test: (sv) => (sv.wins || {})[5] >= 1 },
    { id: 'hk25', icon: '🎴', name: 'Table regular', how: 'Win 25 Hong Kong rounds', test: (sv) => (sv.wins || {})[5] >= 25 },
    { id: 'hk100', icon: '🏆', name: 'House favorite', how: 'Win 100 Hong Kong rounds', test: (sv) => (sv.wins || {})[5] >= 100 },
    { id: 'fan3', icon: '✨', name: 'Big hand', how: 'Win with 3 fan or more', test: (sv) => (sv.bestFan || 0) >= 3 },
    { id: 'fan6', icon: '💥', name: 'Huge hand', how: 'Win with 6 fan or more', test: (sv) => (sv.bestFan || 0) >= 6 },
    { id: 'fan10', icon: '🌟', name: 'Legendary hand', how: 'Win with 10 fan or more', test: (sv) => (sv.bestFan || 0) >= 10 },
    { id: 'hands5', icon: '📗', name: 'Collector', how: 'Collect 5 Hong Kong hands', test: (sv) => nh(sv) >= 5 },
    { id: 'hands12', icon: '📘', name: 'Hand scholar', how: 'Collect 12 Hong Kong hands', test: (sv) => nh(sv) >= 12 },
    { id: 'streak3', icon: '🔥', name: 'On a roll', how: 'Win on 3 days in a row', test: (sv) => (sv.bestStreak || 0) >= 3 },
    { id: 'streak7', icon: '☄️', name: 'Week of wins', how: 'Win on 7 days in a row', test: (sv) => (sv.bestStreak || 0) >= 7 },
    { id: 'daily7', icon: '📅', name: 'Daily dealer', how: 'Play 7 Daily Deals', test: (sv) => dd(sv) >= 7 },
    { id: 'drills15', icon: '🎯', name: 'Sharp eye', how: 'Get 15 throw drills right', test: (sv) => drillsRight(sv) >= 15 },
    { id: 'lesson5', icon: '🧑‍🏫', name: 'Good student', how: 'Finish 5 fan lessons', test: (sv) => Object.keys(sv.lessons || {}).length >= 5 },
    { id: 'shark', icon: '🦈', name: 'Shark', how: 'Reach the Shark rank', test: (sv) => (sv.rp || 0) >= RANKS[2].at },
    { id: 'master', icon: '🐉', name: 'Master', how: 'Reach the Master rank', test: (sv) => (sv.rp || 0) >= RANKS[3].at },
    { id: 'promo', icon: '⬆️', name: 'Moving up', how: 'Move up a league', test: (sv) => ((sv.league || {}).ups || 0) >= 1 },
    { id: 'jade', icon: '💠', name: 'Jade league', how: 'Reach the Jade league', test: (sv) => ((sv.league || {}).best || 0) >= 3 },
    { id: 'champ', icon: '👑', name: 'Week champion', how: 'Finish a league week in first place', test: (sv) => ((sv.league || {}).firsts || 0) >= 1 },
    { id: 'chal', icon: '🗓️', name: 'Challenger', how: 'Finish a weekly challenge', test: (sv) => Object.keys(sv.challenges || {}).length >= 1 },
    { id: 'chal5', icon: '🎖️', name: 'Challenge regular', how: 'Finish 5 weekly challenges', test: (sv) => Object.keys(sv.challenges || {}).length >= 5 },
    { id: 'lny', icon: '🧧', name: 'Lucky New Year', how: 'Win during the Lunar New Year event', test: (sv) => Object.keys(sv.events || {}).some((k) => /^lny/.test(k) && sv.events[k].wins > 0) },
    { id: 'lny8', icon: '🏮', name: 'Eight envelopes', how: 'Collect all 8 red envelopes in a New Year event', test: (sv) => envelopeGoalMet(sv) },
  ];
  // Returns badges earned since the last call (and marks them), oldest first.
  function newBadges(sv) {
    sv.badges = sv.badges || {};
    const fresh = [];
    for (const b of BADGES) if (!sv.badges[b.id] && b.test(sv)) { sv.badges[b.id] = Date.now(); fresh.push(b); }
    return fresh;
  }

  // ---------- Today's goals: three small goals a day at any open table, a bonus for all three ----------
  // A reason to come back tomorrow that works from the very first table (the Daily Deal needs Hong Kong).
  // slot 0 is gentle, slot 1 is a win, slot 2 is a stretch; `from` is the first engine step it fits.
  const GOAL_BONUS = 30;
  // one win goal a day at most: win1, top and win2 share slot 1
  const GOALS = [
    { id: 'play3', slot: 0, from: 2, need: 3, text: 'Play 3 rounds', hit: () => true },
    { id: 'safe2', slot: 0, from: 3, need: 2, text: 'Finish 2 rounds without throwing a winning tile', hit: (r) => !r.dealtIn },
    { id: 'win1', slot: 1, from: 2, need: 1, text: 'Win a round', hit: (r) => r.won },
    { id: 'top', slot: 1, from: 3, need: 1, text: 'Win at Table {0}', hit: (r, g) => r.won && r.step === g.arg },
    { id: 'win2', slot: 1, from: 2, need: 2, text: 'Win 2 rounds', hit: (r) => r.won },
    { id: 'self', slot: 2, from: 2, need: 1, text: 'Win by drawing the tile yourself', hit: (r) => r.won && r.selfDraw },
    { id: 'grab', slot: 2, from: 3, need: 1, text: 'Win after grabbing a tile', hit: (r) => r.won && r.claimed },
    { id: 'daily', slot: 2, from: 5, need: 1, text: 'Play the Daily Deal', hit: (r) => r.daily },
    { id: 'fan2', slot: 2, from: 5, need: 1, text: 'Win a Hong Kong round with 2 fan or more', hit: (r) => r.won && r.hk && (r.fan || 0) >= 2 },
  ];
  const GOAL_BY = Object.fromEntries(GOALS.map((g) => [g.id, g]));
  // goal days follow the player's own clock (unlike the Daily Deal, which is the same day for everyone)
  const localDay = (now) => { const d = new Date(now); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function goalsToday(sv, now = Date.now()) {
    const day = localDay(now);
    if (sv.goals && sv.goals.day === day) return sv.goals;
    const open = Math.max(2, sv.unlocked || 2);
    const list = [0, 1, 2].map((slot) => {
      const pool = GOALS.filter((g) => g.slot === slot && g.from <= open);
      const g = pool[hash(`mj-goals:${day}:${slot}`) % pool.length];
      return { id: g.id, arg: g.id === 'top' ? Math.min(open, 5) : null, n: 0 };
    });
    sv.goals = { day, list, done: false };
    return sv.goals;
  }
  const goalText = (g) => GOAL_BY[g.id].text.replace('{0}', g.arg != null ? String(g.arg - 1) : '');
  const goalNeed = (g) => GOAL_BY[g.id].need;
  // r: { won, draw, dealtIn, selfDraw, fan, hk, daily, step, claimed }. Returns what this round finished.
  function goalsRecord(sv, r, now = Date.now()) {
    const G = goalsToday(sv, now), done = [];
    for (const g of G.list) {
      const def = GOAL_BY[g.id];
      if (g.n >= def.need || !def.hit(r, g)) continue;
      g.n++;
      if (g.n >= def.need) done.push(goalText(g));
    }
    let bonus = 0;
    if (!G.done && G.list.every((g) => g.n >= goalNeed(g))) {
      G.done = true; bonus = GOAL_BONUS;
      backfill(sv); sv.rp += bonus;
      const y = localDay(now - DAY), st = sv.goalStreak || {};
      sv.goalStreak = { last: G.day, n: st.last === y ? (st.n || 0) + 1 : st.last === G.day ? st.n || 1 : 1 };
    }
    return { done, allDone: G.done, bonus, left: G.list.filter((g) => g.n < goalNeed(g)).length, streak: goalStreak(sv, now) };
  }
  // days in a row with all three goals done, counting today or (if not done yet) yesterday
  function goalStreak(sv, now = Date.now()) {
    const st = sv.goalStreak; if (!st) return 0;
    return st.last === localDay(now) || st.last === localDay(now - DAY) ? st.n || 0 : 0;
  }

  // ---------- Daily Deal reminder (opt-in, local notifications only) ----------
  // sv.remind = { on, hour }: hour is a slow average of when the player plays, kept between 10:00 and 20:00.
  const REMIND_DAYS = 7, REMIND_EARLY = 10, REMIND_LATE = 20;
  function notePlayHour(sv, now) {
    const r = sv.remind = sv.remind || {};
    const d = new Date(now), h = d.getHours() + d.getMinutes() / 60;
    r.hour = Number.isFinite(r.hour) ? r.hour * 0.7 + h * 0.3 : h;
  }
  const remindHour = (sv) => { const h = sv.remind && sv.remind.hour; return Math.min(REMIND_LATE, Math.max(REMIND_EARLY, Number.isFinite(h) ? Math.round(h) : 19)); };
  // [{ id, at, title, body }] for the next week, one a day at the player's hour, skipping a deal already played.
  // d = { key(date), no(date), streak } from the game's Daily (deal days run on UTC).
  function reminderPlan(sv, now, d) {
    if (!sv.remind || !sv.remind.on) return [];
    const hour = remindHour(sv), out = [];
    for (let k = 0; k < REMIND_DAYS; k++) {
      const when = new Date(now); when.setHours(0, 0, 0, 0); when.setDate(when.getDate() + k); when.setHours(hour);
      if (when.getTime() <= now) continue;
      if ((sv.daily || {})[d.key(when)]) continue;
      const no = d.no(when);
      const keep = k <= 1 && d.streak >= 2;
      out.push({ id: 'daily' + k, at: when.getTime(), title: `Daily Deal #${no} is ready`,
        body: keep ? `Keep your ${d.streak}-day streak going.` : 'Same tiles for everyone today. How will you do?' });
    }
    return out;
  }

  const api = { DAY, hash, rng, weekStart, weekKey, roundPoints, RANKS, rankOf, backfill, recordRound, statsView, TIERS, league, settle, standings, leagueView, regulars, regularAt,
    CHALLENGES, challengeFor, challengeDone, LNY, activeEvent, ENVELOPE_GOAL, envelopes: envelopesOf, envelopeGoalMet, BADGES, newBadges, notePlayHour, remindHour, reminderPlan, GOALS, GOAL_BONUS, goalsToday, goalsRecord, goalText, goalNeed, goalStreak };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MJMeta = api;
})(typeof window !== 'undefined' ? window : globalThis);
