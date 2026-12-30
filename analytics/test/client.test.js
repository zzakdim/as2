const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const TARGETS = require('../tools/targets.json');
const HomeAnalytics = require('../client/home-analytics.js');

test("every game's copy matches the client source (run `node analytics/tools/sync.js`)", () => {
  for (const [file, dirs] of Object.entries(TARGETS)) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'client', file), 'utf8');
    for (const dir of dirs) assert.equal(fs.readFileSync(path.join(root, dir, file), 'utf8'), src, `${dir}/${file}`);
  }
});

test('both clients point at the same endpoint', () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'client', 'home-analytics.js'), 'utf8').match(/const ENDPOINT = '([^']*)'/)[1];
  const sw = fs.readFileSync(path.join(__dirname, '..', 'client', 'HomeAnalyticsSink.swift'), 'utf8').match(/static let endpoint = "([^"]*)"/)[1];
  assert.equal(js, sw);
});

function memStore() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), _m: m };
}

test('with no endpoint nothing is kept or sent', async () => {
  let calls = 0;
  const a = HomeAnalytics.create({ app: 'pupblast', endpoint: '', storage: memStore(), fetch: async () => { calls++; return { ok: true }; } });
  a.track('level_win', { level: 3 });
  await a.flush();
  assert.equal(calls, 0);
  assert.equal(a._queue().length, 0);
  assert.equal(a.enabled, false);
});

test('events go out in batches, anonymous, with test data kept apart', async () => {
  const sent = [];
  const storage = memStore();
  const a = HomeAnalytics.create({
    app: 'pupblast', version: '1.7', endpoint: 'https://stats.test/e', storage,
    install: { id: 'old-install-id', since: Date.parse('2026-11-30T10:00:00Z') },
    context: () => ({ levelsCleared: 4, ignored: { deep: 1 } }),
    fetch: async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true, status: 200 }; },
  });
  let test = false;
  a.track('level_win', { level: 3, stars: 2, _value: 150 });
  test = true;
  const b = HomeAnalytics.create({ app: 'pupblast', endpoint: 'https://stats.test/e', storage: memStore(), testMode: () => test, fetch: async (u, i) => { sent.push({ url: u, body: JSON.parse(i.body) }); return { ok: true }; } });
  b.track('app_open', {});
  await a.flush();
  await b.flush();
  assert.equal(sent.length, 2);
  const [real, fake] = sent.map((s) => s.body);
  assert.match(real.user, /^[0-9a-f]{64}$/);
  assert.notEqual(real.user, 'old-install-id');
  assert.equal(real.first, '2026-11-30');
  assert.equal(real.ctx.test, false);
  assert.equal(real.events[0].type, 'level_win');
  assert.equal(real.events[0].n, 150);
  assert.deepEqual(Object.keys(real.events[0].p).sort(), ['daysSinceInstall', 'level', 'levelsCleared', 'stars']);
  assert.equal(fake.ctx.test, true);
  assert.equal(a._queue().length, 0);
  // The install record is kept, so the next launch has the same anonymous user.
  const again = HomeAnalytics.create({ app: 'pupblast', endpoint: 'https://stats.test/e', storage, fetch: async (u, i) => { sent.push({ body: JSON.parse(i.body) }); return { ok: true }; } });
  again.track('app_open', {});
  await again.flush();
  assert.equal(sent[2].body.user, real.user);
});

test('leaving the app records where the player was', async () => {
  const sent = [];
  const listeners = {};
  const had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  globalThis.document = { visibilityState: 'visible', addEventListener: (n, f) => { listeners[n] = f; } };
  try {
    HomeAnalytics.create({ app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(), leave: () => ({ screen: 'game', level: 1, skip: null }), fetch: async (u, i) => { sent.push(JSON.parse(i.body)); return { ok: true }; } });
    document.visibilityState = 'hidden';
    listeners.visibilitychange();
    for (let i = 0; i < 50 && !sent.length; i++) await new Promise((r) => setTimeout(r, 5));
  } finally { if (had) Object.defineProperty(globalThis, 'document', had); else delete globalThis.document; }
  const e = sent[0].events[0];
  assert.equal(e.type, 'app_leave');
  assert.deepEqual(Object.keys(e.p).sort(), ['daysSinceInstall', 'level', 'screen', 'secs']);
  assert.equal(e.p.screen, 'game');
});

test('offline events wait; refused ones are dropped', async () => {
  let mode = 'offline';
  const a = HomeAnalytics.create({
    app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(),
    fetch: async () => { if (mode === 'offline') throw new Error('offline'); return { ok: false, status: mode === '500' ? 500 : 400 }; },
  });
  a.track('a', {});
  await a.flush();
  assert.equal(a._queue().length, 1);
  mode = '500';
  await a.flush();
  assert.equal(a._queue().length, 1);
  mode = '400';
  await a.flush();
  assert.equal(a._queue().length, 0);
});

test('rank sends one anonymous score and returns only the standing', async () => {
  const sent = [];
  const r = HomeAnalytics.create({
    app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(), install: { id: 'install-1', since: Date.now() },
    fetch: async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return { ok: true, json: async () => ({ players: 120, top: 7, beat: 92 }) }; },
  });
  assert.deepEqual(await r.rank('daily:2026-12-16', 143), { players: 120, top: 7, beat: 92 });
  assert.equal(sent[0].url, 'https://stats.test/rank');
  assert.deepEqual(Object.keys(sent[0].body).sort(), ['app', 'board', 'score', 'test', 'user']);
  assert.match(sent[0].body.user, /^[0-9a-f]{64}$/);

  const off = HomeAnalytics.create({ app: 'molepatch', endpoint: '', storage: memStore(), fetch: async () => { throw new Error('no'); } });
  assert.equal(await off.rank('levels', 3), null);
  const down = HomeAnalytics.create({ app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(), fetch: async () => { throw new Error('offline'); } });
  assert.equal(await down.rank('levels', 3), null);
  const refused = HomeAnalytics.create({ app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(), fetch: async () => ({ ok: false, status: 400 }) });
  assert.equal(await refused.rank('levels', 3), null);
});

test('invite calls the right route with the anonymous install hash', async () => {
  const sent = [];
  const answers = { '/invite/code': [200, { code: 'K7QX2M', friends: 0 }], '/invite/redeem': [400, { error: 'own code' }], '/invite/status': [404, null] };
  const a = HomeAnalytics.create({
    app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(),
    fetch: async (url, init) => {
      const [status, body] = answers[new URL(url).pathname];
      sent.push(JSON.parse(init.body));
      return { ok: status < 300, status, json: async () => body };
    },
  });
  assert.deepEqual(await a.invite('code'), { code: 'K7QX2M', friends: 0 });
  assert.deepEqual(await a.invite('redeem', { code: 'K7QX2M', user: 'spoofed' }), { error: 'own code' });
  assert.equal(await a.invite('status'), null); // route not deployed yet
  assert.match(sent[1].user, /^[0-9a-f]{64}$/);
  assert.equal(sent[1].code, 'K7QX2M');
});

test('a script-driven browser (navigator.webdriver) always sends test data, events and ranking alike', async () => {
  const nav = globalThis.navigator;
  if (!nav) return; // Node without navigator: nothing to check
  Object.defineProperty(nav, 'webdriver', { value: true, configurable: true });
  try {
    const sent = [];
    const a = HomeAnalytics.create({ app: 'molepatch', endpoint: 'https://stats.test/e', storage: memStore(), testMode: () => false,
      fetch: async (u, i) => { sent.push(JSON.parse(i.body)); return { ok: true, status: 200, json: async () => ({ players: 1, top: null, beat: null }) }; } });
    a.track('app_open', {});
    await a.flush();
    await a.rank('levels', 37);
    assert.equal(sent[0].ctx.test, true);
    assert.equal(sent[1].test, true);
  } finally { delete nav.webdriver; }
});
