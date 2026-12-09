// Screens, input, save and the main loop.
(function (root) {
'use strict';
const {WARBANDS, WARBAND_ORDER, STARTER, TIERS, LEVELS, PITY, ENEMIES, UNITS, POWERS, CARD} = root.DATA;
const {Battle} = root.ENGINE;
const R = root.RENDER, S = root.SOUND;
const $ = id => document.getElementById(id);
const app = $('app');
const VERSION = '0.2.0';

// ------------------------------------------------------------ native bridge + save
const bridge = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.muster;
function native(msg) { try { if (bridge) bridge.postMessage(msg); } catch (e) { /* browser */ } }
const SAVE_KEY = 'muster_save_v1';
function freshSave() {
  const cards = {}; for (const k of WARBAND_ORDER) cards[k] = {lv: 1, c: 0};
  return {v: 1, stars: {}, unlocked: [...STARTER], cards, loadout: ['levy', 'archery', 'privateer'], sound: true, haptics: true, hints: {}, chests: 0};
}
function loadSave() {
  let s = null;
  try { s = root.__MUSTER_SAVE__ || JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { s = null; }
  const f = freshSave(); if (!s || s.v !== 1) return f;
  return Object.assign(f, s, {cards: Object.assign(f.cards, s.cards || {})});
}
let save = loadSave();
function persist() {
  const json = JSON.stringify(save);
  try { localStorage.setItem(SAVE_KEY, json); } catch (e) { /* private mode */ }
  native({type: 'save', json});
}
function haptic(kind) { if (save.haptics) native({type: 'haptic', kind}); }
function track(name, props) { native({type: 'track', name, props: props || {}}); }
S.on = save.sound;
const totalStars = () => Object.values(save.stars).reduce((a, b) => a + b, 0);

// ------------------------------------------------------------ layout (landscape, rotating the app in portrait)
const cv = $('cv');
const view = new R.BattleView(cv);
let rot = false, AW = 0, AH = 0;
function layout() {
  const w = root.innerWidth, h = root.innerHeight;
  rot = h > w * 1.05;
  AW = rot ? h : w; AH = rot ? w : h;
  app.classList.toggle('rot', rot);
  app.style.width = AW + 'px'; app.style.height = AH + 'px';
  app.style.left = rot ? w + 'px' : '0px';
  view.resize(AW, AH, Math.min(root.devicePixelRatio || 1, 2.5));
  placeRing();
}
// client (screen) point -> app-local point
function local(e) { const r = rot; return r ? [e.clientY, root.innerWidth - e.clientX] : [e.clientX, e.clientY]; }

// ------------------------------------------------------------ art helpers
const artUrlCache = {};
function artURL(key) {
  if (artUrlCache[key]) return artUrlCache[key];
  const a = R.artImage(key, 1); return (artUrlCache[key] = a.im.src);
}
const tierCol = t => TIERS[t].col;

// ------------------------------------------------------------ screen management
let screen = null;
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  screen = id; anims.length = 0;
  $('hud').hidden = id !== null; if (id) $('hud').hidden = true;
}
function modal(id, on) { $(id).hidden = !on; }
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { S.play('tap'); b.closest('.modal').hidden = true; });
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 1800); }

// portraits animated on menus
const anims = [];
function addPortrait(canvas, type, opt) { requestAnimationFrame(() => { anims.push(R.portrait(canvas, type, opt)); }); }

// ------------------------------------------------------------ title (a demo battle plays behind)
let demo = null;
function startDemo() {
  demo = new Battle(0, {loadout: ['levy', 'archery', 'privateer'], seed: 99});
  demo.gold = 9999;
  [[2, 'archery'], [3, 'privateer'], [1, 'levy'], [5, 'archery'], [4, 'levy'], [0, 'archery']].forEach(([p, w]) => demo.build(p, w));
  demo.towers.forEach(t => { demo.upgrade(t.id); });
  demo.callWave();
  view.setBattle(demo);
}
function showTitle() {
  show('s-title'); $('ver').textContent = 'v' + VERSION + ' test build';
  startDemo(); mode = 'demo';
}
$('b-play').addEventListener('click', () => { S.unlock(); S.play('tap'); showMap(); });

// ------------------------------------------------------------ campaign map
const NODES = [[180, 440], [360, 318], [560, 420], [760, 292], [950, 400], [1110, 230]];
function unlockedLevel(i) { return i === 0 || (save.stars[LEVELS[i - 1].id] || 0) > 0; }
function starPath(cx, cy, r) { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; }
function showMap() {
  show('s-map'); mode = 'menu';
  if (save.pendingChest > 0 && $('m-result').hidden) setTimeout(openPendingChest, 300);
  $('m-stars').textContent = totalStars() + '/' + LEVELS.length * 3;
  const o = [];
  o.push('<defs><filter id="rough"><feTurbulence baseFrequency="0.04" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="10"/></filter></defs>');
  o.push('<rect x="14" y="10" width="1252" height="580" rx="26" fill="#ead6a8" stroke="#2b1b14" stroke-width="5" filter="url(#rough)"/>');
  // land masses
  o.push('<path d="M60,90 C200,40 380,70 520,60 C700,50 860,40 1040,70 C1180,90 1230,160 1220,260 C1210,380 1240,480 1160,540 C980,580 760,560 560,560 C360,560 160,570 80,520 C30,440 40,300 50,200 Z" fill="#cfdc9a" stroke="#6f8c3a" stroke-width="3" opacity="0.9"/>');
  o.push('<path d="M820,330 C900,300 1040,320 1100,360 C1160,420 1120,500 1020,520 C920,530 840,480 820,420 Z" fill="#e2c98c" opacity="0.9"/>');
  o.push('<path d="M980,120 C1060,100 1180,140 1190,220 C1180,280 1100,300 1030,280 C960,250 940,160 980,120 Z" fill="#d9a87a" opacity="0.85"/>');
  o.push('<path d="M470,40 C460,140 400,200 420,280 C440,360 520,400 480,560" fill="none" stroke="#5aaad6" stroke-width="16" stroke-linecap="round"/><path d="M470,40 C460,140 400,200 420,280 C440,360 520,400 480,560" fill="none" stroke="#bfe3f2" stroke-width="3" stroke-dasharray="10 26"/>');
  // trees
  for (const [x, y] of [[120, 300], [150, 250], [250, 200], [300, 150], [620, 150], [680, 110], [740, 170], [270, 520], [650, 520], [860, 200]]) o.push(`<path d="M${x},${y} l-12,22 h24 Z M${x},${y - 12} l-10,20 h20 Z" fill="#5f8a3e" stroke="#2b1b14" stroke-width="2" stroke-linejoin="round"/>`);
  // trail
  let d = 'M' + NODES[0].join(',');
  for (let i = 1; i < NODES.length; i++) { const [a, b] = NODES[i - 1], [c, e] = NODES[i]; d += ` C${a + 90},${b} ${c - 90},${e} ${c},${e}`; }
  o.push(`<path d="${d}" fill="none" stroke="#7a5536" stroke-width="5" stroke-dasharray="4 12" stroke-linecap="round"/>`);
  // the city
  o.push('<g transform="translate(70,470)"><path d="M-30,20 L-30,-30 L30,-30 L30,20 Z" fill="#d8cbb0" stroke="#2b1b14" stroke-width="3"/><path d="M-8,20 L-8,0 Q0,-10 8,0 L8,20 Z" fill="#3a2418"/><path d="M-36,-30 L36,-30 L36,-38 L-36,-38 Z" fill="#e7dcc4" stroke="#2b1b14" stroke-width="3"/><text x="0" y="46" text-anchor="middle" font-family="Lilita One" font-size="18" fill="#2b1b14">The City</text></g>');
  LEVELS.forEach((L, i) => {
    const [x, y] = NODES[i]; const open = unlockedLevel(i); const st = save.stars[L.id] || 0;
    const next = open && !st;
    o.push(`<g class="node${open ? '' : ' locked'}" data-level="${i}" transform="translate(${x},${y})">`);
    o.push('<circle r="56" fill="transparent"/>');
    if (next) o.push('<circle r="40" fill="none" stroke="#fff3b0" stroke-width="5"><animate attributeName="r" values="34;44;34" dur="1.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0.2;1" dur="1.4s" repeatCount="indefinite"/></circle>');
    o.push(`<path d="M-2,22 L-2,-46" stroke="#2b1b14" stroke-width="5" stroke-linecap="round"/><path d="M0,-46 L34,-38 L22,-28 L34,-18 L0,-18 Z" fill="${open ? '#b8342c' : '#8f8a80'}" stroke="#2b1b14" stroke-width="3" stroke-linejoin="round"/>`);
    o.push(`<circle r="22" fill="${open ? '#f6e7c4' : '#cdbfa0'}" stroke="#2b1b14" stroke-width="4"/>${open ? `<text y="9" text-anchor="middle" font-family="Lilita One" font-size="26" fill="#2b1b14">${L.id}</text>` : '<path d="M-7,-2 v-5 a7,7 0 0 1 14,0 v5" fill="none" stroke="#2b1b14" stroke-width="3.4"/><rect x="-10" y="-2" width="20" height="14" rx="3" fill="#7a6a55" stroke="#2b1b14" stroke-width="3"/>'}`);
    for (let k = 0; k < 3; k++) o.push(`<path d="${starPath(-30 + k * 30, 42, 14)}" fill="${k < st ? '#f2c84b' : '#d9c7a3'}" stroke="#2b1b14" stroke-width="2.4" stroke-linejoin="round"/>`);
    o.push(`<text y="${-58}" x="12" text-anchor="middle" font-family="Lilita One" font-size="27" fill="#2b1b14" stroke="#ead6a8" stroke-width="6" paint-order="stroke">${L.name}</text>`);
    o.push('</g>');
  });
  const svg = $('mapsvg'); svg.innerHTML = o.join('');
  for (const n of svg.querySelectorAll('.node')) n.addEventListener('click', () => { const i = +n.dataset.level; if (!unlockedLevel(i)) { S.play('leak'); toast('Clear level ' + i + ' first'); return; } S.play('tap'); openMuster(i); });
}
$('b-bands').addEventListener('click', () => { S.play('tap'); showBands(); });
$('b-settings').addEventListener('click', () => { S.play('tap'); $('t-sound2').checked = save.sound; $('t-haptics').checked = save.haptics; $('set-ver').textContent = 'Muster v' + VERSION; refreshShop(); modal('m-settings', true); });
$('t-sound2').addEventListener('change', e => { save.sound = S.on = e.target.checked; persist(); });
$('t-sound').addEventListener('change', e => { save.sound = S.on = e.target.checked; persist(); });
$('t-haptics').addEventListener('change', e => { save.haptics = e.target.checked; persist(); });
$('b-reset').addEventListener('click', () => {
  if ($('b-reset').dataset.sure) { save = freshSave(); persist(); modal('m-settings', false); $('b-reset').textContent = 'Reset progress'; delete $('b-reset').dataset.sure; showMap(); toast('Progress reset'); }
  else { $('b-reset').dataset.sure = 1; $('b-reset').textContent = 'Tap again to erase everything'; }
});

// ------------------------------------------------------------ muster (loadout before a level)
let musterLevel = 0;
function openMuster(i) {
  musterLevel = i; const L = LEVELS[i];
  $('mu-name').textContent = L.id + '. ' + L.name;
  $('mu-blurb').textContent = L.blurb;
  save.loadout = save.loadout.filter(k => save.unlocked.includes(k));
  renderPick();
  const foes = []; for (const w of L.waves) for (const g of w) if (!foes.includes(g[0])) foes.push(g[0]);
  $('mu-foes').innerHTML = foes.map(f => `<div class="foe"><canvas data-foe="${f}"></canvas><span>${ENEMIES[f].name}</span></div>`).join('');
  bonusGold = 0; $('b-gold').disabled = false; $('b-gold').innerHTML = (noAds() ? '' : '<span class="adtag">▶ Ad: </span>') + '+100 starting gold';
  modal('m-muster', true);
  anims.length = 0;
  $('mu-foes').querySelectorAll('canvas').forEach((c, k) => addPortrait(c, c.dataset.foe, {zoom: ENEMIES[c.dataset.foe].big ? 0.55 : 0.9, delay: -k * 0.4}));
}
function renderPick() {
  $('mu-pick').innerHTML = WARBAND_ORDER.map(k => {
    const W = WARBANDS[k], own = save.unlocked.includes(k), on = save.loadout.includes(k);
    return `<button class="pk${on ? ' on' : ''}${own ? '' : ' lock'}" data-wb="${k}"><img alt="" src="${artURL(W.bld)}">${own ? W.name : '???'}<i class="t" style="background:${tierCol(W.tier)}"></i></button>`;
  }).join('');
  for (const b of $('mu-pick').querySelectorAll('.pk')) b.addEventListener('click', () => {
    const k = b.dataset.wb; if (!save.unlocked.includes(k)) { toast('Not recruited yet'); return; }
    S.play('tap');
    if (save.loadout.includes(k)) { if (save.loadout.length > 1) save.loadout = save.loadout.filter(x => x !== k); }
    else { if (save.loadout.length >= 4) save.loadout.shift(); save.loadout.push(k); }
    persist(); renderPick();
  });
}
$('b-go').addEventListener('click', () => { S.play('tap'); modal('m-muster', false); startBattle(musterLevel); });
let bonusGold = 0;
$('b-gold').addEventListener('click', () => {
  if (bonusGold) return; S.play('tap');
  rewarded('start_gold').then(ok => { if (!ok) { toast('No reward this time'); return; } bonusGold = 100; $('b-gold').disabled = true; $('b-gold').textContent = '+100 gold ready ✓'; });
});

// ------------------------------------------------------------ warbands collection
function showBands() {
  show('s-bands'); mode = 'menu';
  $('cards').innerHTML = WARBAND_ORDER.map((k, i) => {
    const W = WARBANDS[k], own = save.unlocked.includes(k), c = save.cards[k];
    const need = CARD.need[c.lv] || 0; const lvl = c.lv >= CARD.max ? '<span>Max level</span>' : `<span>Lv ${c.lv}</span><span class="bar"><i style="width:${Math.min(100, c.c / need * 100)}%"></i></span><span>${c.c}/${need}</span>`;
    return `<div class="card${own ? '' : ' locked'}"><div class="por"><img class="bld" alt="" src="${artURL(W.bld)}"><canvas data-unit="${W.elite && own && c.lv >= 1 ? W.unit : W.unit}"></canvas></div>
      <div class="name">${own ? W.name : W.name}</div><span class="tier" style="background:${tierCol(W.tier)}">${W.tier}</span>
      ${own ? `<div class="lv">${lvl}</div><div class="bl">${W.blurb}</div>` : '<div class="lockmsg">Find it in a war chest</div>'}</div>`;
  }).join('');
  $('cards').querySelectorAll('canvas').forEach((c, k) => addPortrait(c, c.dataset.unit, {zoom: 1.05, delay: -k * 0.33}));
}
$('b-bands-back').addEventListener('click', () => { S.play('tap'); showMap(); });

// ------------------------------------------------------------ battle
let battle = null, mode = 'menu', speed = 1, paused = false, levelIdx = 0;
const ui = {sel: null, pick: null, rally: false, powerAim: null, aimAt: null, rallyFlash: null};
function startBattle(i) {
  levelIdx = i; speed = 1; paused = false;
  battle = new Battle(i, {loadout: save.loadout.slice(), cardLv: Object.fromEntries(Object.entries(save.cards).map(([k, v]) => [k, v.lv])), seed: (Date.now() & 0xffff) + 1});
  if (bonusGold) { battle.gold += bonusGold; bonusGold = 0; }
  view.setBattle(battle);
  show(null); $('hud').hidden = false; mode = 'battle';
  $('b-speed').textContent = '1×'; $('b-speed').classList.remove('on');
  closeRing(); track('level_start', {level: i + 1});
  hintStep = !save.hints.tutorial && i === 0 ? 'build' : null;
  updateHud(true);
}
function closeRing() { ui.sel = null; ui.pick = null; ui.rally = false; $('ring').hidden = true; $('tip').hidden = true; }
function cancelAim() { ui.powerAim = null; ui.aimAt = null; for (const b of document.querySelectorAll('.power')) b.classList.remove('aim'); }

// ring menus
const ICONS = {
  up: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v8H9v-8H4z" fill="#5fa83a" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  sell: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.2"/><path d="M12 7v10M9 9.5c0-1.5 6-1.5 6 0s-6 1.5-6 3 6 1.5 6 0" fill="none" stroke="#2b1b14" stroke-width="1.8"/></svg>',
  rally: '<svg viewBox="0 0 24 24"><path d="M6 22V3" stroke="#2b1b14" stroke-width="2.6" stroke-linecap="round"/><path d="M6 3l13 3-6 4 6 4-13-1z" fill="#e6b845" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  max: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="#f2c84b" stroke="#2b1b14" stroke-width="2" stroke-linejoin="round"/></svg>'
};
function openPlotRing(plot) {
  ui.sel = {plot: plot.i, x: plot.x, y: plot.y}; ui.pick = null; ui.rally = false;
  const opts = battle.loadout.map(k => ({id: 'b:' + k, html: `<img alt="" src="${artURL(WARBANDS[k].bld)}"><span class="price">${WARBANDS[k].cost}</span>`, cost: WARBANDS[k].cost, wb: k}));
  renderRing(opts); S.play('tap');
  if (hintStep === 'build') hintStep = 'pick';
}
function openTowerRing(tw) {
  ui.sel = {tower: tw, x: tw.x, y: tw.y}; ui.pick = null; ui.rally = false;
  const up = battle.upgradeCost(tw);
  const opts = [up === null ? {id: 'max', html: ICONS.max + '<span class="price">MAX</span>', cost: 0, pos: -90} : {id: 'up', html: ICONS.up + `<span class="price">${up}</span>`, cost: up, pos: -90},
    {id: 'sell', html: ICONS.sell + `<span class="price">+${battle.sellValue(tw)}</span>`, cost: 0, pos: 90}];
  if (tw.kind === 'melee') opts.push({id: 'rally', html: ICONS.rally, cost: 0, pos: 180});
  renderRing(opts); S.play('tap'); showTip(tw);
}
let ringOpts = [];
function renderRing(opts) {
  ringOpts = opts; const ring = $('ring'); ring.hidden = false;
  const n = opts.length; const angles = n === 4 ? [-135, -45, 45, 135] : n === 3 ? [-90, 30, 150] : n === 2 ? [-90, 90] : n === 1 ? [-90] : [-150, -90, -30, 30, 150];
  ring.innerHTML = '<div class="halo"></div>' + opts.map((o, i) => {
    const a = (o.pos !== undefined ? o.pos : angles[i]) * Math.PI / 180; const r = 64;
    return `<button class="opt${o.cost > battle.gold ? ' poor' : ''}" data-i="${i}" style="left:${(Math.cos(a) * r).toFixed(0)}px;top:${(Math.sin(a) * r).toFixed(0)}px">${o.html}</button>`;
  }).join('');
  for (const b of ring.querySelectorAll('.opt')) b.addEventListener('pointerdown', e => { e.stopPropagation(); ringTap(+b.dataset.i, b); });
  placeRing();
}
function placeRing() {
  if (!ui.sel || $('ring').hidden) return;
  let [x, y] = view.toScreen(ui.sel.x, ui.sel.y - 18);
  x = Math.max(100, Math.min(AW - 100, x)); y = Math.max(96, Math.min(AH - 96, y));
  const ring = $('ring'); ring.style.left = x + 'px'; ring.style.top = y + 'px';
}
function refreshRingAfford() { if ($('ring').hidden) return; $('ring').querySelectorAll('.opt').forEach((b, i) => b.classList.toggle('poor', ringOpts[i].cost > battle.gold)); }
function showTip(arg, anchor) {
  const tip = $('tip'); let h = '';
  if (typeof arg === 'string') { const W = WARBANDS[arg]; h = `<b>${W.name}<span class="tier" style="background:${tierCol(W.tier)}">${W.tier}</span></b>${W.blurb}${(save.cards[arg].lv > 1) ? ` <i>(Lv ${save.cards[arg].lv})</i>` : ''}`; }
  else { const tw = arg, W = WARBANDS[tw.wb]; h = `<b>${W.name} · rank ${tw.rank}</b>${tw.rank < 3 ? (tw.rank === 2 && W.elite ? 'Rank 3 brings a ' + UNITS[W.elite].name.toLowerCase() + '.' : 'Upgrade for tougher troops.') : 'Fully upgraded.'}${tw.kind === 'melee' ? ' Use the flag to move them.' : ''}`; }
  tip.innerHTML = h; tip.hidden = false;
  const [x, y] = [parseFloat($('ring').style.left), parseFloat($('ring').style.top)];
  const below = y < AH / 2; tip.style.left = Math.max(8, Math.min(AW - 280, x - 135)) + 'px'; tip.style.top = (below ? y + 100 : y - 100 - 70) + 'px';
}
function ringTap(i, btn) {
  const o = ringOpts[i]; if (!o || !battle) return;
  if (o.id === 'max') return;
  if (o.id === 'rally') { ui.rally = true; $('ring').hidden = true; $('tip').hidden = true; S.play('tap'); setHint('Tap the road to move the flag', ui.sel.x, ui.sel.y + 40); return; }
  if (ui.pick !== o.id) {
    ui.pick = o.id; $('ring').querySelectorAll('.opt').forEach(b => b.classList.toggle('pick', b === btn)); S.play('tap');
    if (o.wb) showTip(o.wb);
    if (hintStep === 'pick') { setHint(null); hintStep = 'confirm'; }
    return;
  }
  // confirm
  if (o.cost > battle.gold) { S.play('leak'); toast('Not enough gold'); return; }
  if (o.wb) { if (battle.build(ui.sel.plot, o.wb)) { closeRing(); if (hintStep === 'confirm' || hintStep === 'pick' || hintStep === 'build') hintStep = 'wave'; } }
  else if (o.id === 'up') { const tw = ui.sel.tower; if (battle.upgrade(tw.id)) openTowerRing(tw); }
  else if (o.id === 'sell') { battle.sell(ui.sel.tower.id); closeRing(); }
}
// canvas taps
cv.addEventListener('pointerdown', e => {
  S.unlock();
  if (mode !== 'battle' || !battle || paused) return;
  const [lx, ly] = local(e); const [x, y] = view.toWorld(lx, ly);
  if (ui.powerAim) {
    const k = ui.powerAim;
    if (battle.usePower(k, x, y)) { cancelAim(); haptic('medium'); } else { S.play('leak'); toast(k === 'levy' ? 'Call the levy onto the road' : 'Not ready'); }
    return;
  }
  if (ui.rally && ui.sel && ui.sel.tower) {
    const tw = ui.sel.tower;
    if (battle.setRally(tw.id, x, y)) { S.play('rally'); ui.rallyFlash = {x: tw.rally[0], y: tw.rally[1], t: 0.8}; setHint(null); closeRing(); }
    else { const tw2 = towerAt(x, y); setHint(null); closeRing(); if (tw2 && tw2 !== tw) openTowerRing(tw2); else toast('Too far from the barracks'); }
    return;
  }
  const tw = towerAt(x, y); if (tw) { if (ui.sel && ui.sel.tower === tw) closeRing(); else openTowerRing(tw); return; }
  const p = battle.plots.find(q => !q.tower && Math.hypot(q.x - x, (q.y - 8 - y) * 1.3) < 46);
  if (p) { if (ui.sel && ui.sel.plot === p.i) closeRing(); else openPlotRing(p); return; }
  closeRing();
});
cv.addEventListener('pointermove', e => { if (ui.powerAim) { const [lx, ly] = local(e); ui.aimAt = view.toWorld(lx, ly); } });
function towerAt(x, y) { return battle.towers.find(t => Math.abs(t.x - x) < 46 && y < t.y + 22 && y > t.y - 80); }

for (const b of document.querySelectorAll('.power')) b.addEventListener('click', () => {
  if (mode !== 'battle' || paused) return; const k = b.dataset.power; closeRing();
  if (ui.powerAim === k) { cancelAim(); return; }
  if (battle.powers[k].cd > 0) { S.play('leak'); toast(POWERS[k].name + ' is recharging'); return; }
  cancelAim(); ui.powerAim = k; b.classList.add('aim'); S.play('tap');
  toast(k === 'volley' ? 'Tap where the arrows should fall' : 'Tap the road to call the levy');
});
$('b-speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('b-speed').textContent = speed + '×'; $('b-speed').classList.toggle('on', speed > 1); S.play('tap'); });
$('b-pause').addEventListener('click', () => pause(true));
function pause(on) { if (mode !== 'battle') return; paused = on; $('t-sound').checked = save.sound; modal('m-pause', on); if (on) S.play('tap'); }
$('b-resume').addEventListener('click', () => pause(false));
$('b-restart').addEventListener('click', () => { modal('m-pause', false); startBattle(levelIdx); });
$('b-quit').addEventListener('click', () => { modal('m-pause', false); paused = false; battle = null; showMap(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'battle' && !battle.result) pause(true); });
// another device's save (iCloud): keep the best of both
function mergeSave(other) {
  if (!other || other.v !== 1) return;
  for (const id in other.stars || {}) save.stars[id] = Math.max(save.stars[id] || 0, other.stars[id]);
  for (const k of other.unlocked || []) if (!save.unlocked.includes(k) && WARBANDS[k]) save.unlocked.push(k);
  for (const k in other.cards || {}) { const a = save.cards[k], b = other.cards[k]; if (a && b && (b.lv > a.lv || (b.lv === a.lv && b.c > a.c))) save.cards[k] = {lv: b.lv, c: b.c}; }
  persist(); if (screen === 's-map') showMap();
}
root.MusterNative = {
  pause: () => { if (mode === 'battle' && battle && !battle.result) pause(true); }, resume: () => {}, cloudSave: mergeSave,
  adResult: (id, earned) => { const f = adWait[id]; delete adWait[id]; if (f) f(!!earned); },
  entitlements: owned => { const had = !!save.noads; save.noads = (owned || []).includes('noads'); if (had !== save.noads) persist(); refreshShop(); },
  price: (name, price) => { if (name === 'noads') { noAdsPrice = price; refreshShop(); } },
  purchaseResult: (product, ok, message) => { if (ok) { save.noads = true; persist(); toast('Ads removed. Thank you!'); track('purchase_done'); } else if (message) toast(message); refreshShop(); }
};

// wave buttons at each road entrance
function updateWaveButtons() {
  const box = $('wavebtns');
  const show = battle && battle.canCallWave() && mode === 'battle';
  if (!show) { if (box.childElementCount) box.innerHTML = ''; return; }
  const bonus = battle.waveBonus();
  const lab = battle.wave === 0 ? 'Start!' : 'Next wave' + (bonus ? ' +' + bonus : '');
  const want = battle.paths.map((p, i) => {
    // first on-screen point of each road, nudged inside
    const q = p.pts.find(v => v[0] > 30 && v[0] < 1250 && v[1] > 30 && v[1] < 570) || p.pts[0];
    const [sx, sy] = view.toScreen(q[0], q[1]);
    return [Math.max(50, Math.min(AW - 60, sx)), Math.max(70, Math.min(AH - 50, sy)), i];
  });
  // only roads that this next wave uses (all of them for the start)
  const groups = battle.L.waves[battle.wave] || [];
  const used = new Set(groups.map(g => Math.min(g[4], battle.paths.length - 1)));
  const key = lab + want.filter(w => used.has(w[2])).map(w => w.join(',')).join('|');
  if (box.dataset.key === key) return; box.dataset.key = key;
  box.innerHTML = want.filter(w => used.has(w[2])).map(([x, y]) => `<button class="wavebtn" style="left:${x}px;top:${y}px" aria-label="${lab}"><span class="disc"><svg viewBox="0 0 32 32"><path d="M6 20 C6 12 12 8 22 8 L26 5 L26 23 L22 20 Z" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 20 L10 27 L14 27 L13 20" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg></span><span class="lab">${lab}</span></button>`).join('');
  for (const b of box.querySelectorAll('.wavebtn')) b.addEventListener('click', () => { if (paused) return; if (battle.callWave()) { box.dataset.key = ''; haptic('heavy'); if (hintStep === 'wave') { hintStep = 'later'; setHint(null); } } });
}

// tutorial hints (level 1, first time)
let hintStep = null, hintT = 0;
function setHint(text, wx, wy) {
  const h = $('hint'); if (!text) { h.hidden = true; return; }
  h.textContent = text; h.hidden = false;
  const [x, y] = view.toScreen(wx, wy); h.style.left = Math.max(8, Math.min(AW - 300, x - 110)) + 'px'; h.style.top = Math.max(60, Math.min(AH - 60, y)) + 'px';
}
function updateHints(dt) {
  if (!hintStep || !battle) return;
  if (hintStep === 'build') { const p = battle.plots.find(q => !q.tower); if (p) setHint('Tap a build spot', p.x, p.y + 26); else setHint(null); }
  else if (hintStep === 'pick') setHint('Pick a warband', ui.sel ? ui.sel.x : 600, (ui.sel ? ui.sel.y : 300) + 60);
  else if (hintStep === 'confirm') setHint('Tap it again to build', ui.sel ? ui.sel.x : 600, (ui.sel ? ui.sel.y : 300) + 60);
  else if (hintStep === 'wave') { if (!$('ring').hidden) { setHint(null); return; } const q = battle.paths[0].pts.find(v => v[0] < 1250); setHint('Build more, then tap the horn', q[0] - 160, q[1] + 50); }
  else if (hintStep === 'later') { hintT += dt; if (hintT > 6 && battle.towers.length) { const t = battle.towers[0]; setHint('Tap a barracks to upgrade it or move its flag', t.x, t.y + 30); } if (hintT > 13) { setHint(null); hintStep = null; save.hints.tutorial = 1; persist(); } }
}

// hud
let lastHud = '';
function updateHud(force) {
  if (!battle) return;
  const s = battle.lives + '|' + battle.gold + '|' + battle.wave;
  if (force || s !== lastHud) { lastHud = s; $('h-lives').textContent = battle.lives; $('h-gold').textContent = battle.gold; $('h-wave').textContent = 'Wave ' + battle.wave + '/' + battle.waves; refreshRingAfford(); }
  for (const b of document.querySelectorAll('.power')) {
    const P = battle.powers[b.dataset.power]; const pct = P.cd > 0 ? (P.cd / P.max * 100) : 0;
    b.querySelector('.cd').style.setProperty('--p', pct.toFixed(1) + '%'); b.classList.toggle('ready', P.cd <= 0 && ui.powerAim !== b.dataset.power);
  }
}
function handleEvents() {
  for (const ev of battle.drainEvents()) {
    switch (ev.k) {
      case 'build': S.play('build'); haptic('medium'); break;
      case 'upgrade': S.play('upgrade'); haptic('medium'); break;
      case 'sell': S.play('sell'); break;
      case 'wave': S.play('wave'); break;
      case 'hit': S.play('hit'); break;
      case 'heavy': S.play('heavy'); break;
      case 'arrow': S.play('arrow'); break;
      case 'kill': S.play('kill'); if (ev.big) { S.play('coin'); } break;
      case 'leak': S.play('leak'); haptic('warning'); view.shake = Math.max(view.shake, 4); break;
      case 'slam': S.play('slam'); view.shake = Math.max(view.shake, ev.big === 2 ? 9 : 5); haptic('light'); break;
      case 'volley': S.play('volley'); view.shake = Math.max(view.shake, 3); break;
      case 'power': S.play('power'); break;
      case 'fall': S.play('fall'); break;
      case 'win': case 'lose': setTimeout(() => endBattle(ev.k), 1200); break;
    }
  }
}

// ------------------------------------------------------------ ads and Remove Ads
// Rewarded ads give bonuses the player asks for; interstitials play between battles, never mid-battle,
// at most one every 3 finished battles and 3 minutes, and not before level 3. Remove Ads turns
// interstitials off and makes every rewarded bonus free.
const AD_GAP_BATTLES = 3, AD_GAP_MS = 180000, AD_FROM_LEVEL = 3;
const noAds = () => !!save.noads;
let adSeq = 0; const adWait = {};
function simulatedAd(kind) { // browser test build: a stand-in ad with a countdown
  return new Promise(res => {
    const m = $('m-ad'); m.hidden = false; let left = kind === 'rewarded' ? 3 : 2;
    $('ad-kind').textContent = kind === 'rewarded' ? 'Rewarded ad (test)' : 'Ad break (test)';
    const tickAd = () => { $('ad-left').textContent = left > 0 ? left + 's' : ''; $('ad-close').textContent = left > 0 ? (kind === 'rewarded' ? 'Skip (no reward)' : 'Close') : (kind === 'rewarded' ? 'Collect reward' : 'Close'); };
    tickAd(); const h = setInterval(() => { left--; tickAd(); if (left <= 0) clearInterval(h); }, 1000);
    $('ad-close').onclick = () => { clearInterval(h); m.hidden = true; res(left <= 0); };
  });
}
function rewarded(placement) {
  track('ad_rewarded', {placement});
  if (noAds()) return Promise.resolve(true);
  if (!bridge) return simulatedAd('rewarded');
  const id = ++adSeq; native({type: 'showRewardedAd', id, placement});
  return new Promise(res => { adWait[id] = res; });
}
function interstitial(placement) {
  const n = save.battlesSinceAd || 0; const since = Date.now() - (save.lastAdAt || 0);
  if (noAds() || n < AD_GAP_BATTLES || since < AD_GAP_MS || levelIdx + 1 < AD_FROM_LEVEL) return Promise.resolve(false);
  save.battlesSinceAd = 0; save.lastAdAt = Date.now(); persist(); track('ad_interstitial', {placement});
  if (!bridge) return simulatedAd('interstitial');
  const id = ++adSeq; native({type: 'showInterstitial', id, placement});
  return new Promise(res => { adWait[id] = res; });
}
let noAdsPrice = '$4.99';
function buyNoAds() {
  if (noAds()) { toast('Ads are already off. Thank you!'); return; }
  track('purchase_start');
  if (bridge) { native({type: 'purchase', product: 'noads'}); return; }
  save.noads = true; persist(); toast('Test build: Remove Ads switched on'); refreshShop();
}
function refreshShop() {
  $('b-noads').textContent = noAds() ? 'Ads removed ✓' : 'Remove Ads · ' + noAdsPrice;
  $('b-noads').disabled = noAds();
  for (const el of document.querySelectorAll('.adtag')) el.hidden = noAds();
}
$('b-noads').addEventListener('click', () => { S.play('tap'); buyNoAds(); });
$('b-restore').addEventListener('click', () => { S.play('tap'); if (bridge) native({type: 'restore'}); else toast('Nothing to restore in the test build'); });

// ------------------------------------------------------------ results and war chests
const CHEST_SVG = `<svg class="chest" viewBox="0 0 110 90" role="button" aria-label="Open the war chest"><ellipse cx="55" cy="84" rx="44" ry="5" fill="#000" opacity=".2"/><path d="M10 40 h90 v40 h-90z" fill="#8b5a2b" stroke="#2b1b14" stroke-width="4"/><path d="M10 40 q45 -42 90 0z" fill="#a66a33" stroke="#2b1b14" stroke-width="4"/><path d="M10 52 h90 M10 70 h90" stroke="#e6b845" stroke-width="5"/><rect x="46" y="44" width="18" height="20" rx="3" fill="#f2c84b" stroke="#2b1b14" stroke-width="3"/></svg>`;
function pickTier(pool) {
  let tot = 0; for (const k of pool) tot += TIERS[WARBANDS[k].tier].w;
  let r = Math.random() * tot; for (const k of pool) { r -= TIERS[WARBANDS[k].tier].w; if (r <= 0) return k; }
  return pool[pool.length - 1];
}
// War chest: each draw picks a warband weighted by tier. A locked one is recruited; a known one
// gains a copy. Pity: after PITY draws with no new warband, the next draw is a new one.
function rollDraws(n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const locked = WARBAND_ORDER.filter(k => !save.unlocked.includes(k));
    const forced = locked.length && (save.pity || 0) >= PITY - 1;
    const k = forced ? pickTier(locked) : pickTier(WARBAND_ORDER);
    const r = grant(k);
    save.pity = r.isNew ? 0 : (save.pity || 0) + 1;
    out.push(r);
  }
  return out;
}
function grant(k) {
  if (!save.unlocked.includes(k)) { save.unlocked.push(k); if (save.loadout.length < 4) save.loadout.push(k); return {k, isNew: true}; }
  const c = save.cards[k]; if (c.lv >= CARD.max) { return {k, max: true}; }
  c.c++; let up = false; if (c.c >= CARD.need[c.lv]) { c.c -= CARD.need[c.lv]; c.lv++; up = true; }
  return {k, up, lv: c.lv};
}
const STAR_SVG = '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="#f2c84b" stroke="#2b1b14" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const STAR_OFF = STAR_SVG.replace('#f2c84b', '#d9c7a3');
const showDraws = res => res.map((r, i) => `<div class="draw${r.isNew ? ' new' : ''}" style="animation-delay:${i * 0.25}s">${drawCard(r)}</div>`).join('');
function leaveResult(then) { // an ad break may play between battles
  modal('m-result', false); battle = null;
  interstitial('between_battles').then(then);
}
function endBattle(kind) {
  if (!battle || mode !== 'battle') return;
  mode = 'result'; closeRing(); cancelAim(); hintStep = null; setHint(null); $('wavebtns').innerHTML = '';
  save.battlesSinceAd = (save.battlesSinceAd || 0) + 1;
  const L = LEVELS[levelIdx];
  const btns = $('r-btns'); $('r-reward').innerHTML = '';
  if (kind === 'win') {
    S.play('win'); haptic('success');
    const prev = save.stars[L.id] || 0, st = battle.stars; const first = !prev;
    save.stars[L.id] = Math.max(prev, st);
    $('r-title').textContent = 'Victory!';
    $('r-sub').textContent = `${battle.lives} of 20 lives left.` + (st < 3 ? ' Lose 2 or fewer for three stars.' : '');
    $('r-stars').innerHTML = [0, 1, 2].map(i => i < st ? STAR_SVG : STAR_OFF).join('');
    $('r-stars').querySelectorAll('svg').forEach((s, i) => setTimeout(() => { s.classList.add('in'); if (i < st) S.play('coin'); }, 250 + i * 280));
    const nDraws = first ? 4 : st === 3 && prev < 3 ? 3 : 2;
    save.pendingChest = (save.pendingChest || 0) + nDraws; // kept until opened, even if the app closes
    persist();
    $('r-reward').innerHTML = `<div>${CHEST_SVG}<div class="small">Tap the war chest</div></div>`;
    const ch = $('r-reward').querySelector('.chest');
    btns.innerHTML = '';
    const finish = () => {
      btns.innerHTML = `<button id="r-again">Replay</button><button class="big" id="r-next">${levelIdx + 1 < LEVELS.length ? 'Next level' : 'Map'}</button>`;
      $('r-again').onclick = () => { const i = levelIdx; leaveResult(() => startBattle(i)); };
      $('r-next').onclick = () => { const i = levelIdx; leaveResult(() => { showMap(); if (i + 1 < LEVELS.length) openMuster(i + 1); }); };
    };
    ch.addEventListener('click', () => {
      S.play('chest'); haptic('success');
      const res = rollDraws(save.pendingChest || nDraws); save.pendingChest = 0; persist(); track('chest', {draws: res.map(r => r.k).join(',')});
      ch.parentElement.outerHTML = showDraws(res);
      // rewarded: a second, smaller chest
      btns.innerHTML = `<button class="big" id="r-bonus">${noAds() ? 'Open bonus chest' : '<span class="adtag">▶ Ad: </span>Bonus chest'}</button><button id="r-skip">No thanks</button>`;
      $('r-skip').onclick = finish;
      $('r-bonus').onclick = () => rewarded('bonus_chest').then(ok => {
        if (!ok) { toast('No reward this time'); finish(); return; }
        S.play('chest'); const more = rollDraws(2); persist();
        $('r-reward').insertAdjacentHTML('beforeend', showDraws(more)); finish();
      });
    });
    track('level_win', {level: L.id, stars: st, lives: battle.lives});
    if (L.id === 3 && first) native({type: 'requestReview'});
  } else {
    S.play('lose'); haptic('error');
    $('r-title').textContent = 'The road has fallen';
    $('r-sub').textContent = `You held ${battle.wave - 1} of ${battle.waves} waves. Try more longbowmen early, and upgrade before the big waves.`;
    $('r-stars').innerHTML = '';
    const canRevive = !battle.revived;
    btns.innerHTML = (canRevive ? `<button class="big" id="r-revive">${noAds() ? '' : '<span class="adtag">▶ Ad: </span>'}Rally! +5 lives</button>` : '') + '<button id="r-map">Map</button><button id="r-retry">Try again</button>';
    if (canRevive) $('r-revive').onclick = () => rewarded('revive').then(ok => {
      if (!ok) { toast('No reward this time'); return; }
      reviveBattle();
    });
    $('r-retry').onclick = () => { const i = levelIdx; leaveResult(() => startBattle(i)); };
    $('r-map').onclick = () => leaveResult(showMap);
    track('level_lose', {level: L.id, wave: battle.wave});
  }
  persist();
  modal('m-result', true);
}
// Revive (rewarded): back to 5 lives, the raiders nearest the gate are driven off.
function reviveBattle() {
  const b = battle; b.revived = true; b.result = null; b.lives = 5; b.leaked = 0;
  for (const e of b.enemies) if (e.state !== 'dying' && e.d > b.paths[e.pi].len * 0.8) { e.killer = null; b.kill(e); }
  b.drainEvents(); modal('m-result', false); mode = 'battle'; save.battlesSinceAd = Math.max(0, (save.battlesSinceAd || 1) - 1);
  S.play('wave'); haptic('success'); toast('The levy rallies!');
}
function openPendingChest() {
  if (!(save.pendingChest > 0)) return;
  $('r-title').textContent = 'Unopened war chest'; $('r-sub').textContent = 'From your last victory.'; $('r-stars').innerHTML = '';
  $('r-reward').innerHTML = CHEST_SVG;
  $('r-btns').innerHTML = '';
  $('r-reward').querySelector('.chest').addEventListener('click', () => {
    S.play('chest'); haptic('success');
    const res = rollDraws(save.pendingChest); save.pendingChest = 0; persist();
    $('r-reward').innerHTML = showDraws(res);
    $('r-btns').innerHTML = '<button class="big" id="r-ok">Nice</button>';
    $('r-ok').onclick = () => { modal('m-result', false); showMap(); };
  });
  modal('m-result', true);
}
function drawCard(r) {
  const W = WARBANDS[r.k]; const what = r.isNew ? 'NEW warband!' : r.max ? 'Max level' : r.up ? 'Level up! Lv ' + r.lv : `+1 copy (${save.cards[r.k].c}/${CARD.need[save.cards[r.k].lv]})`;
  return `<img alt="" src="${artURL(W.bld)}">${W.name}<span class="tag" style="background:${tierCol(W.tier)}">${W.tier}</span><span class="what">${what}</span>`;
}

// ------------------------------------------------------------ main loop
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
  view.shake = Math.max(0, view.shake - dt * 20);
  if (ui.rallyFlash) { ui.rallyFlash.t -= dt; if (ui.rallyFlash.t <= 0) ui.rallyFlash = null; }
  if (mode === 'demo' && demo) {
    demo.step(dt); demo.drainEvents(); if (demo.canCallWave() && demo.enemies.length < 6) { if (demo.wave >= demo.waves) startDemo(); else demo.callWave(); }
    if (demo.result) startDemo();
    demo.lives = 20; view.draw({});
  } else if ((mode === 'battle' || mode === 'result') && battle) {
    if (!paused) battle.step(dt * speed);
    handleEvents(); view.draw(ui); updateHud(); updateWaveButtons(); updateHints(dt);
  }
  for (const a of anims) a(dt, now / 1000);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------ boot
function boot() {
  R.measureArt();
  layout(); root.addEventListener('resize', layout);
  if (root.visualViewport) root.visualViewport.addEventListener('resize', layout);
  document.addEventListener('gesturestart', e => e.preventDefault());
  showTitle();
  requestAnimationFrame(frame);
  native({type: 'ready'}); track('app_open');
  // test hook: ?level=N jumps straight into a battle
  const q = new URLSearchParams(location.search);
  if (q.get('level')) { const i = +q.get('level') - 1; save.loadout = save.loadout.length ? save.loadout : ['levy', 'archery', 'privateer']; startBattle(i); }
  root.__muster = {get battle() { return battle; }, save: () => save, startBattle, showMap, showBands, openMuster, view, ui, grant, persist};
}
if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(boot); else boot();
})(this);
