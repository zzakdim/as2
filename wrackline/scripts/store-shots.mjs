// App Store screenshots (iPhone 6.9", portrait 1320x2868) taken from the real game, with a caption on top.
// Run: npm run build && node scripts/store-shots.mjs   → store/screenshots/en-US/*.png
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), www = path.join(root, 'www');
const out = path.join(root, 'store', 'screenshots', 'en-US'), raw = fs.mkdtempSync(path.join(os.tmpdir(), 'crab-shots-'));
fs.mkdirSync(out, { recursive: true });

const SHOTS = [
  { id: '1-battle', cap: 'Two sandcastles, one beach', sub: 'Send crabs, eels and lobsters up the sand' },
  { id: '2-tide', cap: 'The tide changes everything', sub: 'It sweeps small creatures home' },
  { id: '3-queen', cap: 'Win the crown', sub: 'Queen Octavia waits on level 12' },
  { id: '4-charms', cap: 'Every run is different', sub: 'Pick creatures and charms as you climb' },
  { id: '5-captains', cap: 'Pick a captain and a power', sub: 'Then see how far your castle gets' },
  { id: '6-night', cap: 'Watch the gulls at night', sub: 'Gull Point pays double shells' },
  { id: '7-title', cap: 'A new match every day', sub: 'Daily Tide, quick matches and Tide Runs' },
];

const b = await chromium.launch(), errs = [];
// A phone page with some earlier runs saved, so nothing is locked. No network: the statistics server hears nothing.
async function open(beach, run = null) {
  const p = await b.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true });
  await p.route(/^https?:/, r => r.abort());
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(({ beach, run }) => {
    const put = (k, v) => localStorage.setItem('wrackline.' + k, JSON.stringify(v));
    if (localStorage.getItem('wrackline.quick')) return;
    put('beach', beach); put('quick', { w: 9, l: 3, row: 2, top: 4 }); put('nick', 'Salty Pebble'); put('child', false); put('mutations', 2); if (run) { put('run', { s: run, foe: null }); put('hints', { start: 1 }); }
  }, { beach, run });
  await p.goto('file://' + path.join(www, 'index.html')); await p.waitForFunction(() => window.Wrackline); await p.waitForTimeout(900);
  // The top bar normally sits below the clock; leave the same room here.
  await p.addStyleTag({ content: ':root{--cut:22px!important;--bar:14px!important}' });
  return p;
}
const snap = (p, id) => p.screenshot({ path: path.join(raw, id + '.png') });
const look = p => p.evaluate(() => {
  const s = Wrackline.s, mine = s.units.filter(u => !u.side).length;
  return { over: !!s.over, ph: s.tide.phase, left: s.tide.left, mine, theirs: s.units.length - mine, grow: Sim.canGrow(s, 0), tier: s.sides[0].tier, hand: s.sides[0].hand.map(k => Sim.whyNot(s, 0, k)) };
});
// Plays a quick match with taps until `want` holds, then drops to normal speed for the picture.
// Both castles get extra shells, so the beach fills up sooner than in an ordinary match.
async function battle(p, want) {
  await p.evaluate(() => { Wrackline.speed = 4; });
  for (let turn = 0, t0 = Date.now(); Date.now() - t0 < 60000; turn++) {
    const q = await look(p);
    if (q.over) throw new Error('the match ended before the moment for a screenshot');
    if (await p.locator('#grow').isVisible()) { await p.locator('#grC .pick').nth(turn % 3).tap({ force: true }).catch(() => {}); continue; }
    if (want(q) && !await p.locator('#banner').isVisible()) { await p.evaluate(() => { Wrackline.speed = 1; }); await p.waitForTimeout(150); return; }
    if (q.grow) { await p.locator('#growB').tap({ force: true }); await p.waitForTimeout(80); continue; }
    await p.evaluate(() => { for (const side of Wrackline.s.sides) side.shells = Math.max(side.shells, 90); });
    const k = q.hand.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    if (k.length) await p.locator('.card').nth(k[turn % k.length]).tap({ force: true });
    await p.waitForTimeout(60);
  }
  throw new Error('never reached the moment for a screenshot');
}
const quick = async p => { await p.locator('#toQuick').tap(); await p.locator('#qGo').tap(); await p.waitForTimeout(600); };

async function day() {
  const p = await open('pail'); await snap(p, '7-title'); await quick(p);
  await battle(p, q => q.ph === 'low' && q.left > 4 && q.tier >= 1 && q.mine >= 6 && q.theirs >= 4); await snap(p, '1-battle');
  await battle(p, q => q.ph === 'hold' && q.mine + q.theirs >= 7); await snap(p, '2-tide'); await p.close();
}
async function night() {
  const p = await open('gull'); await quick(p); await battle(p, q => q.tier >= 1 && q.ph === 'low' && q.mine >= 5 && q.theirs >= 4); await snap(p, '6-night'); await p.close();
}
async function climb() {
  const p = await open('pail'); await p.locator('#toRun').tap(); await p.waitForTimeout(500); await snap(p, '5-captains'); await p.locator('#runGo').tap(); await p.waitForTimeout(400);
  for (let turn = 0, t0 = Date.now(); Date.now() - t0 < 90000; turn++) {
    if (await p.locator('#take').isVisible()) {
      if (/charm/i.test(await p.locator('#take').innerText())) { await p.waitForTimeout(500); await snap(p, '4-charms'); await p.close(); return; }
      await p.locator('#tkC .pick').first().tap(); continue;
    }
    if (await p.locator('#vs').isVisible()) { await p.locator('#vsGo').tap(); await p.evaluate(() => { Wrackline.speed = 7; }); continue; }
    await p.evaluate(() => { const me = Wrackline.s.sides[0]; me.shells = Math.max(me.shells, 90); });
    const q = await look(p), k = q.hand.map((v, i) => v ? -1 : i).filter(i => i >= 0); if (!q.over && k.length) await p.locator('.card').nth(k[turn % k.length]).tap({ force: true }); await p.waitForTimeout(60);
  }
  throw new Error('no charm pick came up');
}
// A run taken to level 12 by the rules alone, then the fight with the queen once she has waded in.
async function queen() {
  const S = createRequire(import.meta.url)('../game/sim.js'), R = S.run, s = R.create(5, 'pail', 'gus', 0, 'bucket');
  for (let i = 0; i < 900 && !(s.run.level === 12 && s.run.phase === 'vs'); i++) {
    const at = s.run.phase;
    if (at === 'pick') R.choose(s, 0); else if (at === 'stall') R.leave(s); else if (at === 'vs') R.ready(s); else { s.sides[1].hp = 0; S.step(s); R.advance(s, []); }
  }
  s.ev = []; const p = await open('pail', s); await p.locator('#toRun').tap(); await p.waitForTimeout(500);
  if (await p.locator('#runGo').isVisible()) { await p.locator('#runGo').tap(); await p.waitForTimeout(500); }
  await p.locator('#vsGo').tap(); await p.waitForTimeout(2600);
  await p.evaluate(() => {
    const s = Wrackline.s; s.sides[1].hp = s.sides[1].max * 0.45; s.sides[1].shells = 0;
    [['oldclaw', 62, 150], ['mantis', 118, 158], ['nipper', 90, 172], ['hermit', 44, 178], ['squirt', 132, 186], ['nipper', 74, 190]].forEach(([k, x, y]) => { const u = Sim.add(s, 0, k, x, y); u.hp = u.max *= 6; });
  });
  await p.waitForTimeout(3200); await p.evaluate(() => { Wrackline.s.boss.wait = 0.05; }); await p.waitForTimeout(700); await snap(p, '3-queen'); await p.close();
}
await Promise.all([day(), night(), climb(), queen()]);

const c = await b.newPage({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1 });
for (const s of SHOTS) {
  const page = path.join(raw, 'frame.html');
  fs.writeFileSync(page, `<!doctype html><link rel="stylesheet" href="file://${path.join(www, 'font.css')}"><style>
    body{margin:0;width:1320px;height:2868px;overflow:hidden;background:linear-gradient(#46a9d6 0 300px,#f3d58f 300px);font-family:'Jersey 10';color:#2a1a2e;text-align:center}
    div{height:424px;background:#46a9d6;border-bottom:14px solid #fff3cf;box-sizing:border-box;padding-top:78px}
    h1{margin:0;font-weight:400;font-size:116px;line-height:1;color:#fff8e2;text-shadow:0 8px 0 #2a1a2e}
    p{margin:26px 0 0;font-size:74px;line-height:1;color:#2a1a2e}
    img{display:block;margin:44px auto 0;width:1090px;border:14px solid #2a1a2e;border-bottom:0}
  </style><div><h1>${s.cap}</h1><p>${s.sub}</p></div><img src="file://${path.join(raw, s.id + '.png')}">`);
  await c.goto('file://' + page); await c.evaluate(() => document.fonts.ready); await c.waitForTimeout(200);
  await c.screenshot({ path: path.join(out, s.id + '.png') });
}
await b.close(); fs.rmSync(raw, { recursive: true, force: true });
console.log('screenshots in', out, errs.length ? 'page errors: ' + errs.join('; ') : '');
