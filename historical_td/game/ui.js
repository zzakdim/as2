// Screens, input, save and the main loop.
(function (root) {
'use strict';
const {WARBANDS, WARBAND_ORDER, STARTER, TIERS, LEVELS, PITY, ENEMIES, UNITS, POWERS, CARD, SKILLS, HEROES, HERO_XP, DIFF, COUNCIL, FOE_TIPS, WEEKLY, weeklyFor, weekNow} = root.DATA;
const {Battle} = root.ENGINE;
const R = root.RENDER, S = root.SOUND;
const $ = id => document.getElementById(id);
const app = $('app');
const VERSION = root.__MUSTER_VERSION__ || '1.0'; // the app passes its own version

// ------------------------------------------------------------ native bridge + save
const bridge = root.webkit && root.webkit.messageHandlers && root.webkit.messageHandlers.muster;
function native(msg) { try { if (bridge) bridge.postMessage(msg); } catch (e) { /* browser */ } }
const SAVE_KEY = 'muster_save_v1';
function freshSave() {
  const cards = {}; for (const k of WARBAND_ORDER) cards[k] = {lv: 1, c: 0};
  return {v: 1, stars: {}, unlocked: [...STARTER], cards, loadout: ['levy', 'archery', 'privateer'], sound: true, haptics: true, hints: {}, chests: 0,
    hero: 'marshal', heroXp: {}, diff: 'normal', council: {}, iron: {}, stand: {}, weekly: {wk: 0, stars: 0}, seen: []};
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
// War Council: rank r of a track costs r stars, so a track at rank r has used r(r+1)/2.
const councilSpent = () => Object.values(save.council).reduce((a, r) => a + r * (r + 1) / 2, 0);
const councilFree = () => totalStars() - councilSpent();
const heroUnlocked = k => !!HEROES[k].free || totalStars() >= (HEROES[k].stars || 0);
function heroLevel(k) { const xp = save.heroXp[k] || 0; let lv = 1; while (lv < HERO_XP.length && xp >= HERO_XP[lv]) lv++; return lv; }

// ------------------------------------------------------------ layout (landscape, rotating the app in portrait)
const cv = $('cv');
const view = new R.BattleView(cv);
let rot = false, AW = 0, AH = 0, UK = 1;
// Big screens (iPad): the whole UI is laid out for a phone-sized landscape area, then scaled up,
// so buttons, panels and text keep their phone proportions instead of shrinking into the corners.
function layout() {
  const w = root.innerWidth, h = root.innerHeight;
  rot = h > w * 1.05;
  const RW = rot ? h : w, RH = rot ? w : h;
  UK = Math.max(1, Math.min(RW / 780, RH / 440));
  AW = RW / UK; AH = RH / UK;
  app.classList.toggle('rot', rot);
  app.style.width = AW + 'px'; app.style.height = AH + 'px';
  app.style.left = rot ? w + 'px' : '0px';
  app.style.transform = (rot ? 'rotate(90deg) ' : '') + (UK > 1 ? `scale(${UK})` : '');
  app.style.setProperty('--aw', AW + 'px'); app.style.setProperty('--ah', AH + 'px');
  view.resize(AW, AH, Math.min(root.devicePixelRatio || 1, 2.5) * UK);
  placeRing();
}
// client (screen) point -> app-local point
function local(e) { const r = rot; return (r ? [e.clientY, root.innerWidth - e.clientX] : [e.clientX, e.clientY]).map(v => v / UK); }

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
function modal(id, on) { $(id).hidden = !on; if (on) { $('toast').hidden = true; clearTimeout(toast.h); } }
for (const b of document.querySelectorAll('[data-close]')) b.addEventListener('click', () => { S.play('tap'); b.closest('.modal').hidden = true; });
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, Math.max(1800, msg.length * 55)); }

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
  show('s-title'); $('ver').textContent = 'v' + VERSION;
  startDemo(); mode = 'demo';
}
$('b-play').addEventListener('click', () => { S.unlock(); S.play('tap'); showMap(); });

// ------------------------------------------------------------ campaign map
// Act I runs east along the south; Act II turns back west across the frozen north.
const NODES = [[185, 412], [350, 340], [565, 408], [745, 336], [930, 386], [1110, 340],
  [1160, 206], [990, 120], [820, 206], [650, 144], [500, 220], [310, 190],
  // Act III, on its own sheet south of the Ember Sea: north to south, then back west to the pit
  [215, 205], [410, 290], [610, 205], [825, 275], [1045, 360], [760, 470]];
const actOf = i => LEVELS[i].act === 3 ? 3 : 1;
let mapSheet = 1, mapFollow = true;   // sheet 1: Acts I-II, 3: Act III; follow: show the next battle's sheet
function unlockedLevel(i) { return i === 0 || (save.stars[LEVELS[i - 1].id] || 0) > 0; }
function starPath(cx, cy, r) { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; d += (i ? 'L' : 'M') + (cx + Math.cos(a) * rr).toFixed(1) + ',' + (cy + Math.sin(a) * rr).toFixed(1); } return d + 'Z'; }
// The campaign map: an inked chart on parchment. Drawn once, seeded, then nodes go on top.
let mapBaseSVG = null, mapBase3SVG = null;
function mapBase() {
  if (mapBaseSVG) return mapBaseSVG;
  const rnd = root.ENGINE.makeRng(41), o = [];
  const K = '#2b1b14', W = 1280, H = 600;
  const jit = (v, a) => +(v + (rnd() - 0.5) * a).toFixed(1);
  o.push('<defs><filter id="rough"><feTurbulence baseFrequency="0.035" numOctaves="2" seed="3"/><feDisplacementMap in="SourceGraphic" scale="9"/></filter>' +
    '<filter id="grain" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 0.3  0 0 0 0 0.2  0 0 0 0 0.1  0 0 0 0.22 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
    '<filter id="stain"><feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="3" seed="12"/><feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.38  0 0 0 0 0.18  0 0 0 0.9 -0.35"/><feComposite in2="SourceGraphic" operator="in"/></filter>' +
    '<clipPath id="sheet"><rect x="16" y="12" width="1248" height="576" rx="6"/></clipPath>' +
    '<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0,0 V7" stroke="#2b1b14" stroke-width="1.1" opacity="0.35"/></pattern>' +
    '<pattern id="stip" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="1.1" fill="#6e4a2a" opacity=".5"/><circle cx="10" cy="11" r="0.9" fill="#6e4a2a" opacity=".45"/></pattern></defs>');
  // the sheet itself, with grain and age stains
  o.push('<rect x="16" y="12" width="1248" height="576" rx="6" fill="#0f0805" opacity=".5" transform="translate(0,8)" filter="url(#rough)"/>');
  o.push('<g filter="url(#rough)"><rect x="16" y="12" width="1248" height="576" rx="6" fill="#ecd9ac" stroke="#2b1b14" stroke-width="5"/></g>');
  o.push('<g clip-path="url(#sheet)"><rect x="16" y="12" width="1248" height="576" fill="#ecd9ac" filter="url(#stain)"/><rect x="16" y="12" width="1248" height="576" fill="#ecd9ac" filter="url(#grain)"/>');
  // seas: the western bay, the northern firth and the south-east coast, ringed with ripple lines
  const bay = 'M16,12 L330,12 C320,60 260,70 250,110 C240,150 170,150 130,190 C90,230 40,220 16,250 Z';
  const firth = 'M330,12 L1264,12 L1264,56 C1220,64 1190,50 1140,58 C1090,66 1060,72 1010,64 C960,56 930,68 880,60 C830,52 800,44 750,48 C700,52 660,42 610,44 C560,46 520,34 490,38 C460,42 420,30 380,32 C350,34 336,24 330,12 Z';
  const coast = 'M1264,420 C1220,440 1200,470 1150,480 C1100,490 1080,530 1040,550 C1000,570 990,588 980,588 L1264,588 Z';
  for (const sea of [bay, firth, coast]) {
    for (let k = 4; k >= 1; k--) o.push(`<path d="${sea}" fill="none" stroke="#4d7f99" stroke-width="${k * 9}" stroke-linejoin="round" opacity="${0.09 + (4 - k) * 0.035}"/>`);
    o.push(`<path d="${sea}" fill="#a9c9cf" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`);
    o.push(`<path d="${sea}" fill="url(#hatch)" opacity="0.5"/>`);
  }
  // little waves
  for (const [x, y] of [[70, 60], [150, 95], [60, 150], [230, 40], [560, 26], [900, 32], [1060, 28], [1120, 540], [1200, 500], [1210, 560], [1080, 570]]) o.push(`<path d="M${x - 10},${y} q5,-6 10,0 q5,-6 10,0" fill="none" stroke="${K}" stroke-width="2" opacity="0.6"/>`);
  // ships: one in the bay, a smaller one in the firth
  const ship = (x, y, sc) => `<g transform="translate(${x},${y}) scale(${sc})"><path d="M-22,8 L22,8 L16,18 L-16,18 Z" fill="#7a5536" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/><path d="M0,8 V-24" stroke="${K}" stroke-width="2.4"/><path d="M2,-22 Q18,-12 2,4 Z" fill="#f3e3bd" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M-2,-18 Q-14,-8 -2,4 Z" fill="#f3e3bd" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M0,-24 l9,3 l-9,3" fill="#b8342c" stroke="${K}" stroke-width="1.6"/></g>`;
  o.push(ship(150, 58, 0.9), ship(1190, 34, 0.6));
  // regions: the frozen north (Act II), the dry downs, and the ashlands at the last gate
  const snow = 'M690,62 C780,70 900,78 1010,74 C1120,68 1200,70 1250,62 L1250,300 C1200,312 1120,292 1050,302 C960,314 880,292 800,302 C740,308 700,272 690,232 Z';
  o.push(`<path d="${snow}" fill="#f7f4ec" opacity="0.75"/><path d="${snow}" fill="none" stroke="#7d9aa8" stroke-width="2" stroke-dasharray="3 7" opacity="0.8"/>`);
  for (let k = 0; k < 70; k++) { const x = 700 + rnd() * 550, y = 70 + rnd() * 225; o.push(`<path d="M${x.toFixed(0)},${y.toFixed(0)} h5" stroke="#7d9aa8" stroke-width="1.4" opacity="0.5"/>`); }
  o.push('<path d="M820,330 C900,300 1040,320 1100,360 C1160,420 1120,500 1020,520 C920,530 840,480 820,420 Z" fill="#dcbf86" opacity="0.55"/><path d="M820,330 C900,300 1040,320 1100,360 C1160,420 1120,500 1020,520 C920,530 840,480 820,420 Z" fill="url(#stip)"/>');
  const ash = 'M160,250 C170,180 240,140 330,140 C410,146 430,210 400,262 C360,300 250,304 190,290 Z';
  o.push(`<path d="${ash}" fill="#8d8378" opacity="0.5"/><path d="${ash}" fill="url(#stip)"/>`);
  // a smoking cone beside the Ash Gate
  o.push(`<g transform="translate(395,128)"><path d="M-30,0 L-8,-30 H8 L30,0 Z" fill="#7a6e63" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M-8,-30 H8 L2,-22 L-4,-26 Z" fill="#c0452a" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/><path d="M0,-34 C-8,-46 8,-52 0,-64 C-6,-72 6,-80 2,-88" fill="none" stroke="#6b625a" stroke-width="5" stroke-linecap="round" opacity="0.6"/></g>`);
  // river: two inked banks with water between
  const riv = 'M470,40 C462,120 400,200 420,280 C440,360 520,400 480,588';
  o.push(`<path d="${riv}" fill="none" stroke="${K}" stroke-width="17" stroke-linecap="round"/><path d="${riv}" fill="none" stroke="#a9c9cf" stroke-width="12" stroke-linecap="round"/><path d="${riv}" fill="none" stroke="#4d7f99" stroke-width="1.4" stroke-dasharray="14 18" opacity="0.7"/>`);
  // the old aqueduct, marching across the Aqueduct Road country
  { const ax = 548, ay = 290, n = 5, w = 26; let d = `M${ax},${ay - 22} h${n * w} v4 h${-n * w} Z`; let arches = '';
    for (let k = 0; k < n; k++) arches += `M${ax + k * w + 4},${ay} v-12 a9,9 0 0 1 18,0 v12`;
    o.push(`<path d="${d}" fill="#e7dcc4" stroke="${K}" stroke-width="2.4"/><path d="M${ax},${ay} V${ay - 18} H${ax + n * w} V${ay}" fill="#e7dcc4" stroke="${K}" stroke-width="2.4"/><path d="${arches}" fill="#c9b48a" stroke="${K}" stroke-width="2"/>`); }
  // mountains: humps with one hatched flank; snow caps in the north
  const hill = (x, y, s, cap) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30,0 C-20,-10 -10,-34 0,-36 C10,-34 18,-14 30,0" fill="${cap ? '#dfe3e0' : '#e2cd9c'}" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M0,-36 C10,-34 18,-14 30,0 L4,0 C8,-12 4,-26 0,-36 Z" fill="url(#hatch)"/>` +
    (cap ? `<path d="M-12,-26 C-6,-34 4,-36 11,-26 L5,-22 L1,-28 L-4,-21 Z" fill="#fff" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>` : `<path d="M-12,-4 l4,-6 M-4,-6 l3,-5" stroke="${K}" stroke-width="1.6" stroke-linecap="round"/>`) + '</g>';
  for (const [x, y, sc] of [[1075, 152, 1], [1110, 128, 0.8], [1220, 124, 1.1], [1180, 106, 0.8], [905, 144, 0.95], [800, 112, 0.9], [740, 136, 0.75], [930, 276, 0.8], [720, 262, 0.75], [1230, 282, 0.7]]) o.push(hill(x, y, sc, true));
  // forests: clusters of round trees, shaded on one side; pines in the snow
  const tree = (x, y, r) => rnd() < 0.4
    ? `<path d="M${x},${y - r * 1.9} L${x + r * 0.75},${y} L${x - r * 0.75},${y} Z" fill="#7f9447" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x},${y - r * 1.9} L${x + r * 0.75},${y} L${x + r * 0.15},${y} Z" fill="#2b1b14" opacity="0.25"/><path d="M${x},${y} v4" stroke="${K}" stroke-width="2.4"/>`
    : `<path d="M${x},${y - r * 0.2} v${r * 1.1}" stroke="${K}" stroke-width="2.6"/><path d="M${x - r},${y - r * 0.3} C${x - r * 1.2},${y - r * 1.4} ${x - r * 0.2},${y - r * 1.8} ${x + r * 0.2},${y - r * 1.4} C${x + r * 1.3},${y - r * 1.5} ${x + r * 1.3},${y - r * 0.2} ${x + r * 0.6},${y} C${x},${y + r * 0.3} ${x - r * 0.8},${y + r * 0.2} ${x - r},${y - r * 0.3} Z" fill="#9fae63" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x + r * 0.7},${y - r * 1.1} C${x + r},${y - r * 0.6} ${x + r * 0.8},${y - r * 0.2} ${x + r * 0.4},${y - r * 0.05}" fill="none" stroke="${K}" stroke-width="1.3" opacity="0.5"/>`;
  const pine = (x, y, r) => `<path d="M${x},${y - r * 2} L${x + r * 0.7},${y} L${x - r * 0.7},${y} Z" fill="#5f7a54" stroke="${K}" stroke-width="2.2" stroke-linejoin="round"/><path d="M${x},${y - r * 2} L${x + r * 0.3},${y - r * 1.15} L${x - r * 0.3},${y - r * 1.15} Z" fill="#fff"/><path d="M${x},${y} v4" stroke="${K}" stroke-width="2.4"/>`;
  for (const [cx, cy, n, sp] of [[90, 330, 4], [215, 335, 4], [300, 545, 5], [690, 545, 5], [600, 230, 3], [850, 565, 4], [1200, 360, 3], [90, 560, 4], [1060, 250, 3, 1], [760, 290, 3, 1], [1240, 220, 2, 1]]) {
    const pts = []; for (let k = 0; k < n; k++) pts.push([jit(cx, 70), jit(cy, 40), 11 + rnd() * 5]);
    pts.sort((p, q) => p[1] - q[1]).forEach(([x, y, r]) => o.push(sp ? pine(x, y, r) : tree(x, y, r)));
  }
  // the city: a walled town
  o.push(`<g transform="translate(72,440)"><path d="M-36,22 V-8 H-28 V-14 H-20 V-8 H-6 V-26 L4,-38 L14,-26 V-8 H22 V-14 H30 V-8 H36 V22 Z" fill="#e7dcc4" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M-36,4 H36" stroke="${K}" stroke-width="1.4" opacity=".4"/><path d="M-7,22 V8 Q0,0 7,8 V22 Z" fill="#3a2418"/><path d="M4,-38 V-52 l12,4 l-12,4" fill="#b8342c" stroke="${K}" stroke-width="2"/>` +
    `<text x="0" y="46" text-anchor="middle" font-family="Alegreya SC, serif" font-weight="800" font-size="18" fill="${K}" stroke="#ecd9ac" stroke-width="5" paint-order="stroke">The City</text></g>`);
  // place names in italic, the way a chart labels land and water
  const lab = (x, y, t, sz, rot = 0, c = '#5a4030') => `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" text-anchor="middle" font-family="Alegreya Sans, serif" font-style="italic" font-weight="700" font-size="${sz}" letter-spacing="3" fill="${c}" opacity="0.8">${t}</text>`;
  o.push(lab(92, 124, 'Bay of Gulls', 17, -24, '#2f5566'), lab(1110, 568, 'The Ember Sea', 17, -14, '#2f5566'), lab(700, 36, 'The Cold Firth', 15, 0, '#2f5566'),
    lab(965, 296, 'The Greyspine', 18, 0, '#4f6a78'), lab(112, 540, 'Westwold', 17, -6), lab(800, 548, 'Dust Downs', 16, 4), lab(218, 272, 'Ashlands', 15, 0));
  // neat line: a double frame with tick marks, like an old survey sheet
  o.push(`<rect x="30" y="26" width="1220" height="548" fill="none" stroke="${K}" stroke-width="2.4"/><rect x="36" y="32" width="1208" height="536" fill="none" stroke="${K}" stroke-width="1"/>`);
  for (let x = 60; x < 1250; x += 40) o.push(`<path d="M${x},26 v6 M${x},568 v6" stroke="${K}" stroke-width="1.2"/>`);
  for (let y = 60; y < 570; y += 40) o.push(`<path d="M30,${y} h6 M1244,${y} h6" stroke="${K}" stroke-width="1.2"/>`);
  o.push('</g>');
  return (mapBaseSVG = o.join(''));
}
// The Act III sheet: the southern marches, across the Ember Sea. Same inks as the first sheet.
function mapBase3() {
  if (mapBase3SVG) return mapBase3SVG;
  const first = mapBase(), defs = first.slice(0, first.indexOf('</defs>') + 7);
  const rnd = root.ENGINE.makeRng(77), o = [defs.replace(/id="/g, 'id="s3').replace(/url\(#/g, 'url(#s3')];
  const K = '#2b1b14', u = id => `url(#s3${id})`;
  const jit = (v, a) => +(v + (rnd() - 0.5) * a).toFixed(1);
  o.push(`<rect x="16" y="12" width="1248" height="576" rx="6" fill="#0f0805" opacity=".5" transform="translate(0,8)" filter="${u('rough')}"/>`);
  o.push(`<g filter="${u('rough')}"><rect x="16" y="12" width="1248" height="576" rx="6" fill="#ecd3a2" stroke="${K}" stroke-width="5"/></g>`);
  o.push(`<g clip-path="${u('sheet')}"><rect x="16" y="12" width="1248" height="576" fill="#ecd3a2" filter="${u('stain')}"/><rect x="16" y="12" width="1248" height="576" fill="#ecd3a2" filter="${u('grain')}"/>`);
  // the Ember Sea along the north edge, a lagoon in the east
  const sea = 'M16,12 L1264,12 L1264,90 C1200,110 1140,84 1080,100 C1010,118 960,96 900,108 C840,120 790,92 720,104 C640,118 600,96 520,112 C440,128 380,104 330,122 C270,142 210,118 150,132 C100,144 60,128 16,140 Z';
  const lagoon = 'M1264,420 C1220,410 1190,440 1196,480 C1202,520 1240,540 1264,536 Z';
  for (const w of [sea, lagoon]) {
    for (let k = 4; k >= 1; k--) o.push(`<path d="${w}" fill="none" stroke="#4d7f99" stroke-width="${k * 9}" stroke-linejoin="round" opacity="${0.09 + (4 - k) * 0.035}"/>`);
    o.push(`<path d="${w}" fill="#a9c9cf" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="${w}" fill="${u('hatch')}" opacity="0.5"/>`);
  }
  for (const [x, y] of [[90, 60], [300, 44], [520, 66], [760, 40], [980, 58], [1180, 46], [1230, 470]]) o.push(`<path d="M${x - 10},${y} q5,-6 10,0 q5,-6 10,0" fill="none" stroke="${K}" stroke-width="2" opacity="0.6"/>`);
  // our fleet at anchor off the landing
  const ship = (x, y, sc) => `<g transform="translate(${x},${y}) scale(${sc})"><path d="M-22,8 L22,8 L16,18 L-16,18 Z" fill="#7a5536" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/><path d="M0,8 V-24" stroke="${K}" stroke-width="2.4"/><path d="M2,-22 Q18,-12 2,4 Z" fill="#f3e3bd" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M-2,-18 Q-14,-8 -2,4 Z" fill="#f3e3bd" stroke="${K}" stroke-width="2" stroke-linejoin="round"/><path d="M0,-24 l9,3 l-9,3" fill="#b8342c" stroke="${K}" stroke-width="1.6"/></g>`;
  o.push(ship(120, 84, 0.9), ship(330, 70, 0.7), ship(600, 60, 0.6));
  // sand seas: stippled dune fields with crest lines
  const desert = 'M520,300 C600,250 760,330 900,320 C1040,310 1160,250 1250,280 L1250,410 C1180,420 1120,400 1060,440 C980,490 860,410 760,400 C660,390 560,380 520,300 Z';
  o.push(`<path d="${desert}" fill="#e2c07e" opacity="0.6"/><path d="${desert}" fill="${u('stip')}"/>`);
  for (let k = 0; k < 26; k++) { const x = 560 + rnd() * 680, y = 300 + rnd() * 120; o.push(`<path d="M${x.toFixed(0)},${y.toFixed(0)} q14,-10 28,0" fill="none" stroke="#a8894a" stroke-width="1.6" opacity="0.7"/>`); }
  // the salt flats: pale, cracked
  const salt = 'M300,250 C360,220 480,240 520,290 C540,330 470,350 400,345 C330,340 270,300 300,250 Z';
  o.push(`<path d="${salt}" fill="#f6f0e2" opacity="0.9" stroke="#b9ab8c" stroke-width="2" stroke-dasharray="4 6"/>`);
  for (let k = 0; k < 10; k++) { let x = 320 + rnd() * 180, y = 260 + rnd() * 70, d = `M${x.toFixed(0)},${y.toFixed(0)}`; for (let j = 0; j < 3; j++) { x += (rnd() - 0.5) * 30; y += (rnd() - 0.5) * 18; d += ` L${x.toFixed(0)},${y.toFixed(0)}`; } o.push(`<path d="${d}" fill="none" stroke="#b9ab8c" stroke-width="1.2"/>`); }
  // the oasis: a pond ringed with palms
  o.push('<path d="M560,222 C580,204 640,204 660,222 C672,238 640,252 606,250 C572,248 548,238 560,222 Z" fill="#a9c9cf" stroke="#2b1b14" stroke-width="2.6"/>');
  const palm = (x, y, r) => `<path d="M${x},${y} q${-r * 0.2},${-r} ${r * 0.1},${-r * 1.9}" fill="none" stroke="${K}" stroke-width="3"/><path d="M${x + r * 0.1},${y - r * 1.9} q${-r},${-r * 0.4} ${-r * 1.4},${r * 0.4} M${x + r * 0.1},${y - r * 1.9} q${r},${-r * 0.5} ${r * 1.4},${r * 0.3} M${x + r * 0.1},${y - r * 1.9} q${-r * 0.3},${-r * 0.9} ${-r},${-r * 0.9} M${x + r * 0.1},${y - r * 1.9} q${r * 0.4},${-r * 0.9} ${r},${-r * 0.8}" fill="none" stroke="#5f8a3e" stroke-width="4" stroke-linecap="round"/>`;
  for (const [x, y, r] of [[548, 214, 10], [676, 220, 11], [590, 262, 9], [650, 258, 10], [520, 238, 8], [700, 244, 8], [1220, 440, 9], [1200, 520, 8]]) o.push(palm(x, y, r));
  // the drowned temple: broken columns standing in a marsh
  o.push('<path d="M760,190 C800,170 900,180 930,210 C950,240 900,262 850,258 C800,254 740,230 760,190 Z" fill="#b7c69a" opacity="0.7"/>');
  const col = (x, y, h) => `<path d="M${x - 5},${y} V${y - h} H${x + 5} V${y} Z" fill="#e7dcc4" stroke="${K}" stroke-width="2.2"/><path d="M${x - 8},${y - h} H${x + 8} V${y - h - 4} H${x - 8} Z" fill="#e7dcc4" stroke="${K}" stroke-width="2"/>`;
  for (const [x, y, h] of [[790, 222, 26], [812, 214, 18], [884, 226, 30], [906, 236, 14], [930, 222, 22]]) o.push(col(x, y, h));
  // glass desert: glinting shards
  for (let k = 0; k < 14; k++) { const x = 1000 + rnd() * 200, y = 260 + rnd() * 100; o.push(`<path d="M${x.toFixed(0)},${y.toFixed(0)} l4,-9 l4,9 z" fill="#cfe6ea" stroke="${K}" stroke-width="1.2" opacity="0.85"/>`); }
  // the brood pit: a dark crater with tunnels
  o.push('<g transform="translate(900,500)"><ellipse rx="92" ry="44" fill="#a07a52" stroke="#2b1b14" stroke-width="3"/><ellipse rx="66" ry="30" cy="4" fill="#5a3f2a" stroke="#2b1b14" stroke-width="2.4"/><ellipse rx="40" ry="16" cy="8" fill="#2e2018"/>' +
    '<path d="M-60,-6 q-6,-12 6,-18 M54,-10 q12,-8 18,4 M-20,-28 q4,-10 14,-8" fill="none" stroke="#2b1b14" stroke-width="2"/></g>');
  // mountains along the west
  const hill = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-30,0 C-20,-10 -10,-34 0,-36 C10,-34 18,-14 30,0" fill="#e2bf8a" stroke="${K}" stroke-width="2.6" stroke-linejoin="round"/><path d="M0,-36 C10,-34 18,-14 30,0 L4,0 C8,-12 4,-26 0,-36 Z" fill="${u('hatch')}"/></g>`;
  for (const [x, y, sc] of [[70, 300, 1], [110, 360, 0.8], [60, 420, 1.1], [150, 470, 0.8], [90, 540, 0.9], [330, 470, 0.8], [420, 520, 0.9], [1150, 210, 0.8], [1210, 240, 0.7]]) o.push(hill(x, y, sc));
  for (let k = 0; k < 12; k++) { const x = jit(240, 300), y = jit(430, 120); o.push(`<path d="M${x},${y} q10,-8 20,0" fill="none" stroke="#a8894a" stroke-width="1.6" opacity="0.6"/>`); }
  const lab = (x, y, t, sz, rot = 0, c = '#5a4030') => `<text x="${x}" y="${y}" transform="rotate(${rot} ${x} ${y})" text-anchor="middle" font-family="Alegreya Sans, serif" font-style="italic" font-weight="700" font-size="${sz}" letter-spacing="3" fill="${c}" opacity="0.8">${t}</text>`;
  o.push(lab(700, 40, 'The Ember Sea', 18, 0, '#2f5566'), lab(1000, 430, 'The Red Waste', 17, -4), lab(410, 370, 'Salt Pans', 15, 0), lab(180, 520, 'Thornhills', 16, -6), lab(900, 572, 'The Brood Pit', 15, 0, '#3a2418'));
  o.push(`<text x="1160" y="560" text-anchor="middle" font-family="Grenze Gotisch, serif" font-weight="700" font-size="30" fill="${K}" opacity="0.75">Act III</text>`);
  o.push(`<rect x="30" y="26" width="1220" height="548" fill="none" stroke="${K}" stroke-width="2.4"/><rect x="36" y="32" width="1208" height="536" fill="none" stroke="${K}" stroke-width="1"/>`);
  for (let x = 60; x < 1250; x += 40) o.push(`<path d="M${x},26 v6 M${x},568 v6" stroke="${K}" stroke-width="1.2"/>`);
  for (let y = 60; y < 570; y += 40) o.push(`<path d="M30,${y} h6 M1244,${y} h6" stroke="${K}" stroke-width="1.2"/>`);
  o.push('</g>');
  return (mapBase3SVG = o.join(''));
}
// A ribbon that sails between the two sheets.
function sailRibbon(x, y, label, open) {
  return `<g class="sail${open ? '' : ' locked'}" transform="translate(${x},${y})"><circle r="60" fill="transparent"/>` +
    `<path d="M-92,-20 H92 L80,0 L92,20 H-92 L-80,0 Z" fill="${open ? '#b8342c' : '#a39985'}" stroke="#2b1b14" stroke-width="3.5" stroke-linejoin="round"/>` +
    `<text y="8" text-anchor="middle" font-family="Alegreya SC, serif" font-weight="800" font-size="22" fill="#f6e7c4" stroke="#2b1b14" stroke-width="1">${label}</text></g>`;
}
let mapNext = -1;
function showMap(sheet) {
  show('s-map'); mode = 'menu'; ageIfDue();
  if (save.pendingChest > 0 && $('m-result').hidden) setTimeout(openPendingChest, 300);
  $('m-stars').textContent = totalStars() + '/' + LEVELS.length * 3;
  const nextRank = Math.min(...Object.keys(COUNCIL).map(k => (save.council[k] || 0) < 3 ? (save.council[k] || 0) + 1 : 99));
  $('council-dot').hidden = councilFree() < nextRank;
  $('b-weekly').classList.toggle('lockd', !standOpen());
  $('weekly-dot').hidden = !standOpen() || (save.weekly.wk === weekNow() && save.weekly.stars > 0);
  $('bands-dot').hidden = !WARBAND_ORDER.some(k => save.unlocked.includes(k) && save.cards[k].lv < CARD.max && save.cards[k].c >= CARD.need[save.cards[k].lv]);
  // hero medallion and the next-battle banner
  const hk = heroUnlocked(save.hero) ? save.hero : 'marshal';
  $('map-hero-lab').textContent = 'Lv ' + heroLevel(hk);
  addPortrait($('map-hero'), HEROES[hk].unit, {zoom: 1.35});
  let nx = LEVELS.findIndex((L, i) => unlockedLevel(i) && !save.stars[L.id]);
  if (nx < 0) nx = LEVELS.findIndex(L => (save.stars[L.id] || 0) < 3);
  $('b-next').hidden = nx < 0; mapNext = nx;
  if (nx >= 0) $('b-next').innerHTML = `<small>${save.stars[LEVELS[nx].id] ? 'Earn 3 stars' : 'Next battle'}</small>${LEVELS[nx].id}. ${LEVELS[nx].name}`;
  // which sheet: the one asked for, else the one holding the next battle
  const act3Open = LEVELS.some((L, i) => L.act === 3 && unlockedLevel(i));
  if (sheet) { mapSheet = sheet; mapFollow = false; } else if (mapFollow) mapSheet = nx >= 0 ? actOf(nx) : mapSheet;
  if (mapSheet === 3 && !act3Open) mapSheet = 1;
  const o = [mapSheet === 3 ? mapBase3() : mapBase()];
  // route between battles: inked dashes, red where it is already marched
  let reach = 0; LEVELS.forEach((L, i) => { if (save.stars[L.id]) reach = i + 1; });
  for (let i = 1; i < NODES.length; i++) {
    if (actOf(i) !== mapSheet || actOf(i - 1) !== mapSheet) continue;
    const [a, b] = NODES[i - 1], [c, e] = NODES[i];
    const k = c >= a ? 90 : -90; const d = `M${a},${b} C${a + k},${b} ${c - k},${e} ${c},${e}`;
    o.push(`<path d="${d}" fill="none" stroke="#f3e3bd" stroke-width="9" stroke-linecap="round" opacity="0.7"/>`);
    o.push(`<path d="${d}" fill="none" stroke="${i <= reach ? '#a32c22' : '#5e4330'}" stroke-width="4" stroke-dasharray="11 9" stroke-linecap="round"/>`);
  }
  if (mapSheet === 1) o.push(`<path d="M${NODES[0][0]},${NODES[0][1]} C140,436 120,448 94,448" fill="none" stroke="#a32c22" stroke-width="4" stroke-dasharray="11 9" stroke-linecap="round"/>`);
  else o.push(`<path d="M120,110 C150,150 170,180 ${NODES[12][0]},${NODES[12][1]}" fill="none" stroke="#a32c22" stroke-width="4" stroke-dasharray="11 9" stroke-linecap="round"/>`);
  LEVELS.forEach((L, i) => {
    if (actOf(i) !== mapSheet) return;
    const [x, y] = NODES[i]; const open = unlockedLevel(i); const st = save.stars[L.id] || 0;
    const next = open && !st;
    const shield = 'M-24,-30 H24 V-4 C24,14 10,24 0,30 C-10,24 -24,14 -24,-4 Z';
    const opened = mapFresh && mapFresh.unlock === L.id && open;
    o.push(`<g class="node${open ? '' : ' locked'}" data-level="${i}" transform="translate(${x},${y})">${opened ? '<g class="nodein">' : '<g>'}`);
    o.push('<circle r="58" fill="transparent"/>');
    if (next) o.push('<path d="M-34,-40 H34 V-6 C34,20 14,34 0,42 C-14,34 -34,20 -34,-6 Z" fill="none" stroke="#a32c22" stroke-width="3" stroke-dasharray="6 6"><animateTransform attributeName="transform" type="scale" values="1;1.08;1" dur="1.4s" repeatCount="indefinite"/></path>');
    o.push(`<path d="${shield}" fill="#2b1b14" transform="translate(0,5)"/>`);
    if (open) {
      const field = st ? '#2f5f9e' : '#b8342c';
      o.push(`<path d="${shield}" fill="${field}" stroke="#2b1b14" stroke-width="3.5" stroke-linejoin="round"/>`);
      o.push(`<path d="M-24,-30 H24 V-18 H-24 Z" fill="#e2b23c" stroke="#2b1b14" stroke-width="2.5"/>`);
      o.push(`<text y="16" text-anchor="middle" font-family="Grenze Gotisch, serif" font-weight="700" font-size="34" fill="#f6e7c4" stroke="#2b1b14" stroke-width="1.2">${L.id}</text>`);
    } else {
      o.push(`<path d="${shield}" fill="#a39985" stroke="#2b1b14" stroke-width="3.5" stroke-linejoin="round"/><path d="M-24,-10 H24 M-24,8 H22 M0,-30 V30" stroke="#2b1b14" stroke-width="1.4" opacity="0.35"/>`);
      o.push('<path d="M-7,-1 v-5 a7,7 0 0 1 14,0 v5" fill="none" stroke="#2b1b14" stroke-width="3.4"/><rect x="-10" y="-1" width="20" height="14" rx="2" fill="#5e5242" stroke="#2b1b14" stroke-width="3"/>');
    }
    const fresh = mapFresh && mapFresh.id === L.id ? mapFresh : null;
    for (let k = 0; k < 3; k++) { const pop = fresh && k >= fresh.from && k < fresh.to; o.push(`<path class="${pop ? 'mstar pop' : 'mstar'}" style="${pop ? `animation-delay:${0.35 + (k - fresh.from) * 0.22}s` : ''}" d="${starPath(-26 + k * 26, 50, 12)}" fill="${k < st ? '#f2c84b' : '#e6d4a8'}" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/>`); }
    if (save.iron[L.id]) o.push('<path d="M22,-34 l6,8 l6,-10 l6,10 l6,-8 v14 h-24 z" fill="#8c96a0" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/>');
    if (save.stand[L.id]) o.push(`<g transform="translate(-46,-24)"><path d="M0,0 V-18 l12,4 l-12,4" fill="#6d2f86" stroke="#2b1b14" stroke-width="2" stroke-linejoin="round"/><text x="0" y="16" text-anchor="middle" font-family="Alegreya SC, serif" font-weight="800" font-size="15" fill="#2b1b14" stroke="#f0dfb6" stroke-width="4" paint-order="stroke">${save.stand[L.id]}</text></g>`);
    o.push(`<text y="-44" text-anchor="middle" font-family="Alegreya SC, serif" font-weight="800" font-size="25" fill="#2b1b14" stroke="#f0dfb6" stroke-width="7" stroke-linejoin="round" paint-order="stroke">${L.name}</text>`);
    o.push('</g></g>');
  });
  // sail between the sheets: south across the Ember Sea once the Ash Gate falls
  const firstSouth = LEVELS.findIndex(L => L.act === 3);
  if (firstSouth > 0) o.push(mapSheet === 1 ? sailRibbon(1165, 446, act3Open ? 'Sail south' : 'Act III', act3Open) : sailRibbon(1130, 150, 'Sail north', true));
  const svg = $('mapsvg'); svg.innerHTML = o.join(''); mapFresh = null;
  const sail = svg.querySelector('.sail');
  if (sail) sail.addEventListener('click', () => {
    if (!act3Open) { S.play('leak'); toast('Take the Ash Gate to open the way south'); return; }
    S.play('tap'); showMap(mapSheet === 1 ? 3 : 1);
  });
  for (const n of svg.querySelectorAll('.node')) n.addEventListener('click', () => { const i = +n.dataset.level; if (!unlockedLevel(i)) { S.play('leak'); toast('Clear ' + LEVELS[i - 1].name + ' first'); return; } S.play('tap'); openMuster(i); });
}
$('b-bands').addEventListener('click', () => { S.play('tap'); showBands(); });
$('b-next').addEventListener('click', () => { if (mapNext >= 0) { S.play('tap'); openMuster(mapNext); } });
$('b-hero-map').addEventListener('click', () => { S.play('tap'); almTab = 'heroes'; almSel = null; showAlmanac(); });
$('b-council').addEventListener('click', () => { S.play('tap'); showCouncil(); });
$('b-almanac').addEventListener('click', () => { S.play('tap'); almTab = 'foes'; almSel = null; showAlmanac(); });
$('b-settings').addEventListener('click', () => { S.play('tap'); $('t-sound2').checked = save.sound; $('t-haptics').checked = save.haptics; $('set-ver').textContent = 'Muster v' + VERSION; refreshShop(); modal('m-settings', true); });
$('t-sound2').addEventListener('change', e => { save.sound = S.on = e.target.checked; persist(); });
$('t-sound').addEventListener('change', e => { save.sound = S.on = e.target.checked; persist(); });
$('t-haptics').addEventListener('change', e => { save.haptics = e.target.checked; persist(); });
$('b-reset').addEventListener('click', () => {
  if ($('b-reset').dataset.sure) { save = freshSave(); persist(); modal('m-settings', false); $('b-reset').textContent = 'Reset progress'; delete $('b-reset').dataset.sure; showMap(); toast('Progress reset'); }
  else { $('b-reset').dataset.sure = 1; $('b-reset').textContent = 'Tap again to erase everything'; }
});

// ------------------------------------------------------------ muster (loadout before a level)
let musterLevel = 0, ironSel = false, standSel = false, weeklySel = null;
// Last Stand opens on any cleared map once the Gate of Kings has fallen.
const STAND_KEY = 6, standOpen = () => (save.stars[STAND_KEY] || 0) > 0;
function openMuster(i, W) {
  musterLevel = i; const L = LEVELS[i];
  $('mu-name').textContent = W ? 'Weekly Orders: ' + L.name : L.id + '. ' + L.name;
  const left = 7 - Math.floor((Date.now() / 86400000 + 3) % 7);
  $('mu-blurb').textContent = W ? `The same map, warbands and orders for every commander this week. New orders in ${left} day${left > 1 ? 's' : ''}.` : L.blurb;
  weeklySel = W || null; $('b-gold').hidden = !!W || !totalStars(); // no ad offers before the first win
  save.loadout = save.loadout.filter(k => save.unlocked.includes(k));
  if (!heroUnlocked(save.hero)) save.hero = 'marshal';
  ironSel = false; standSel = false;
  anims.length = 0;
  renderPick(); renderHeroPick(); renderDiff();
  const foes = []; for (const w of L.waves) for (const g of w) if (!foes.includes(g[0])) foes.push(g[0]);
  $('mu-foes').innerHTML = foes.map(f => `<div class="foe" title="${ENEMIES[f].name}"><canvas data-foe="${f}" aria-label="${ENEMIES[f].name}"></canvas></div>`).join('');
  bonusGold = 0; $('b-gold').disabled = false; $('b-gold').innerHTML = (noAds() ? '' : '<span class="adtag">▶ Ad: </span>') + '+100 gold';
  modal('m-muster', true);
  fitText($('mu-pick').querySelectorAll('.pk span'), 8.5);
  $('mu-foes').querySelectorAll('.foe').forEach(d => d.addEventListener('click', () => { const f = d.querySelector('canvas').dataset.foe; S.play('tap'); toast(ENEMIES[f].name + (FOE_TIPS[f] ? ': ' + FOE_TIPS[f] : '')); }));
  $('mu-foes').querySelectorAll('canvas').forEach((c, k) => addPortrait(c, c.dataset.foe, {zoom: ENEMIES[c.dataset.foe].big ? 0.5 : 0.85, delay: -k * 0.4}));
}
// Short names for small tiles; the full name stays on detail cards, tips and VoiceOver labels.
const SHORT = {levy: 'Levy', crossbow: 'Crossbows', immortals: 'Immortals', legion: 'Legion', comanche: 'Comanche', norman: 'Knights', aztec: 'Aztecs', templar: 'Templars', varangian: 'Varangians', viking: 'Vikings'};
const shortName = k => SHORT[k] || WARBANDS[k].name;
// Shrink a label's font until it fits its box, down to a floor that stays readable.
function fitText(els, min = 9) {
  const run = () => requestAnimationFrame(() => { for (const e of els) { e.style.fontSize = ''; let fs = parseFloat(getComputedStyle(e).fontSize); while (e.scrollWidth > e.clientWidth + 0.5 && fs > min) { fs -= 0.5; e.style.fontSize = fs + 'px'; } } });
  run(); if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(run);
}
function renderPick() {
  if (weeklySel) {
    $('mu-count').textContent = '(lent for the week, level ' + WEEKLY.cardLv + ')';
    $('mu-pick').innerHTML = weeklySel.bands.map(k => `<button class="pk on lent" data-wb="${k}" aria-label="${WARBANDS[k].name}"><img alt="" src="${artURL(WARBANDS[k].bld)}"><span>${shortName(k)}</span><i class="t"></i></button>`).join('');
    fitText($('mu-pick').querySelectorAll('.pk span'), 8.5);
    for (const b of $('mu-pick').querySelectorAll('.pk')) b.addEventListener('click', () => { S.play('tap'); toast(WARBANDS[b.dataset.wb].blurb); });
    return;
  }
  $('mu-count').textContent = `(${save.loadout.length} of 4)`;
  const owned = WARBAND_ORDER.filter(k => save.unlocked.includes(k));
  $('mu-pick').innerHTML = [...owned, ...WARBAND_ORDER.filter(k => !owned.includes(k))].map(k => {
    const W = WARBANDS[k], own = save.unlocked.includes(k), on = save.loadout.includes(k);
    return `<button class="pk${on ? ' on' : ''}${own ? '' : ' lock'}" data-wb="${k}" aria-label="${own ? W.name : 'Locked warband'}"><img alt="" src="${artURL(W.bld)}"><span>${own ? shortName(k) : '???'}</span><i class="t" style="background:${tierCol(W.tier)}"></i></button>`;
  }).join('');
  fitText($('mu-pick').querySelectorAll('.pk span'), 8.5);
  for (const b of $('mu-pick').querySelectorAll('.pk')) b.addEventListener('click', () => {
    const k = b.dataset.wb; if (!save.unlocked.includes(k)) { toast('Find it in a war chest'); return; }
    S.play('tap');
    if (save.loadout.includes(k)) { if (save.loadout.length > 1) save.loadout = save.loadout.filter(x => x !== k); }
    else { if (save.loadout.length >= 4) save.loadout.shift(); save.loadout.push(k); }
    persist(); renderPick();
  });
}
function renderHeroPick() {
  $('mu-hero').innerHTML = Object.keys(HEROES).map(k => {
    const H = HEROES[k], open = heroUnlocked(k);
    return `<button class="hp${save.hero === k ? ' on' : ''}${open ? '' : ' lock'}" data-hero="${k}" aria-label="${H.name}"><canvas data-unit="${H.unit}"></canvas><span>${open ? H.name.replace('The ', '') + ' <i>Lv ' + heroLevel(k) + '</i>' : '★ ' + H.stars}</span></button>`;
  }).join('');
  $('mu-hero').querySelectorAll('canvas').forEach((c, k) => addPortrait(c, c.dataset.unit, {zoom: 0.95, delay: -k * 0.5}));
  for (const b of $('mu-hero').querySelectorAll('.hp')) b.addEventListener('click', () => {
    const k = b.dataset.hero;
    if (!heroUnlocked(k)) { S.play('leak'); toast(`Earn ${HEROES[k].stars} stars to recruit ${HEROES[k].name.toLowerCase()}`); return; }
    S.play('tap'); save.hero = k; persist();
    $('mu-hero').querySelectorAll('.hp').forEach(x => x.classList.toggle('on', x === b));
    toast(HEROES[k].blurb);
  });
}
function renderDiff() {
  $('mu-diff').hidden = $('mu-diff-h').hidden = !!weeklySel; $('mu-orders').hidden = !weeklySel;
  if (weeklySel) {
    const W = save.weekly.wk === weeklySel.week ? save.weekly : {stars: 0};
    $('mu-orders').innerHTML = '<h3>This week\'s orders</h3>' + weeklySel.mods.map(k => `<div class="ord"><b>${WEEKLY.mods[k].name}.</b> ${WEEKLY.mods[k].blurb}</div>`).join('') +
      `<div class="ord rw">${W.stars ? `Best this week: ${'★'.repeat(W.stars)}${W.stars < 3 ? '. Three stars adds a draw.' : '. Orders complete!'}` : `First win this week: ${WEEKLY.draws} war chest draws, +${WEEKLY.starDraws} for three stars.`}</div>`;
    return;
  }
  const L = LEVELS[musterLevel], canIron = (save.stars[L.id] || 0) >= 3, canStand = standOpen() && (save.stars[L.id] || 0) > 0;
  $('mu-diff').innerHTML = Object.keys(DIFF).map(k => `<button class="df${!ironSel && !standSel && save.diff === k ? ' on' : ''}" data-diff="${k}">${DIFF[k].name}</button>`).join('') +
    `<button class="df iron${ironSel ? ' on' : ''}${canIron ? '' : ' lock'}" data-diff="iron" aria-label="Iron challenge">Iron</button>` +
    (standOpen() ? `<button class="df stand${standSel ? ' on' : ''}${canStand ? '' : ' lock'}" data-diff="stand" aria-label="Last Stand">Last Stand${save.stand[L.id] ? ' <i>' + save.stand[L.id] + '</i>' : ''}</button>` : '');
  for (const b of $('mu-diff').querySelectorAll('.df')) b.addEventListener('click', () => {
    const k = b.dataset.diff; S.play('tap');
    if (k === 'iron') {
      if (!canIron) { toast('Three stars on this level opens Iron: one life, tougher foes'); return; }
      ironSel = !ironSel; standSel = false; if (ironSel) toast('Iron: one life, veteran foes. First clear: a 3-draw war chest');
    } else if (k === 'stand') {
      if (!canStand) { toast('Win this battle first to hold it in a Last Stand'); return; }
      standSel = !standSel; ironSel = false; if (standSel) toast('Last Stand: endless waves. Every 5 waves past your best earns a war chest draw');
    } else { ironSel = false; standSel = false; save.diff = k; persist(); }
    renderDiff();
  });
}
$('b-go').addEventListener('click', () => { S.play('tap'); modal('m-muster', false); startBattle(musterLevel); });
let bonusGold = 0;
$('b-gold').addEventListener('click', () => {
  if (bonusGold) return; S.play('tap');
  rewarded('start_gold').then(ok => { if (ok === 'age') return; if (!ok) { toast('No reward this time'); return; } bonusGold = 100; $('b-gold').disabled = true; $('b-gold').textContent = '+100 gold ✓'; });
});

// ------------------------------------------------------------ War Council (stars buy lasting upgrades)
const COUNCIL_ICONS = {
  bows: '<path d="M8 4 C22 10 22 30 8 36" fill="none" stroke="#6e4527" stroke-width="3.5"/><path d="M8 4 V36" stroke="#2b1b14" stroke-width="1.4"/><path d="M6 20 H34 M28 15 l6 5 l-6 5" fill="none" stroke="#2b1b14" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  foot: '<path d="M8 6 H32 V20 C32 30 24 35 20 37 C16 35 8 30 8 20 Z" fill="#b8342c" stroke="#2b1b14" stroke-width="2.6" stroke-linejoin="round"/><path d="M20 6 V37 M8 18 H32" stroke="#e2b23c" stroke-width="3.5"/>',
  volley: '<g stroke="#2b1b14" stroke-width="2.4" stroke-linecap="round"><path d="M8 6 L16 26 M16 4 L24 24 M24 6 L30 20"/></g><ellipse cx="20" cy="33" rx="13" ry="3.5" fill="#2b1b14" opacity=".3"/>',
  levy: '<path d="M12 36 L26 6" stroke="#6e4527" stroke-width="4.5" stroke-linecap="round"/><path d="M21 8 L26 6 L28 11 M23 2 L26 6 M30 4 L26 6" fill="none" stroke="#7f8a94" stroke-width="3" stroke-linecap="round"/>',
  coffers: '<circle cx="15" cy="24" r="9" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.4"/><circle cx="25" cy="18" r="9" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.4"/><circle cx="25" cy="18" r="4.5" fill="none" stroke="#b58a1c" stroke-width="2"/>',
  heroes: '<path d="M8 30 L12 12 L20 22 L28 12 L32 30 Z" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.6" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.6" fill="#b8342c" stroke="#2b1b14" stroke-width="1.6"/><circle cx="28" cy="10" r="2.6" fill="#b8342c" stroke="#2b1b14" stroke-width="1.6"/>'
};
function showCouncil() {
  show('s-council'); mode = 'menu';
  const free = councilFree(); $('c-stars').textContent = free;
  $('council').innerHTML = Object.keys(COUNCIL).map(k => {
    const C = COUNCIL[k], r = save.council[k] || 0, cost = r + 1;
    const ranks = C.ranks.map((t, i) => `<li class="${i < r ? 'got' : ''}"><b>${i + 1}</b>${t}</li>`).join('');
    const btn = r >= 3 ? '<button class="cbuy" disabled>Complete</button>' : `<button class="cbuy${free < cost ? ' poor' : ''}" data-k="${k}">Raise to rank ${cost} · ${cost} ★</button>`;
    return `<div class="ctrack${r >= 3 ? ' done' : ''}"><div class="cmed"><svg viewBox="0 0 40 40" aria-hidden="true">${COUNCIL_ICONS[k]}</svg><span>${r}/3</span></div><h3>${C.name}</h3><ol>${ranks}</ol>${btn}</div>`;
  }).join('');
  for (const b of $('council').querySelectorAll('.cbuy[data-k]')) b.addEventListener('click', () => {
    const k = b.dataset.k, cost = (save.council[k] || 0) + 1;
    if (councilFree() < cost) { S.play('leak'); toast('Win more stars to buy this'); return; }
    save.council[k] = cost; persist(); S.play('upgrade'); haptic('medium'); showCouncil();
  });
}
$('b-council-back').addEventListener('click', () => { S.play('tap'); showMap(); });
$('b-council-reset').addEventListener('click', () => { S.play('sell'); save.council = {}; persist(); showCouncil(); toast('All stars returned'); });

// ------------------------------------------------------------ Almanac (heroes and foes)
const FOE_ORDER = ['jackal', 'runner', 'brute', 'slinger', 'shaman', 'harpy', 'imp', 'scarab', 'colossus', 'titan', 'warlord', 'beetle', 'bearer', 'brood'];
const foeZoom = E => E.big ? (E.big >= 2 ? 0.42 : 0.55) : 1.0;
let almTab = 'heroes', almSel = null;
function heroDetail(k) {
  const H = HEROES[k], U = UNITS[H.unit], open = heroUnlocked(k), lv = heroLevel(k), g = 1 + (lv - 1) * root.DATA.HERO_GROW;
  const xp = save.heroXp[k] || 0, nxt = HERO_XP[lv], prev = HERO_XP[lv - 1] || 0;
  const bar = lv >= HERO_XP.length ? `<div class="lv"><b>Lv ${lv}</b><span>Max level</span></div>` : `<div class="lv"><b>Lv ${lv}</b><span class="bar"><i style="width:${Math.min(100, (xp - prev) / (nxt - prev) * 100).toFixed(0)}%"></i></span><span>${Math.round(xp - prev)}/${nxt - prev} xp</span></div>`;
  const stats = statRows([['Health', U.hp * g / 900, Math.round(U.hp * g)], ['Damage', U.dmg * g / 50, Math.round(U.dmg * g)], ['Speed', (1 / U.cd) / 1.4, (1 / U.cd).toFixed(1) + '/s'],
    ['Armor', (U.armor || 0) / 0.5, Math.round((U.armor || 0) * 100) + '%'], ['Range', U.ranged ? U.ranged / 240 : 0.12, U.ranged ? 'Ranged' : 'Melee']]);
  const pick = open ? (save.hero === k ? '<p class="elite"><b>Marching with you.</b> Pick heroes at the muster.</p>' : '<button class="hsel" data-hero="' + k + '">Take into battle</button>') : `<p class="elite">Earn <b>${H.stars} stars</b> to recruit. You have ${totalStars()}.</p>`;
  setDetail(`<div class="stage hero${open ? '' : ' locked'}"><canvas></canvas></div><div class="info"><h3>${H.name}</h3><span class="tier rib-Legendary">Hero</span>${open ? bar : ''}<p class="bl">${H.blurb}</p>${H.skill ? `<p class="bl"><b>${H.skill.name}:</b> ${H.skill.blurb} Every ${H.skill.cd} s.</p>` : ''}${stats}<p class="elite">Levels up from kills nearby and keeps every level between battles.</p>${pick}</div>`, H.unit, {zoom: 0.9});
  const b = document.querySelector('.hsel'); if (b) b.addEventListener('click', () => { S.play('tap'); save.hero = k; persist(); toast(H.name + ' will march with you'); heroDetail(k); });
}
function foeDetail(k) {
  const E = ENEMIES[k], seen = save.seen.includes(k);
  if (!seen) return setDetail(`<div class="stage foe locked"><canvas></canvas></div><div class="info"><h3>???</h3><p class="bl">Not met yet. It will get a card the first time it shows up on a road.</p></div>`, k, {zoom: foeZoom(E)});
  const tags = [E.fly ? 'Flies over soldiers' : '', E.heal ? 'Heals nearby foes' : '', E.summon ? 'Calls raiders' : '', E.big ? 'Boss-sized' : ''].filter(Boolean);
  const stats = statRows([['Health', Math.log10(E.hp) / 4, E.hp], ['Armor', (E.armor || 0) / 0.6, Math.round((E.armor || 0) * 100) + '%'], ['Speed', E.spd / 60, E.spd >= 50 ? 'Fast' : E.spd <= 20 ? 'Slow' : 'Steady'],
    ['Damage', E.dmg / 70, E.dmg], ['Lives', E.lives / 20, E.lives], ['Bounty', E.gold / 60, E.gold + ' gold']]);
  setDetail(`<div class="stage foe"><canvas></canvas></div><div class="info"><h3>${E.name}</h3>${tags.map(t => `<span class="tag">${t}</span>`).join('')}<p class="bl tip">${FOE_TIPS[k] || ''}</p>${stats}</div>`, k, {zoom: foeZoom(E) * 0.85});
}
function showAlmanac() {
  show('s-almanac'); mode = 'menu';
  const keys = almTab === 'heroes' ? Object.keys(HEROES) : FOE_ORDER.filter(k => ENEMIES[k]);
  const seenN = FOE_ORDER.filter(k => save.seen.includes(k)).length;
  $('almanac').innerHTML = `<div class="tiles alm${keys.length <= 4 ? ' few' : ''}"><div class="tabs"><button class="tabb${almTab === 'heroes' ? ' on' : ''}" data-t="heroes">Heroes</button><button class="tabb${almTab === 'foes' ? ' on' : ''}" data-t="foes">Foes ${seenN}/${FOE_ORDER.length}</button></div>` +
    keys.map(k => {
      const isH = almTab === 'heroes', open = isH ? heroUnlocked(k) : save.seen.includes(k);
      const name = isH ? HEROES[k].name.replace('The ', '') : open ? ENEMIES[k].name.replace('Jackal ', '') : '???';
      return `<button class="tile por${open ? '' : ' locked'}${isH && save.hero === k ? ' marching' : ''}" data-k="${k}"><canvas data-t="${isH ? HEROES[k].unit : k}"></canvas><span class="tn">${name}</span>${isH && open ? `<span class="tl">Lv ${heroLevel(k)}</span>` : ''}</button>`;
    }).join('') + '</div><div class="detail"></div>';
  $('almanac').querySelectorAll('.tile canvas').forEach(c => { const t = c.dataset.t, E = ENEMIES[t]; stillPortrait(c, t, {zoom: E ? foeZoom(E) * 1.1 : 1.15}); });
  for (const b of $('almanac').querySelectorAll('.tabb')) b.addEventListener('click', () => { S.play('tap'); almTab = b.dataset.t; almSel = null; showAlmanac(); });
  const tiles = $('almanac').querySelectorAll('.tile');
  const pick = k => { almSel = k; tiles.forEach(t => t.classList.toggle('on', t.dataset.k === k)); (almTab === 'heroes' ? heroDetail : foeDetail)(k); };
  tiles.forEach(t => t.addEventListener('click', () => { S.play('tap'); pick(t.dataset.k); }));
  pick(almSel && keys.includes(almSel) ? almSel : almTab === 'heroes' ? save.hero : (keys.find(k => save.seen.includes(k)) || keys[0]));
}
$('b-almanac-back').addEventListener('click', () => { S.play('tap'); showMap(); });

// ------------------------------------------------------------ codex screens (Warbands, Almanac)
// Left: a grid of tiles. Right: a big detail card with an animated portrait, stats and skills.
const TIER_ORDER = Object.keys(TIERS);
let detailAnim = null;
function stillPortrait(c, type, opt) { addPortrait(c, type, Object.assign({delay: -Math.random() * 2}, opt)); }
function statRows(rows) {
  return '<div class="stats">' + rows.map(([lab, frac, val]) => `<div class="st"><span class="sl">${lab}</span><span class="sb"><i style="width:${Math.max(4, Math.min(100, frac * 100)).toFixed(0)}%"></i></span><span class="sv">${val}</span></div>`).join('') + '</div>';
}
function setDetail(html, type, opt) {
  const d = document.querySelector('.screen:not([hidden]) .detail'); d.innerHTML = html;
  detailAnim = null; const c = d.querySelector('canvas');
  if (c && type) requestAnimationFrame(() => { detailAnim = R.portrait(c, type, opt || {zoom: 0.9}); });
  d.classList.remove('in'); void d.offsetWidth; d.classList.add('in');
}
function wbDetail(k) {
  const W = WARBANDS[k], own = save.unlocked.includes(k), c = save.cards[k], mul = 1 + (c.lv - 1) * CARD.bonus;
  if (!own) return setDetail(`<div class="stage locked"><img class="bld big" alt="" src="${artURL(W.bld)}"></div><div class="info"><h3>${W.name}</h3><span class="tier rib-${W.tier}">${W.tier}</span><p class="bl">Not recruited yet. Every war chest has a chance to bring them in, and after ${PITY} draws with nothing new, the next one always is.</p></div>`);
  const need = CARD.need[c.lv] || 0;
  const lvl = c.lv >= CARD.max ? '<div class="lv"><b>Lv ' + c.lv + '</b><span>Max level</span></div>' : `<div class="lv"><b>Lv ${c.lv}</b><span class="bar"><i style="width:${Math.min(100, c.c / need * 100)}%"></i></span><span>${c.c}/${need} copies</span></div>`;
  let stats, who;
  if (W.unit) {
    const U = UNITS[W.unit], E = W.elite ? UNITS[W.elite] : null;
    stats = statRows([['Health', U.hp * mul / 400, Math.round(U.hp * mul)], ['Damage', U.dmg * mul / 50, Math.round(U.dmg * mul)],
      ['Speed', (1 / U.cd) / 1.2, (1 / U.cd).toFixed(1) + '/s'], ['Range', U.ranged ? U.ranged / 240 : 0.12, U.ranged ? 'Ranged' : 'Melee'], ['Cost', W.cost / 130, W.cost + ' gold']]);
    who = E ? `<p class="elite">Rank 3: a <b>${E.name.toLowerCase()}</b> takes command.</p>` : '';
  } else {
    stats = statRows([['Damage', 0.9, 'Heavy'], ['Area', 0.8, 'Wide'], ['Speed', 0.3, 'Slow'], ['Range', 1, 'Longest'], ['Cost', W.cost / 130, W.cost + ' gold']]);
    who = '<p class="elite">Cannot hit flying foes.</p>';
  }
  const sk = (SKILLS[k] || []).map((x, n) => `<div class="skill"><span class="ico">${ICONS.skill(n ? 'II' : 'I')}</span><b>${x.name}</b><span>${x.blurb}</span><i>${x.cost}</i></div>`).join('');
  setDetail(`<div class="stage">${W.unit ? `<canvas></canvas><img class="bld" alt="" src="${artURL(W.bld)}">` : `<img class="bld big" alt="" src="${artURL(W.bld)}">`}</div>
    <div class="info"><h3>${W.name}</h3><span class="tier rib-${W.tier}">${W.tier}</span>${lvl}<p class="bl">${W.blurb}</p>${who}${stats}<h4>Veteran skills</h4><div class="skills">${sk}</div></div>`, W.unit, {zoom: 0.9});
}
let bandsSel = null;
function showBands() {
  show('s-bands'); mode = 'menu';
  $('bands-count').textContent = save.unlocked.length + ' of ' + WARBAND_ORDER.length + ' recruited';
  const order = WARBAND_ORDER.slice();
  $('cards').innerHTML = '<div class="tiles">' + order.map(k => {
    const W = WARBANDS[k], own = save.unlocked.includes(k), c = save.cards[k], need = CARD.need[c.lv] || 1;
    const ready = own && c.lv < CARD.max && c.c >= need;
    return `<button class="tile${own ? '' : ' locked'}" data-k="${k}" aria-label="${own ? W.name : 'Locked warband'}"><img alt="" src="${artURL(W.bld)}"><span class="tn">${own ? shortName(k) : '???'}</span>${own ? `<span class="tl">Lv ${c.lv}</span>` : ''}<i class="ts" style="background:${tierCol(W.tier)}"></i>${ready ? '<span class="up">▲</span>' : ''}</button>`;
  }).join('') + '</div><div class="detail"></div>';
  const tiles = $('cards').querySelectorAll('.tile'); fitText($('cards').querySelectorAll('.tile .tn'), 9.5);
  const pick = k => { bandsSel = k; tiles.forEach(t => t.classList.toggle('on', t.dataset.k === k)); wbDetail(k); };
  tiles.forEach(t => t.addEventListener('click', () => { S.play('tap'); pick(t.dataset.k); }));
  pick(bandsSel && WARBANDS[bandsSel] ? bandsSel : save.loadout[0] || 'levy');
}
$('b-bands-back').addEventListener('click', () => { S.play('tap'); showMap(); });

// ------------------------------------------------------------ battle
let mapFresh = null; // stars just won and the battle just opened, animated once on the map
let battle = null, mode = 'menu', speed = 1, paused = false, levelIdx = 0;
const ui = {sel: null, pick: null, rally: false, powerAim: null, aimAt: null, rallyFlash: null, heroAim: false};
const hudAnims = []; // portraits on the battle hud (hero button, foe card)
function startBattle(i) {
  levelIdx = i; speed = 1; paused = false;
  const iron = ironSel && musterLevel === i; ironSel = iron;
  const endless = standSel && musterLevel === i && !iron; standSel = endless;
  const W = weeklySel && musterLevel === i && !iron && !endless ? weeklySel : null; weeklySel = W;
  const hero = heroUnlocked(save.hero) ? save.hero : 'marshal';
  battle = new Battle(i, W ? {loadout: W.bands.slice(), cardLv: Object.fromEntries(W.bands.map(k => [k, WEEKLY.cardLv])), seed: W.seed, mods: W.mods, weekly: true,
    hero, heroXp: save.heroXp[hero] || 0, council: Object.assign({}, save.council)} :
    {loadout: save.loadout.slice(), cardLv: Object.fromEntries(Object.entries(save.cards).map(([k, v]) => [k, v.lv])), seed: (Date.now() & 0xffff) + 1,
    hero, heroXp: save.heroXp[hero] || 0, diff: save.diff, iron, endless, council: Object.assign({}, save.council)});
  battle.orders = W;
  for (const b of document.querySelectorAll('.power[data-power]')) b.hidden = !battle.powers[b.dataset.power];
  if (bonusGold) { battle.gold += bonusGold; bonusGold = 0; }
  view.setBattle(battle);
  show(null); $('hud').hidden = false; mode = 'battle';
  $('b-speed').textContent = '1×'; $('b-speed').classList.remove('on');
  mapFollow = false; mapSheet = actOf(i);
  closeRing(); cancelAim(); track('level_start', {level: i + 1, diff: W ? 'weekly' : iron ? 'iron' : endless ? 'stand' : save.diff, hero});
  $('foecard').hidden = true; hudAnims.length = 0;
  $('b-hero').hidden = !battle.hero;
  $('b-skill').hidden = !battle.heroSk;
  if (battle.heroSk) { const K = HEROES[battle.hero.hero].skill; $('b-skill').setAttribute('aria-label', K.name); $('b-skill').querySelector('svg').innerHTML = SKILL_ICON[K.id]; }
  if (battle.hero) { $('hero-lv').textContent = battle.hero.lv; requestAnimationFrame(() => hudAnims.push(R.portrait($('hero-cv'), battle.hero.type, {zoom: 1.25}))); }
  $('h-lives').parentElement.classList.toggle('iron', iron);
  hintStep = !save.hints.tutorial && i === 0 ? 'build' : null;
  slowmo = 0; routLog.length = 0; routAt = -9; $('vignette').classList.remove('on');
  setTimeout(() => { if (battle && mode === 'battle' && battle.wave === 0) banner(LEVELS[i].name, W ? 'Weekly Orders · ' + W.mods.map(k => WEEKLY.mods[k].name).join(' · ') : endless ? 'Last Stand · ' + (save.stand[LEVELS[i].id] ? 'best ' + save.stand[LEVELS[i].id] + ' waves' : 'how long can you hold?') : `Battle ${i + 1} · ` + (iron ? 'Iron: one life' : DIFF[save.diff].name), '', 2400); }, 250);
  updateHud(true);
}
function closeRing() { ui.sel = null; ui.pick = null; ui.rally = false; $('ring').hidden = true; $('tip').hidden = true; }
function cancelAim() { ui.powerAim = null; ui.aimAt = null; ui.heroAim = false; for (const b of document.querySelectorAll('.power')) b.classList.remove('aim'); }

// ring menus
const ICONS = {
  up: '<svg viewBox="0 0 24 24"><path d="M12 3l8 9h-5v8H9v-8H4z" fill="#5fa83a" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  sell: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.2"/><path d="M12 7v10M9 9.5c0-1.5 6-1.5 6 0s-6 1.5-6 3 6 1.5 6 0" fill="none" stroke="#2b1b14" stroke-width="1.8"/></svg>',
  rally: '<svg viewBox="0 0 24 24"><path d="M6 22V3" stroke="#2b1b14" stroke-width="2.6" stroke-linecap="round"/><path d="M6 3l13 3-6 4 6 4-13-1z" fill="#e6b845" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg>',
  max: '<svg viewBox="0 0 24 24"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.5 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z" fill="#f2c84b" stroke="#2b1b14" stroke-width="2" stroke-linejoin="round"/></svg>',
  // veteran skills: a small heater shield with I or II
  skill: n => `<svg viewBox="0 0 24 24"><path d="M4 3h16v8c0 6-5 9-8 10.5C9 20 4 17 4 11z" fill="#b8342c" stroke="#2b1b14" stroke-width="2" stroke-linejoin="round"/><path d="M4 3h16v4H4z" fill="#e2b23c" stroke="#2b1b14" stroke-width="1.6"/><text x="12" y="17.5" text-anchor="middle" font-family="Alegreya SC, serif" font-weight="800" font-size="9" fill="#f6e7c4">${n}</text></svg>`
};
function openPlotRing(plot) {
  ui.sel = {plot: plot.i, x: plot.x, y: plot.y}; ui.pick = null; ui.rally = false;
  const opts = battle.loadout.map(k => ({id: 'b:' + k, html: `<img alt="" src="${artURL(WARBANDS[k].bld)}"><span class="price">${WARBANDS[k].cost}</span>`, cost: WARBANDS[k].cost, wb: k}));
  renderRing(opts); S.play('tap');
  if (hintStep === 'build') hintStep = 'pick';
}
function openTowerRing(tw) {
  ui.sel = {tower: tw, x: tw.x, y: tw.y}; ui.pick = null; ui.rally = false;
  const up = battle.upgradeCost(tw), sks = SKILLS[tw.wb] || [];
  const opts = up !== null ? [{id: 'up', html: ICONS.up + `<span class="price">${up}</span>`, cost: up, pos: -90}]
    : sks.length ? sks.map((sk, n) => tw.skills[sk.id]
      ? {id: 'own:' + sk.id, sk, html: ICONS.skill(n ? 'II' : 'I') + '<span class="price own">✓</span>', cost: 0, pos: n ? -45 : -135}
      : {id: 'sk:' + sk.id, sk, html: ICONS.skill(n ? 'II' : 'I') + `<span class="price">${sk.cost}</span>`, cost: sk.cost, pos: n ? -45 : -135})
    : [{id: 'max', html: ICONS.max + '<span class="price">MAX</span>', cost: 0, pos: -90}];
  opts.push({id: 'sell', html: ICONS.sell + `<span class="price">+${battle.sellValue(tw)}</span>`, cost: 0, pos: 90});
  if (tw.kind === 'melee') opts.push({id: 'rally', html: ICONS.rally, cost: 0, pos: 180});
  renderRing(opts); S.play('tap'); showTip(tw);
}
let ringOpts = [];
function renderRing(opts) {
  ringOpts = opts; const ring = $('ring'); ring.hidden = false;
  $('banner').hidden = true; $('foecard').hidden = true; // nothing may sit over the ring or its tip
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
  if (typeof arg === 'string') { const W = WARBANDS[arg]; h = `<b>${W.name}<span class="tier rib-${W.tier}">${W.tier}</span></b>${W.blurb}${(save.cards[arg].lv > 1) ? ` <i>(Lv ${save.cards[arg].lv})</i>` : ''}`; }
  else if (arg.sk) { const sk = arg.sk; h = `<b>${sk.name}${arg.owned ? ' ✓' : ''}</b>${sk.blurb}${arg.owned ? '' : ' Tap again to train.'}`; }
  else { const tw = arg, W = WARBANDS[tw.wb]; h = `<b>${W.name} · rank ${tw.rank}</b>${tw.rank < 3 ? (tw.rank === 2 && W.elite ? 'Rank 3 brings a ' + UNITS[W.elite].name.toLowerCase() + '.' : 'Upgrade for tougher troops.') : (SKILLS[tw.wb] ? 'Veteran: train its two skills (shields).' : 'Fully upgraded.')}${tw.kind === 'melee' ? ' Use the flag to move them.' : ''}`; }
  tip.innerHTML = h; tip.hidden = false;
  const [x, y] = [parseFloat($('ring').style.left), parseFloat($('ring').style.top)];
  const below = y < AH / 2; tip.style.left = Math.max(8, Math.min(AW - 280, x - 135)) + 'px'; tip.style.top = (below ? y + 100 : y - 100 - 70) + 'px';
}
function ringTap(i, btn) {
  const o = ringOpts[i]; if (!o || !battle) return;
  if (o.id === 'max') return;
  if (o.id.startsWith('own:')) { showTip({sk: o.sk, owned: true}); return; }
  if (o.id === 'rally') { ui.rally = true; $('ring').hidden = true; $('tip').hidden = true; S.play('tap'); setHint('Tap the road to move the flag', ui.sel.x, ui.sel.y + 40); return; }
  if (ui.pick !== o.id) {
    ui.pick = o.id; $('ring').querySelectorAll('.opt').forEach(b => b.classList.toggle('pick', b === btn)); S.play('tap');
    if (o.wb) showTip(o.wb); else if (o.sk) showTip({sk: o.sk});
    if (hintStep === 'pick') { setHint(null); hintStep = 'confirm'; }
    return;
  }
  // confirm
  if (o.cost > battle.gold) { S.play('leak'); toast(`Not enough gold: ${o.cost - battle.gold} more`); chipPop('h-gold', 'need ' + o.cost, 'bad'); return; }
  if (o.wb) { if (battle.build(ui.sel.plot, o.wb)) { closeRing(); if (hintStep === 'confirm' || hintStep === 'pick' || hintStep === 'build') hintStep = 'wave'; } }
  else if (o.id === 'up') { const tw = ui.sel.tower; if (battle.upgrade(tw.id)) openTowerRing(tw); }
  else if (o.id === 'sell') { battle.sell(ui.sel.tower.id); closeRing(); }
  else if (o.sk) { const tw = ui.sel.tower; if (battle.buySkill(tw.id, o.sk.id)) { toast(o.sk.name + ' trained'); openTowerRing(tw); } }
}
// canvas taps
cv.addEventListener('pointerdown', e => {
  S.unlock();
  if (mode !== 'battle' || !battle || paused) return;
  const [lx, ly] = local(e); const [x, y] = view.toWorld(lx, ly);
  if (ui.powerAim) {
    const k = ui.powerAim;
    if (battle.usePower(k, x, y)) { cancelAim(); haptic('medium'); coachUsed(k); } else { S.play('leak'); toast(k === 'levy' ? 'Call the levy onto the road' : 'Not ready'); }
    return;
  }
  if (ui.heroAim) {
    if (battle.moveHero(x, y)) { S.play('rally'); ui.rallyFlash = {x, y, t: 0.8}; haptic('light'); coachUsed('hero'); }
    cancelAim(); return;
  }
  const h = battle.hero;
  if (h && h.state !== 'dead' && h.state !== 'dying' && Math.hypot(h.x - x, (h.y - 14 - y) * 1.2) < 30) { closeRing(); heroButton(); return; }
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

for (const b of document.querySelectorAll('.power[data-power]')) b.addEventListener('click', () => {
  if (mode !== 'battle' || paused) return; const k = b.dataset.power; closeRing();
  if (ui.powerAim === k) { cancelAim(); return; }
  if (battle.powers[k].cd > 0) { S.play('leak'); toast(POWERS[k].name + ' is recharging'); return; }
  cancelAim(); ui.powerAim = k; b.classList.add('aim'); S.play('tap'); $('banner').hidden = true; $('foecard').hidden = true;
  toast(k === 'volley' ? 'Tap where the arrows should fall' : 'Tap the road to call the levy');
});
function heroButton() {
  if (mode !== 'battle' || paused || !battle.hero) return; closeRing();
  if (ui.heroAim) { cancelAim(); return; }
  const h = battle.hero; if (h.state === 'dead' || h.state === 'dying') { S.play('leak'); toast(HEROES[h.hero].name + ' is recovering'); return; }
  cancelAim(); ui.heroAim = true; $('b-hero').classList.add('aim'); S.play('tap'); $('banner').hidden = true;
  toast('Tap where ' + HEROES[h.hero].name.toLowerCase() + ' should go');
}
$('b-hero').addEventListener('click', heroButton);
$('b-weekly').addEventListener('click', () => {
  if (!standOpen()) { S.play('leak'); toast('Win the Gate of Kings to receive Weekly Orders'); return; }
  S.play('tap'); const W = weeklyFor(weekNow()); openMuster(W.level, W);
});
// Hero skill icons, drawn in the same chunky ink style as the power buttons.
const SKILL_ICON = {
  slam: '<g stroke="#2b1b14" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M20 5 L32 9 V19 C32 27 26 32 20 35 C14 32 8 27 8 19 V9 Z" fill="#c8402e"/><path d="M20 9 V31 M12 17 H28" stroke="#f0dfb6" stroke-width="3"/><path d="M3 30 l4 -3 M37 30 l-4 -3 M5 36 l5 -1 M35 36 l-5 -1" /></g>',
  deadeye: '<g stroke="#2b1b14" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"><circle cx="20" cy="20" r="13" fill="#f0dfb6"/><circle cx="20" cy="20" r="7" fill="#c8402e"/><circle cx="20" cy="20" r="2.2" fill="#2b1b14"/><path d="M34 6 L21 19" stroke-width="3"/><path d="M34 6 l-1 6 M34 6 l-6 1" /></g>',
  horn: '<g stroke="#2b1b14" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M6 30 Q4 12 22 8 L34 6 L32 14 Q18 16 16 30 Z" fill="#efe3c6"/><path d="M30 6 L33 15" stroke="#b8862a" stroke-width="4"/><path d="M6 30 L16 30" stroke="#b8862a" stroke-width="4"/><path d="M3 20 l-2 -3 M4 14 l-3 -1 M8 9 l-2 -3" stroke-width="2"/></g>',
  whirl: '<g stroke="#2b1b14" stroke-width="2.6" stroke-linecap="round" fill="none"><path d="M20 20 m-11 0 a11 11 0 1 1 11 11" stroke="#7f8a94" stroke-width="5"/><path d="M20 20 m-11 0 a11 11 0 1 1 11 11"/><path d="M20 20 m-5 0 a5 5 0 1 0 5 -5"/><path d="M20 31 l-5 -3 M20 31 l-3 4"/></g>'
};
$('b-skill').addEventListener('click', () => {
  if (mode !== 'battle' || paused || !battle.heroSk) return; closeRing(); cancelAim();
  const h = battle.hero, K = HEROES[h.hero].skill;
  if (h.state === 'dead' || h.state === 'dying') { S.play('leak'); toast(HEROES[h.hero].name + ' is recovering'); return; }
  if (battle.heroSk.cd > 0) { S.play('leak'); toast(K.name + ' is recharging'); return; }
  if (battle.useHeroSkill()) { haptic('heavy'); coachUsed('skill'); track('hero_skill', {hero: h.hero}); }
});
$('b-speed').addEventListener('click', () => { speed = speed === 1 ? 2 : 1; $('b-speed').textContent = speed + '×'; $('b-speed').classList.toggle('on', speed > 1); S.play('tap'); });
$('b-pause').addEventListener('click', () => pause(true));
function pause(on) { if (mode !== 'battle') return; paused = on; $('t-sound').checked = save.sound; modal('m-pause', on); if (on) S.play('tap'); }
$('b-resume').addEventListener('click', () => pause(false));
$('b-restart').addEventListener('click', () => { modal('m-pause', false); startBattle(levelIdx); });
$('b-quit').addEventListener('click', () => { modal('m-pause', false); paused = false; if (battle && battle.endless && battle.wave > 1) { battle.result = 'lose'; battle.revived = true; endBattle('lose'); return; } battle = null; showMap(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'battle' && !battle.result) pause(true); });
// another device's save (iCloud): keep the best of both
function mergeSave(other) {
  if (!other || other.v !== 1) return;
  for (const id in other.stars || {}) save.stars[id] = Math.max(save.stars[id] || 0, other.stars[id]);
  for (const k of other.unlocked || []) if (!save.unlocked.includes(k) && WARBANDS[k]) save.unlocked.push(k);
  for (const k in other.cards || {}) { const a = save.cards[k], b = other.cards[k]; if (a && b && (b.lv > a.lv || (b.lv === a.lv && b.c > a.c))) save.cards[k] = {lv: b.lv, c: b.c}; }
  for (const k in other.heroXp || {}) save.heroXp[k] = Math.max(save.heroXp[k] || 0, other.heroXp[k]);
  for (const id in other.iron || {}) save.iron[id] = 1;
  for (const id in other.stand || {}) save.stand[id] = Math.max(save.stand[id] || 0, other.stand[id]);
  const ow = other.weekly || {wk: 0, stars: 0}; if (ow.wk > save.weekly.wk || (ow.wk === save.weekly.wk && ow.stars > save.weekly.stars)) save.weekly = Object.assign({}, ow);
  for (const k of other.seen || []) if (!save.seen.includes(k)) save.seen.push(k);
  if (councilSpent() < Object.values(other.council || {}).reduce((a, r) => a + r * (r + 1) / 2, 0)) save.council = Object.assign({}, other.council);
  if (councilFree() < 0) save.council = {};
  persist(); if (screen === 's-map') showMap();
}
root.MusterNative = {
  pause: () => {
    // Where someone was when they left the app: the last one an install sends is where it stopped.
    const m = [...document.querySelectorAll('.modal')].find(e => !e.hidden), B = battle;
    track('app_leave', Object.assign({screen: m ? m.id.slice(2) : mode === 'battle' ? 'battle' : (screen || '').slice(2), secs: Math.round((Date.now() - openedAt) / 1000)},
      B ? {level: levelIdx + 1, wave: B.wave, towers: B.towers.length} : null, hintStep ? {tutorial: hintStep} : null));
    if (mode === 'battle' && battle && !battle.result) pause(true);
  }, resume: () => {}, cloudSave: mergeSave,
  adResult: (id, earned) => { const f = adWait[id]; delete adWait[id]; if (f) f(!!earned); },
  entitlements: owned => { const had = !!save.noads; save.noads = (owned || []).includes('noads'); if (had !== save.noads) persist(); refreshShop(); },
  price: (name, price) => { if (name === 'noads') { noAdsPrice = price; refreshShop(); } },
  privacyOptions: required => { $('b-adprivacy').hidden = !required; },
  // The app calls this at launch until it has an answer. The question waits until the first battle is won, or until
  // the player asks for an ad, so it never stands between a new player and the first battle. No ad loads before it.
  askAge: () => { agePending = true; ageIfDue(); },
  // Neutral age screen, asked once before any ad.
  // No year is suggested and nothing says what an answer changes; only under-13 or not is sent.
  showAge: then => {
    agePending = false;
    const sel = $('age-year');
    if (sel.options.length < 2) for (let y = new Date().getFullYear(), k = y - 100; y >= k; y--) sel.add(new Option(String(y), String(y)));
    sel.onchange = () => { $('age-done').disabled = !sel.value; };
    $('age-done').onclick = () => {
      if (!sel.value) return; S.play('tap');
      native({type: 'age', child: +sel.value >= new Date().getFullYear() - 13}); // could still be 12: counts as under 13
      modal('m-age', false); track('age_gate'); if (then) then();
    };
    modal('m-age', true);
  },
  purchaseResult: (product, ok, message) => { if (ok) { save.noads = true; persist(); toast('Ads removed. Thank you!'); track('purchase_done'); } else if (message) toast(message); refreshShop(); }
};

// wave buttons at each road entrance
function updateWaveButtons() {
  const box = $('wavebtns');
  const show = battle && battle.canCallWave() && mode === 'battle';
  if (!show) { if (box.childElementCount) box.innerHTML = ''; return; }
  const bonus = battle.waveBonus();
  const lab = battle.wave === 0 ? 'Start!' : 'Next wave' + (bonus ? ' · +' + bonus + ' gold' : '');
  const want = battle.paths.map((p, i) => {
    // first on-screen point of each road, nudged inside
    const q = p.pts.find(v => v[0] > 30 && v[0] < 1250 && v[1] > 30 && v[1] < 570) || p.pts[0];
    const [sx, sy] = view.toScreen(q[0], q[1]);
    let x = Math.max(50, Math.min(AW - 60, sx)), y = Math.max(70, Math.min(AH - 50, sy));
    if (x > AW - 170 && y < 120) y = 120; // keep clear of the speed and pause seals
    // and of build spots: a tap meant for a spot must never call a wave early
    const spots = battle.plots.map(q => view.toScreen(q.x, q.y));
    const clear = (cx, cy) => spots.every(([px, py]) => Math.abs(px - cx) > 44 || Math.abs(py - 10 - cy) > 58);
    if (!clear(x, y)) { const c = [[0, 60], [0, -60], [-70, 0], [0, 110], [0, -110], [-70, 60], [-70, -60]].map(([dx, dy]) => [x + dx, y + dy]).find(([cx, cy]) => cx > 40 && cx < AW - 40 && cy > 70 && cy < AH - 50 && !(cx > AW - 170 && cy < 120) && clear(cx, cy)); if (c) [x, y] = c; }
    return [x, y, i];
  });
  // only roads that this next wave uses (all of them for the start)
  const groups = battle.waveGroups(battle.wave + 1);
  const used = new Set(groups.map(g => Math.min(g[4], battle.paths.length - 1)));
  const key = lab + want.filter(w => used.has(w[2])).map(w => w.join(',')).join('|');
  if (box.dataset.key === key) return; box.dataset.key = key;
  box.innerHTML = want.filter(w => used.has(w[2])).map(([x, y]) => `<button class="wavebtn" style="left:${x}px;top:${y}px" aria-label="${lab}"><span class="disc"><svg viewBox="0 0 32 32"><path d="M6 20 C6 12 12 8 22 8 L26 5 L26 23 L22 20 Z" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.4" stroke-linejoin="round"/><path d="M8 20 L10 27 L14 27 L13 20" fill="#f2c84b" stroke="#2b1b14" stroke-width="2.2" stroke-linejoin="round"/></svg></span><span class="lab">${lab.replace(' · ', '<br>')}</span></button>`).join('');
  for (const b of box.querySelectorAll('.wavebtn')) b.addEventListener('click', () => { if (paused) return; if (battle.callWave()) { box.dataset.key = ''; haptic('heavy'); if (hintStep === 'wave') { hintStep = 'later'; setHint(null); } } });
}

// tutorial hints (level 1, first time)
let hintStep = null, hintT = 0;
function setHint(text, wx, wy) {
  const h = $('hint'); if (!text) { h.hidden = true; return; }
  h.textContent = text; h.hidden = false;
  const [x, y] = view.toScreen(wx, wy); h.style.left = Math.max(8, Math.min(AW - 300, x - 110)) + 'px'; h.style.top = Math.max(60, Math.min(AH - 60, y)) + 'px';
}
// tutorial hint for the open ring, in screen space
function ringHint(text) {
  const h = $('hint'), r = $('ring'); h.textContent = text; h.hidden = false;
  // beside the ring (the warband tip already takes the space above or below it)
  const x = parseFloat(r.style.left), y = parseFloat(r.style.top), hw = h.offsetWidth || 200, hh = h.offsetHeight || 40;
  h.style.left = (x - 100 - hw > 8 ? x - 100 - hw : Math.min(AW - hw - 8, x + 100)) + 'px';
  h.style.top = Math.max(60, Math.min(AH - hh - 8, y - hh / 2)) + 'px';
}
function updateHints(dt) {
  if (!hintStep || !battle) return;
  if (!$('banner').hidden) { $('hint').hidden = true; return; } // one message at a time: the ribbon first
  if (hintStep === 'build') { const p = battle.plots.find(q => !q.tower); if (p) setHint('Tap a build spot', p.x, p.y + 26); else setHint(null); }
  else if (hintStep === 'pick') ringHint('Pick a warband');
  else if (hintStep === 'confirm') ringHint('Tap it again to build'); // never over the ring's options
  else if (hintStep === 'wave') { if (!$('ring').hidden) { setHint(null); return; } const q = battle.paths[0].pts.find(v => v[0] < 1250); setHint('Build more, then tap the horn', q[0] - 160, q[1] + 50); }
  else if (hintStep === 'later') { hintT += dt; if (hintT > 6 && battle.towers.length) { const t = battle.towers[0]; setHint('Tap a barracks to upgrade it or move its flag', t.x, t.y + 30); } if (hintT > 13) { setHint(null); hintStep = null; save.hints.tutorial = 1; persist(); } }
}

// Coach marks: after the first-battle tutorial, teach the volley, the hero, the levy and the hero skill,
// each at a moment it would help, until the player has used it once. Players who find them alone are never told.
let coachK = null, coachT = 0, coachCool = 4;
const liveFoes = () => battle.enemies.filter(e => e.state !== 'dying' && !e.gone);
const COACH = [
  {k: 'volley', btn: () => document.querySelector('.power[data-power="volley"]'), text: () => 'Volley ready! Tap it, then tap the crowd',
    when: () => battle.powers.volley && battle.powers.volley.cd <= 0 && liveFoes().length >= 4},
  {k: 'hero', btn: () => $('b-hero'), text: () => `Send ${HEROES[battle.hero.hero].name.toLowerCase()} in: tap here, then tap the road`,
    when: () => { const h = battle.hero; return h && h.state !== 'dead' && h.state !== 'dying' && battle.wave >= 2 && liveFoes().length >= 2 && !liveFoes().some(e => Math.hypot(e.x - h.x, e.y - h.y) < 140); }},
  {k: 'levy', btn: () => document.querySelector('.power[data-power="levy"]'), text: () => 'Foes are slipping past! Tap the levy, then the road',
    when: () => battle.powers.levy && battle.powers.levy.cd <= 0 && liveFoes().some(e => e.d > battle.paths[e.pi || 0].len * 0.55)},
  {k: 'skill', btn: () => $('b-skill'), text: () => HEROES[battle.hero.hero].skill.name + ' ready! Tap it when foes crowd your hero',
    when: () => { const h = battle.hero; return battle.heroSk && battle.heroSkillReady() && liveFoes().filter(e => Math.hypot(e.x - h.x, e.y - h.y) < 100).length >= 2; }}
];
function coachUsed(k) { if (battle) battle.usedAid = 1; if (!save.hints[k]) { save.hints[k] = 1; persist(); } if (coachK === k) { coachK = null; $('coach').hidden = true; for (const b of document.querySelectorAll('.power.coach')) b.classList.remove('coach'); } }
function updateCoach(dt) {
  const el = $('coach');
  if (!battle || mode !== 'battle' || hintStep || battle.weekly || battle.result || !save.hints.tutorial) { if (!el.hidden) { el.hidden = true; for (const b of document.querySelectorAll('.power.coach')) b.classList.remove('coach'); coachK = null; } return; }
  if (coachK) {
    coachT += dt; const C = COACH.find(c => c.k === coachK);
    if (coachT > 9 || save.hints[coachK] || !C.when()) { coachK = null; coachCool = 14; el.hidden = true; for (const b of document.querySelectorAll('.power.coach')) b.classList.remove('coach'); }
    return;
  }
  if ((coachCool -= dt) > 0 || !$('banner').hidden) return;
  const seen = battle.coachN || (battle.coachN = {});
  const C = COACH.find(c => !save.hints[c.k] && (seen[c.k] || 0) < 2 && (c.k !== 'skill' || battle.heroSk) && (c.k !== 'hero' || battle.hero) && c.btn() && !c.btn().hidden && c.when());
  if (!C) return;
  coachK = C.k; coachT = 0; seen[C.k] = (seen[C.k] || 0) + 1; const b = C.btn(); b.classList.add('coach');
  el.textContent = C.text(); el.hidden = false;
  // layout offsets, not screen rects, so this holds when the app is scaled or turned for portrait
  let x = b.offsetWidth / 2, y = 0; for (let e = b; e && e !== app; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
  el.style.left = Math.max(8, Math.min(AW - 290, x - 40)) + 'px'; el.style.top = Math.max(60, y - el.offsetHeight - 16) + 'px'; el.style.setProperty('--ax', Math.max(14, Math.min(270, x - Math.max(8, Math.min(AW - 290, x - 40)))) + 'px');
}

// hud
let lastHud = '', hudLives = null, hudGold = null;
// A number that floats off a HUD chip: lost lives in red, big gold gains in gold, so neither goes unnoticed.
function chipPop(id, text, cls) {
  const chip = $(id).parentElement; chip.classList.remove('flash-' + cls); void chip.offsetWidth; chip.classList.add('flash-' + cls);
  const p = document.createElement('span'); p.className = 'chippop ' + cls; p.textContent = text; chip.appendChild(p); setTimeout(() => p.remove(), 1100);
}
function updateHud(force) {
  if (!battle) return;
  const s = battle.lives + '|' + battle.gold + '|' + battle.wave;
  if (force) { hudLives = battle.lives; hudGold = battle.gold; }
  if (!force && hudLives !== null && battle.lives < hudLives) chipPop('h-lives', '−' + (hudLives - battle.lives), 'bad');
  if (!force && hudGold !== null && battle.gold - hudGold >= 10) chipPop('h-gold', '+' + (battle.gold - hudGold), 'good');
  hudLives = battle.lives; hudGold = battle.gold;
  if (force || s !== lastHud) { lastHud = s; $('h-lives').textContent = battle.lives; $('h-gold').textContent = battle.gold; $('h-wave').textContent = 'Wave ' + battle.wave + (battle.endless ? '' : '/' + battle.waves); refreshRingAfford(); }
  const h = battle.hero;
  if (h) {
    const hb = $('b-hero'), dead = h.state === 'dead' || h.state === 'dying';
    hb.querySelector('.cd').style.setProperty('--p', dead ? (Math.max(0, h.resp || 0) / UNITS[h.type].resp * 100).toFixed(1) + '%' : '0%');
    hb.classList.toggle('down', dead);
    if ($('hero-lv').textContent !== String(h.lv)) $('hero-lv').textContent = h.lv;
    const sk = $('b-skill'), S2 = battle.heroSk;
    sk.querySelector('.cd').style.setProperty('--p', (S2.cd > 0 ? S2.cd / S2.max * 100 : 0).toFixed(1) + '%');
    sk.classList.toggle('down', dead); sk.classList.toggle('ready', battle.heroSkillReady());
  }
  for (const b of document.querySelectorAll('.power[data-power]')) {
    const P = battle.powers[b.dataset.power]; if (!P) continue; const pct = P.cd > 0 ? (P.cd / P.max * 100) : 0;
    b.querySelector('.cd').style.setProperty('--p', pct.toFixed(1) + '%'); b.classList.toggle('ready', P.cd <= 0 && ui.powerAim !== b.dataset.power);
  }
}
function handleEvents() {
  for (const ev of battle.drainEvents()) {
    switch (ev.k) {
      case 'build': S.play('build'); haptic('medium'); break;
      case 'upgrade': S.play('upgrade'); haptic('medium'); break;
      case 'sell': S.play('sell'); break;
      case 'wave': S.play('wave'); waveBanner(ev.n); break;
      case 'hit': S.play('hit'); break;
      case 'heavy': S.play('heavy'); break;
      case 'arrow': S.play('arrow'); break;
      case 'kill': S.play('kill'); if (ev.big) { S.play('coin'); } noteKill(ev); break;
      case 'leak': S.play('leak'); haptic('warning'); view.shake = Math.max(view.shake, 4); break;
      case 'slam': S.play('slam'); view.shake = Math.max(view.shake, ev.big === 2 ? 9 : 5); haptic('light'); break;
      case 'volley': S.play('volley'); view.shake = Math.max(view.shake, 3); break;
      case 'power': S.play('power'); break;
      case 'fall': S.play('fall'); break;
      case 'herolv': S.play('herolv'); haptic('success'); break;
      case 'heroskill': S.play(ev.id === 'slam' ? 'slam' : 'power'); if (ev.id === 'slam') view.shake = Math.max(view.shake, 6); break;
      case 'heal': S.play('heal'); break;
      case 'throw': S.play('throw'); break;
      case 'boulder': S.play('slam'); view.shake = Math.max(view.shake, 3); break;
      case 'summon': S.play('summon'); break;
      case 'newfoe': if (!save.seen.includes(ev.type)) { save.seen.push(ev.type); persist(); showFoeCard(ev.type); } break;
      case 'win': hintStep = null; setHint(null); if (ev.k === 'win') victoryMoment(); setTimeout(() => endBattle('win'), 2000); break;
      case 'lose': setTimeout(() => endBattle('lose'), 1200); break;
    }
  }
}

// big ribbons: battle title, each wave (with what is coming), the boss, victory
function banner(title, sub, kind, ms) {
  if (!$('ring').hidden && mode === 'battle') return; // never cover an open build ring
  const b = $('banner'); $('bn-title').textContent = title; $('bn-sub').textContent = sub || '';
  b.className = kind || ''; b.hidden = false; void b.offsetWidth; b.classList.add('in');
  clearTimeout(banner.h); banner.h = setTimeout(() => { b.hidden = true; }, ms || (kind === 'boss' ? 3200 : 2200));
}
function waveBanner(n) {
  const groups = battle.waveGroups(n); const count = {};
  for (const [type, k] of groups) count[type] = (count[type] || 0) + k;
  const boss = Object.keys(count).find(t => ENEMIES[t].big === 2);
  if (boss) {
    banner(ENEMIES[boss].name + ' approaches!', 'Hold the gate. Everything you have.', 'boss');
    $('vignette').classList.add('on'); setTimeout(() => $('vignette').classList.remove('on'), 3400);
    S.play('slam'); view.shake = Math.max(view.shake, 8); haptic('warning'); return;
  }
  const last = n === battle.waves; const big = Object.keys(count).filter(t => ENEMIES[t].big);
  const sub = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, k]) => `${k} ${plural(ENEMIES[t].name, k)}`).join(' · ');
  banner(last ? 'Final wave!' : battle.endless ? `Wave ${n}` : `Wave ${n} of ${battle.waves}`, sub + (big.length && !last ? ' · something big' : ''), last ? 'gold' : '');
}
const plural = (s, k) => k === 1 ? s.toLowerCase() : s.toLowerCase().replace(/^the /, '').replace(/(man)$/, 'men').replace(/([^s])$/, '$1s');
// a rout: five or more kills in two seconds earns a shout on the field
const routLog = []; let routAt = -9;
function noteKill(ev) {
  const t = battle.t; routLog.push(t); while (routLog.length && routLog[0] < t - 2) routLog.shift();
  if (routLog.length >= 5 && t - routAt > 4 && ev.x != null) { routAt = t; battle.texts.push({x: ev.x, y: ev.y - 60, s: 'Rout! ×' + routLog.length, t: -0.4, big: 1}); S.play('herolv'); haptic('light'); }
}
// victory: a beat of slow motion and a shower of gold before the results
let slowmo = 0;
function victoryMoment() {
  slowmo = 1.1; banner(battle.iron ? 'Iron victory!' : 'Victory!', LEVELS[levelIdx].name + ' holds', 'gold', 2000);
  for (let i = 0; i < 26; i++) { const tw = battle.towers[i % Math.max(1, battle.towers.length)]; const x = tw ? tw.x : 640, y = tw ? tw.y - 30 : 360;
    battle.parts.push({k: 'coin', x: x + (Math.random() - 0.5) * 70, y: y - Math.random() * 40, life: 0.9 + Math.random() * 0.6, t: -Math.random() * 0.5}); }
}

// a card the first time a foe shows up, telling the player how to beat it
function showFoeCard(type) {
  const c = $('foecard'); $('foe-name').textContent = 'New foe: ' + ENEMIES[type].name; $('foe-tip').textContent = FOE_TIPS[type] || '';
  c.hidden = false; c.classList.remove('in'); void c.offsetWidth; c.classList.add('in');
  const E = ENEMIES[type];
  requestAnimationFrame(() => { hudAnims.length = battle && battle.hero ? 1 : 0; hudAnims.push(R.portrait($('foe-cv'), type, {zoom: E.big ? (E.big >= 2 ? 0.45 : 0.6) : 1.1})); });
  clearTimeout(showFoeCard.h); showFoeCard.h = setTimeout(() => { c.hidden = true; }, 6500);
  S.play('power');
}
$('foecard').addEventListener('click', () => { $('foecard').hidden = true; });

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
let agePending = false; // the app still needs the age answer (MusterNative.askAge)
const openedAt = Date.now();
function ageIfDue() { if (agePending && totalStars() && mode === 'menu') root.MusterNative.showAge(); }
function rewarded(placement) {
  track('ad_rewarded', {placement});
  if (noAds()) return Promise.resolve(true);
  // The answer decides which ads may load, so there is nothing to show until a moment after it.
  if (agePending) { root.MusterNative.showAge(() => toast('Getting an ad ready. Tap again in a moment.')); return Promise.resolve('age'); }
  if (!bridge) return simulatedAd('rewarded');
  const id = ++adSeq; native({type: 'showRewardedAd', id, placement});
  return new Promise(res => { adWait[id] = res; });
}
function interstitial(placement) {
  const n = save.battlesSinceAd || 0; const since = Date.now() - (save.lastAdAt || 0);
  if (agePending || noAds() || n < AD_GAP_BATTLES || since < AD_GAP_MS || levelIdx + 1 < AD_FROM_LEVEL) return Promise.resolve(false);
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
// privacy and support pages (the app passes its own links; these are the defaults)
const LINKS = Object.assign({privacy: 'https://zzakdim.github.io/muster/privacy.html', support: 'https://zzakdim.github.io/muster/support.html'}, Object.fromEntries(Object.entries(window.__MUSTER_LINKS__ || {}).filter(([, v]) => v)));
for (const k of ['privacy', 'support']) $('l-' + k).addEventListener('click', e => { e.preventDefault(); S.play('tap'); if (bridge) native({type: 'openURL', url: LINKS[k]}); else window.open(LINKS[k], '_blank'); });
$('b-adprivacy').addEventListener('click', () => { S.play('tap'); native({type: 'privacyChoices'}); });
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
  mode = 'result'; closeRing(); cancelAim(); hintStep = null; setHint(null); $('wavebtns').innerHTML = ''; $('foecard').hidden = true;
  save.battlesSinceAd = (save.battlesSinceAd || 0) + 1;
  const L = LEVELS[levelIdx];
  const btns = $('r-btns'); $('r-reward').innerHTML = '';
  if (battle.hero) save.heroXp[battle.hero.hero] = Math.max(save.heroXp[battle.hero.hero] || 0, Math.round(battle.hero.xp));
  { const b = battle, mm = Math.floor(b.t / 60), ss = String(Math.floor(b.t % 60)).padStart(2, '0');
    const cell = (v, l) => `<span><b>${v}</b>${l}</span>`;
    $('r-tally').innerHTML = cell(b.kills || 0, 'foes slain') + cell(b.towers.length, 'warbands') + cell(mm + ':' + ss, 'time') +
      (b.hero ? cell('Lv ' + b.hero.lv, HEROES[b.hero.hero].name.replace('The ', '')) : '') + cell(b.weekly ? 'Weekly' : b.iron ? 'Iron' : b.endless ? 'Last Stand' : DIFF[b.diff].name, b.endless || b.weekly ? 'mode' : 'difficulty'); }
  if (kind === 'win' && battle.weekly) {
    S.play('win'); haptic('success');
    const W = battle.orders, st = battle.stars, wk = save.weekly.wk === W.week ? save.weekly : {wk: W.week, stars: 0};
    const draws = (wk.stars ? 0 : WEEKLY.draws) + (st === 3 && wk.stars < 3 ? WEEKLY.starDraws : 0);
    save.weekly = {wk: W.week, stars: Math.max(wk.stars, st)};
    $('r-title').textContent = 'Orders carried out!';
    $('r-sub').textContent = `${battle.lives} of ${battle.maxLives} lives left.` + (st < 3 ? ' Three stars this week adds a war chest draw.' : ' New orders arrive on Monday.');
    $('r-stars').innerHTML = [0, 1, 2].map(i => i < st ? STAR_SVG : STAR_OFF).join('');
    $('r-stars').querySelectorAll('svg').forEach((s, i) => setTimeout(() => { s.classList.add('in'); if (i < st) S.play('coin'); }, 250 + i * 280));
    const done = () => {
      btns.innerHTML = '<button id="r-again">Replay</button><button class="big" id="r-map">Map</button>';
      $('r-again').onclick = () => { const i = levelIdx; weeklySel = W; musterLevel = i; leaveResult(() => startBattle(i)); };
      $('r-map').onclick = () => leaveResult(showMap);
    };
    if (draws) {
      save.pendingChest = (save.pendingChest || 0) + draws; persist();
      $('r-reward').innerHTML = `<div>${CHEST_SVG}<div class="small">${draws} draw${draws > 1 ? 's' : ''} for your orders</div></div>`;
      btns.innerHTML = '';
      $('r-reward').querySelector('.chest').addEventListener('click', () => {
        S.play('chest'); haptic('success');
        const res = rollDraws(save.pendingChest || draws); save.pendingChest = 0; persist();
        $('r-reward').innerHTML = showDraws(res); done();
      });
    } else done();
    track('weekly_win', {week: W.week, stars: st});
  } else if (kind === 'win') {
    S.play('win'); haptic('success');
    const prev = save.stars[L.id] || 0, st = battle.stars; const first = !prev;
    save.stars[L.id] = Math.max(prev, st);
    if (st > prev) mapFresh = {id: L.id, from: prev, to: st, unlock: first ? L.id + 1 : 0}; // played on the map next time it opens
    const ironFirst = battle.iron && !save.iron[L.id];
    if (battle.iron) save.iron[L.id] = 1;
    $('r-title').textContent = battle.iron ? 'Iron victory!' : 'Victory!';
    $('r-sub').textContent = battle.iron ? (ironFirst ? 'One life, and you kept it. The iron crown is yours.' : 'Held again with a single life.')
      : `${battle.lives} of ${battle.maxLives} lives left.` + (st < 3 ? ' Lose 2 or fewer for three stars.' : '');
    $('r-stars').innerHTML = [0, 1, 2].map(i => i < st ? STAR_SVG : STAR_OFF).join('');
    $('r-stars').querySelectorAll('svg').forEach((s, i) => setTimeout(() => { s.classList.add('in'); if (i < st) S.play('coin'); }, 250 + i * 280));
    const nDraws = (first ? 4 : st === 3 && prev < 3 ? 3 : 2) + (ironFirst ? 3 : 0);
    save.pendingChest = (save.pendingChest || 0) + nDraws; // kept until opened, even if the app closes
    persist();
    $('r-reward').innerHTML = `<div>${CHEST_SVG}<div class="small">Tap the war chest</div></div>`;
    const ch = $('r-reward').querySelector('.chest');
    btns.innerHTML = '';
    const finish = () => {
      btns.innerHTML = `<button id="r-again">Replay</button><button class="big" id="r-next">${levelIdx + 1 < LEVELS.length ? 'Next level' : 'Map'}</button>`;
      $('r-again').onclick = () => { const i = levelIdx; leaveResult(() => startBattle(i)); };
      $('r-next').onclick = () => { const i = levelIdx; leaveResult(() => { const fresh = !!mapFresh; showMap(); if (i + 1 < LEVELS.length) { if (fresh) setTimeout(() => { if (mode === 'menu' && $('m-muster').hidden && !$('s-map').hidden) openMuster(i + 1); }, 1500); else openMuster(i + 1); } }); }; // let the new stars land on the map first
    };
    ch.addEventListener('click', () => {
      S.play('chest'); haptic('success');
      const res = rollDraws(save.pendingChest || nDraws); save.pendingChest = 0; persist(); track('chest', {draws: res.map(r => r.k).join(',')});
      ch.parentElement.outerHTML = showDraws(res);
      // rewarded: a second, smaller chest
      btns.innerHTML = `<button class="big" id="r-bonus">${noAds() ? 'Open bonus chest' : '<span class="adtag">▶ Ad: </span>Bonus chest'}</button><button id="r-skip">Continue</button>`;
      $('r-skip').onclick = finish;
      $('r-bonus').onclick = () => rewarded('bonus_chest').then(ok => {
        if (ok === 'age') return;
        if (!ok) { toast('No reward this time'); finish(); return; }
        S.play('chest'); const more = rollDraws(2); persist();
        $('r-reward').insertAdjacentHTML('beforeend', showDraws(more)); finish();
      });
    });
    track('level_win', {level: L.id, stars: st, lives: battle.lives, diff: battle.iron ? 'iron' : battle.diff});
    if (totalStars() > 0) { const nh = Object.keys(HEROES).find(k => !HEROES[k].free && totalStars() >= HEROES[k].stars && totalStars() - (save.stars[L.id] - prev) < HEROES[k].stars); if (nh) setTimeout(() => toast(HEROES[nh].name + ' joins your muster!'), 1600); }
    if (L.id === 3 && first) native({type: 'requestReview'});
  } else if (battle.endless) {
    S.play('lose'); haptic('error');
    const held = Math.max(0, battle.wave - 1), prev = save.stand[L.id] || 0, best = Math.max(prev, held);
    const draws = Math.min(6, Math.max(0, Math.floor(held / 5) - Math.floor(prev / 5)));
    save.stand[L.id] = best;
    $('r-title').textContent = held > prev ? 'A new best stand!' : 'The stand is over';
    $('r-sub').textContent = `You held ${held} wave${held === 1 ? '' : 's'}. Best on this map: ${best}.` + (draws ? '' : ` Next war chest at wave ${(Math.floor(best / 5) + 1) * 5}.`);
    $('r-stars').innerHTML = '';
    const canRevive = !battle.revived;
    const done = () => {
      btns.innerHTML = (canRevive ? `<button class="big" id="r-revive">${noAds() ? '' : '<span class="adtag">▶ Ad: </span>'}Rally! +5 lives</button>` : '') + '<button id="r-map">Map</button><button id="r-retry">Again</button>';
      if (canRevive) $('r-revive').onclick = () => rewarded('revive').then(ok => { if (ok === 'age') return; if (!ok) { toast('No reward this time'); return; } reviveBattle(); });
      $('r-retry').onclick = () => { const i = levelIdx; standSel = true; musterLevel = i; leaveResult(() => startBattle(i)); };
      $('r-map').onclick = () => leaveResult(showMap);
    };
    if (draws) {
      save.pendingChest = (save.pendingChest || 0) + draws; persist();
      $('r-reward').innerHTML = `<div>${CHEST_SVG}<div class="small">${draws} draw${draws > 1 ? 's' : ''} for your stand</div></div>`;
      btns.innerHTML = '';
      $('r-reward').querySelector('.chest').addEventListener('click', () => {
        S.play('chest'); haptic('success');
        const res = rollDraws(save.pendingChest || draws); save.pendingChest = 0; persist();
        $('r-reward').innerHTML = showDraws(res); done();
      });
    } else done();
    track('stand_end', {level: L.id, wave: held, best});
  } else {
    S.play('lose'); haptic('error');
    $('r-title').textContent = 'The road has fallen';
    $('r-sub').textContent = `You held ${Math.max(0, battle.wave - 1)} of ${battle.waves} waves. ` + (battle.iron ? 'Iron allows no leaks at all.' : !battle.usedAid ? 'Next time use the volley and the levy (bottom left) when foes bunch up or slip past, and send your hero to the fight.' : save.diff !== 'casual' && levelIdx > 0 ? 'Try Casual, spend stars at the War Council, or upgrade before the big waves.' : 'Try more longbowmen early, and upgrade before the big waves.');
    $('r-stars').innerHTML = '';
    const canRevive = !battle.revived && !battle.iron && !battle.weekly;
    if (battle.weekly) $('r-sub').textContent = `You held ${Math.max(0, battle.wave - 1)} of ${battle.waves} waves. Orders allow no rally, but you can try as often as you like this week.`;
    // a second loss on the same battle offers Casual right here, rather than only in the tip
    const plain = !battle.iron && !battle.weekly && !battle.endless;
    if (plain) { save.losses = save.losses || {}; save.losses[L.id] = (save.losses[L.id] || 0) + 1; }
    const offerCasual = plain && save.diff !== 'casual' && save.losses[L.id] >= 2;
    btns.innerHTML = (canRevive ? `<button class="big" id="r-revive">${noAds() ? '' : '<span class="adtag">▶ Ad: </span>'}Rally! +5 lives</button>` : '') + '<button id="r-map">Map</button><button id="r-retry">Try again</button>' + (offerCasual ? '<button id="r-casual">On Casual</button>' : '');
    if (offerCasual) $('r-casual').onclick = () => { const i = levelIdx; save.diff = 'casual'; persist(); toast('Casual: foes have less health. Change it any time before a battle'); leaveResult(() => startBattle(i)); };
    if (canRevive) $('r-revive').onclick = () => rewarded('revive').then(ok => {
      if (ok === 'age') return;
      if (!ok) { toast('No reward this time'); return; }
      reviveBattle();
    });
    $('r-retry').onclick = () => { const i = levelIdx, W = battle.orders; if (W) { weeklySel = W; musterLevel = i; } leaveResult(() => startBattle(i)); };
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
  $('r-title').textContent = 'Unopened war chest'; $('r-tally').innerHTML = ''; $('r-sub').textContent = 'From your last victory.'; $('r-stars').innerHTML = '';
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
  return `<img alt="" src="${artURL(W.bld)}">${W.name}<span class="tag rib-${W.tier}">${W.tier}</span><span class="what">${what}</span>`;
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
    if (slowmo > 0) slowmo -= dt;
    if (!paused) battle.step(dt * speed * (slowmo > 0 ? 0.3 : 1));
    handleEvents(); view.draw(ui); updateHud(); updateWaveButtons(); updateHints(dt); updateCoach(dt);
    for (const a of hudAnims) a(dt, now / 1000);
  }
  for (const a of anims) a(dt, now / 1000);
  if (detailAnim && screen && (screen === 's-bands' || screen === 's-almanac')) detailAnim(dt, now / 1000);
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
  root.__muster = {get battle() { return battle; }, save: () => save, startBattle, showMap, showBands, showCouncil, showAlmanac, openMuster, view, ui, grant, persist, endBattle, setIron: v => { ironSel = v; }};
}
if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(boot); else boot();
})(this);
