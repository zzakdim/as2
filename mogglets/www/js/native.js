// iOS app helpers (Capacitor). In a browser every call quietly does nothing.
// - Haptics through Core Haptics.
// - Every mg-* save key is also copied to native storage (Preferences), because iOS can clear a web view's
//   localStorage when the phone runs low on space. If localStorage comes up empty, the copy is restored.
(function (root) {
  'use strict';
  const cap = root.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const plugins = (native && cap.Plugins) || {};
  const Prefs = plugins.Preferences || null;
  const BACKUP = 'mg-backup';
  let hapticsOn = true;

  const keys = () => { try { return Object.keys(root.localStorage).filter((k) => k.startsWith('mg-')); } catch (e) { return []; } };

  // Restore first: when there's nothing local but a native copy exists, write it back and reload once.
  let restoring = false;
  if (Prefs && !keys().length) {
    restoring = true;
    Prefs.get({ key: BACKUP }).then(({ value }) => {
      restoring = false;
      if (!value) return;
      const data = JSON.parse(value);
      Object.keys(data).forEach((k) => { if (k.startsWith('mg-')) root.localStorage.setItem(k, data[k]); });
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

  root.MG = root.MG || {};
  root.MG.Native = { native, backup, impact, notify, pattern, share, setHaptics: (on) => { hapticsOn = on; } };
})(typeof window !== 'undefined' ? window : globalThis);
