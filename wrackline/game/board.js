/* The Tide Run leaderboard. On a shared page everyone who can post keeps one row, their best run.
   Anywhere else (a file, a page with no storage) `shared` stays false and the game shows this device's runs. */
(function (root) {
'use strict';
let runs = null, id = null, rows = null, state = 'loading', tell = () => {};
const set = v => { state = v; tell(); };
const num = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
/* Rows come from other people's browsers, so only known fields in sane sizes get through. */
const tidy = d => { const v = d.data() || {}; return { me: d.id === id, bottle: v.ranks && v.mods ? Run.bottle(v) : null, name: String(v.name || 'someone').slice(0, 16), levels: num(v.levels, 999), heat: num(v.heat, 5), secs: num(v.secs, 99999), score: num(v.score, 9999999), hand: (Array.isArray(v.hand) ? v.hand : []).map(k => (k === 'pelican' ? 'fiddler' : k)).filter(k => Object.hasOwn(Sim.UNITS, k)).slice(0, 5) }; };
/* In the app there is no shared page, so bottles go through our own server: leave the best castle, get a few others back. */
const SERVER = 'https://game-stats.bonepile-games.workers.dev/bottle', native = () => { const c = root.Capacitor; return !!(c && c.isNativePlatform && c.isNativePlatform()); };
let drift = [];
async function trade(run) {
  if (!native()) return;
  try {
    let user = localStorage.getItem('wrackline.sender'); if (!user) { user = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem('wrackline.sender', user); }
    const r = await fetch(SERVER, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'wrackline', user, code: run ? Run.pack(run) || undefined : undefined }) });
    if (r.ok) drift = ((await r.json()).bottles || []).map(Run.unpack).filter(Boolean);
  } catch { /* offline: the ones from before, or your own, will do */ }
}
async function open() {
  trade();
  const use = root.claude && root.claude.use; if (!use) return set('off');
  const wait = setTimeout(() => { if (state === 'loading') set('off'); }, 10000);
  try {
    const [db, user] = await Promise.all([use('db'), use('user')]); if (!db || !user) return set('off'); id = await user.id(); if (!id) return set('off');
    runs = db.collection('runs');
    runs.orderBy('score', 'desc').limit(25).onSnapshot(q => { clearTimeout(wait); rows = q.docs.map(tidy); set('on'); }, () => { clearTimeout(wait); set('off'); });
  } catch { set('off'); }
}
/* Resolves to 'posted', 'kept' when an older run was better, or 'no' when this person cannot post. */
async function post(run) {
  trade(run);
  if (!runs || !id) return 'no';
  try { const old = await runs.doc(id).get(); if (old.exists && num(old.data().score, 9999999) >= run.score) return 'kept'; await runs.doc(id).set({ name: run.name, levels: run.levels, secs: run.secs, score: run.score, hand: run.hand, ranks: run.ranks, mods: run.mods, captain: run.captain, beach: run.beach, heat: run.heat || 0, at: new Date().toISOString().slice(0, 10) }); return 'posted'; } catch { return 'no'; }
}
root.Board = { open, post, get drift() { return drift; }, get rows() { return rows; }, get state() { return state; }, onchange(f) { tell = f; } };
})(window);
