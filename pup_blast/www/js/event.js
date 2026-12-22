// Limited-time events. One runs at a time: during it, every line you clear also earns a snowflake
// (or whatever the event's token is), and snowflakes fill a reward track that ends in a limited pup.
// Nothing here is bought: the pup and every reward are earned by playing. Dates are local calendar
// days, like the daily treats, so the event starts at midnight wherever the player is.
(function (root) {
  'use strict';

  const Pups = root.PB && root.PB.Pups ? root.PB.Pups : require('./pups.js');

  // start and end are [year, month, day], both days included. teaseDays: the home card shows
  // "starts in N days" this long before. claimDays: after the end, rewards already earned can
  // still be claimed this long (nothing new is earned).
  const EVENTS = [{
    id: 'winter2026',
    name: 'Winter Pups',
    start: [2026, 12, 30],
    end: [2027, 1, 18],
    teaseDays: 7,
    claimDays: 7,
    pup: 'flurry',
    perLine: 1, // snowflakes per line cleared
    // The track. The greedy test bot clears about 21 lines a run (node tools/eventsim.mjs), so Flurry
    // comes after about 12 runs, a few days of play, and the full track takes about 70 runs, a few a day
    // for the whole event. The copies after her are for players who keep going (each level is one more
    // Avalanche per run). People clear more lines than the bot, so real players get there sooner.
    track: [
      { at: 40, bones: 100 },
      { at: 120, dig: 1 },
      { at: 250, pup: true },
      { at: 400, bones: 250 },
      { at: 600, pup: true },
      { at: 850, epic: 1 },
      { at: 1150, pup: true },
      { at: 1500, pup: true, bones: 300 },
    ],
  }];

  const DAY = 86400000;
  const startOf = (ymd) => new Date(ymd[0], ymd[1] - 1, ymd[2]).getTime();
  const endOf = (ymd) => new Date(ymd[0], ymd[1] - 1, ymd[2] + 1).getTime(); // midnight after the last day

  // Where an event stands at `now`: 'off' | 'soon' | 'live' | 'claim' (ended, rewards still claimable).
  // `force` (dev builds only) is 'soon', 'live' or 'claim' to preview a phase on any date.
  function phase(ev, now, force) {
    if (force === 'soon' || force === 'live' || force === 'claim') return force;
    const s = startOf(ev.start), e = endOf(ev.end);
    if (now >= s && now < e) return 'live';
    if (now < s && now >= s - ev.teaseDays * DAY) return 'soon';
    if (now >= e && now < e + ev.claimDays * DAY) return 'claim';
    return 'off';
  }

  // The event the home screen should show, with its phase, or null.
  function current(now, force) {
    for (const ev of EVENTS) {
      const p = phase(ev, now, force);
      if (p !== 'off') return { ev, phase: p };
    }
    return null;
  }

  // The next event that hasn't started yet, shown as 'soon' (for a pupblast://event link before the
  // teaser days), or null.
  function upcoming(now) {
    const next = EVENTS.filter((ev) => startOf(ev.start) > now).sort((a, b) => startOf(a.start) - startOf(b.start))[0];
    return next ? { ev: next, phase: 'soon' } : null;
  }

  // Whole days (calendar) until the event starts or ends, for "3 days left". The last day counts as 1.
  function daysLeft(ev, now) {
    const s = startOf(ev.start);
    const target = now < s ? s : endOf(ev.end);
    const d = new Date(now);
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    return Math.max(0, Math.round((target - today) / DAY));
  }

  // The save's record for an event: { pts, claimed: [indexes of claimed track steps] }.
  function record(state, ev) {
    if (!state.events || typeof state.events !== 'object') state.events = {};
    let r = state.events[ev.id];
    if (!r || typeof r !== 'object') r = state.events[ev.id] = { pts: 0, claimed: [] };
    r.pts = Math.max(0, Math.floor(Number(r.pts) || 0));
    if (!Array.isArray(r.claimed)) r.claimed = [];
    r.claimed = r.claimed.filter((k) => Number.isInteger(k) && k >= 0 && k < ev.track.length);
    return r;
  }

  // Snowflakes for a finished run: lines cleared x perLine, only while the event is live.
  function earn(state, ev, lines, now, force) {
    if (phase(ev, now, force) !== 'live') return 0;
    const n = Math.max(0, Math.floor(lines || 0)) * ev.perLine;
    if (n) record(state, ev).pts += n;
    return n;
  }

  // Track steps reached but not yet claimed.
  function claimable(state, ev) {
    const r = record(state, ev);
    return ev.track.map((s, k) => k).filter((k) => r.pts >= ev.track[k].at && !r.claimed.includes(k));
  }

  // The next step still ahead, or null once the track is done.
  function nextStep(state, ev) {
    const r = record(state, ev);
    return ev.track.find((s) => r.pts < s.at) || null;
  }

  // Pays out one reached step. `grant(pup)` adds a pup copy (Gacha.grant) and returns its result.
  // Returns { step, pupResult } or null if the step isn't claimable. Claiming works while the event
  // is live and during its claim window, never after.
  function claim(state, ev, k, grant, now, force) {
    const p = phase(ev, now, force);
    if (p !== 'live' && p !== 'claim') return null;
    if (!claimable(state, ev).includes(k)) return null;
    const step = ev.track[k];
    record(state, ev).claimed.push(k);
    if (step.bones) state.bones += step.bones;
    if (step.dig) state.tokens.dig += step.dig;
    if (step.epic) state.tokens.epic += step.epic;
    const pupResult = step.pup ? grant(Pups.BY_ID[ev.pup]) : null;
    return { step, pupResult };
  }

  // A limited pup is shown in the Kennel only once owned, or while its event is on.
  function pupVisible(pup, state, now, force) {
    if (!pup.limited) return true;
    if (state.pups[pup.id]) return true;
    const ev = EVENTS.find((e) => e.id === pup.limited);
    return !!ev && phase(ev, now, force) !== 'off';
  }

  const Event = { EVENTS, phase, current, upcoming, daysLeft, record, earn, claimable, nextStep, claim, pupVisible };

  root.PB = root.PB || {};
  root.PB.Event = Event;
  if (typeof module !== 'undefined' && module.exports) module.exports = Event;
})(typeof globalThis !== 'undefined' ? globalThis : this);
