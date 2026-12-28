// Cloudflare Worker + one Durable Object per room, and the game page itself.
//   GET  /            -> the game
//   POST /rooms       -> { code }
//   GET  /room/<code> -> WebSocket. First message { token, name }, then see game/hub.js.
import { Room } from '../game/hub.js';
import page from '../dist/index.html';

const CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const cors = { 'access-control-allow-origin': '*' };
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const room = (code) => env.ROOM.get(env.ROOM.idFromName(code));
    if (url.pathname === '/' && req.method === 'GET') return new Response(page.replace('name="hr-server" content=""', `name="hr-server" content="${url.origin}"`), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' } });
    if (url.pathname === '/rooms' && req.method === 'POST') {
      for (let i = 0; i < 8; i++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => CHARS[b % CHARS.length]).join('');
        if ((await room(code).fetch('https://room/open?code=' + code)).ok) return Response.json({ code }, { headers: cors });
      }
      return new Response('busy', { status: 503, headers: cors });
    }
    const m = url.pathname.match(/^\/room\/([A-Z0-9]{4})$/);
    if (m) return room(m[1]).fetch(req);
    return new Response('Not found', { status: 404 });
  },
};

export class HiddenRoom {
  constructor(state, env) { this.env = env; this.room = null; this.timer = null; }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/open') {
      if (this.room) return new Response('taken', { status: 409 });
      this.room = new Room({ seed: crypto.getRandomValues(new Int32Array(1))[0], code: url.searchParams.get('code'), botMs: this.env.FAST_BOTS ? [20, 60] : undefined }); // FAST_BOTS: tests only
      this.timer = setInterval(() => {
        this.room.tick();
        if (this.room.dead) { clearInterval(this.timer); this.room = null; }
      }, 200);
      return new Response('ok');
    }
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    if (!this.room) { server.send(JSON.stringify({ t: 'refused', error: 'no room' })); server.close(); return new Response(null, { status: 101, webSocket: client }); }
    const room = this.room;
    let joined = false;
    server.addEventListener('message', (e) => {
      if (joined) return room.message(server, e.data);
      let hello = null; try { hello = JSON.parse(e.data); } catch (err) { /* refused below */ }
      joined = !!room.join(server, hello);
    });
    const gone = () => room.leave(server);
    server.addEventListener('close', gone); server.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}
