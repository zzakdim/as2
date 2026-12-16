// Read-only queries behind the dashboard. Every query is scoped to one app and a window of days,
// and leaves out test events (debug builds, browser previews) unless asked.

// Columns a breakdown may group by directly; anything else is read from the event's props.
export const COLUMN_KEYS = ['version', 'platform', 'os', 'model', 'lang', 'region'];
const KEY_RE = /^[A-Za-z0-9_.-]{1,40}$/;
const TYPE_RE = /^[A-Za-z0-9_.:-]{1,48}$/;

export function params(url, apps, today) {
  const q = url.searchParams;
  const app = q.get('app');
  if (!apps.includes(app)) return { error: 'unknown app' };
  const days = Math.min(Math.max(parseInt(q.get('days') || '30', 10) || 30, 1), 400);
  const from = new Date(Date.parse(today + 'T00:00:00Z') - (days - 1) * 86400000).toISOString().slice(0, 10);
  const test = q.get('test') === '1' ? 1 : 0;
  return { app, days, from, test };
}

const all = async (stmt) => (await stmt.all()).results || [];

// Per day: active installs, new installs (whose first day it is), sessions and events.
export async function overview(db, { app, from, test }) {
  return all(db.prepare(
    `SELECT day,
            COUNT(DISTINCT user) AS active,
            COUNT(DISTINCT CASE WHEN first_day = day THEN user END) AS new,
            COUNT(DISTINCT session) AS sessions,
            COUNT(*) AS events
       FROM events WHERE app = ?1 AND day >= ?2 AND test = ?3
      GROUP BY day ORDER BY day`,
  ).bind(app, from, test));
}

export async function totals(db, { app, from, test }) {
  const rows = await all(db.prepare(
    `SELECT COUNT(DISTINCT user) AS users, COUNT(DISTINCT session) AS sessions, COUNT(*) AS events,
            COUNT(DISTINCT CASE WHEN first_day >= ?2 THEN user END) AS new
       FROM events WHERE app = ?1 AND day >= ?2 AND test = ?3`,
  ).bind(app, from, test));
  return rows[0] || { users: 0, sessions: 0, events: 0, new: 0 };
}

// Retention by install cohort: of the installs that started on a day, how many came back
// exactly 1, 3, 7, 14 and 30 days later. Cohorts too young for a column get null there.
export async function retention(db, { app, from, test }, today) {
  const rows = await all(db.prepare(
    `WITH cohort AS (
        SELECT user, MIN(COALESCE(first_day, day)) AS fd FROM events
         WHERE app = ?1 AND test = ?3 GROUP BY user HAVING fd >= ?2),
      seen AS (SELECT DISTINCT user, day FROM events WHERE app = ?1 AND test = ?3 AND day >= ?2)
     SELECT c.fd AS day, COUNT(DISTINCT c.user) AS size,
            COUNT(DISTINCT CASE WHEN julianday(s.day) - julianday(c.fd) = 1 THEN c.user END) AS d1,
            COUNT(DISTINCT CASE WHEN julianday(s.day) - julianday(c.fd) = 3 THEN c.user END) AS d3,
            COUNT(DISTINCT CASE WHEN julianday(s.day) - julianday(c.fd) = 7 THEN c.user END) AS d7,
            COUNT(DISTINCT CASE WHEN julianday(s.day) - julianday(c.fd) = 14 THEN c.user END) AS d14,
            COUNT(DISTINCT CASE WHEN julianday(s.day) - julianday(c.fd) = 30 THEN c.user END) AS d30
       FROM cohort c LEFT JOIN seen s ON s.user = c.user
      GROUP BY c.fd ORDER BY c.fd`,
  ).bind(app, from, test));
  const age = (d) => Math.round((Date.parse(today) - Date.parse(d)) / 86400000);
  return rows.map((r) => {
    const out = { ...r };
    for (const n of [1, 3, 7, 14, 30]) if (age(r.day) < n) out['d' + n] = null;
    return out;
  });
}

// Every event type with its count, how many installs sent it, and the average of its number.
export async function eventTypes(db, { app, from, test }) {
  return all(db.prepare(
    `SELECT type, COUNT(*) AS count, COUNT(DISTINCT user) AS users, AVG(value) AS avg
       FROM events WHERE app = ?1 AND day >= ?2 AND test = ?3
      GROUP BY type ORDER BY count DESC LIMIT 200`,
  ).bind(app, from, test));
}

// One event type split by a field (a column such as version, or a prop such as level).
export async function breakdown(db, { app, from, test }, type, key) {
  if (type && !TYPE_RE.test(type)) throw new Error('bad type');
  if (!KEY_RE.test(key || '')) throw new Error('bad key');
  const expr = COLUMN_KEYS.includes(key) ? key : `json_extract(props, '$.' || ?4)`;
  const typeClause = type ? 'AND type = ?5' : '';
  const stmt = db.prepare(
    `SELECT ${expr} AS value, COUNT(*) AS count, COUNT(DISTINCT user) AS users, AVG(value) AS avg
       FROM events WHERE app = ?1 AND day >= ?2 AND test = ?3 ${typeClause}
        ${COLUMN_KEYS.includes(key) ? 'AND ?4 IS NOT NULL' : ''}
      GROUP BY 1 ORDER BY count DESC LIMIT 300`,
  );
  return all(type ? stmt.bind(app, from, test, key, type) : stmt.bind(app, from, test, key));
}

// The prop names an event type carries, so the dashboard can offer them.
export async function propKeys(db, { app, from, test }, type) {
  if (!TYPE_RE.test(type || '')) throw new Error('bad type');
  const rows = await all(db.prepare(
    `SELECT DISTINCT j.key AS key FROM events AS e, json_each(e.props) AS j
      WHERE e.app = ?1 AND e.day >= ?2 AND e.test = ?3 AND e.type = ?4 AND e.props IS NOT NULL
      LIMIT 60`,
  ).bind(app, from, test, type));
  return rows.map((r) => r.key).sort();
}

// Events per app in the window, for the app picker.
export async function appCounts(db, from) {
  return all(db.prepare(
    `SELECT app, COUNT(DISTINCT user) AS users, COUNT(*) AS events
       FROM events WHERE day >= ?1 AND test = 0 GROUP BY app ORDER BY users DESC`,
  ).bind(from));
}
