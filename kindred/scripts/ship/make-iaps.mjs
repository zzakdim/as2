// Creates the in-app purchases listed in ship.config.json ("iaps") in App Store Connect through its API:
// type, US price (other countries follow Apple's matching prices), all countries, names in every listed
// language, review screenshot and review note. Safe to run again: anything already there is left alone.
// Run from the project root on the Mac (uses fastlane/asc_api_key.json):   npm run iaps
// Product types: CONSUMABLE (bones, coins), NON_CONSUMABLE (remove ads, unlock). Subscriptions aren't covered.
import { createSign, createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { basename } from 'node:path';
import { loadConfig, loadKey } from './config.mjs';

const cfg = loadConfig();
const APP_ID = String(cfg.ascAppId || '');
const { products: PACKS = [], reviewNote: REVIEW_NOTE = '', screenshot: SCREENSHOT = '' } = cfg.iaps || {};
if (!/^\d+$/.test(APP_ID)) { console.error('Set "ascAppId" in ship.config.json (App Store Connect → App Information → Apple ID).'); process.exit(1); }
if (!PACKS.length) { console.error('No "iaps.products" in ship.config.json.'); process.exit(1); }
const bad = PACKS.find((p) => !p.id || !p.ref || !p.price || !p.names || !['CONSUMABLE', 'NON_CONSUMABLE'].includes(p.type || 'CONSUMABLE'));
if (bad) { console.error(`iaps product needs id, ref, price, names and type CONSUMABLE or NON_CONSUMABLE: ${JSON.stringify(bad)}`); process.exit(1); }

// ---- API plumbing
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
async function all(path) { // follows paging
  const out = [];
  for (let next = path; next;) { const r = await api('GET', next); out.push(...r.data); next = r.links && r.links.next; }
  return out;
}
const rel = (type, id) => ({ data: { type, id } });

// ---- steps, each skipped when already done
async function findOrCreate(p) {
  const found = await api('GET', `/v1/apps/${APP_ID}/inAppPurchasesV2?filter[productId]=${encodeURIComponent(p.id)}&limit=1`);
  if (found.data.length) { console.log(`  exists (${found.data[0].attributes.state})`); return found.data[0].id; }
  const r = await api('POST', '/v2/inAppPurchases', { data: { type: 'inAppPurchases',
    attributes: { name: p.ref, productId: p.id, inAppPurchaseType: p.type || 'CONSUMABLE', reviewNote: REVIEW_NOTE, familySharable: !!p.familySharable },
    relationships: { app: rel('apps', APP_ID) } } });
  console.log('  created');
  return r.data.id;
}
async function localize(id, p) {
  const have = new Set((await all(`/v2/inAppPurchases/${id}/inAppPurchaseLocalizations?limit=50`)).map((l) => l.attributes.locale));
  let n = 0;
  for (const [locale, [name, description]] of Object.entries(p.names)) {
    if (have.has(locale)) continue;
    await api('POST', '/v1/inAppPurchaseLocalizations', { data: { type: 'inAppPurchaseLocalizations',
      attributes: { locale, name, description }, relationships: { inAppPurchaseV2: rel('inAppPurchases', id) } } });
    n++;
  }
  console.log(`  names: ${n ? `added ${n} languages` : 'already there'}`);
}
async function price(id, p) {
  try {
    const cur = await api('GET', `/v1/inAppPurchasePriceSchedules/${id}/manualPrices?limit=1`);
    if (cur.data.length) { console.log('  price: already set'); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  const points = await all(`/v2/inAppPurchases/${id}/pricePoints?filter[territory]=USA&limit=200`);
  const point = points.find((x) => Number(x.attributes.customerPrice) === Number(p.price));
  if (!point) throw new Error(`no US price point of $${p.price}`);
  await api('POST', '/v1/inAppPurchasePriceSchedules', {
    data: { type: 'inAppPurchasePriceSchedules', relationships: {
      inAppPurchase: rel('inAppPurchases', id), baseTerritory: rel('territories', 'USA'),
      manualPrices: { data: [{ type: 'inAppPurchasePrices', id: '${price}' }] } } },
    included: [{ type: 'inAppPurchasePrices', id: '${price}', attributes: { startDate: null },
      relationships: { inAppPurchasePricePoint: rel('inAppPurchasePricePoints', point.id) } }],
  });
  console.log(`  price: $${p.price} (other countries follow Apple's matching prices)`);
}
let TERRITORIES = null;
async function availability(id) {
  try {
    const cur = await api('GET', `/v2/inAppPurchases/${id}/inAppPurchaseAvailability`);
    if (cur.data) { console.log('  countries: already set'); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  TERRITORIES = TERRITORIES || (await all('/v1/territories?limit=200')).map((t) => ({ type: 'territories', id: t.id }));
  await api('POST', '/v1/inAppPurchaseAvailabilities', { data: { type: 'inAppPurchaseAvailabilities',
    attributes: { availableInNewTerritories: true },
    relationships: { inAppPurchase: rel('inAppPurchases', id), availableTerritories: { data: TERRITORIES } } } });
  console.log(`  countries: all ${TERRITORIES.length}`);
}
async function screenshot(id) {
  if (!SCREENSHOT) { console.log('  review screenshot: none set (iaps.screenshot); add one in App Store Connect'); return; }
  try {
    const cur = await api('GET', `/v2/inAppPurchases/${id}/appStoreReviewScreenshot`);
    if (cur.data) { console.log('  review screenshot: already there'); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  const file = readFileSync(SCREENSHOT);
  const r = await api('POST', '/v1/inAppPurchaseAppStoreReviewScreenshots', { data: { type: 'inAppPurchaseAppStoreReviewScreenshots',
    attributes: { fileName: basename(SCREENSHOT), fileSize: statSync(SCREENSHOT).size }, relationships: { inAppPurchaseV2: rel('inAppPurchases', id) } } });
  for (const op of r.data.attributes.uploadOperations) {
    const headers = Object.fromEntries((op.requestHeaders || []).map((h) => [h.name, h.value]));
    const res = await fetch(op.url, { method: op.method, headers, body: file.subarray(op.offset, op.offset + op.length) });
    if (!res.ok) throw new Error(`screenshot upload → ${res.status}`);
  }
  await api('PATCH', `/v1/inAppPurchaseAppStoreReviewScreenshots/${r.data.id}`, { data: { type: 'inAppPurchaseAppStoreReviewScreenshots', id: r.data.id,
    attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(file).digest('hex') } } });
  console.log('  review screenshot: uploaded');
}

let failed = 0;
for (const p of PACKS) {
  console.log(`\n${p.ref} (${p.id})`);
  let id;
  try { id = await findOrCreate(p); } catch (e) { console.log(`  ✗ ${e.message}`); failed++; continue; }
  for (const step of [() => localize(id, p), () => price(id, p), () => availability(id), () => screenshot(id)]) {
    try { await step(); } catch (e) { console.log(`  ✗ ${e.message}`); failed++; }
  }
}
console.log(failed
  ? `\n${failed} step(s) failed (marked ✗). Run it again; finished steps are skipped.`
  : `\nAll ${PACKS.length} products are set up. In App Store Connect → In-App Purchases they should say "Ready to Submit".`);
process.exit(failed ? 1 : 0);
