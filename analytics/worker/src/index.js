// game-stats: a Cloudflare Worker that collects anonymous gameplay events from the games and serves a
// small dashboard over them. Storage is D1 (Cloudflare's SQLite), which fits the free tier at our volume.
//
//   POST /e            a batch of events from a game (see src/ingest.js); open to the games, no key
//   GET  /             the dashboard page (holds no data itself)
//   POST /rank         one score for a private ranking; answers only "top X%" (see src/rank.js)
//   POST /invite/code|status|redeem   invite codes for two-sided referral rewards (see src/invite.js)
//   POST /bottle       Age of Crab's castles in bottles: leave one, get a few others (see src/bottle.js)
//   GET  /api/...      the dashboard's queries; need the DASHBOARD_KEY secret as a Bearer token
//
// Privacy: nothing identifying is stored. No IP address, no location from the IP, no ad ID; the install
// ID arrives already hashed. Request bodies are never logged.

import { normalize, COLUMNS, LIMITS, dayOf } from './ingest.js';
import * as Q from './queries.js';
import * as R from './rank.js';
import * as I from './invite.js';
import * as B from './bottle.js';
import dashboard from './dashboard.html';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra } });

const appsOf = (env) => String(env.APPS || '').split(',').map((s) => s.trim()).filter(Boolean);

// Constant-time compare, so the key can't be guessed a character at a time.
function sameKey(a, b) {
  if (!a || !b) return false;
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] || 0) ^ (y[i] || 0);
  return diff === 0;
}

async function ingest(request, env) {
  const text = await request.text();
  if (text.length > LIMITS.bodyBytes) return json({ error: 'too large' }, 413, CORS);
  let batch;
  try { batch = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
  const { rows, error } = normalize(batch, appsOf(env), Date.now());
  if (error) return json({ error }, 400, CORS);
  const sql = `INSERT INTO events (${COLUMNS.join(',')}) VALUES (${COLUMNS.map(() => '?').join(',')})`;
  const stmt = env.DB.prepare(sql);
  await env.DB.batch(rows.map((r) => stmt.bind(...COLUMNS.map((c) => r[c]))));
  return json({ ok: true, stored: rows.length }, 200, CORS);
}

async function rank(request, env) {
  const text = await request.text();
  if (text.length > 2048) return json({ error: 'too large' }, 413, CORS);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
  const now = Date.now();
  const s = R.checkScore(body, appsOf(env), now);
  if (s.error) return json({ error: s.error }, 400, CORS);
  return json(await R.submit(env.DB, s, now), 200, CORS);
}

async function bottle(request, env) {
  const text = await request.text();
  if (text.length > 2048) return json({ error: 'too large' }, 413, CORS);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
  const s = B.checkBottle(body, appsOf(env));
  if (s.error) return json({ error: s.error }, 400, CORS);
  return json(await B.trade(env.DB, s, Date.now()), 200, CORS);
}

async function invite(request, env, action) {
  const text = await request.text();
  if (text.length > 2048) return json({ error: 'too large' }, 413, CORS);
  let body;
  try { body = JSON.parse(text); } catch (e) { return json({ error: 'bad json' }, 400, CORS); }
  const s = I.checkInvite(body, appsOf(env), action);
  if (s.error) return json({ error: s.error }, 400, CORS);
  const now = Date.now();
  if (action === 'code') return json(await I.makeCode(env.DB, s, now), 200, CORS);
  if (action === 'status') return json(await I.status(env.DB, s), 200, CORS);
  const r = await I.redeem(env.DB, s, now);
  return json(r, r.error ? 400 : 200, CORS);
}

async function api(url, request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!env.DASHBOARD_KEY || !sameKey(auth.replace(/^Bearer\s+/i, ''), env.DASHBOARD_KEY)) return json({ error: 'key' }, 401);
  const apps = appsOf(env);
  const today = dayOf(Date.now());
  const route = url.pathname.slice('/api/'.length);
  if (route === 'apps') {
    const from = dayOf(Date.now() - 29 * 86400000);
    const counts = await Q.appCounts(env.DB, from);
    return json({ apps: apps.map((a) => counts.find((c) => c.app === a) || { app: a, users: 0, events: 0 }) });
  }
  const p = Q.params(url, apps, today);
  if (p.error) return json(p, 400);
  try {
    switch (route) {
      case 'summary': {
        const [totals, days, events, retention] = await Promise.all([
          Q.totals(env.DB, p), Q.overview(env.DB, p), Q.eventTypes(env.DB, p), Q.retention(env.DB, p, today),
        ]);
        return json({ ...p, today, totals, days, events, retention });
      }
      case 'breakdown':
        return json({ rows: await Q.breakdown(env.DB, p, url.searchParams.get('type') || '', url.searchParams.get('key')) });
      case 'props':
        return json({ keys: await Q.propKeys(env.DB, p, url.searchParams.get('type')) });
      default:
        return json({ error: 'not found' }, 404);
    }
  } catch (e) {
    return json({ error: String(e.message || e) }, 400);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/e') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'POST') return ingest(request, env);
      return json({ error: 'method' }, 405, CORS);
    }
    if (url.pathname === '/rank') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'POST') return rank(request, env);
      return json({ error: 'method' }, 405, CORS);
    }
    if (url.pathname === '/bottle') {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'POST') return bottle(request, env);
      return json({ error: 'method' }, 405, CORS);
    }
    const inv = url.pathname.match(/^\/invite\/(code|status|redeem)$/);
    if (inv) {
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
      if (request.method === 'POST') return invite(request, env, inv[1]);
      return json({ error: 'method' }, 405, CORS);
    }
    if (url.pathname.startsWith('/api/') && request.method === 'GET') return api(url, request, env);
    if (url.pathname === '/' && request.method === 'GET') {
      return new Response(dashboard, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'no-referrer',
        },
      });
    }
    return new Response('Not found', { status: 404 });
  },

  // Daily: drop events older than KEEP_DAYS, old Daily boards' scores and old bottles, so the database stays small.
  async scheduled(event, env) {
    const keep = Math.max(parseInt(env.KEEP_DAYS || '400', 10) || 400, 30);
    await env.DB.prepare('DELETE FROM events WHERE day < ?1').bind(dayOf(Date.now() - keep * 86400000)).run();
    await env.DB.prepare(R.cleanupSql()).bind(R.cleanupDay(Date.now())).run();
    await env.DB.prepare(B.cleanupSql()).bind(B.cleanupDay(Date.now())).run();
  },
};
