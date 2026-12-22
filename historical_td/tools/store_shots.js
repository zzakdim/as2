// App Store screenshots: real game screens with a caption band above the game.
// Run a local server first:  cd historical_td && python3 -m http.server 8765
// Then:  node tools/store_shots.js [outDir]   (default store/screenshots/en-US)
// Writes 2796x1290 PNGs (iPhone 6.7"/6.9" landscape slot).
// IPAD=1 node tools/store_shots.js   writes 2752x2064 PNGs (iPad 13" landscape) to store/screenshots/en-US-ipad.
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs');
const IPAD = !!process.env.IPAD;
const OUT = process.argv[2] || path.join(__dirname, '..', 'store', 'screenshots', IPAD ? 'en-US-ipad' : 'en-US');
// frame size in CSS px and pixel ratio; the game is shot at the frame's aspect and shown inset under the caption
const FW = IPAD ? 1376 : 932, FH = IPAD ? 1032 : 430, DSF = IPAD ? 2 : 3, Z = IPAD ? 1.9 : 1;
const CAP = Math.round(82 * Z), IH = FH - CAP - Math.round(10 * Z), IW = Math.round(IH * FW / FH);
const URL = 'http://localhost:8765/game/play.html';

// Each shot: the real game screen, slightly inset, under a caption band (so nothing in the game is covered).
const frame = (img, title, sub) => `<!doctype html><html><head>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grenze+Gotisch:wght@700&family=Alegreya+Sans:wght@800&display=swap">
<style>html,body{margin:0;width:${FW}px;height:${FH}px;overflow:hidden}
body{background:radial-gradient(ellipse at 50% 0%,#7a3a24,#3a1d14 60%,#24120c);display:flex;flex-direction:column;align-items:center;font-family:'Alegreya Sans',sans-serif}
.cap{height:${CAP}px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${2 * Z}px}
b{font-family:'Grenze Gotisch',serif;font-size:${40 * Z}px;line-height:1;color:#ffe9b0;text-shadow:0 3px 0 #1a0d08,0 0 18px rgba(255,190,90,.35)}
span{font-size:${17 * Z}px;color:#f3dcc0;letter-spacing:.3px}
img{width:${IW}px;height:${IH}px;border:${4 * Z}px solid #1a0d08;border-radius:${14 * Z}px;box-shadow:0 ${8 * Z}px 0 #1a0d08,0 0 0 2px #c99a45 inset}
</style></head><body><div class="cap"><b>${title}</b><span>${sub}</span></div><img src="data:image/png;base64,${img}"></body></html>`;
const HIDE = '#toast,#hint,.hint,#foecard{display:none!important}';

(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: FW, height: FH}, deviceScaleFactor: DSF});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install();
  await p.goto(URL); await p.clock.runFor(2500);
  const comp = await b.newPage({viewport: {width: FW, height: FH}, deviceScaleFactor: DSF});
  await p.addStyleTag({content: HIDE});
  const shot = async (n, title, sub) => {
    const img = (await p.screenshot()).toString('base64');
    await comp.setContent(frame(img, title, sub), {waitUntil: 'networkidle'});
    await comp.screenshot({path: path.join(OUT, n + '.png')}); console.log('wrote', n);
  };
  // a well-played save: most warbands, stars through Act I, a levelled hero
  await p.evaluate(() => {
    const M = __muster, s = M.save();
    ['crossbow', 'immortals', 'legion', 'siege', 'comanche', 'norman', 'templar', 'privateer', 'landsknecht', 'viking', 'samurai', 'aztec', 'varangian'].forEach(k => M.grant(k));
    for (let i = 1; i <= 9; i++) s.stars[i] = 3; s.stars[10] = 2;
    s.seen = ['jackal', 'runner', 'brute', 'harpy', 'scarab', 'shaman', 'colossus', 'warlord'];
    s.heroXp = {marshal: 900, yeoman: 400}; s.council = {bows: 2, coffers: 1, walls: 1}; s.hints.tutorial = 1;
    Object.keys(s.cards).forEach((k, i) => { s.cards[k].lv = 1 + (i * 7) % 4; s.cards[k].c = i % 3; }); M.persist();
  });

  // 1. a full battle at its busiest
  await p.evaluate(() => {
    const M = __muster; M.showMap(); M.startBattle(4); const B = M.battle; B.gold = 99999;
    const plan = ['norman', 'archery', 'samurai', 'crossbow', 'landsknecht', 'siege', 'legion', 'viking', 'templar'];
    B.plots.forEach((_, i) => { if (plan[i]) { B.build(i, plan[i]); const tw = B.towers[B.towers.length - 1]; if (tw) { B.upgrade(tw.id); if (i % 3) B.upgrade(tw.id); } } });
    B.callWave();
  });
  await p.clock.runFor(4000); await p.evaluate(() => { const B = __muster.battle; B.wave = Math.max(B.wave, 3); B.callWave(); });
  await p.clock.runFor(9000);
  await p.evaluate(() => { const B = __muster.battle; const e = B.enemies[0]; if (e) B.texts.push({x: e.x, y: e.y - 60, s: 'Rout! ×6', t: -0.25, big: 1}); });
  await p.clock.runFor(120); await p.evaluate(() => { __muster.battle.gold = 640; });  await p.clock.runFor(60);
  await shot('1-battle', 'Every battle is free', 'No energy. No timers. Plays offline.');

  // 2. the boss
  await p.evaluate(() => { const M = __muster; M.startBattle(11); const B = M.battle; B.gold = 99999;
    const plan = ['templar', 'immortals', 'samurai', 'crossbow', 'viking', 'siege', 'legion', 'archery', 'varangian'];
    B.plots.forEach((_, i) => { if (plan[i]) { B.build(i, plan[i]); const tw = B.towers[B.towers.length - 1]; if (tw) { B.upgrade(tw.id); B.upgrade(tw.id); } } });
    const i = B.L.waves.findIndex(g => g.some(x => x[0] === 'warlord')); B.wave = i; B.callWave(); });
  await p.clock.runFor(16000); await p.evaluate(() => { __muster.battle.gold = 410; }); await p.clock.runFor(60);
  await shot('2-boss', 'Hold the gate', 'Monsters, raiders and the Jackal Khan himself');

  // 3-5. the collection screens
  for (const [fn, n, t, s] of [
    ['showBands', '3-warbands', '15 warbands from history', 'Knights, samurai, legions, vikings and more'],
    ['showAlmanac', '4-heroes', 'Heroes that grow with you', 'They keep their levels battle after battle'],
    ['showMap', '5-map', '18 battles across three acts', 'Plus Last Stand and Weekly Orders'],
    ['showCouncil', '6-council', 'Stars build your army', 'Lasting upgrades at the War Council']]) {
    await p.evaluate(fn => { __muster.showMap(); __muster[fn](); if (fn === 'showBands') { const t = document.querySelector('.tile[data-k="samurai"]'); if (t) t.click(); } }, fn);
    await p.clock.runFor(900); await shot(n, t, s);
  }
  console.log(errs.join('\n') || 'no page errors'); await b.close();
})();
