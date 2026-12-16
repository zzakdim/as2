// iOS app helpers (Capacitor). In a browser every call quietly does nothing.
// - Haptics through Core Haptics.
// - Every gg-* save key is also copied to native storage (Preferences), because iOS can clear a web view's
//   localStorage when the phone runs low on space. If localStorage comes up empty, the copy is restored.
(function (root) {
  'use strict';
  const cap = root.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const plugins = (native && cap.Plugins) || {};
  const Prefs = plugins.Preferences || null;
  const BACKUP = 'gg-backup';
  let hapticsOn = true;

  const keys = () => { try { return Object.keys(root.localStorage).filter((k) => k.startsWith('gg-')); } catch (e) { return []; } };

  // Restore first: when there's nothing local but a native copy exists, write it back and reload once.
  let restoring = false;
  if (Prefs && !keys().length) {
    restoring = true;
    Prefs.get({ key: BACKUP }).then(({ value }) => {
      restoring = false;
      if (!value) return;
      const data = JSON.parse(value);
      Object.keys(data).forEach((k) => { if (k.startsWith('gg-')) root.localStorage.setItem(k, data[k]); });
      root.location.reload();
    }).catch(() => { restoring = false; });
  }

  let backupT = 0;
  function backup() {
    if (!Prefs || restoring) return;
    clearTimeout(backupT);
    backupT = setTimeout(() => {
      const data = {};
      keys().forEach((k) => { data[k] = root.localStorage.getItem(k); });
      Prefs.set({ key: BACKUP, value: JSON.stringify(data) }).catch(() => {});
    }, 400);
  }

  const H = () => (hapticsOn && plugins.Haptics) || null;
  function impact(style) { const h = H(); if (h) h.impact({ style: style || 'LIGHT' }).catch(() => {}); }
  function notify(type) { const h = H(); if (h) h.notification({ type }).catch(() => {}); }
  function pattern(steps) { steps.forEach(([ms, style]) => setTimeout(() => impact(style), ms)); }

  function share(text) {
    if (plugins.Share) return plugins.Share.share({ text }).then(() => true, () => false);
    return null;
  }

  // Apple's own "Enjoying Good Genes?" rating sheet (@capacitor-community/in-app-review). iOS decides whether it
  // really appears (at most 3 times a year, never in TestFlight). No reward is ever tied to rating.
  function requestReview() {
    if (plugins.InAppReview) plugins.InAppReview.requestReview().catch(() => {});
  }

  // When to ask: only after a happy season (Best in Show won, or 2+ stars, and not ended early), once the
  // player has finished 3+ seasons; at most 3 asks ever, 60+ days apart. iOS adds its own 3-a-year cap.
  const RATING = { MIN_SEASONS: 3, MAX_ASKS: 3, GAP_DAYS: 60 };
  function ratingDue(asks, seasons, happy, now) {
    const a = asks && typeof asks === 'object' ? asks : {};
    const count = Number(a.count) || 0, last = Number(a.last) || 0;
    return !!happy && seasons >= RATING.MIN_SEASONS && count < RATING.MAX_ASKS && now - last >= RATING.GAP_DAYS * 86400000;
  }

  root.GG = root.GG || {};
  root.GG.Native = { native, backup, impact, notify, pattern, share, requestReview, RATING, ratingDue, setHaptics: (on) => { hapticsOn = on; } };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.GG.Native;
})(typeof window !== 'undefined' ? window : globalThis);
