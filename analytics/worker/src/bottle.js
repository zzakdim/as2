// Castles in bottles (Age of Crab): a finished run's castle, kept as a short text, handed to other players as an opponent
// for the game's bot to play.
//
// POST /bottle  { app, user, test, code? }  -> { bottles: [code, …] }   up to GIVE castles from other installs
//   code: this install's castle, "CRAB1~name~levels~beach~captain~creatures~charms~check"; leave it out to only receive.
//
// Each install keeps one bottle, from its best run. The name in it is made up by the game; the game shows only names its own
// generator could have made, and checks every creature and charm again, so nothing else can be passed along in one.

const USER_RE = /^[0-9a-f]{64}$/;
const CODE_RE = /^CRAB1~[A-Za-z0-9_.]{1,16}~([1-9]\d{0,2})~[0-9]~[0-9-]~(?:[0-9a-z][1-3]){2,8}~(?:-|(?:[0-9a-zA-Z][1-9]){1,62})~[0-9a-z]{2}$/;
export const BOTTLE_APPS = ['wrackline'];
export const GIVE = 12, POOL = 200, KEEP_BOTTLE_DAYS = 120;

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

// Returns { app, user, test, code, levels } or { error }. code is null when only asking.
export function checkBottle(body, apps) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'not an object' };
  const app = typeof body.app === 'string' ? body.app : '';
  if (!apps.includes(app) || !BOTTLE_APPS.includes(app)) return { error: 'unknown app' };
  if (typeof body.user !== 'string' || !USER_RE.test(body.user)) return { error: 'bad user' };
  const s = { app, user: body.user, test: body.test ? 1 : 0, code: null, levels: 0 };
  if (body.code === undefined || body.code === null) return s;
  const m = typeof body.code === 'string' && CODE_RE.exec(body.code);
  return m ? { ...s, code: body.code, levels: Number(m[1]) } : { error: 'bad code' };
}

export async function trade(db, s, now) {
  if (s.code) {
    await db.prepare(
      `INSERT INTO bottles (app, user, test, code, levels, day) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
       ON CONFLICT (app, test, user) DO UPDATE SET code = excluded.code, levels = excluded.levels, day = excluded.day
       WHERE excluded.levels >= bottles.levels`,
    ).bind(s.app, s.user, s.test, s.code, s.levels, dayOf(now)).run();
  }
  // a random dozen of the newest few hundred, so the read stays small however many there are
  const { results } = await db.prepare(
    `SELECT code FROM (SELECT code, user FROM bottles WHERE app = ?1 AND test = ?2 ORDER BY day DESC LIMIT ${POOL})
      WHERE user <> ?3 ORDER BY RANDOM() LIMIT ${GIVE}`,
  ).bind(s.app, s.test, s.user).all();
  return { bottles: results.map((r) => r.code) };
}

export const cleanupSql = () => 'DELETE FROM bottles WHERE day < ?1';
export const cleanupDay = (now) => dayOf(now - KEEP_BOTTLE_DAYS * 86400000);
