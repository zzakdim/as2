// Cloudflare Worker + Durable Objects for online tables, and the game page itself.
//   GET  /                   -> the game (online by default when played from here). The page and its
//                               scripts come from the repo at env.SITE_BASE (a pinned commit), cached.
//   GET  /match?step=3       -> { table }            public table still filling for that step
//   POST /friends?step=3     -> { code, table, step } new friend table with an invite code
//   GET  /friends/<code>     -> { table, step }       look up a friend table
//   GET  /table/<id>?step=3[&code=ABCDE] -> WebSocket into that table
// Client messages: { t:'hello', token, name, color, history }, { t:'act', a } (a.type 'rematch' after a set-length match),
//   { t:'start' } and { t:'opts', o:{ timer, bots, rounds } } (friend host, in the lobby), { t:'emote', e } (0-5).
// Server messages: { t:'lobby', players, code, host, step, opts } { t:'view', v, ev } { t:'emote', seat, e } { t:'error' } { t:'full' }.
import { TableHub } from './hub.js';

const cors = { 'access-control-allow-origin': '*' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...cors } });
const stepOf = (url) => Math.max(1, Math.min(5, +url.searchParams.get('step') || 1));
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: { ...cors, 'access-control-allow-methods': 'GET, POST', 'access-control-allow-headers': 'content-type' } });
    if (p === '/match' || p === '/friends' || p.startsWith('/friends/')) return env.LOBBY.get(env.LOBBY.idFromName('lobby')).fetch(req);
    const m = p.match(/^\/table\/([a-f0-9]{64})$/);
    if (m) return env.TABLE.get(env.TABLE.idFromString(m[1])).fetch(req);
    // Invite links: /join/ABCDE opens the game, which offers to join that friend table.
    const j = p.match(/^\/join\/([A-Za-z0-9]{5})\/?$/);
    if (j) return Response.redirect(url.origin + '/?join=' + j[1].toUpperCase(), 302);
    const file = SITE_FILES[p];
    if (file && env.SITE_BASE) return site(env.SITE_BASE + file[0], file[1]);
    return new Response('Not found', { status: 404 });
  },
};

const SITE_FILES = {
  '/': ['play.html', 'text/html; charset=utf-8'], '/index.html': ['play.html', 'text/html; charset=utf-8'],
  '/engine.js': ['engine.js', 'text/javascript; charset=utf-8'], '/bots.js': ['bots.js', 'text/javascript; charset=utf-8'],
  '/room.js': ['room.js', 'text/javascript; charset=utf-8'], '/meta.js': ['meta.js', 'text/javascript; charset=utf-8'],
  '/lessons.js': ['lessons.js', 'text/javascript; charset=utf-8'], '/tiles.js': ['tiles.js', 'text/javascript; charset=utf-8'],
  '/native.js': ['native.js', 'text/javascript; charset=utf-8'], '/home-analytics.js': ['home-analytics.js', 'text/javascript; charset=utf-8'],
  '/i18n.js': ['i18n.js', 'text/javascript; charset=utf-8'],
  ...Object.fromEntries(['zh-Hant', 'zh-Hans', 'ja', 'ko', 'es', 'pt', 'de', 'fr', 'id'].map((c) => ['/lang/' + c + '.js', ['lang/' + c + '.js', 'text/javascript; charset=utf-8']])),
};
async function site(src, type) {
  const r = await fetch(src, { cf: { cacheTtl: 3600, cacheEverything: true } });
  if (!r.ok) return new Response('Not found', { status: 404 });
  return new Response(r.body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=300' } });
}

// Hands out the public table still filling for each step, and keeps friend-table codes.
export class Lobby {
  constructor(state, env) { this.state = state; this.env = env; this.forming = {}; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/match') {
      const step = stepOf(url);
      const f = this.forming[step];
      let id;
      if (f && f.seats < 4 && Date.now() - f.at < 3500) { f.seats++; id = f.id; }
      else { id = this.env.TABLE.newUniqueId().toString(); this.forming[step] = { id, at: Date.now(), seats: 1 }; }
      return json({ table: id });
    }
    if (url.pathname === '/friends' && req.method === 'POST') {
      const step = stepOf(url);
      let code;
      for (let tries = 0; tries < 20; tries++) {
        code = Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
        if (!(await this.state.storage.get(code))) break;
      }
      const table = this.env.TABLE.newUniqueId().toString();
      await this.state.storage.put(code, { table, step, at: Date.now() });
      return json({ code, table, step });
    }
    const c = url.pathname.match(/^\/friends\/([A-Za-z0-9]{5})$/);
    if (c) {
      const rec = await this.state.storage.get(c[1].toUpperCase());
      if (!rec || Date.now() - rec.at > 6 * 3600 * 1000) return json({ error: 'No table with that code' }, 404);
      return json({ table: rec.table, step: rec.step, code: c[1].toUpperCase() });
    }
    return json({ error: 'bad request' }, 400);
  }
}

export class Table {
  constructor(state) { this.state = state; this.hub = null; this.iv = null; }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const url = new URL(req.url);
    const code = (url.searchParams.get('code') || '').toUpperCase().slice(0, 5) || null;
    if (!this.hub) this.hub = new TableHub({ step: stepOf(url), seed: (Math.random() * 2 ** 31) | 0, code });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    let joined = false;
    server.addEventListener('message', (e) => {
      if (!this.hub) return;
      if (!joined) {
        let hello = {}; try { hello = JSON.parse(e.data); } catch (err) { /* ignore */ }
        joined = !!this.hub.join(server, hello);
        return;
      }
      this.hub.message(server, e.data);
    });
    const bye = () => { if (this.hub) this.hub.leave(server); };
    server.addEventListener('close', bye);
    server.addEventListener('error', bye);
    if (!this.iv) this.iv = setInterval(() => {
      if (!this.hub) return;
      this.hub.tick();
      if (this.hub.dead) { clearInterval(this.iv); this.iv = null; this.hub = null; }
    }, 100);
    return new Response(null, { status: 101, webSocket: client });
  }
}
