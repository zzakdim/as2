// Sets up Game Center for Magic Boba in App Store Connect through its API: turns it on for the app, then creates
// the 3 leaderboards and 9 achievements the game reports (IDs in ios/MagicBoba/Sources/GameCenter.swift and
// reportGameCenter() in proto/play.html), each with its English text, and an image for every achievement
// (store/gamecenter/*.png, made by store/gamecenter/make_images.js).
// Safe to run again: anything already there is left alone.  Run from magic_boba/:   npm run gamecenter
// Not done here: adding the items to the app version for review (App Store Connect ▸ the version ▸ Game Center).
import { readFileSync, statSync, existsSync } from 'node:fs';
import { createSign, createHash } from 'node:crypto';
import { basename, join } from 'node:path';
import { loadConfig, loadKey } from './config.mjs';

const cfg = loadConfig();
const APP_ID = String(cfg.ascAppId || '');
if (!/^\d+$/.test(APP_ID)) { console.error('Set "ascAppId" in ship.config.json first.'); process.exit(1); }
const IMAGES = 'store/gamecenter';

// Next midnight UTC: the Daily Brew changes at 00:00 UTC (its puzzle date is the UTC date).
const tomorrow = new Date(); tomorrow.setUTCHours(24, 0, 0, 0);

const LEADERBOARDS = [
  { id: 'boba.levels_solved', ref: 'Levels Solved', name: 'Levels Solved', sort: 'DESC', unit: ['level', 'levels'] },
  { id: 'boba.endless_best', ref: 'Endless Best', name: 'Endless: Best Run', sort: 'DESC', unit: ['drink', 'drinks'] },
  { id: 'boba.daily_moves', ref: 'Daily Brew Moves', name: 'Daily Brew: Fewest Moves', sort: 'ASC', unit: ['move', 'moves'],
    recurring: { recurrenceStartDate: tomorrow.toISOString().replace('.000Z', 'Z'), recurrenceDuration: 'PT24H', recurrenceRule: 'FREQ=DAILY;INTERVAL=1' } },
];
// points: at most 100 each, 1000 for the whole game (this uses 535)
const ACHIEVEMENTS = [
  ['boba.first_win', 10, 'First Pour', 'Solve your first level.', 'You solved your first level.'],
  ['boba.level_40', 50, '40 Levels', 'Solve 40 levels.', 'You solved 40 levels.'],
  ['boba.level_80', 75, '80 Levels', 'Solve 80 levels.', 'You solved 80 levels.'],
  ['boba.level_120', 100, '120 Levels', 'Solve 120 levels.', 'You solved 120 levels.'],
  ['boba.level_160', 100, 'Every Level', 'Solve all 160 levels.', 'You solved all 160 levels.'],
  ['boba.perfect_10', 50, 'Perfect 10', 'Earn 3 stars on 10 levels.', 'You earned 3 stars on 10 levels.'],
  ['boba.regular', 25, 'Café Regular', 'Serve 25 customers.', 'You served 25 customers.'],
  ['boba.golden_tip', 25, 'Golden Tip', 'Earn a golden tip from a customer.', 'A customer left you a golden tip.'],
  ['boba.all_stars', 100, 'All Stars', 'Earn 3 stars on every level.', 'You earned 3 stars on every level.'],
];

// ---- API plumbing (same as make-iaps.mjs)
const KEY = loadKey();
const b64 = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
function token() {
  const now = Math.floor(Date.now() / 1000);
  const body = `${b64({ alg: 'ES256', kid: KEY.key_id, typ: 'JWT' })}.${b64({ iss: KEY.issuer_id, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' })}`;
  const sig = createSign('SHA256').update(body).sign({ key: KEY.key, dsaEncoding: 'ieee-p1363' });
  return `${body}.${sig.toString('base64url')}`;
}
async function api(method, path, body) {
  const url = path.startsWith('http') ? path : `https://api.appstoreconnect.apple.com${path}`;
  const res = await fetch(url, { method, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const json = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const why = (json.errors || []).map((e) => `${e.title}: ${e.detail}`).join(' | ') || text;
    const err = new Error(`${method} ${path.split('?')[0]} → ${res.status} ${why}`);
    err.status = res.status;
    throw err;
  }
  return json;
}
async function all(path) {
  const out = [];
  for (let next = path; next;) { const r = await api('GET', next); out.push(...r.data); next = r.links && r.links.next; }
  return out;
}
const rel = (type, id) => ({ data: { type, id } });
const create = async (type, attributes, relationships) => (await api('POST', `/v1/${type}`, { data: { type, attributes, relationships } })).data;
async function getOne(path) { try { return (await api('GET', path)).data; } catch (e) { if (e.status === 404) return null; throw e; } }

// ---- steps
async function detail() {
  const cur = await getOne(`/v1/apps/${APP_ID}/gameCenterDetail`);
  if (cur) { console.log('Game Center: already on for the app'); return cur.id; }
  const d = await create('gameCenterDetails', {}, { app: rel('apps', APP_ID) });
  console.log('Game Center: turned on for the app');
  return d.id;
}

async function leaderboard(gc, have, lb) {
  console.log(`\nLeaderboard ${lb.id}`);
  let id = have.get(lb.id);
  if (id) console.log('  exists');
  else {
    id = (await create('gameCenterLeaderboards', { referenceName: lb.ref, vendorIdentifier: lb.id, defaultFormatter: 'INTEGER',
      submissionType: 'BEST_SCORE', scoreSortType: lb.sort, ...(lb.recurring || {}) }, { gameCenterDetail: rel('gameCenterDetails', gc) })).id;
    console.log(`  created (${lb.sort === 'ASC' ? 'low score first' : 'high score first'}${lb.recurring ? ', recurring daily from ' + lb.recurring.recurrenceStartDate : ''})`);
  }
  const locs = await all(`/v1/gameCenterLeaderboards/${id}/localizations`);
  if (locs.some((l) => l.attributes.locale === 'en-US')) { console.log('  en-US text: already there'); return; }
  await create('gameCenterLeaderboardLocalizations', { locale: 'en-US', name: lb.name,
    formatterSuffix: ` ${lb.unit[1]}`, formatterSuffixSingular: ` ${lb.unit[0]}` }, { gameCenterLeaderboard: rel('gameCenterLeaderboards', id) });
  console.log('  en-US text: added');
}

async function uploadImage(locId, file) {
  const cur = await getOne(`/v1/gameCenterAchievementLocalizations/${locId}/gameCenterAchievementImage`);
  if (cur) { console.log('  image: already there'); return; }
  if (!existsSync(file)) { console.log(`  image: ${file} missing (run node store/gamecenter/make_images.js)`); return; }
  const bytes = readFileSync(file);
  const img = await create('gameCenterAchievementImages', { fileName: basename(file), fileSize: statSync(file).size },
    { gameCenterAchievementLocalization: rel('gameCenterAchievementLocalizations', locId) });
  for (const op of img.attributes.uploadOperations) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const res = await fetch(op.url, { method: op.method, headers, body: bytes.subarray(op.offset, op.offset + op.length) });
    if (!res.ok) throw new Error(`image upload → ${res.status}`);
  }
  await api('PATCH', `/v1/gameCenterAchievementImages/${img.id}`, { data: { type: 'gameCenterAchievementImages', id: img.id,
    attributes: { uploaded: true } } });
  console.log('  image: uploaded');
}

async function achievement(gc, have, [vid, points, name, before, after]) {
  console.log(`\nAchievement ${vid}`);
  let id = have.get(vid);
  if (id) console.log('  exists');
  else {
    id = (await create('gameCenterAchievements', { referenceName: name, vendorIdentifier: vid, points, showBeforeEarned: true, repeatable: false },
      { gameCenterDetail: rel('gameCenterDetails', gc) })).id;
    console.log(`  created (${points} points)`);
  }
  const locs = await all(`/v1/gameCenterAchievements/${id}/localizations`);
  let loc = locs.find((l) => l.attributes.locale === 'en-US');
  if (loc) console.log('  en-US text: already there');
  else {
    loc = await create('gameCenterAchievementLocalizations', { locale: 'en-US', name, beforeEarnedDescription: before, afterEarnedDescription: after },
      { gameCenterAchievement: rel('gameCenterAchievements', id) });
    console.log('  en-US text: added');
  }
  await uploadImage(loc.id, join(IMAGES, `${vid.replace('boba.', '')}.png`));
}

let failed = 0;
const gc = await detail();
const lbs = new Map((await all(`/v1/gameCenterDetails/${gc}/gameCenterLeaderboards?limit=200`)).map((d) => [d.attributes.vendorIdentifier, d.id]));
for (const lb of LEADERBOARDS) { try { await leaderboard(gc, lbs, lb); } catch (e) { console.log(`  ✗ ${e.message}`); failed++; } }
const achs = new Map((await all(`/v1/gameCenterDetails/${gc}/gameCenterAchievements?limit=200`)).map((d) => [d.attributes.vendorIdentifier, d.id]));
for (const a of ACHIEVEMENTS) { try { await achievement(gc, achs, a); } catch (e) { console.log(`  ✗ ${e.message}`); failed++; } }
console.log(failed
  ? `\n${failed} item(s) failed (marked ✗). Run it again; finished steps are skipped.`
  : '\nGame Center is set up. In App Store Connect ▸ the 1.0 version ▸ Game Center, add the leaderboards and achievements so they go to review with the app.');
process.exitCode = failed ? 1 : 0;
