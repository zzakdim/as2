// Anonymous gameplay statistics through TelemetryDeck (telemetrydeck.com).
// No names, emails or advertising IDs: each install gets a random ID that is hashed before it is sent,
// so a signal can't be traced back to a person. Signals are batched and sent every few seconds.
// Browser previews and developer mode send as "test mode", which TelemetryDeck keeps apart from real data.
(function (root) {
  'use strict';

  // TelemetryDeck app ID for Mole Patch (telemetrydeck.com > the app > Settings). Empty: nothing is sent.
  const APP_ID = 'DAA4C449-0A81-466C-8DC5-80177CA16AB7';
  const ENDPOINT = 'https://nom.telemetrydeck.com/v2/';
  const UID_KEY = 'molepatch.uid';
  const QUEUE_KEY = 'molepatch.signals';
  const FLUSH_MS = 10000;
  const MAX_QUEUE = 300;
  const RESUME_MS = 30 * 60000;

  const store = (() => { try { return root.localStorage; } catch (e) { return null; } })();
  const get = (k) => { try { return store && store.getItem(k); } catch (e) { return null; } };
  const set = (k, v) => { try { if (store) store.setItem(k, v); } catch (e) { /* storage full or blocked */ } };
  const rand = () => (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

  async function sha256(text) {
    const subtle = root.crypto && root.crypto.subtle;
    if (!subtle) return text; // no WebCrypto (very old browser): the ID is random anyway
    const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }

  // One install: a random ID plus the day it started (for "how fast do players progress"), and a
  // running count of sessions and days played, which TelemetryDeck's retention charts read.
  function install() {
    let rec = null;
    try { rec = JSON.parse(get(UID_KEY) || 'null'); } catch (e) { rec = null; }
    const isNew = !rec || !rec.id;
    if (isNew) rec = { id: rand(), since: Date.now() };
    rec.sessions = rec.sessions || 0;
    rec.days = rec.days || 0;
    set(UID_KEY, JSON.stringify(rec));
    return { rec, isNew };
  }
  function countSession(rec) {
    const day = new Date().toDateString();
    rec.sessions++;
    if (rec.lastDay !== day) { rec.days++; rec.lastDay = day; }
    set(UID_KEY, JSON.stringify(rec));
  }

  // The standard fields TelemetryDeck's own SDKs attach, so its built-in dashboards (versions, OS,
  // devices, languages, new users, retention) fill in. Names from docs.telemetrydeck.com/ingest/default-parameters/
  function deviceInfo(version, build) {
    const nav = root.navigator || {}, scr = root.screen || {};
    const ua = nav.userAgent || '';
    const ios = ua.match(/(iPhone|iPad|iPod).*? OS (\d+)_(\d+)(?:_(\d+))?/);
    const mac = !ios && /Macintosh/.test(ua) && nav.maxTouchPoints > 1; // iPadOS asks for desktop sites
    const os = ios || mac ? (ios && ios[1] !== 'iPad' ? 'iOS' : 'iPadOS') : /Android/.test(ua) ? 'Android' : 'Web';
    const out = {
      'TelemetryDeck.AppInfo.version': version,
      'TelemetryDeck.Device.platform': os,
      'TelemetryDeck.Device.operatingSystem': os,
      'TelemetryDeck.Device.modelName': ios ? ios[1] : mac ? 'iPad' : undefined,
      'TelemetryDeck.Device.screenResolutionWidth': scr.width,
      'TelemetryDeck.Device.screenResolutionHeight': scr.height,
      'TelemetryDeck.Device.screenScaleFactor': root.devicePixelRatio,
      'TelemetryDeck.SDK.name': 'MolePatch',
    };
    if (build) {
      out['TelemetryDeck.AppInfo.buildNumber'] = build;
      out['TelemetryDeck.AppInfo.versionAndBuildNumber'] = `${version} (build ${build})`;
    }
    if (ios) {
      out['TelemetryDeck.Device.systemMajorVersion'] = ios[2];
      out['TelemetryDeck.Device.systemMajorMinorVersion'] = `${ios[2]}.${ios[3]}`;
      out['TelemetryDeck.Device.systemVersion'] = [ios[2], ios[3], ios[4]].filter(Boolean).join('.');
    }
    try { out['TelemetryDeck.Device.timeZone'] = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) { /* old engine */ }
    const locale = (nav.languages && nav.languages[0]) || nav.language || '';
    if (locale) {
      out['TelemetryDeck.RunContext.locale'] = locale;
      out['TelemetryDeck.UserPreference.language'] = locale.split('-')[0];
      const region = locale.split('-')[1];
      if (region) out['TelemetryDeck.UserPreference.region'] = region.toUpperCase();
    }
    return out;
  }
  // Things that can change while the app is open.
  function liveInfo() {
    const mq = (q) => !!(root.matchMedia && root.matchMedia(q).matches);
    return {
      'TelemetryDeck.Device.orientation': mq('(orientation: landscape)') ? 'Landscape' : 'Portrait',
      'TelemetryDeck.UserPreference.colorScheme': mq('(prefers-color-scheme: dark)') ? 'Dark' : 'Light',
      'TelemetryDeck.Accessibility.isReduceMotionEnabled': mq('(prefers-reduced-motion: reduce)'),
    };
  }

  // opts: { testMode: () => bool, context: () => ({ key: value }), leave: () => ({ key: value }), version, build }
  function create(opts) {
    const o = opts || {};
    const { rec, isNew } = install();
    // The same events also go to our own analytics Worker (home-analytics.js, as2/analytics), reusing this
    // install's ID and start day. Its own session handling, queue and test mode; TelemetryDeck-only signals stay here.
    const home = root.HomeAnalytics ? root.HomeAnalytics.create({
      app: 'molepatch', version: o.version, testMode: o.testMode, context: o.context, leave: o.leave, install: { id: rec.id, since: rec.since },
    }) : null;
    let sessionID = rand();
    countSession(rec);
    const fixed = deviceInfo(o.version, o.build);
    const userHash = sha256(rec.id + 'molepatch');
    let queue = [];
    try { queue = JSON.parse(get(QUEUE_KEY) || '[]'); } catch (e) { queue = []; }
    let timer = null;
    let sending = false;

    const persist = () => set(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE)));

    async function flush(keepalive) {
      if (!APP_ID) { queue = []; return; } // no TelemetryDeck app yet: drop, don't pile up
      if (sending || !queue.length || typeof fetch !== 'function') return;
      sending = true;
      const batch = queue.slice(0, 50);
      const clientUser = await userHash;
      const body = batch.map((s) => Object.assign({ appID: APP_ID, clientUser, telemetryClientVersion: 'MolePatch 1' }, s));
      try {
        const res = await fetch(ENDPOINT, { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(body), keepalive: !!keepalive });
        // Sent (or rejected for good): drop them. Network errors keep them for the next try.
        if (res.ok || (res.status >= 400 && res.status < 500)) { queue = queue.slice(batch.length); persist(); }
      } catch (e) { /* offline: try again later */ }
      sending = false;
      if (queue.length) schedule();
    }
    function schedule() { if (!timer) timer = setTimeout(() => { timer = null; flush(); }, FLUSH_MS); }

    // params._value (a number) goes out as floatValue, which TelemetryDeck charts can sum or average.
    function track(type, params) {
      if (home && !type.startsWith('TelemetryDeck.')) { try { home.track(type, params); } catch (e) { /* never break the game */ } }
      const payload = {};
      const add = (k, v) => { if (v !== null && v !== undefined && typeof v !== 'object') payload[k] = String(v); };
      Object.entries(fixed).forEach(([k, v]) => add(k, v));
      Object.entries(liveInfo()).forEach(([k, v]) => add(k, v));
      add('TelemetryDeck.Acquisition.firstSessionDate', new Date(rec.since).toISOString().slice(0, 10));
      add('TelemetryDeck.Retention.totalSessionsCount', rec.sessions);
      add('TelemetryDeck.Retention.distinctDaysUsed', rec.days);
      let ctx = {};
      try { ctx = o.context ? o.context() : {}; } catch (e) { /* the game is still starting up: send without it */ }
      Object.entries(ctx).forEach(([k, v]) => add(`MolePatch.${k}`, v));
      const value = params && params._value;
      Object.entries(params || {}).forEach(([k, v]) => { if (k !== '_value') add(`MolePatch.${k}`, v); });
      add('MolePatch.daysSinceInstall', Math.floor((Date.now() - rec.since) / 86400000));
      add('MolePatch.version', o.version);
      const signal = { sessionID, type, payload, receivedAt: new Date().toISOString() };
      if (typeof value === 'number' && Number.isFinite(value)) signal.floatValue = value;
      if (o.testMode && o.testMode()) signal.isTestMode = true;
      queue.push(signal);
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
      persist();
      schedule();
    }

    // TelemetryDeck counts new users from this signal, which its SDKs send on an install's first launch.
    // Sent once the game has finished starting, so the signal carries the same context as the rest.
    if (isNew) setTimeout(() => track('TelemetryDeck.Acquisition.newInstallDetected', {}), 0);

    // The iOS app can sit in the background for days without reloading, so coming back after half an
    // hour away starts a new session (as TelemetryDeck's SDK does) and calls onResume (e.g. to log app_open).
    let hiddenAt = 0;
    if (root.document) root.document.addEventListener('visibilitychange', () => {
      if (root.document.visibilityState === 'hidden') { hiddenAt = Date.now(); return; }
      if (hiddenAt && Date.now() - hiddenAt > RESUME_MS) {
        sessionID = rand();
        countSession(rec);
        if (o.onResume) o.onResume();
      }
      hiddenAt = 0;
    });

    // Send what's waiting when the app goes to the background.
    if (root.document) root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'hidden') flush(true); });
    if (queue.length) schedule();
    // Private "top X%" ranking through our own Worker (home-analytics.js); null until that is live.
    const rank = (board, score) => (home && home.rank ? home.rank(board, score).catch(() => null) : Promise.resolve(null));
    // Invite codes for the Snowy Mole reward (home-analytics.js); null until the Worker has them.
    const invite = (action, extra) => (home && home.invite ? home.invite(action, extra).catch(() => null) : Promise.resolve(null));
    return { track, flush, rank, invite, rankEnabled: !!(home && home.enabled), installedAt: rec.since, installId: rec.id };
  }

  root.MP = root.MP || {};
  root.MP.Analytics = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MP.Analytics;
})(typeof globalThis !== 'undefined' ? globalThis : this);
