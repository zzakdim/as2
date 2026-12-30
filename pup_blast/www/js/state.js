// Saved player state: bones, collection, daily freebies and settings.
// Stored in localStorage. In the iOS app main.js also mirrors every save to @capacitor/preferences
// and restores from it if WKWebView ever evicts localStorage.
(function (root) {
  'use strict';

  const Pups = root.PB && root.PB.Pups ? root.PB.Pups : require('./pups.js');

  const Gacha = root.PB && root.PB.Gacha ? root.PB.Gacha : require('./gacha.js');

  const KEY = 'pupblast.v1';
  const DAILY_FREE_PULLS = Gacha.ECONOMY.DAILY_AD_PULLS; // rewarded-ad pulls per day
  const WEEKLY_FREE_PULLS = Gacha.ECONOMY.WEEKLY_FREE_PULLS;
  const DAILY_LOGIN_BONES = 50;
  // The 7-day login calendar: bones that grow each day you show up, and a free dig on day 7. Missing
  // a day doesn't knock you back to day 1; the calendar just carries on where you left it.
  const DAILY_REWARDS = [{ bones: 50 }, { bones: 60 }, { bones: 70 }, { bones: 80 }, { bones: 90 }, { bones: 100 }, { bones: 100, dig: 1 }];
  // A new player's second day has a free dig too: the first reason to come back is a pup, not just bones.
  const SECOND_DAY = { bones: 60, dig: 1 };
  // The 7 rewards of the calendar week a player is in, after `days` calendar days collected.
  function weekRewards(days) { return days < DAILY_REWARDS.length ? DAILY_REWARDS.map((r, k) => (k === 1 ? SECOND_DAY : r)) : DAILY_REWARDS; }
  // What the next new day will pay.
  function nextReward(state) { const n = state.daily.days; return weekRewards(n)[n % DAILY_REWARDS.length]; }
  const STARTING_BONES = 100; // exactly one pull, so the gacha shows up after the first game

  function dayKey(now) {
    const d = new Date(now);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  // Weeks start Monday 00:00 local time.
  function weekStart(now) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getTime();
  }
  function weekKey(now) { return dayKey(weekStart(now)); }
  // Day number of a dayKey ("2026-10-25" or the unpadded "2026-10-5"), for comparing dates in order.
  function dayNum(key) {
    const m = /^(\d+)-(\d+)-(\d+)$/.exec(key || '');
    return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : -Infinity;
  }
  function msToNextWeek(now) {
    const next = new Date(weekStart(now));
    next.setDate(next.getDate() + 7);
    return next.getTime() - now;
  }

  function freshState() {
    return {
      version: 1,
      bones: STARTING_BONES,
      best: 0,
      buddy: Pups.STARTER_ID,
      pups: { [Pups.STARTER_ID]: { level: 1, dupes: 0 } },
      pity: { sinceEpic: 0, sinceLegendary: 0 },
      daily: { date: '', freePullsLeft: DAILY_FREE_PULLS, loginClaimed: false, streak: 0, seen: 0, days: 0, unclaimed: null }, // seen: latest clock time seen; days: calendar days collected
      weekly: { week: '', pullsLeft: 0 },
      ads: { gamesSinceInterstitial: 0, lastInterstitialAt: 0, rewardedToday: 0 },
      settings: { sound: true, music: true, haptics: true, noAds: false, dev: false, devSkipAds: false, devInfinite: false },
      stats: { games: 0, pulls: 0, lines: 0 },
      tutorial: { step: 0, done: false },
      levels: {}, // level id -> { stars, best }
      attempts: {}, // level id -> runs started (analytics: how many tries a first clear took)
      gifts: {}, // level id -> true once its crated pup is freed
      sweeps: {}, // world id -> true once every level has 3 stars
      tokens: { dig: 0, epic: 0 }, // digs earned on the map; epic = guaranteed Epic or better
      endless: { milestones: [] }, // Endless score milestones already paid
      boards: {}, // browser stand-in for Game Center: best score per leaderboard
      review: { last: 0, count: 0 }, // Apple rating prompt: when last asked, how many times
      shop: { starter: false, paid: [] }, // starter pack bought; paid: recent App Store transaction ids already granted
      tips: {}, // one-time tips already shown, by name
      notify: { on: false, asked: 0, hour: null }, // reminders (reminders.js): on, when the soft ask was shown, usual play hour
      events: {}, // event id -> { pts, claimed: [track step indexes] } (event.js)
    };
  }

  // Fills in anything an older save lacks, so new fields never crash old players.
  function normalize(raw) {
    const base = freshState();
    if (!raw || typeof raw !== 'object') return base;
    const out = Object.assign(base, raw);
    const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    for (const k of ['pity', 'daily', 'weekly', 'ads', 'settings', 'stats', 'tutorial', 'levels', 'gifts', 'sweeps', 'tokens', 'endless', 'boards', 'shop', 'review', 'tips', 'notify', 'attempts']) out[k] = Object.assign(freshState()[k], obj(raw[k]));
    out.events = obj(raw.events);
    out.bones = Math.max(0, num(out.bones, STARTING_BONES));
    out.best = Math.max(0, num(out.best, 0));
    if (!Array.isArray(out.endless.milestones)) out.endless.milestones = [];
    out.shop.starter = out.shop.starter === true;
    out.shop.paid = Array.isArray(out.shop.paid) ? out.shop.paid.filter((x) => typeof x === 'string').slice(-50) : [];
    for (const k of ['dig', 'epic']) out.tokens[k] = Math.max(0, num(out.tokens[k], 0));
    out.daily.days = Math.max(0, Math.floor(num(out.daily.days, 0)));
    if (!out.daily.unclaimed || typeof out.daily.unclaimed !== 'object') out.daily.unclaimed = null;
    for (const k of ['sinceEpic', 'sinceLegendary']) out.pity[k] = Math.max(0, num(out.pity[k], 0));
    // Level records: { stars 0-3, best }. Anything else is dropped rather than crashing the map.
    for (const id of Object.keys(out.levels)) {
      const r = out.levels[id];
      if (!r || typeof r !== 'object') { delete out.levels[id]; continue; }
      out.levels[id] = { stars: Math.max(0, Math.min(3, Math.floor(num(r.stars, 0)))), best: Math.max(0, num(r.best, 0)) };
    }
    // Saves from before the tutorial existed belong to players who already know the game.
    if (!raw.tutorial && raw.stats && raw.stats.games > 0) out.tutorial = { step: 0, done: true };
    // Pup records are rebuilt field by field, so one bad record can't take the rest of the save with it.
    out.pups = {};
    for (const [id, r] of Object.entries(obj(raw.pups))) {
      if (!Pups.BY_ID[id] || !r || typeof r !== 'object') continue;
      const rec = { level: Math.max(1, Math.min(Math.floor(num(r.level, 1)), Pups.MAX_LEVEL)), dupes: Math.max(0, Math.floor(num(r.dupes, 0))) };
      if (num(r.bond, 0) > 0) rec.bond = r.bond;
      const name = typeof r.name === 'string' ? Pups.cleanName(r.name) : '';
      if (name) rec.name = name;
      if (r.wear === 'none' || Pups.COSMETICS.some((c) => c.id === r.wear)) rec.wear = r.wear;
      out.pups[id] = rec;
    }
    if (!out.pups[Pups.STARTER_ID]) out.pups[Pups.STARTER_ID] = { level: 1, dupes: 0 };
    if (!Pups.BY_ID[out.buddy] || !out.pups[out.buddy]) out.buddy = Pups.STARTER_ID;
    return out;
  }

  // Setting the device clock back is the classic free-reward cheat: while the clock reads more than an
  // hour earlier than the latest time this save has seen, days and weeks don't roll over.
  const CLOCK_SLACK = 3600000;
  function clockWentBack(state, now) {
    const seen = state.daily.seen || 0;
    if (now < seen - CLOCK_SLACK) return true;
    state.daily.seen = Math.max(seen, now);
    return false;
  }

  // Starts a new week's free pull if the week changed. Returns true when a new pull was granted.
  function rollWeekly(state, now) {
    if (clockWentBack(state, now)) return false;
    const key = weekKey(now);
    // Only ever forward: flipping the clock (or time zone) back and forth across a boundary pays nothing.
    if (dayNum(key) <= dayNum(state.weekly.week)) return false;
    state.weekly.week = key;
    state.weekly.pullsLeft = WEEKLY_FREE_PULLS;
    return true;
  }

  // Rolls the daily counters over. Returns the login bonus granted today (0 if already claimed).
  function rollDaily(state, now) {
    if (clockWentBack(state, now)) return 0;
    const today = dayKey(now);
    if (dayNum(today) <= dayNum(state.daily.date)) return 0; // only ever forward (see rollWeekly)
    const y = new Date(now);
    y.setDate(y.getDate() - 1); // calendar yesterday (now - 24h misses it on a 23-hour DST day)
    const yesterday = dayKey(y.getTime());
    state.daily.streak = state.daily.date === yesterday ? state.daily.streak + 1 : 1;
    state.daily.date = today;
    state.daily.freePullsLeft = DAILY_FREE_PULLS;
    state.ads.rewardedToday = 0;
    // Yesterday's reward never goes to waste: if it wasn't claimed, it's paid out now.
    claimDaily(state);
    const day = (state.daily.days % DAILY_REWARDS.length) + 1;
    state.daily.unclaimed = Object.assign({ day }, nextReward(state));
    state.daily.days++;
    return state.daily.unclaimed.bones;
  }

  // Back after a week or more away (calendar days since the save last saw the clock): a free dig.
  // Call before rollDaily/rollWeekly, which move `seen` to now. Returns true when the gift was given.
  const COMEBACK_DAYS = 7;
  function comebackGift(state, now) {
    const seen = state.daily.seen || 0;
    if (!seen || now < seen) return false;
    if (dayNum(dayKey(now)) - dayNum(dayKey(seen)) < COMEBACK_DAYS) return false;
    state.tokens.dig += 1;
    return true;
  }

  // Pays out today's calendar reward (waiting since rollDaily). Returns it, or null if there was none.
  function claimDaily(state) {
    const r = state.daily.unclaimed;
    if (!r || typeof r !== 'object') { state.daily.unclaimed = null; return null; }
    state.daily.unclaimed = null;
    state.bones += Math.max(0, Number(r.bones) || 0);
    if (r.dig) state.tokens.dig += r.dig;
    return r;
  }

  // An unreadable save is copied to KEY + '.bak' before the game starts over, so it can be recovered.
  function load(storage) {
    let text = null;
    try { text = storage && storage.getItem(KEY); } catch (e) { return freshState(); }
    let raw = null;
    try { raw = text ? JSON.parse(text) : null; } catch (e) {
      try { storage.setItem(KEY + '.bak', text); } catch (e2) { /* storage full */ }
      const fresh = freshState();
      fresh.corrupt = true; // tells the app to restore from its native backup instead of overwriting it
      return fresh;
    }
    return normalize(raw);
  }

  function save(storage, state) {
    try { storage && storage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* storage unavailable */ }
  }

  // Pays out a bought bone pack once per App Store transaction (StoreKit can deliver the same one twice:
  // at purchase and again as an unfinished transaction). Returns false for a repeat.
  function grantPack(state, pack, txId) {
    if (txId && state.shop.paid.includes(txId)) return false;
    if (txId) state.shop.paid = [...state.shop.paid, txId].slice(-50);
    state.bones += pack.bones;
    if (pack.epic) state.tokens.epic += pack.epic;
    if (pack.once) state.shop.starter = true;
    return true;
  }

  // Whether to ask iOS for the rating prompt after a happy moment: only players who know the game
  // (tutorial done, 5+ games), at most 3 asks, 45+ days apart. iOS adds its own 3-a-year cap.
  const RATING = { MIN_GAMES: 5, MAX_ASKS: 3, GAP_DAYS: 45 };
  function shouldAskRating(state, now) {
    const r = state.review;
    return state.tutorial.done && state.stats.games >= RATING.MIN_GAMES && r.count < RATING.MAX_ASKS
      && now - r.last >= RATING.GAP_DAYS * 86400000;
  }

  const State = { KEY, comebackGift, COMEBACK_DAYS, grantPack, claimDaily, DAILY_REWARDS, weekRewards, nextReward, RATING, shouldAskRating, DAILY_FREE_PULLS, WEEKLY_FREE_PULLS, DAILY_LOGIN_BONES, STARTING_BONES, dayKey, weekKey, msToNextWeek, freshState, normalize, rollDaily, rollWeekly, load, save };

  root.PB = root.PB || {};
  root.PB.State = State;
  if (typeof module !== 'undefined' && module.exports) module.exports = State;
})(typeof globalThis !== 'undefined' ? globalThis : this);
