// App Store screenshots (iPhone 6.9", portrait 1320x2868) taken from the real game, with a caption on top.
// Run: node scripts/store-shots.mjs   → store/screenshots/en-US/*.png   (needs Playwright with Chromium installed)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), www = path.join(root, 'www');
const out = path.join(root, 'store', 'screenshots', 'en-US'), raw = fs.mkdtempSync(path.join(os.tmpdir(), 'mog-shots-'));
fs.mkdirSync(out, { recursive: true });

const tab = (id) => async (p) => { await p.locator(`.tabs [data-tab="${id}"]`).tap(); await p.waitForTimeout(500); };
const SHOTS = [
  { id: '1-nest', cap: 'Breed the ultimate mogglet', sub: 'Big heads, bigger jawlines', go: async () => {} },
  { id: '2-hatch', cap: 'Hatch one that mogs its parents', sub: 'Every egg is a roll of the genes', eggs: true, go: async (p) => { await p.locator('[data-act="end"]').tap(); await p.waitForTimeout(2600); } },
  { id: '3-mogoff', cap: 'Send them to the mog-off', sub: 'The judges have opinions', go: async (p) => { await tab('mog')(p); await p.locator('[data-act="fight"]').tap(); await p.waitForTimeout(9000); } },
  { id: '4-looks', cap: '13 looks to max out', sub: 'All of them run in the family', league: 4, close: true, go: async (p) => { await p.locator('.card .info').first().tap(); await p.waitForTimeout(600); } },
  { id: '5-boss', cap: 'Every league has a boss', sub: 'And every boss has one weird rule', boss: true, go: tab('mog') },
  { id: '6-family', cap: 'Build a legendary bloodline', sub: 'Everyone can mog', go: async (p) => { await p.locator('.card .info').first().tap(); await p.locator('[data-act="tree"]').tap(); await p.waitForTimeout(600); } },
];

const b = await chromium.launch(), errs = [];
// A phone page in the middle of a run. No network: the statistics server hears nothing.
async function shoot(s) {
  const ctx = await b.newContext({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  const p = await ctx.newPage(), url = 'file://' + path.join(www, 'index.html');
  await p.route(/^https?:/, (r) => r.abort());
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url + '?seed=11'); await p.waitForTimeout(400);
  const saved = await p.evaluate(({ eggs, boss, L }) => {
    const { Genes, Rng } = window.MG, looks = Genes.looksAt(L), S = JSON.parse(localStorage.getItem('mg-run'));
    const rng = Rng.create(21); Genes.setRng(() => rng.next());
    const make = (id, name, sex, lo, parents, extra) => Object.assign({ id, name, g: Genes.genesInBand(lo, lo + 0.5, 0, sex, looks), parents, gen: parents ? 1 : 0, laid: false, fought: false, swab: false, wins: 0 }, extra);
    const old = [make(1, 'Stacella', 'f', 5, null), make(2, 'Dexley', 'm', 5.2, null), make(3, 'Bortward', 'm', 4.8, null), make(4, 'Jessanna', 'f', 5.4, null)];
    const nest = [
      make(7, 'Chadington', 'm', 8, [5, 6], { gen: 2, wins: 6, farm: 20 }), make(5, 'Jawster', 'm', 7, [2, 1], { wins: 4, farm: 11 }), make(8, 'Clavius', 'm', 6.1, null, { wins: 1 }), make(9, 'Mewton', 'm', 4.6, null),
      make(6, 'Kenzleigh', 'f', 7.4, [3, 4], { wins: 5, farm: 12 }), make(10, 'Savella', 'f', 6.6, null, { wins: 2 }), make(11, 'Brianna', 'f', 5.8, null), make(12, 'Tiffynn', 'f', 4.5, null),
    ];
    for (const id of [13, 14, 15]) nest.push(make(id, ['Thadward', 'Lexie', 'Jaxton'][id - 13], id === 14 ? 'f' : 'm', 5.2, [7, 10], { gen: 3 }));
    Object.assign(S, { day: 16, aura: 34, league: L, wins: boss ? 3 : 1, boss: !!boss, cap: 14, nest, nextId: 20, eggs: [], format: 'open', event: null, focus: 'jaw', past: Object.fromEntries(old.map((m) => [m.id, { ...m, gone: true }])), club: null });
    Object.assign(S.record, { w: 18, l: 5, eggs: 14, gigN: 4, shots: 3, bosses: [0, 1] });
    S.gear = { mew: 2, pads: 1, shades: 1, lifts: 0 };
    const B = window.MG.Rules.BOSSES[L];
    S.rival = boss ? { name: B.name, g: Genes.genesInBand(7, 7.5, 0, B.sex, looks), boss: L } : { name: 'Tylbert Hunter-Eyed', g: Genes.genesInBand(6.4, 6.9, 0, 'm', looks) };
    if (eggs) S.eggs = [{ g: Genes.genesInBand(8.6, 9.2, 0, 'f', looks), parents: [6, 5], colors: [nest[4], nest[1]].map((m) => Genes.phen(m.g).color), mutation: null }];
    return JSON.stringify(S);
  }, { eggs: !!s.eggs, boss: !!s.boss, L: s.league ?? 2 });
  await ctx.addInitScript((run) => { localStorage.setItem('mg-run', run); localStorage.setItem('mg-tips', JSON.stringify(['pair', 'mog', 'end', 'gigs', 'club'])); }, saved);
  await p.goto(url); await p.waitForTimeout(700);
  // The top bar normally sits below the clock; leave a little room here too.
  await p.addStyleTag({ content: '.top{padding-top:16px!important}#toast{display:none!important}' });
  await s.go(p);
  await p.screenshot({ path: path.join(raw, s.id + '.png') });
  await ctx.close();
}
await Promise.all(SHOTS.map(shoot));

const c = await b.newPage({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1 });
for (const s of SHOTS) {
  const page = path.join(raw, 'frame.html');
  fs.writeFileSync(page, `<!doctype html><link rel="stylesheet" href="file://${path.join(www, 'css', 'fonts.css')}"><style>
    body{margin:0;width:1320px;height:2868px;overflow:hidden;background:#ff8fab;font-family:Fredoka;color:#1b1640;text-align:center}
    h1{margin:0;padding-top:96px;font-weight:700;font-size:82px;line-height:1.05}
    p{margin:22px 0 0;font-weight:500;font-size:56px;line-height:1.1}
    img{display:block;margin:64px auto 0;width:1170px;border:16px solid #1b1640;border-bottom:0;border-radius:72px 72px 0 0}
  ${s.close ? 'h1{padding-top:130px;font-size:96px}p{font-size:66px}img{width:1270px;margin-top:70px}' : ''}
  </style><h1>${s.cap}</h1><p>${s.sub}</p><img src="file://${path.join(raw, s.id + '.png')}">`);
  await c.goto('file://' + page); await c.evaluate(() => document.fonts.ready); await c.waitForTimeout(200);
  await c.screenshot({ path: path.join(out, s.id + '.png') });
}
await b.close(); fs.rmSync(raw, { recursive: true, force: true });
console.log('screenshots in', out, errs.length ? 'page errors: ' + errs.join('; ') : '');
