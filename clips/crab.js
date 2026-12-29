/* Short vertical clips of Age of Crab, filmed from the real game rules and art.
   node clips/crab.js <out dir> [clip ids...]     (build wrackline/www first: npm ci && npm run build in wrackline) */
'use strict';
const path = require('path'), { open, shoot, FPS } = require('./film.js');
const WWW = 'file://' + path.join(__dirname, '..', 'wrackline', 'www', 'index.html');
const ICON = 'file://' + path.join(__dirname, '..', 'wrackline', 'store', 'art');
const put = (k, v) => ['wrackline.' + k, JSON.stringify(v)];
const STORE = Object.fromEntries([put('child', false), put('beach', 'pail'), put('mutations', 2), put('nick', 'Salty Pebble'), put('quick', { w: 9, l: 3, row: 2, top: 4 }), put('runs', [{ levels: 5, secs: 900 }])]);
const CSS = `
 .film #top,.film #dock,.film .chip,.film #bubble,.film #banner,.film #arrow,.film #crowd,.film .veil,.film .sheet{display:none!important}
 .film.close #stage{transform:scale(1.55);transform-origin:50% 45%}
 .film.wide #stage{margin-top:138px;border-top:4px solid #fff3cf}
 .film.wide #filmcap .h{top:40px;font-size:46px}.film.wide #filmcap .n{bottom:330px}
 #filmcap{position:fixed;inset:0;z-index:99;pointer-events:none;font-family:'Jersey 10';text-align:center;color:#fff;line-height:.95}
 #filmcap .h{position:absolute;left:14px;right:14px;top:74px;font-size:50px;text-shadow:3px 0 #2a1a2e,-3px 0 #2a1a2e,0 3px #2a1a2e,0 -3px #2a1a2e,3px 3px #2a1a2e,-3px -3px #2a1a2e,3px -3px #2a1a2e,-3px 3px #2a1a2e,0 6px #2a1a2e}
 #filmcap .h i{font-style:normal;color:#ffc93f}
 #filmcap .n{position:absolute;left:0;right:0;bottom:190px;font-size:62px;text-shadow:3px 0 #2a1a2e,-3px 0 #2a1a2e,0 3px #2a1a2e,0 -3px #2a1a2e,3px 3px #2a1a2e,-3px -3px #2a1a2e,0 6px #2a1a2e}
 #filmcap .n.bad{color:#ff9476}#filmcap .n.good{color:#ffe27a}
 #filmcap .end{position:absolute;inset:0;background:#46a9d6;display:grid;place-content:center;justify-items:center;gap:20px;color:#2a1a2e}
 #filmcap .end img{width:190px;height:190px;border-radius:42px;border:4px solid #2a1a2e}
 #filmcap .end b{font-weight:400;font-size:72px;color:#fff3d6;text-shadow:0 5px #2a1a2e}
 #filmcap .end span{font-size:36px}`;

async function stage() { const o = await open(WWW, { store: STORE, css: CSS }); await o.step(33, 40); await o.p.waitForFunction(() => window.Wrackline); return o; }
const cap = (o, h, n = '', cls = '') => o.p.evaluate(([h, n, cls]) => { document.getElementById('filmcap').innerHTML = `<div class="h">${h}</div><div class="n ${cls}">${n}</div>`; }, [h, n, cls]);
const click = (o, sel) => o.p.evaluate(sel => document.querySelector(sel).click(), sel);
const film = (o, view) => o.p.evaluate(v => { document.body.classList.remove('close', 'wide'); document.body.classList.add('film', v); }, view);
async function endCard(o, line) {
  await o.p.evaluate(([icon, line]) => { document.getElementById('filmcap').innerHTML = `<div class="end"><img src="${icon}"><b>Age of Crab</b><span>${line}</span></div>`; return document.querySelector('.end img').decode(); }, [ICON + '/icon.png', line]);
}
/* An empty beach with real creatures on it: nobody's castle sends anything, and the tide stays out. */
async function arena(o, view = 'close') {
  await click(o, '#toQuick'); await o.step(33, 10); await click(o, '#qGo'); await o.step(33, 5); await film(o, view); await o.step(33, 3);
  await o.p.evaluate(() => { const s = Wrackline.s; for (const p of s.sides) { p.hand = []; p.bucket = 9999; p.shells = -9999; } s.tide.left = s.rules.low = 9999; s.units.length = 0; });
  if (view === 'close') await o.p.evaluate(() => { View.plain = true; }); // the castles would sit under the caption
}
const line = (o, side, list, gap = 40) => o.p.evaluate(([side, list, gap]) => { const s = Wrackline.s, cols = Math.min(5, list.length); list.forEach((t, i) => { const u = Sim.add(s, side, t, 90 + (i % cols - (cols - 1) / 2) * 20, 140 + (side ? -1 : 1) * (gap + (i / cols | 0) * 14)); }); Sound.play('send'); }, [side, list, gap]);
const wipe = o => o.p.evaluate(() => { const s = Wrackline.s; s.units.length = 0; s.shots.length = 0; s.loot.length = 0; s.tide.mark = 0; });
const count = o => o.p.evaluate(() => [0, 1].map(i => Sim.count(Wrackline.s, i)));

/* A string of small fights. Each: { mine, theirs, h, win, lose, speed } */
async function rounds(o, out, list, secs, end) {
  let i = -1, done = 0, over = 0, ending = 0; await arena(o);
  const begin = async () => { i++; over = 0; done = 0; await wipe(o); await line(o, 0, list[i].mine); await line(o, 1, list[i].theirs); await cap(o, list[i].h); };
  await begin();
  return shoot(o, out, secs, async n => {
    if (ending) return n - ending < 2 * FPS;
    if (!over) { const [a, b] = await count(o); if (!a || !b) { over = n; const r = list[i], won = !b; await cap(o, r.h, (won ? r.win : r.lose).replace('#', a), won ? 'good' : 'bad'); await o.p.evaluate(w => { Sound.play(w ? 'grow' : 'lose'); }, won); } return true; }
    if (n - over > (list[i].hold || 1.1) * FPS) { if (i < list.length - 1) await begin(); else { ending = n; await endCard(o, end); } }
    return true;
  }, { speed: () => (over ? 1 : list[Math.max(0, i)].speed || 1) });
}
const x = (n, t) => Array(n).fill(t);

/* Starts a Tide Run fight through the menus. set() runs just before it, to choose charms, ranks or the boss. */
async function fight(o, set, arg) {
  await click(o, '#toRun'); await o.step(33, 10); if (await o.p.evaluate(() => !document.querySelector('#runGo') || document.querySelector('#runS').hidden)) throw new Error('no run screen');
  await click(o, '#runGo'); await o.step(33, 20);
  for (let k = 0; k < 6 && await o.p.evaluate(() => Wrackline.s.run.phase === 'pick'); k++) { await click(o, '#tkC .pick'); await o.step(33, 25); }
  await o.p.evaluate(set, arg); await click(o, '#vsGo'); await film(o, 'wide'); await o.step(33, 3);
}

const CLIPS = {
  async lobster() {
    const o = await stage(), L = ['oldclaw'], t = await rounds(o, out('lobster'), [
      { mine: x(1, 'nipper'), theirs: L, h: 'How many crabs<br>to beat <i>1 lobster?</i>', lose: '1? Nope.', speed: 1 },
      { mine: x(3, 'nipper'), theirs: L, h: 'How about <i>3?</i>', lose: 'Nope.', speed: 3 },
      { mine: x(5, 'nipper'), theirs: L, h: 'OK, <i>5 crabs</i>', lose: 'SO close', speed: 3 },
      { mine: x(7, 'nipper'), theirs: L, h: '<i>7 crabs.</i><br>Final answer.', win: 'Lobster dinner', lose: 'Nope.', speed: 3, hold: 2 }], 45, 'Free on the App Store');
    return [o, t];
  },
  async mantis() {
    const o = await stage(), M = ['mantis'], t = await rounds(o, out('mantis'), [
      { mine: M, theirs: ['nipper'], h: 'Mantis shrimp vs<br><i>a crab</i>', win: '1 punch', lose: '', speed: 1 },
      { mine: M, theirs: ['eel'], h: 'vs <i>an eel</i>', win: '2 punches', lose: '', speed: 1 },
      { mine: M, theirs: ['urchin'], h: 'vs <i>an urchin</i>', win: '2 punches', lose: '', speed: 1 },
      { mine: M, theirs: ['oldclaw'], h: 'vs <i>a giant lobster</i>', win: '', lose: 'Ouch.', speed: 2 },
      { mine: x(2, 'mantis'), theirs: ['oldclaw'], h: 'Fine. <i>TWO</i><br>mantis shrimp.', win: 'Goodnight, lobster', lose: 'Nope.', speed: 3, hold: 2 }], 45, 'Free on the App Store');
    return [o, t];
  },
  /* The Crab of Destiny grows as enemies fall near it. */
  async destiny() {
    const o = await stage(); await fight(o, () => {
      const s = Wrackline.s, r = s.run; r.mods[0] = { destiny: 1, patch: 1, claws: 1 }; r.ranks[0].nipper = 2; r.foe.hp = 1400; s.sides[1].hp = s.sides[1].max = 1400; r.guard = null; s.sides[0].shells = 85; s.tide.left = 9999; s.rules.low = 9999; delete s.boss;
    });
    let end = 0, top = 0, full = 0; await cap(o, 'This crab is<br><i>the chosen one</i>');
    const t = await shoot(o, out('destiny'), 40, async n => {
      if (end) return n - end < 2 * FPS;
      const q = await o.p.evaluate(n => { const s = Wrackline.s; if (!s.over) for (const i of [0, 1]) { const p = s.sides[i]; p.shells = Math.max(120, p.shells); p.bucket = 9999; if (!i && Sim.count(s, 0) < 9 || i && n % 8 === 0 && Sim.count(s, 1) < 9) { p.cds.nipper = 0; if (!p.hand.includes('nipper')) p.hand.unshift('nipper'); Sim.send(s, i, 'nipper'); } } const u = s.units.find(u => !u.side && u.fate); return { size: u ? u.fate : 0, over: !!s.over }; }, n);
      if (q.size > top) { top = q.size; if (top > 2) await cap(o, `${top < 6 ? 'It eats. It grows.' : top < 10 ? 'It keeps eating.' : 'OH NO.'}<br><i>Size ${top}</i>`); if (top >= 12) full = n; }
      if (q.over || (full && n - full > 4 * FPS)) { end = n; await endCard(o, 'Free on the App Store'); } return true;
    }, { speed: () => (full || end || top < 3 ? 1 : 2) });
    return [o, t];
  },
  /* What the tide does to an army, and what a driftwood wall does about it. */
  async tide() {
    const o = await stage(); await arena(o, 'wide');
    const go = () => o.p.evaluate(() => { const s = Wrackline.s; s.units.length = 0; s.loot.length = 0; for (let i = 0; i < 13; i++) { const u = Sim.add(s, 0, 'nipper', 90 + (i % 5 - 2) * 22, 226 - (i / 5 | 0) * 14); u.face = -1; } for (const d of [-1, 0, 1]) Sim.add(s, 1, 'limpet', 90 + d * 26, 84); Object.assign(s.tide, { phase: 'low', left: 4.4, reach: 88, n: 0, mark: 0, level: -10 }); Sound.play('send'); });
    const wall = () => o.p.evaluate(() => { const s = Wrackline.s, l = s.units.filter(u => !u.side).sort((a, b) => a.y - b.y)[0]; Sim.add(s, 0, 'breakwater', 90, l.y - 12); Sound.play('wood'); }); // where the Breakwater button would put it
    let end = 0; await go(); await cap(o, '13 crabs. 1 castle.<br><i>Easy win.</i>');
    const t = await shoot(o, out('tide'), 28, async n => {
      if (end) return n - end < 2 * FPS;
      if (n === 125) await cap(o, 'Wait. <i>Is that...</i>'); if (n === 175) await cap(o, '<i>THE TIDE</i>'); if (n === 270) { await go(); await cap(o, 'Again. This time<br><i>drop a wall</i>'); }
      if (n === 270 + 115) await wall(); if (n === 270 + 190) await cap(o, '<i>Not today, ocean.</i>'); if (n === 270 + 300) { end = n; await endCard(o, 'Free on the App Store'); } return true;
    });
    return [o, t];
  },
  /* Queen Octavia stays home until half her castle is gone. */
  async queen() {
    const o = await stage(); await fight(o, () => {
      const s = Wrackline.s, r = s.run; Object.assign(r.foe, { name: 'Queen Octavia', boss: 'octa' }); s.boss = { kind: 'octa', wait: 3, tell: 0, last: 0, at: [] }; s.sides[1].max = 900; s.sides[1].hp = 480; s.sides[1].tier = 3; r.guard = null; s.sides[1].hand = ['nipper']; s.tide.left = 9999; s.rules.low = 9999;
      for (let i = 0; i < 12; i++) { const u = Sim.add(s, 0, ['nipper', 'boxer', 'limpet'][i % 3], 90 + (i % 4 - 1.5) * 24, 120 + (i / 4 | 0) * 18); Sim.run.outfit(s, u); }
    });
    let end = 0, came = 0; await cap(o, 'POV: you broke half<br><i>the queen\'s castle</i>');
    const t = await shoot(o, out('queen'), 30, async n => {
      if (end) return n - end < 2 * FPS;
      const q = await o.p.evaluate(() => { const s = Wrackline.s; s.sides[1].bucket = 9999; return { out: s.boss && s.boss.out, over: !!s.over, mine: Sim.count(s, 0) }; });
      if (q.out && !came) { came = n; await cap(o, 'She\'s coming down<br><i>HERSELF</i>'); }
      if (came && n - came === 110) await cap(o, 'Eight arms,<br><i>no patience</i>'); if (q.over || (came && (q.mine < 1 || n - came > 7 * FPS))) { end = n; await endCard(o, 'Free on the App Store'); } return true;
    });
    return [o, t];
  }
};
const dir = path.resolve(process.argv[2] || '.'), out = id => path.join(dir, `age-of-crab-${id}.mp4`);
module.exports = { stage, cap, click, film, endCard, arena, line, wipe, count, fight, CLIPS };
if (require.main === module) (async () => {
  require('fs').mkdirSync(dir, { recursive: true }); const want = process.argv.slice(3);
  for (const id of want.length ? want : Object.keys(CLIPS)) { const [o, t] = await CLIPS[id](); console.log(id, t.toFixed(1) + ' s', o.errs.length ? o.errs : 'no errors'); await o.b.close(); }
})();
