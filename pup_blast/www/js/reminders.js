// Local reminder notifications (no server). Each time the app goes to the background, every pending
// reminder is replaced with a fresh plan worked out from the save, so they always count from the last
// time the player was here and stop for good 30 days after that.
//   - tomorrow: today's Daily Treats are waiting (mentions the streak once it's 2+ days)
//   - Monday: the free weekly dig
//   - day 3, 7, 14 and 30 away: the buddy misses you (day 7 and later: a free dig is waiting, see
//     State.comebackGift)
// All at the hour the player usually plays, kept between 10:00 and 20:00, and never two on one day.
// The native side is RemindersPlugin.swift; the soft ask before iOS's own permission prompt is in main.js.
(function (root) {
  'use strict';

  const DAY = 86400000;
  const WINBACK_DAYS = [3, 7, 14, 30];
  const EARLIEST = 10;
  const LATEST = 20;

  // The hour to send at: the player's usual hour, nudged into daytime.
  function sendHour(hour) {
    const h = Number.isFinite(hour) ? Math.round(hour) : 19;
    return Math.min(LATEST, Math.max(EARLIEST, h));
  }
  // `days` calendar days after `now`, at hour:00 local time.
  function at(now, days, hour) {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + days);
    d.setHours(hour);
    return d.getTime();
  }

  // The plan, as [{ id, at, title, body }], soonest first. `t` translates; `buddy` is the buddy's name.
  function plan(state, now, opts) {
    const o = opts || {};
    const t = o.t || ((s) => s);
    const buddy = o.buddy || 'Mochi';
    const fill = (s, ...args) => args.reduce((out, a, k) => out.replace(`{${k}}`, a), t(s));
    const hour = sendHour(state.notify && state.notify.hour);
    const out = [];
    const days = new Set();
    const add = (id, dayOffset, title, body) => {
      if (days.has(dayOffset)) return;
      days.add(dayOffset);
      out.push({ id, at: at(now, dayOffset, hour), title, body });
    };
    // Monday's free dig goes first, so it wins a day it shares with another reminder.
    const daysToMonday = (8 - new Date(now).getDay()) % 7 || 7;
    if (daysToMonday <= 6) add('weekly', daysToMonday, t('Free weekly dig!'), fill('{0} found a fresh spot to dig. Your free weekly dig is ready.', buddy));
    const streak = (state.daily && state.daily.streak) || 0;
    if (streak >= 2) add('daily', 1, t('Daily treats are ready'), fill('Keep your {0}-day streak going: today\'s treats are waiting.', String(streak + 1)));
    else add('daily', 1, t('Daily treats are ready'), fill('{0} saved you some bones. Come and grab them!', buddy));
    for (const d of WINBACK_DAYS) {
      if (d === 3) add('back3', d, fill('{0} misses you', buddy), t('A quick puzzle? Your pack is waiting.'));
      else add(`back${d}`, d, fill('{0} dug up a gift', buddy), t('A free dig is waiting for you. Welcome back!'));
    }
    return out.filter((r) => r.at > now).sort((a, b) => a.at - b.at);
  }

  // Remembers the hour the player usually plays (a slow average, so one late night doesn't move it).
  function notePlay(state, now) {
    state.notify = state.notify || {};
    const h = new Date(now).getHours() + new Date(now).getMinutes() / 60;
    const prev = state.notify.hour;
    state.notify.hour = Number.isFinite(prev) ? prev * 0.7 + h * 0.3 : h;
  }

  // Glue to the native plugin. Everything is a no-op in the browser or when reminders are off.
  function create(opts) {
    const o = opts || {};
    const plugin = o.plugin || null;
    async function status() {
      if (!plugin) return 'unavailable';
      try { return (await plugin.permission()).status; } catch (e) { return 'unavailable'; }
    }
    async function request() {
      if (!plugin) return false;
      try { return !!(await plugin.request()).granted; } catch (e) { return false; }
    }
    async function sync(state, now, planOpts) {
      if (!plugin) return;
      try {
        if (!state.notify || !state.notify.on) { await plugin.cancelAll(); return; }
        await plugin.schedule({ items: plan(state, now, planOpts) });
      } catch (e) { /* notifications are a nice-to-have */ }
    }
    return { status, request, sync, available: !!plugin };
  }

  const Reminders = { plan, notePlay, create, sendHour, WINBACK_DAYS };
  root.PB = root.PB || {};
  root.PB.Reminders = Reminders;
  if (typeof module !== 'undefined' && module.exports) module.exports = Reminders;
})(typeof globalThis !== 'undefined' ? globalThis : this);
