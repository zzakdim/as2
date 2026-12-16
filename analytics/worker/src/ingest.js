// Checks and trims a batch of events sent by a game (see ../../client/). Pure functions, so they can be
// tested in Node without the Workers runtime.
//
// A batch looks like:
// {
//   app: "pupblast", user: "<64 hex>", first: "2026-12-01",
//   ctx: { p: "iOS", os: "18.2", m: "iPhone15,2", l: "en", r: "US", test: false },
//   events: [{ type: "level_win", t: 1765000000000, sid: "<uuid>", v: "1.7", n: 120, p: { level: 12 } }]
// }

export const LIMITS = {
  bodyBytes: 64 * 1024,
  events: 100,
  props: 24,
  keyLen: 40,
  valueLen: 80,
  pastMs: 45 * 86400000,
  futureMs: 86400000,
};

const TYPE_RE = /^[A-Za-z0-9_.:-]{1,48}$/;
const KEY_RE = /^[A-Za-z0-9_.-]{1,40}$/;
const USER_RE = /^[0-9a-f]{64}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const str = (v, max) => {
  if (v === null || v === undefined) return null;
  if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
};

export const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

// Returns { rows } on success or { error } when the whole batch is unusable.
// Single bad events are skipped rather than failing the batch.
export function normalize(batch, apps, now) {
  if (!batch || typeof batch !== 'object' || Array.isArray(batch)) return { error: 'not an object' };
  const app = str(batch.app, 32);
  if (!app || !apps.includes(app)) return { error: 'unknown app' };
  const user = str(batch.user, 64);
  if (!user || !USER_RE.test(user)) return { error: 'bad user' };
  if (!Array.isArray(batch.events) || !batch.events.length) return { error: 'no events' };
  if (batch.events.length > LIMITS.events) return { error: 'too many events' };

  const ctx = batch.ctx && typeof batch.ctx === 'object' ? batch.ctx : {};
  const first = str(batch.first, 10);
  const lang = str(ctx.l, 12);
  const base = {
    app, user,
    platform: str(ctx.p, 16),
    os: str(ctx.os, 16),
    model: str(ctx.m, 24),
    lang: lang && lang.split(/[-_]/)[0].toLowerCase(),
    region: str(ctx.r, 4) && str(ctx.r, 4).toUpperCase(),
    first_day: first && DAY_RE.test(first) ? first : null,
    test: ctx.test ? 1 : 0,
  };

  const rows = [];
  for (const e of batch.events) {
    if (!e || typeof e !== 'object') continue;
    const type = str(e.type, 48);
    if (!type || !TYPE_RE.test(type)) continue;
    let ts = Number(e.t);
    // Phones with a wrong clock or long-offline queues: keep the event, but at the time it arrived.
    if (!Number.isFinite(ts) || ts < now - LIMITS.pastMs || ts > now + LIMITS.futureMs) ts = now;
    const n = Number(e.n);
    const props = {};
    let count = 0;
    if (e.p && typeof e.p === 'object' && !Array.isArray(e.p)) {
      for (const [k, v] of Object.entries(e.p)) {
        if (count >= LIMITS.props) break;
        if (!KEY_RE.test(k)) continue;
        const s = str(v, LIMITS.valueLen);
        if (s === null) continue;
        props[k] = s;
        count++;
      }
    }
    rows.push({
      ...base,
      day: dayOf(ts),
      ts: Math.round(ts),
      received: now,
      session: str(e.sid, 40),
      type,
      version: str(e.v, 16),
      value: e.n !== undefined && e.n !== null && Number.isFinite(n) ? n : null,
      props: count ? JSON.stringify(props) : null,
    });
  }
  if (!rows.length) return { error: 'no valid events' };
  // An install whose first day we weren't told starts on its earliest event.
  if (!base.first_day) {
    const earliest = rows.reduce((d, r) => (r.day < d ? r.day : d), rows[0].day);
    for (const r of rows) r.first_day = earliest;
  }
  return { rows };
}

export const COLUMNS = ['app', 'day', 'ts', 'received', 'user', 'session', 'type', 'version', 'platform', 'os', 'model', 'lang', 'region', 'first_day', 'value', 'test', 'props'];
