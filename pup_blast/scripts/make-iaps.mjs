// Creates the bone packs in App Store Connect through its API: consumable, priced, available everywhere,
// named in all 8 store languages, with the review screenshot and notes. Safe to run again: anything already
// there is left alone. Run from pup_blast/ on the Mac (uses fastlane/asc_api_key.json):
//   npm run iaps
import { createSign, createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';

const APP_ID = '6826938640';
const SCREENSHOT = 'store/iap/bone-shop.png';
const REVIEW_NOTE = 'Tap the bone counter at the top of the Dig Spot (or "Get more bones" there) to open the Bone Shop. Bones buy digs, which find a random pup; the odds are listed in Settings.';

// The same product ids as www/js/store.js (PACKS).
const PACKS = [
  { id: 'com.bonepile.pupblast.starter', ref: 'Starter Pack', price: '1.99', names: {
    'en-US': ['Starter Pack', '1,000 bones + a guaranteed Epic dig'],
    'de-DE': ['Starterpaket', '1.000 Knochen + garantiert epische Grabung'],
    'es-MX': ['Pack inicial', '1,000 huesos + una excavación épica segura'],
    'fr-FR': ['Pack de départ', '1 000 os + une fouille épique garantie'],
    'id': ['Paket Pemula', '1.000 tulang + galian Epik terjamin'],
    'ja': ['スターターパック', 'ホネ1,000+エピック確定の発掘'],
    'ko': ['스타터 팩', '뼈다귀 1,000개 + 에픽 확정 발굴'],
    'pt-BR': ['Pacote inicial', '1.000 ossos + uma escavação épica garantida'],
  } },
  { id: 'com.bonepile.pupblast.bones300', ref: 'Bones 300', price: '0.99', names: {
    'en-US': ['Handful of Bones', '300 bones for digs and snacks'],
    'de-DE': ['Handvoll Knochen', '300 Knochen für Grabungen und Snacks'],
    'es-MX': ['Puñado de huesos', '300 huesos para excavar y premios'],
    'fr-FR': ["Poignée d'os", '300 os pour des fouilles et friandises'],
    'id': ['Segenggam Tulang', '300 tulang untuk galian dan camilan'],
    'ja': ['ひとつかみのホネ', '発掘とおやつに使えるホネ300'],
    'ko': ['뼈다귀 한 줌', '발굴과 간식에 쓰는 뼈다귀 300개'],
    'pt-BR': ['Punhado de ossos', '300 ossos para escavações e petiscos'],
  } },
  { id: 'com.bonepile.pupblast.bones1000', ref: 'Bones 1000', price: '2.99', names: {
    'en-US': ['Bag of Bones', '1,000 bones for digs and snacks'],
    'de-DE': ['Sack Knochen', '1.000 Knochen für Grabungen und Snacks'],
    'es-MX': ['Bolsa de huesos', '1,000 huesos para excavar y premios'],
    'fr-FR': ["Sac d'os", '1 000 os pour des fouilles et friandises'],
    'id': ['Sekantong Tulang', '1.000 tulang untuk galian dan camilan'],
    'ja': ['ホネぶくろ', '発掘とおやつに使えるホネ1,000'],
    'ko': ['뼈다귀 가방', '발굴과 간식에 쓰는 뼈다귀 1,000개'],
    'pt-BR': ['Saco de ossos', '1.000 ossos para escavações e petiscos'],
  } },
  { id: 'com.bonepile.pupblast.bones2000', ref: 'Bones 2000', price: '4.99', names: {
    'en-US': ['Crate of Bones', '2,000 bones for digs and snacks'],
    'de-DE': ['Kiste Knochen', '2.000 Knochen für Grabungen und Snacks'],
    'es-MX': ['Caja de huesos', '2,000 huesos para excavar y premios'],
    'fr-FR': ["Caisse d'os", '2 000 os pour des fouilles et friandises'],
    'id': ['Sepeti Tulang', '2.000 tulang untuk galian dan camilan'],
    'ja': ['ホネのはこ', '発掘とおやつに使えるホネ2,000'],
    'ko': ['뼈다귀 상자', '발굴과 간식에 쓰는 뼈다귀 2,000개'],
    'pt-BR': ['Caixa de ossos', '2.000 ossos para escavações e petiscos'],
  } },
];

// ---- API plumbing
let KEY;
try { KEY = JSON.parse(readFileSync('fastlane/asc_api_key.json', 'utf8')); } catch (e) {
  console.error('No fastlane/asc_api_key.json. Run from pup_blast/, after: node scripts/asc-key.mjs <ISSUER_ID>');
  process.exit(1);
}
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
    attributes: { name: p.ref, productId: p.id, inAppPurchaseType: 'CONSUMABLE', reviewNote: REVIEW_NOTE, familySharable: false },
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
  try {
    const cur = await api('GET', `/v2/inAppPurchases/${id}/appStoreReviewScreenshot`);
    if (cur.data) { console.log('  review screenshot: already there'); return; }
  } catch (e) { if (e.status !== 404) throw e; }
  const file = readFileSync(SCREENSHOT);
  const r = await api('POST', '/v1/inAppPurchaseAppStoreReviewScreenshots', { data: { type: 'inAppPurchaseAppStoreReviewScreenshots',
    attributes: { fileName: 'bone-shop.png', fileSize: statSync(SCREENSHOT).size }, relationships: { inAppPurchaseV2: rel('inAppPurchases', id) } } });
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
  ? `\n${failed} step(s) failed (marked ✗). Run it again; finished steps are skipped. If one keeps failing, send Claude the output.`
  : '\nAll 4 bone packs are set up. In App Store Connect → In-App Purchases they should say "Ready to Submit".');
process.exit(failed ? 1 : 0);
