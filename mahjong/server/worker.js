// Cloudflare Worker + Durable Objects for online tables.
//   GET  /match?step=3      -> { table: "<id>" }  (the Lobby keeps one forming table per step)
//   GET  /table/<id>?step=3 -> WebSocket into that table
// Client messages: { t:'hello', name, color, history } then { t:'act', a }.
// Server messages: { t:'lobby', players } { t:'view', v, ev } { t:'error' } { t:'full' }.
import { TableHub } from './hub.js';

const cors = { 'access-control-allow-origin': '*' };

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/match') {
      const lobby = env.LOBBY.get(env.LOBBY.idFromName('lobby'));
      return lobby.fetch(req);
    }
    const m = url.pathname.match(/^\/table\/([a-f0-9]{64})$/);
    if (m) return env.TABLE.get(env.TABLE.idFromString(m[1])).fetch(req);
    return new Response('Mahjong Night tables', { headers: cors });
  },
};

// Hands out the table that is still filling for each step; starts a new one when it fills or ages out.
export class Lobby {
  constructor(state, env) { this.env = env; this.forming = {}; }
  async fetch(req) {
    const step = Math.max(1, Math.min(5, +new URL(req.url).searchParams.get('step') || 1));
    const f = this.forming[step];
    let id;
    if (f && f.seats < 4 && Date.now() - f.at < 3500) { f.seats++; id = f.id; }
    else { id = this.env.TABLE.newUniqueId().toString(); this.forming[step] = { id, at: Date.now(), seats: 1 }; }
    return new Response(JSON.stringify({ table: id }), { headers: { 'content-type': 'application/json', ...cors } });
  }
}

export class Table {
  constructor(state) { this.state = state; this.hub = null; this.iv = null; }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const step = Math.max(1, Math.min(5, +new URL(req.url).searchParams.get('step') || 1));
    if (!this.hub) this.hub = new TableHub({ step, seed: (Math.random() * 2 ** 31) | 0 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    let joined = false;
    server.addEventListener('message', (e) => {
      if (!joined) {
        let hello = {}; try { hello = JSON.parse(e.data); } catch (err) { /* ignore */ }
        joined = !!this.hub.join(server, hello);
        return;
      }
      this.hub.message(server, e.data);
    });
    const bye = () => { this.hub.leave(server); if (this.hub.empty) { clearInterval(this.iv); this.iv = null; this.hub = null; } };
    server.addEventListener('close', bye);
    server.addEventListener('error', bye);
    if (!this.iv) this.iv = setInterval(() => this.hub && this.hub.tick(), 100);
    return new Response(null, { status: 101, webSocket: client });
  }
}
