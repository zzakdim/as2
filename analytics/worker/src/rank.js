// Private percentile rankings. A game sends one score for a board and gets back only where that score
// stands ("top 12%"), never anyone else's score, so there is no public leaderboard to read or scrape.
//
// POST /rank  { app: "molepatch", user: "<64 hex>", board: "daily:2026-12-16", score: 143, test: false }
//   -> { players: 87, top: 12, beat: 86 }   top: the share of players at or above this score (rounded up)
//                                            beat: the share strictly below it (rounded down)
//   -> { players: 6, top: null, beat: null } while a board has fewer than MIN_PLAYERS (too few to mean much)
//
// Each install keeps one row per board, at its best score. Pure checks here; the SQL runs on D1 (or
// Node's SQLite in the tests).

const USER_RE = /^[0-9a-f]{64}$/;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

// Which boards each game may use. lower: a lower score is better (a time). min/max: what a real score can be.
// dated: the board name ends in a day (daily:YYYY-MM-DD), which must be today give or take a day, since a
// player's local date can be a day off UTC; dated boards are deleted after KEEP_DAILY_DAYS.
// dated 'week': the day is the Monday that starts the board's week (weekly:YYYY-MM-DD), again give or take a day.
export const BOARDS = {
  molepatch: {
    daily: { lower: true, min: 3, max: 6 * 3600, dated: true },  // Daily Patch solve time, seconds
    levels: { lower: false, min: 1, max: 1000 },                 // levels cleared
    weekly: { lower: true, min: 10, max: 24 * 3600, dated: 'week' }, // Weekly Hard Garden time; the day is that week's Monday
  },
};
export const MIN_PLAYERS = 10;
export const KEEP_DAILY_DAYS = 45;

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);
const mondayOf = (ms) => { const d = new Date(ms); return dayOf(ms - ((d.getUTCDay() + 6) % 7) * 86400000); };

// Returns { app, board, user, score, test, rule } or { error }.
export function checkScore(body, apps, now) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'not an object' };
  const app = typeof body.app === 'string' ? body.app : '';
  if (!apps.includes(app) || !BOARDS[app]) return { error: 'unknown app' };
  if (typeof body.user !== 'string' || !USER_RE.test(body.user)) return { error: 'bad user' };
  const board = typeof body.board === 'string' ? body.board : '';
  const [kind, day, more] = board.split(':');
  const rule = Object.prototype.hasOwnProperty.call(BOARDS[app], kind) ? BOARDS[app][kind] : null;
  if (!rule || more !== undefined) return { error: 'unknown board' };
  if (rule.dated) {
    if (!DAY_RE.test(day || '')) return { error: 'unknown board' };
    const near = [-1, 0, 1].map((d) => (rule.dated === 'week' ? mondayOf : dayOf)(now + d * 86400000));
    if (!near.includes(day)) return { error: 'closed board' };
  } else if (day !== undefined) return { error: 'unknown board' };
  const score = body.score;
  if (typeof score !== 'number' || !Number.isFinite(score) || score < rule.min || score > rule.max) return { error: 'bad score' };
  return { app, board, user: body.user, score: Math.round(score), test: body.test ? 1 : 0, rule };
}

// Keeps the install's best score on the board, then works out where it stands.
export async function submit(db, s, now) {
  const keep = s.rule.lower ? 'MIN' : 'MAX';
  await db.prepare(
    `INSERT INTO scores (app, board, user, score, day, test) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT (app, board, test, user) DO UPDATE SET score = ${keep}(score, excluded.score), day = excluded.day`,
  ).bind(s.app, s.board, s.user, s.score, dayOf(now), s.test).run();
  const better = s.rule.lower ? '<' : '>';
  const { results } = await db.prepare(
    `SELECT COUNT(*) AS players,
            SUM(CASE WHEN score ${better} me.best THEN 1 ELSE 0 END) AS ahead,
            SUM(CASE WHEN score = me.best THEN 1 ELSE 0 END) AS tied
       FROM scores, (SELECT score AS best FROM scores WHERE app = ?1 AND board = ?2 AND test = ?4 AND user = ?3) AS me
      WHERE app = ?1 AND board = ?2 AND test = ?4`,
  ).bind(s.app, s.board, s.user, s.test).all();
  return standing(results[0] || {});
}

// players, ahead (strictly better), tied (same score, this player included) -> what the game shows.
export function standing({ players = 0, ahead = 0, tied = 0 }) {
  players = Number(players) || 0; ahead = Number(ahead) || 0; tied = Math.max(Number(tied) || 0, 1);
  if (players < MIN_PLAYERS) return { players, top: null, beat: null };
  const top = Math.min(100, Math.max(1, Math.ceil((100 * (ahead + tied)) / players)));
  const beat = Math.max(0, Math.floor((100 * (players - ahead - tied)) / players));
  return { players, top, beat };
}

// Daily boards only matter for a few weeks.
export function cleanupSql() {
  return 'DELETE FROM scores WHERE board LIKE \'%:%\' AND day < ?1';
}
export const cleanupDay = (now) => dayOf(now - KEEP_DAILY_DAYS * 86400000);
