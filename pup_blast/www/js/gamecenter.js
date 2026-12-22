// Leaderboards through Apple Game Center.
// Inside the iOS app this talks to the small GameCenter plugin in native/ios/GameCenterPlugin.swift.
// In the browser it keeps a local list of your own best scores and shows it in a sheet.
(function (root) {
  'use strict';

  // Must match the leaderboard IDs created in App Store Connect (Game Center).
  // weekly is a recurring leaderboard that resets every Monday.
  const BOARDS = {
    endless: { id: 'com.bonepile.pupblast.endless', name: 'Endless · all time' },
    weekly: { id: 'com.bonepile.pupblast.endless.weekly', name: 'Endless · this week' },
    stars: { id: 'com.bonepile.pupblast.stars', name: 'Total stars' },
    // Weekly Challenge (challenge.js): recurring, resets every Monday 00:00 UTC with the board.
    challenge: { id: 'com.bonepile.pupblast.challenge.weekly', name: 'Weekly Challenge' },
  };

  function nativePlugin() {
    const cap = root.Capacitor;
    return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.GameCenter;
  }

  function createNative(GC) {
    let signedIn = false;
    return {
      kind: 'gamecenter',
      async init() {
        try { signedIn = !!(await GC.signIn()).authenticated; } catch (e) { signedIn = false; }
        return signedIn;
      },
      signedIn: () => signedIn,
      async submit(board, score) {
        if (!signedIn || !(score > 0)) return false;
        try { await GC.submitScore({ leaderboardId: BOARDS[board].id, score: Math.floor(score) }); return true; } catch (e) { return false; }
      },
      async show(board) {
        if (!signedIn) signedIn = await this.init();
        if (!signedIn) return false;
        await GC.showLeaderboard(board ? { leaderboardId: BOARDS[board].id } : {});
        return true;
      },
    };
  }

  // Browser stand-in: remembers your best per board (and this week's) in the save.
  // Week key: the Monday the week started (matches Game Center's Monday reset closely enough for a stand-in).
  function weekKey() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toDateString();
  }
  // The Weekly Challenge turns over at Monday 00:00 UTC (challenge.js), not local Monday.
  function challengeKey() {
    const d = new Date();
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    return 'utc ' + d.toISOString().slice(0, 10);
  }
  function createLocal(getState, openSheet) {
    const rec = () => {
      const s = getState();
      s.boards = s.boards || {};
      return s.boards;
    };
    return {
      kind: 'local',
      async init() { return true; },
      signedIn: () => true,
      async submit(board, score) {
        const r = rec();
        if (!(score > 0)) return false;
        if (board === 'weekly' || board === 'challenge') {
          const week = board === 'challenge' ? challengeKey() : weekKey();
          if (!r[board] || r[board].week !== week) r[board] = { week, score: 0 };
          r[board].score = Math.max(r[board].score, Math.floor(score));
        } else r[board] = Math.max(r[board] || 0, Math.floor(score));
        return true;
      },
      async show() {
        const r = rec();
        const weekly = (k) => k === 'weekly' || k === 'challenge';
        const score = (k) => (weekly(k) ? (r[k] && r[k].week === (k === 'challenge' ? challengeKey() : weekKey()) ? r[k].score : 0) : r[k] || 0);
        openSheet(Object.entries(BOARDS).map(([k, b]) => ({ name: b.name, score: score(k) })));
        return true;
      },
    };
  }

  function createLeaderboards(getState, openSheet) {
    const plugin = nativePlugin();
    return plugin ? createNative(plugin) : createLocal(getState, openSheet);
  }

  const Leaderboards = { BOARDS, createLeaderboards };

  root.PB = root.PB || {};
  root.PB.Leaderboards = Leaderboards;
  if (typeof module !== 'undefined' && module.exports) module.exports = Leaderboards;
})(typeof globalThis !== 'undefined' ? globalThis : this);
