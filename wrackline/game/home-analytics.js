// In-house gameplay statistics (as2/analytics). Sends anonymous events to our own Cloudflare Worker.
// Source of truth: as2/analytics/client/home-analytics.js. Each game has a copy; `node analytics/tools/sync.js`
// refreshes them and the analytics tests fail when a copy drifts.
//
// Anonymous by design, so it is safe for young players:
// - no names, emails, advertising IDs, IP addresses or locations; each install gets a random ID that is
//   SHA-256 hashed (with the game's name) before it leaves the phone;
// - only what the game passes to track() is sent, plus version, OS, device model and the phone's language.
// Events wait in a small queue (localStorage) and go out in batches every few seconds and when the app goes
// to the background; offline events wait for the next try. Browser previews and dev mode send as test data,
// which the dashboard keeps apart. With an empty ENDPOINT nothing is kept or sent.
(function (root) {
  'use strict';

  // The Worker's ingest URL, e.g. https://game-stats.<account>.workers.dev/e (see as2/analytics/README.md).
  const ENDPOINT = 'https://game-stats.bonepile-games.workers.dev/e';
  const FLUSH_MS = 8000;
  const MAX_QUEUE = 300;
  const BATCH = 50;
  const RESUME_MS = 30 * 60000;

  const rand = () => (root.crypto && root.crypto.randomUUID ? root.crypto.randomUUID() : `${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}-${Math.random().toString(16).slice(2)}`);
  const day = (ms) => new Date(ms).toISOString().slice(0, 10);

  async function sha256(text) {
    const subtle = root.crypto && root.crypto.subtle;
    if (subtle) {
      const buf = await subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    // No WebCrypto (very old engine): the ID is random anyway, so a stretched random hex string is as anonymous.
    let h = '';
    while (h.length < 64) h += Math.random().toString(16).slice(2);
    return h.slice(0, 64);
  }

  function device() {
    const nav = root.navigator || {};
    const ua = nav.userAgent || '';
    const ios = ua.match(/(iPhone|iPad|iPod).*? OS (\d+)_(\d+)(?:_(\d+))?/);
    const ipadDesktop = !ios && /Macintosh/.test(ua) && nav.maxTouchPoints > 1; // iPadOS asks for desktop sites
    const p = ios ? (ios[1] === 'iPad' ? 'iPadOS' : 'iOS') : ipadDesktop ? 'iPadOS' : /Android/.test(ua) ? 'Android' : 'Web';
    const locale = (nav.languages && nav.languages[0]) || nav.language || '';
    const [l, r] = locale.split('-');
    return { p, os: ios ? [ios[2], ios[3], ios[4]].filter(Boolean).join('.') : undefined, m: ios ? ios[1] : undefined, l: l || undefined, r: r || undefined };
  }

  // A browser driven by a script (Playwright store screenshots, UI tests) reports navigator.webdriver: whatever the
  // game thinks it is, that is never a real player, so its events and scores go in as test data. WKWebView in the
  // real app never sets it.
  const automated = () => !!(root.navigator && root.navigator.webdriver);
  // opts: { app: 'pupblast', version, testMode: () => bool, context: () => ({...}), onResume,
  //         leave: () => ({ screen, level, ... }): where the player is, sent as 'app_leave' whenever the app goes to the
  //         background, with the seconds since the session began. The last one an install sends is where it stopped,
  //         install: { id, since } to reuse an existing install record (so old installs keep their start day),
  //         endpoint (tests), storage (tests), fetch (tests) }
  function create(opts) {
    const o = opts || {};
    const endpoint = o.endpoint !== undefined ? o.endpoint : ENDPOINT;
    const app = o.app;
    const store = o.storage !== undefined ? o.storage : (() => { try { return root.localStorage; } catch (e) { return null; } })();
    const doFetch = o.fetch || (typeof root.fetch === 'function' ? root.fetch.bind(root) : null);
    const get = (k) => { try { return store && store.getItem(k); } catch (e) { return null; } };
    const set = (k, v) => { try { if (store) store.setItem(k, v); } catch (e) { /* storage full or blocked */ } };
    const INSTALL_KEY = `${app}.home.install`;
    const QUEUE_KEY = `${app}.home.queue`;

    let rec = null;
    try { rec = JSON.parse(get(INSTALL_KEY) || 'null'); } catch (e) { rec = null; }
    if (!rec || !rec.id) {
      const given = o.install && o.install.id ? o.install : null;
      rec = { id: given ? given.id : rand(), since: given && given.since ? given.since : Date.now() };
      set(INSTALL_KEY, JSON.stringify(rec));
    }
    const user = sha256(`${rec.id}:${app}:home`);
    let sessionID = rand();
    let began = Date.now();
    let queue = [];
    try { queue = JSON.parse(get(QUEUE_KEY) || '[]'); } catch (e) { queue = []; }
    if (!Array.isArray(queue)) queue = [];
    let timer = null;
    let sending = false;
    const ctx = device();

    const persist = () => set(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE)));

    async function flush(keepalive) {
      if (!endpoint) { queue = []; return; }
      if (sending || !queue.length || !doFetch) return;
      sending = true;
      const batch = queue.slice(0, BATCH);
      // Test events never mix with real ones: send them in their own batch.
      const test = !!batch[0].test;
      const same = batch.filter((e) => !!e.test === test);
      const body = {
        app, user: await user, first: day(rec.since),
        ctx: { ...ctx, test },
        events: same.map(({ test: _t, ...e }) => e),
      };
      try {
        const res = await doFetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: !!keepalive });
        // Stored, or refused for good (4xx): drop them. Network and server errors keep them for the next try.
        if (res.ok || (res.status >= 400 && res.status < 500)) { queue = queue.filter((e) => !same.includes(e)); persist(); }
      } catch (e) { /* offline: try again later */ }
      sending = false;
      if (queue.length) schedule();
    }
    function schedule() { if (!timer) timer = setTimeout(() => { timer = null; flush(); }, FLUSH_MS); }

    // params: the event's fields (strings, numbers, booleans). params._value (a number) is stored as the
    // event's value, which the dashboard averages.
    function track(type, params) {
      if (!endpoint || !app) return;
      const p = {};
      const add = (k, v) => { if (v !== null && v !== undefined && typeof v !== 'object' && typeof v !== 'function') p[k] = v; };
      let extra = {};
      try { extra = o.context ? o.context() || {} : {}; } catch (e) { /* the game is still starting up */ }
      Object.entries(extra).forEach(([k, v]) => add(k, v));
      Object.entries(params || {}).forEach(([k, v]) => { if (k !== '_value') add(k, v); });
      add('daysSinceInstall', Math.floor((Date.now() - rec.since) / 86400000));
      const e = { type, t: Date.now(), sid: sessionID, v: o.version ? String(o.version) : undefined, p };
      const n = params && params._value;
      if (typeof n === 'number' && Number.isFinite(n)) e.n = n;
      let test = false;
      try { test = !!(o.testMode && o.testMode()) || automated(); } catch (err) { /* treat as real */ }
      if (test) e.test = true;
      queue.push(e);
      if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE);
      persist();
      schedule();
    }

    // The app can sit in the background for days without reloading: coming back after half an hour away
    // starts a new session and calls onResume (e.g. to log app_open). Going to the background sends the queue.
    let hiddenAt = 0;
    function left() {
      if (!o.leave) return;
      let where = {};
      try { where = o.leave() || {}; } catch (e) { /* the game is still starting up */ }
      const secs = Math.round((Date.now() - began) / 1000);
      track('app_leave', { ...where, secs, _value: secs });
    }
    if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', () => {
      if (root.document.visibilityState === 'hidden') { hiddenAt = Date.now(); left(); flush(true); return; }
      if (hiddenAt && Date.now() - hiddenAt > RESUME_MS) { sessionID = rand(); began = Date.now(); if (o.onResume) o.onResume(); }
      hiddenAt = 0;
    });
    if (queue.length) schedule();

    // Private ranking: sends one score for a board (e.g. 'daily:2026-12-16', 'levels') with the same anonymous
    // install hash, and resolves to where it stands, { players, top, beat } (top: "top 12%"; null while the
    // board has too few players), or null when there is no endpoint, no network or the Worker says no.
    // Nobody else's score ever comes back. See as2/analytics/worker/src/rank.js.
    async function rank(board, score) {
      if (!endpoint || !app || !doFetch) return null;
      let test = false;
      try { test = !!(o.testMode && o.testMode()) || automated(); } catch (err) { /* treat as real */ }
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const stop = ctl ? setTimeout(() => ctl.abort(), 8000) : null;
      try {
        const res = await doFetch(endpoint.replace(/\/e$/, '/rank'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
          body: JSON.stringify({ app, user: await user, board, score, test }),
        });
        if (!res.ok) return null;
        const r = await res.json();
        return r && typeof r.players === 'number' ? { players: r.players, top: r.top ?? null, beat: r.beat ?? null } : null;
      } catch (e) {
        return null; // offline or timed out: the game keeps what it showed before
      } finally {
        if (stop) clearTimeout(stop);
      }
    }

    // Invite codes (as2/analytics/worker/src/invite.js): action 'code' (this install's code, made on first ask),
    // 'status' ({ code, friends }) or 'redeem' (extra: { code }). Resolves the Worker's answer, { error } when it
    // refuses (e.g. 'unknown code'), or null when there is no endpoint or no network.
    async function invite(action, extra) {
      if (!endpoint || !app || !doFetch) return null;
      const ctl = typeof AbortController === 'function' ? new AbortController() : null;
      const stop = ctl ? setTimeout(() => ctl.abort(), 8000) : null;
      try {
        const res = await doFetch(endpoint.replace(/\/e$/, `/invite/${action}`), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
          body: JSON.stringify({ ...(extra || {}), app, user: await user }),
        });
        if (res.status >= 500 || res.status === 404) return null; // not deployed yet, or a server problem
        const r = await res.json();
        return r && typeof r === 'object' ? r : null;
      } catch (e) {
        return null;
      } finally {
        if (stop) clearTimeout(stop);
      }
    }

    return { track, flush, rank, invite, enabled: !!endpoint, _queue: () => queue };
  }

  root.HomeAnalytics = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.HomeAnalytics;
})(typeof globalThis !== 'undefined' ? globalThis : this);
