// Invite codes for two-sided referral rewards. A player shares their code; a friend types it into the game, and
// once the friend has played a little (the game decides when to send it) both get the reward.
//
// POST /invite/code    { app, user }        -> { code, friends }   the install's code (made on first ask)
// POST /invite/status  { app, user }        -> { code, friends }   code is null until one was made
// POST /invite/redeem  { app, user, code }  -> { ok: true } or { error: 'unknown code' | 'own code' | 'already redeemed' }
//
// friends: how many players redeemed this install's code. Nothing else about them is ever returned.

const USER_RE = /^[0-9a-f]{64}$/;
export const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I/L
const CODE_RE = new RegExp(`^[${ALPHABET}]{6}$`);
export const INVITE_APPS = ['molepatch'];

const dayOf = (ms) => new Date(ms).toISOString().slice(0, 10);

// Codes are typed by hand: accept lower case, spaces and dashes.
export function cleanCode(raw) {
  if (typeof raw !== 'string') return null;
  const c = raw.toUpperCase().replace(/[\s-]/g, '');
  return CODE_RE.test(c) ? c : null;
}

export function checkInvite(body, apps, action) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'not an object' };
  const app = typeof body.app === 'string' ? body.app : '';
  if (!apps.includes(app) || !INVITE_APPS.includes(app)) return { error: 'unknown app' };
  if (typeof body.user !== 'string' || !USER_RE.test(body.user)) return { error: 'bad user' };
  if (action !== 'redeem') return { app, user: body.user };
  const code = cleanCode(body.code);
  if (!code) return { error: 'unknown code' };
  return { app, user: body.user, code };
}

function randomCode(random) {
  const bytes = random(6);
  return Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join('');
}
const cryptoRandom = (n) => crypto.getRandomValues(new Uint8Array(n));

async function codeOf(db, app, user) {
  const { results } = await db.prepare('SELECT code FROM invite_codes WHERE app = ?1 AND user = ?2').bind(app, user).all();
  return results[0] ? results[0].code : null;
}
async function friendsOf(db, app, code) {
  if (!code) return 0;
  const { results } = await db.prepare('SELECT COUNT(*) AS n FROM invite_redeems WHERE app = ?1 AND code = ?2').bind(app, code).all();
  return Number(results[0] && results[0].n) || 0;
}

export async function status(db, s) {
  const code = await codeOf(db, s.app, s.user);
  return { code, friends: await friendsOf(db, s.app, code) };
}

export async function makeCode(db, s, now, random = cryptoRandom) {
  let code = await codeOf(db, s.app, s.user);
  for (let i = 0; !code && i < 8; i++) {
    const c = randomCode(random);
    // INSERT OR IGNORE: a taken code (or a second request racing this one) just inserts nothing
    await db.prepare('INSERT OR IGNORE INTO invite_codes (app, code, user, day) VALUES (?1, ?2, ?3, ?4)').bind(s.app, c, s.user, dayOf(now)).run();
    code = await codeOf(db, s.app, s.user);
  }
  if (!code) throw new Error('no free code');
  return { code, friends: await friendsOf(db, s.app, code) };
}

export async function redeem(db, s, now) {
  const { results } = await db.prepare('SELECT user FROM invite_codes WHERE app = ?1 AND code = ?2').bind(s.app, s.code).all();
  if (!results[0]) return { error: 'unknown code' };
  if (results[0].user === s.user) return { error: 'own code' };
  const r = await db.prepare('INSERT OR IGNORE INTO invite_redeems (app, user, code, day) VALUES (?1, ?2, ?3, ?4)').bind(s.app, s.user, s.code, dayOf(now)).run();
  const changed = r && (r.changes ?? (r.meta && r.meta.changes));
  if (!changed) {
    const prev = await db.prepare('SELECT code FROM invite_redeems WHERE app = ?1 AND user = ?2').bind(s.app, s.user).all();
    if (prev.results[0] && prev.results[0].code === s.code) return { ok: true }; // the same code again: fine, it's a retry
    return { error: 'already redeemed' };
  }
  return { ok: true };
}
