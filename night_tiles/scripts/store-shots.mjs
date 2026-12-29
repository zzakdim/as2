// App Store screenshots (iPhone 6.9", portrait 1320x2868) and the review picture for Remove Ads, taken from the real app build.
// Run: npm run build && node scripts/store-shots.mjs   → store/screenshots/en-US/*.jpg, store/iap/remove-ads.png
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), www = path.join(root, 'www');
const out = path.join(root, 'store', 'screenshots', 'en-US'), raw = fs.mkdtempSync(path.join(os.tmpdir(), 'plum-shots-')); fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(path.join(root, 'store/iap'), { recursive: true });
const SHOTS = [
  { id: '1-hand', cap: 'Pay the rent with mahjong', sub: 'Runs, threes and a pair. Points times fan.' },
  { id: '2-charms', cap: 'Charms that bend the rules', sub: '52 to find, new ones every run' },
  { id: '3-count', cap: 'Watch it add up', sub: 'Every set and every charm counts' },
  { id: '4-landlord', cap: 'Sixteen odd landlords', sub: 'Each one breaks a rule you rely on' },
  { id: '5-market', cap: 'The night market', sub: 'Spend coins on charms, boxes and guests' },
  { id: '6-title', cap: 'New to mahjong?', sub: 'The first table teaches you' }
];
const b = await chromium.launch(), errs = [], EDGE = ':root{--cut:22px!important;--bar:14px!important}';
/* No network: the statistics server hears nothing. */
async function open(app) {
  const p = await b.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }); p.on('pageerror', e => errs.push(e.message)); await p.route(/^https?:/, r => r.abort());
  await p.addInitScript(app => { window.Capacitor = app ? { isNativePlatform: () => true, Plugins: { NativePurchases: { addListener() {}, getUnfinishedTransactions: async () => ({ transactions: [] }), getProducts: async () => ({ products: [] }), getPurchases: async () => ({ purchases: [] }) } } } : undefined; }, app);
  await p.goto('file://' + path.join(www, 'index.html')); await p.waitForFunction(() => window.__nt); await p.addStyleTag({ content: EDGE }); await p.evaluate(() => { document.body.append(document.querySelector('#edge')); dispatchEvent(new Event('resize')); }); await p.waitForTimeout(500); return p;
}
const snap = (p, id) => p.screenshot({ path: path.join(raw, id + '.png') }), tap = async (p, q) => { await p.locator(q).first().tap(); await p.waitForFunction(() => !window.__nt.busy); };
/* A run with a given shelf and hand, set up through the game's own rules. */
const deal = (p, o) => p.evaluate(o => {
  const nt = window.__nt; Object.assign(nt.sv.meta, { guide: true, know: 99, runs: 3, beaten: 2, far: 4 }); nt.sv.cur = 'run'; const s = Run.create(o.seed, { box: 'garden' }); for (const c of o.charms) Run.addCharm(s, ...[].concat(c)); s.coins = o.coins; s.r = o.r; s.t = o.t; s.door.rent = o.rent; if (o.lord) { s.boss = [o.lord]; s.door.dem = [o.lord]; } if (o.guests) s.guests = o.guests; Run.enter(s);
  const n = s.n; n.dealt = false; n.paid = o.paid || 0; if (o.rack) n.rack = o.rack.map(k => { const [q, fin] = [].concat(k), t = { id: ++s.id, k: q, fin: fin || '', chop: '' }; s.wall.push(t); return t; }); if (o.offers) n.offers = o.offers.map((k, i) => ({ seat: i, guest: s.guests[i] || 'regular', k, n: 1, id: ++s.id, gone: false })); nt.set(s);
}, o);
const FULLHAND = [[1, 'gold'], 2, 3, 4, 5, 6, [15, 'jade'], 15, 15, 12, 13, 14, 31, 31], SHELF = ['lantern', 'cat', 'bridge', 'chime'];

async function table() {
  const p = await open(); await snap(p, '6-title'); const ids = await p.evaluate(() => Object.keys(window.Data.CHARMS)), pick = l => l.filter(c => ids.includes([].concat(c)[0]));
  await deal(p, { seed: 21, charms: pick(['lantern', 'cat']), coins: 9, r: 0, t: 1, rent: 2250, rack: [1, 2, 3, 5, 6, 15, 15, 15, 31, 31, 10, 12, 8, 17], offers: [4, 24, 11], guests: ['pearl', 'cook', 'regular'] }); await p.waitForTimeout(700); await snap(p, '1-hand');
  await deal(p, { seed: 33, charms: pick(SHELF), coins: 14, r: 2, t: 0, rent: 9000, rack: FULLHAND }); await p.waitForTimeout(500); await p.locator('[data-do=pay]').tap(); for (let i = 0; i < 80; i++) { await p.waitForTimeout(60); if (await p.evaluate(() => /\d{2}/.test(document.querySelector('#total').textContent))) break; } await p.waitForTimeout(420); await snap(p, '3-count'); await p.close();
}
async function street() {
  const p = await open(); await deal(p, { seed: 5, charms: ['lantern', 'stones'], coins: 6, r: 3, t: 2, rent: 14000, lord: 'frost', offers: null }); await p.waitForTimeout(2600); await snap(p, '4-landlord');
  await deal(p, { seed: 11, charms: ['cat', 'bridge'], coins: 16, r: 1, t: 0, rent: 1200, rack: FULLHAND }); await p.evaluate(() => { window.__nt.sv.set.fast = true; }); await tap(p, '[data-do=pay]'); await p.waitForFunction(() => window.__nt.s.phase === 'bill' && !window.__nt.busy); await tap(p, '[data-do=market]'); await p.waitForTimeout(700); await snap(p, '5-market');
  await p.evaluate(() => { Object.assign(window.__nt.s.market.charms[1], { id: 'lantern', fin: '' }); window.__nt.render(); }); await tap(p, '[data-do=buycharm][data-i="1"]'); await p.waitForTimeout(400); await snap(p, '2-charms'); await p.close();
}
async function shop() { const p = await open(true); await tap(p, '[data-do=menu]'); await p.waitForTimeout(400); await p.screenshot({ path: path.join(root, 'store/iap/remove-ads.png') }); await p.close(); }
await Promise.all([table(), street(), shop()]);

const c = await b.newPage({ viewport: { width: 1320, height: 2868 } }), f = n => 'file://' + path.join(www, n);
for (const s of SHOTS) {
  const page = path.join(raw, 'frame.html'); fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Slab;src:url(${f('fonts/slab.woff2')})}@font-face{font-family:Osw;font-weight:400 700;src:url(${f('fonts/oswald.woff2')})}
    body{margin:0;width:1320px;height:2868px;overflow:hidden;background:#d23c27;text-align:center;color:#f5e6c4}div{height:420px;box-sizing:border-box;padding-top:84px;border-bottom:12px solid #1a1a22;background:#d23c27}
    h1{margin:0;font:400 84px/1 Slab}p{margin:34px 0 0;font:600 62px/1 Osw}img{display:block;margin:52px auto 0;width:1110px;border:14px solid #1a1a22;border-bottom:0;border-radius:44px 44px 0 0}</style><div><h1>${s.cap}</h1><p>${s.sub}</p></div><img src="file://${path.join(raw, s.id + '.png')}">`);
  await c.goto('file://' + page); await c.evaluate(() => document.fonts.ready); await c.waitForTimeout(150); await c.screenshot({ path: path.join(out, s.id + '.jpg'), type: 'jpeg', quality: 92 });
}
await b.close(); fs.rmSync(raw, { recursive: true, force: true }); console.log('screenshots in', out, errs.length ? 'page errors: ' + errs.join('; ') : '');
