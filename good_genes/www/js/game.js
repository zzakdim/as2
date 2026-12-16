{
'use strict';
const Pups = window.PB.Pups;
window.PB.plush = true; // soft shading on every pup
const Genes = window.GG.Genes;
const { GENES, G, FUR, gradeBonus, START_GENES, LAB, COATS, SIZES, QUIRKS, WISHES, W, ALLELE_GENE, unlocked, on, ACTIVE, phen, hiddenShow, lookKey, proven, wishOk, needsProof,
  knowledge, fullyKnown, guessGenes, exactOdds, geneUse, randomFounderGenes, inherit } = Genes;
const APP_VERSION = '0.1';
const $ = (s) => document.querySelector(s);
const Sfx = window.GG.Sfx || null;
const Native = window.GG.Native || null;
// Each sound has a matching tap on iPhone: a style name for one tap, N: for the system's success/warning patterns.
const HAPTIC = { pick: 'LIGHT', coin: 'N:SUCCESS', fanfare: 'N:SUCCESS', sad: 'N:ERROR', bill: 'MEDIUM', scan: 'LIGHT', sparkle: 'MEDIUM' };
const snd = (name, ...a) => {
  if (Sfx) Sfx[name](...a);
  if (!Native) return;
  if (name === 'litter') { Native.pattern(Array.from({ length: a[0] }, (_, i) => [150 + i * a[1] * 1000, 'MEDIUM'])); return; }
  const h = HAPTIC[name];
  if (h) { if (h.startsWith('N:')) Native.notify(h.slice(2)); else Native.impact(h); }
};
// Each season runs on its own seeded random numbers, so a saved season resumes exactly and a daily season is possible.
let R = window.GG.Rng.create(1);
const rand = () => R.next();
Genes.setRng(rand);
const rnd = (n) => Math.floor(rand() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ------------------------------------------------------------------ pups
const NAMES = 'Bean Pip Waffle Biscotti Maple Nugget Pickle Sprout Tofu Olive Juniper Pepper Clover Toast Noodle Fig Hazel Ziggy Pumpkin Socks Momo Luna Kiwi Peaches Bao Dumpling Mango Oreo Sesame Cocoa Taffy Poppy Rolo Scout Daisy Basil Miso Pudding Chai Latte Bubbles Gizmo Nori Udon Jelly Button Comet Pixel Marble Willow Acorn Bramble Cinnamon Dot Echo Fudge Gumdrop Honey Indigo Jojo Kip Lemon Muffin Nutmeg Otis Pancake Quill Radish Sugar Tater Velvet Wren Yuzu Ziti'.split(' ');
let usedNames = new Set();
function newName() {
  const free = NAMES.filter((n) => !usedNames.has(n));
  const n = free.length ? pick(free) : pick(NAMES) + ' ' + (usedNames.size % 9 + 2);
  usedNames.add(n);
  return n;
}
let uid = 0;
const FAMILY_COLORS = ['#e8473c', '#3e8ef0', '#2fb36b', '#f0a21a', '#a35bf0'];

function makePup(g, extra) {
  const p = Object.assign({ id: 'p' + (++uid), name: newName(), g, litters: 0, parents: null, tested: new Set(), gen: 0 }, extra || {});
  p.ph = phen(g);
  if (p.ph.wild) p.quirk = pick(QUIRKS).id;
  p.hash = [...p.name].reduce((h, c) => h * 31 + c.charCodeAt(0), 7) >>> 0;
  return p;
}

function lookFor(p) {
  const ph = p.ph, c = COATS[ph.coat];
  const l = {
    fur: c.fur, light: c.light, ears: ph.floppy ? 'drop' : 'prick', muzzle: 'long',
    // Fur shapes the silhouette: sleek, a neck ruff, a plume tail, then a full mane.
    tail: ph.fur >= 4 ? 'plume' : 'otter', fluff: ph.fur <= 1 ? 0 : (ph.fur - 1) / 9, size: 0.84 + ph.size * 0.06,
    marks: ['chest'], eyes: ph.blue ? 'husky' : (p.hash % 3 === 0 ? 'sparkle' : 'puppy'), eye: '#4fb4f5',
    mouth: ['pant', 'grin', 'small', 'pant'][p.hash % 4], tilt: (p.hash % 13) - 6,
    stars: ph.sparkle, aura: ph.sparkle,
  };
  if (ph.spotted) Object.assign(l, { fur: '#fbf8f2', light: '#ffffff', dark: c.fur, earColor: c.fur, marks: ['patch', 'spots'] });
  if (p.quirk) QUIRKS.find((q) => q.id === p.quirk).f(l);
  if (p.founder) Object.assign(l, { acc: 'bandana', bandana: p.color });
  return l;
}
function art(p) {
  return Pups.renderPup({ id: p.id, name: p.name, breed: 'pup', rarity: p.ph.sparkle ? 'legendary' : 'common', look: lookFor(p) });
}
function traitList(p) {
  const ph = p.ph, t = [COATS[ph.coat].label];
  if (ph.spotted) t.push('Spotted');
  t.push(`Fur ${ph.fur}`, ph.floppy ? 'Floppy ears' : 'Pointy ears');
  if (ph.blue) t.push('Blue eyes');
  if (on('Z1')) t.push(SIZES[ph.size]);
  if (ph.sparkle) t.push('Sparkle');
  if (p.quirk) t.push(QUIRKS.find((q) => q.id === p.quirk).name);
  return t;
}

// Likely puppies for a pair: sample many litters with a separate generator, so the season's own dice are never touched.
const previewCache = new Map();
function previewLooks(a, b) {
  const key = [a.id, [...a.tested].join(''), b.id, [...b.tested].join(''), [...unlocked].join('')].join('|');
  if (previewCache.has(key)) return previewCache.get(key);
  const pr = window.GG.Rng.create([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
  Genes.setRng(() => pr.next());
  const exact = fullyKnown(a) && fullyKnown(b), N = 320, groups = new Map();
  let ga = a.g, gb = b.g;
  for (let i = 0; i < N; i++) {
    if (!exact && i % 8 === 0) { ga = fullyKnown(a) ? a.g : guessGenes(a); gb = fullyKnown(b) ? b.g : guessGenes(b); }
    const g = {};
    for (const gene of GENES) g[gene.k] = [ga[gene.k][pr.next() < 0.5 ? 0 : 1], gb[gene.k][pr.next() < 0.5 ? 0 : 1]];
    const ph = phen(g), k = [ph.coat, ph.spotted, ph.floppy, ph.blue, ph.size].join('|');
    const o = groups.get(k) || { ph, n: 0, lo: 10, hi: 0, furs: [] };
    o.n++; o.lo = Math.min(o.lo, ph.fur); o.hi = Math.max(o.hi, ph.fur); o.furs.push(ph.fur);
    groups.set(k, o);
  }
  Genes.setRng(rand);
  const list = [...groups.values()].sort((x, y) => y.n - x.n);
  const top = list.slice(0, 4).map((o, i) => {
    const mid = o.furs.sort((x, y) => x - y)[o.furs.length >> 1];
    return { pct: o.n / N, lo: o.lo, hi: o.hi, pup: { id: 'pv' + i, name: '', hash: 3 + i * 4, ph: Object.assign({}, o.ph, { fur: mid, sparkle: false, wild: false }) } };
  });
  const r = { exact, top, rest: list.slice(4).reduce((s, o) => s + o.n, 0) / N };
  previewCache.set(key, r);
  return r;
}
function previewView(a, b) {
  const v = previewLooks(a, b);
  const pct = (x) => (x < 0.01 ? '<1' : Math.round(x * 100)) + '%';
  return `<section class="preview"><h2>Possible puppies <small>${v.exact ? 'from scanned genes' : 'best guess, scans make it exact'}</small></h2>
    <div class="pv">${v.top.map((o) => {
      const ph = o.pup.ph, t = [COATS[ph.coat].label];
      if (ph.spotted) t.push('Spotted');
      if (on('U')) t.push(ph.floppy ? 'Floppy' : 'Pointy');
      if (ph.blue) t.push('Blue eyes');
      if (on('Z1')) t.push(SIZES[ph.size]);
      return `<div class="pvc"><div class="art">${art(o.pup)}</div><b>${v.exact ? '' : '~'}${pct(o.pct)}</b><small>${t.join(' · ')}<br>Fur ${o.lo === o.hi ? o.lo : `${o.lo} to ${o.hi}`}</small></div>`;
    }).join('')}${v.rest > 0.005 ? `<div class="pvc more"><b>${pct(v.rest)}</b><small>other looks</small></div>` : ''}</div></section>`;
}

// First-season coach: one short tip at a time, until the first season ends or the player skips.
function coachTip() {
  if (store.get('gg-tut', false) || !S || S.draft || S.over || S.perkOffer) return '';
  let t = '';
  if (S.litter) {
    const L = S.litter, left = L.pups.filter((p) => !L.done[p.id]);
    t = left.length ? 'Puppies with a coin button match a family. Give them away for coins, or keep one with good genes as a future parent.' : 'All set! Tap Next week. Families wait a few weeks, so plan ahead.';
  } else if (S.week === 1 || S.week === 2) {
    const n = S.sel.length;
    t = n === 0 ? 'Tap two pups to pair them. The heart badge counts the family wishes a pup already matches.' : n === 1 ? 'Now tap a partner. Pick one whose looks add what the families want.' : 'Check the possible puppies below, then tap Breed.';
  } else if (S.week === 3) t = 'The kennel bill comes after week 3. Keep enough coins to pay it, or the season ends early.';
  else if (S.week === 4) t = `The ${helix} button scans a pup's hidden genes. Scanned pairs show exact odds.`;
  else return '';
  return `<p class="coach"><span>${t}</span><button data-act="tutoff" aria-label="Hide tips">Hide tips</button></p>`;
}
const oddsCache = new Map();
function odds(a, b, wishes) {
  const key = [a.id, [...a.tested].join(''), b.id, [...b.tested].join(''), ...wishes].join('|');
  if (oddsCache.has(key)) return oddsCache.get(key);
  let r;
  if (fullyKnown(a) && fullyKnown(b)) r = { p: exactOdds(a.g, b.g, wishes), exact: true };
  else {
    // Guesses use their own generator, so looking at odds never changes what the season rolls next.
    const gr = window.GG.Rng.create([...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 5));
    Genes.setRng(() => gr.next());
    let s = 0; const n = 40;
    for (let i = 0; i < n; i++) s += exactOdds(guessGenes(a), guessGenes(b), wishes);
    Genes.setRng(rand);
    r = { p: s / n, exact: false };
  }
  oddsCache.set(key, r);
  return r;
}

function breed(m, d) {
  const { g, mutation } = inherit(m.g, d.g, S.perks.clover ? 3 : 1);
  return makePup(g, { parents: [m, d], gen: Math.max(m.gen, d.gen) + 1, mutation });
}
const related = (a, b) => {
  const pa = a.parents || [], pb = b.parents || [];
  return pa.includes(b) || pb.includes(a) || pa.some((x) => pb.includes(x));
};

// ------------------------------------------------------------------ run state
const FAMILIES = ['The Okafors', 'The Nguyens', 'Grandpa Lou', 'The Patels', 'Ms. Rivera\'s class', 'The Kims', 'Farmer Joy', 'The Sato twins', 'Coach Dee', 'The Moreaus', 'Aunt Bea', 'The Larsens', 'Dr. Haddad', 'The Wongs', 'Nana Pearl', 'The Mendozas'];
const PERKS = [
  { id: 'litter', name: 'Big litters', text: 'One more puppy in every litter.' },
  { id: 'dna', name: 'Lab assistant', text: 'Two more Genalyzer scans each week.' },
  { id: 'clover', name: 'Lucky clover', text: 'Mutations happen three times as often, sparkle and wild included.' },
  { id: 'kennel', name: 'Bigger kennel', text: 'Room for two more pups.' },
  { id: 'match', name: 'Matchmaker', text: 'Every family pays 3 extra coins.' },
  { id: 'patient', name: 'Patient families', text: 'Families wait 2 more weeks before leaving.' },
  { id: 'farm', name: 'Sunny farm', text: 'Parents can have 5 litters before they retire.' },
  { id: 'groomer', name: 'Groomer', text: 'Extra fur points pay double.' },
  { id: 'scout', name: 'Busy town', text: 'Four families wait at a time instead of three.' },
  { id: 'discount', name: 'Kind landlord', text: 'Kennel bills cost a quarter less.' },
  { id: 'friend', name: 'New friend', text: 'A new founder pup joins your kennel right now.', repeat: true },
];
const BILL_WEEKS = [3, 6, 9], BILLS = [6, 16, 32];
const nextBill = () => { const i = BILL_WEEKS.findIndex((w) => w >= S.week); return i < 0 ? null : { week: BILL_WEEKS[i], amount: Math.round(BILLS[i] * (S.perks.discount ? 0.75 : 1)) }; };
function earn(n) { S.coins += n; S.earned += n; }
const WEEKS = 10, STAR_AT = [60, 120, 200], BIS_REWARD = 40;
let S;
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } if (window.GG.Native) window.GG.Native.backup(); },
  // Typed reads, so a damaged or hand-edited save falls back instead of breaking the game.
  num(k, d) { const v = Number(store.get(k, d)); return Number.isFinite(v) && v >= 0 ? Math.floor(v) : d; },
  list(k) { const v = store.get(k, []); return Array.isArray(v) ? v : []; },
};
const savedGenes = () => [...new Set([...START_GENES, ...store.list('gg-genes').filter((k) => G[k])])];
// Anonymous play statistics to our own analytics Worker (home-analytics.js, as2/analytics). Browser previews count as test data.
const Stats = window.HomeAnalytics ? window.HomeAnalytics.create({
  app: 'goodgenes', version: APP_VERSION, testMode: () => !(Native && Native.native),
  onResume: () => track('app_open', { resumed: true }),
  context: () => ({ seasons: store.num('gg-seasons', 0), genes: unlocked.size, gz: gzLevel }),
}) : null;
function track(event, params) { try { if (Stats) Stats.track(event, params || {}); } catch (e) { /* never break the game */ } }
let codex = new Set(store.list('gg-codex').filter((k) => typeof k === 'string'));
Genes.setUnlocked(savedGenes());
const CODEX_TOTAL = 6 * 2 * 4 * 2 * 2 * 5;

// Daily season: everyone gets the same founders and first families, with the 3 starting genes plus one featured gene.
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dailySeed = (date) => +date.replace(/-/g, '') * 7919 % 2147483647;
const dailyGenes = (date) => [...START_GENES, ['E', 'D', 'S', 'N'][dailySeed(date) % 4]];
const restoreGenes = () => Genes.setUnlocked(savedGenes());
function newRun(seed, daily) {
  atHome = false;
  usedNames = new Set(); uid = 0; oddsCache.clear(); previewCache.clear();
  const date = daily ? today() : null;
  if (daily) { Genes.setUnlocked(dailyGenes(date)); seed = dailySeed(date); } else restoreGenes();
  R = window.GG.Rng.create(seed != null ? seed : Math.floor(Math.random() * 2 ** 31));
  S = { week: 1, coins: 0, earned: 0, rep: 0, kennel: [], requests: [], perks: {}, kits: 3, discovered: null, sel: [], litter: null, bis: null, bisDone: false, log: [], placed: 0, mutations: 0, newLooks: 0, best: null, daily: daily ? { date, genes: dailyGenes(date) } : null };
  const draft = [];
  for (let i = 0; i < 5; i++) draft.push(makePup(randomFounderGenes(), { founder: true, color: FAMILY_COLORS[i] }));
  // A Hall of Fame champion from an earlier season can join the draft as a sixth choice.
  const hof = daily ? [] : store.list('gg-hof').filter((h) => h && typeof h.name === 'string' && h.g && typeof h.g === 'object');
  if (hof.length) {
    const h = pick(hof), base = randomFounderGenes(), g = {};
    for (const gene of GENES) g[gene.k] = h.g[gene.k] ? h.g[gene.k].slice() : base[gene.k];
    usedNames.add(h.name);
    const p = makePup(g, { founder: true, champion: true, color: '#ffd04a' });
    p.name = h.name; p.hash = [...p.name].reduce((x, c) => x * 31 + c.charCodeAt(0), 7) >>> 0;
    draft.push(p);
  }
  // One dog from your kennel yard can come along too.
  const yard = daily ? [] : yardList().filter((h) => !usedNames.has(h.name));
  if (yard.length) {
    const h = pick(yard), base = randomFounderGenes(), g = {};
    for (const gene of GENES) g[gene.k] = h.g[gene.k] ? h.g[gene.k].slice() : base[gene.k];
    usedNames.add(h.name);
    const p = makePup(g, { founder: true, fromYard: true, color: '#5fd98a' });
    p.name = h.name; p.hash = [...p.name].reduce((x, c) => x * 31 + c.charCodeAt(0), 7) >>> 0;
    if (h.quirk) p.quirk = h.quirk;
    draft.push(p);
  }
  S.draft = draft; S.draftSel = [];
  track('season_start', { daily: !!daily, champion: !!hof.length, yard: !!yard.length });
  render();
}
// ------------------------------------------------------------------ save and resume
// Pups point at their parents, so a save lists every pup once by id and rebuilds the links on load.
const SAVE_KEY = 'gg-run', SAVE_VERSION = 1;
const PUP_FIELDS = ['id', 'name', 'g', 'litters', 'gen', 'founder', 'color', 'quirk', 'mutation', 'deep', 'hash', 'newLook', 'surprise', 'shown', 'champion', 'fromYard'];
function saveRun() {
  if (!S || S.over) { store.set(SAVE_KEY, null); return; }
  const all = new Map();
  const add = (p) => { if (!p || all.has(p.id)) return; all.set(p.id, p); (p.parents || []).forEach(add); };
  [...S.kennel, ...(S.draft || []), ...(S.litter ? [...S.litter.pups, ...S.litter.parents] : []), S.best].forEach(add);
  const pups = [...all.values()].map((p) => { const o = {}; PUP_FIELDS.forEach((f) => { if (p[f] !== undefined) o[f] = p[f]; }); o.parents = p.parents ? p.parents.map((x) => x.id) : null; o.tested = [...p.tested]; return o; });
  const ids = (a) => a.map((p) => p.id);
  const st = Object.assign({}, S, {
    kennel: ids(S.kennel), draft: S.draft ? ids(S.draft) : null, best: S.best ? S.best.id : null,
    litter: S.litter ? Object.assign({}, S.litter, { pups: ids(S.litter.pups), parents: ids(S.litter.parents), found: S.litter.found ? { name: S.litter.found.name, pup: S.litter.found.pup.id } : null }) : null,
  });
  store.set(SAVE_KEY, { v: SAVE_VERSION, S: st, pups, rng: R.state(), uid, names: [...usedNames] });
}
function loadRun() {
  const d = store.get(SAVE_KEY, null);
  if (!d || d.v !== SAVE_VERSION) return false;
  try {
    if (d.S.daily) Genes.setUnlocked(d.S.daily.genes); else restoreGenes();
    const by = new Map(d.pups.map((o) => [o.id, Object.assign({}, o, { tested: new Set(o.tested) })]));
    // Genes added in a later version are filled in as two hidden copies, so old saves keep working.
    for (const p of by.values()) for (const gene of GENES) if (!Array.isArray(p.g[gene.k]) || p.g[gene.k].length !== 2) p.g[gene.k] = [gene.rec, gene.rec];
    if (!Array.isArray(d.S.kennel) || (!d.S.draft && !d.S.kennel.length && !d.S.over)) throw new Error('empty save');
    for (const p of by.values()) { p.parents = p.parents ? p.parents.map((id) => by.get(id)) : null; p.ph = phen(p.g); }
    const get = (id) => by.get(id);
    S = Object.assign({}, d.S, {
      kennel: d.S.kennel.map(get), draft: d.S.draft ? d.S.draft.map(get) : null, best: d.S.best ? get(d.S.best) : null,
      litter: d.S.litter ? Object.assign({}, d.S.litter, { pups: d.S.litter.pups.map(get), parents: d.S.litter.parents.map(get), found: d.S.litter.found ? { name: d.S.litter.found.name, pup: get(d.S.litter.found.pup) } : null }) : null,
    });
    R = window.GG.Rng.create(1); R.setState(d.rng);
    uid = d.uid; usedNames = new Set(d.names);
    render();
    return true;
  } catch (e) { store.set(SAVE_KEY, null); return false; }
}
const kennelCap = () => 6 + (S.perks.kennel ? 2 : 0);
const maxLitters = () => (S.perks.farm ? 5 : 3);
// The Genalyzer: upgraded between seasons with banked coins.
const GZ = [
  { genes: 2, scans: 2, text: 'Each scan reads 2 genes.' },
  { genes: 4, scans: 2, cost: 40, text: 'Each scan reads 4 genes.' },
  { genes: 99, scans: 2, cost: 80, text: 'Each scan reads every gene.' },
  { genes: 99, scans: 3, cost: 120, text: 'One more scan every week.' },
  { genes: 99, scans: 3, deep: true, cost: 160, text: 'Deep scan: spots undiscovered genes a pup carries, and they turn up twice as often.' },
];
let gzLevel = 0;
const gz = () => GZ[S && S.daily ? 1 : gzLevel];
const kitsPerWeek = () => gz().scans + (S.perks.dna ? 2 : 0);
const poolAlleles = () => { const s = new Set(); for (const p of S.kennel) for (const k in p.g) p.g[k].forEach((a) => s.add(a)); return s; };

// Kennel reputation: every match raises it, and pickier families at higher levels pay more.
const REP_AT = [0, 3, 7, 12, 18], REP_PAY = [1, 1.25, 1.5, 2, 2.5];
const repLevel = () => REP_AT.filter((x) => S.rep >= x).length;
const CLASH = { 'c-b': ['chocolate', 'lilac'], 'c-n': ['blueeyes'], 'c-s': ['spotted'], 'p-u': ['floppy'], 'p-e': ['red', 'cream', 'red|cream'] };
const clash = (a, b) => (CLASH[a.id] || []).includes(b.id) || (CLASH[b.id] || []).includes(a.id);
// Families come in types with their own habits, so no two boards look alike.
const TYPES = {
  easy: { label: 'Easygoing', note: 'Happy with one thing. Waits a long time.', pay: 0.8, left: 4 },
  standard: { label: null, pay: 1, left: 3 },
  picky: { label: 'Picky', note: 'Wants a lot, pays a lot, won\'t wait long.', pay: 1.35, left: 2 },
  furfan: { label: 'Fur fan', note: 'Pays double for fur above the minimum.', pay: 1, left: 3, gradeMult: 2 },
  ranger: { label: 'Flexible', note: 'Happy with a range.', pay: 1, left: 3 },
  collector: { label: 'Collector', note: 'Wants genes proven by a scan, and pays for it.', pay: 1.4, left: 3 },
};
function makeRequest(hard) {
  const pool = poolAlleles(), L = repLevel();
  const ok = WISHES.filter((w) => (w.need || []).every((a) => pool.has(a) && on(ALLELE_GENE[a])) && (w.rep || 1) <= L && (w.coat || geneUse(w.id).every(on)));
  const special = ok.filter((w) => w.gene || w.grp === 'wild');
  const furMins = ok.filter((w) => w.min >= 6);
  const ranges = ok.filter((w) => w.kind === 'range');
  const types = hard ? ['standard'] : ['easy', 'standard', 'standard', ...(furMins.length ? ['furfan'] : []), ...(ranges.length ? ['ranger'] : []),
    ...(S.week > 2 || L >= 2 ? ['picky'] : []), ...(L >= 2 && special.length ? ['collector', 'collector'] : [])];
  const type = pick(types), T = TYPES[type];
  let n = hard ? 4 : S.week <= 2 && L === 1 ? 1 + rnd(2) : [2, 2, 2 + rnd(2), 3, 3 + rnd(2)][L - 1];
  if (type === 'easy') n = 1;
  if (type === 'picky') n = Math.min(4, n + 1);
  if (type === 'furfan' || type === 'ranger') n = 1 + rnd(2);
  const chosen = [];
  const fits = (w) => !chosen.some((c) => c === w || (c.coat && w.coat) || (c.grp && c.grp === w.grp) || clash(c, w));
  if (type === 'collector') chosen.push(pick(special));
  if (type === 'furfan') chosen.push(pick(furMins));
  if (type === 'ranger') chosen.push(pick(ranges));
  for (const w of shuffle(ok)) {
    if (chosen.length >= n + (type === 'collector' ? 1 : 0)) break;
    if (w.gene || w.grp === 'wild' || !fits(w)) continue;
    if (hard && !chosen.length && !(w.coat && w.d >= 2 && w.kind !== 'range')) continue;
    if (type !== 'ranger' && w.kind === 'range' && rand() < 0.5) continue;
    chosen.push(w);
  }
  if (!chosen.length) chosen.push(W.black);
  const d = chosen.reduce((s, w) => s + w.d, 0);
  const reward = Math.round((2 + d * 3) * (1 + 0.25 * (chosen.length - 1)) * REP_PAY[L - 1] * T.pay);
  const taken = new Set(S.requests.map((r) => r.who));
  return { id: 'r' + (++uid), who: pick(FAMILIES.filter((f) => !taken.has(f))), type, wishes: chosen.map((w) => w.id), reward: hard ? BIS_REWARD : reward,
    left: T.left + (S.perks.patient ? 2 : 0), gradeMult: T.gradeMult || 1 };
}
function refillRequests() { while (S.requests.length < (S.perks.scout ? 4 : 3)) S.requests.push(makeRequest(false)); }

function startRun() {
  S.kennel = S.draftSel.map((id) => S.draft.find((p) => p.id === id));
  S.draft = null;
  S.bis = makeRequest(true); S.bis.who = 'Best in Show';
  refillRequests();
  render();
  if (store.get('gg-tut', false)) toast('Pick two pups, then tap Breed.');
  track('draft_done', { daily: !!S.daily });
}

// ------------------------------------------------------------------ actions
function select(id) {
  const i = S.sel.indexOf(id);
  if (i >= 0) S.sel.splice(i, 1); else { S.sel.push(id); if (S.sel.length > 2) S.sel.shift(); }
  snd(i >= 0 ? 'tap' : 'pick');
  render();
}
function doBreed() {
  const [a, b] = S.sel.map(byId);
  if (!a || !b) return;
  if (related(a, b)) { toast(`${a.name} and ${b.name} are family. Pick pups from different families.`); return; }
  const n = 3 + rnd(3) + (S.perks.litter ? 1 : 0);
  const pups = [];
  for (let i = 0; i < n; i++) pups.push(breed(a, b));
  a.litters++; b.litters++;
  track('breed', { week: S.week, pups: n });
  // The surprise gene: a puppy with two hidden copies of a locked gene can reveal it, once per season.
  let found = null;
  const cand = S.discovered || S.daily ? null : pups.find((p) => hiddenShow(p.g));
  if (cand && rand() < (gz().deep ? 0.18 : 0.06)) found = { k: hiddenShow(cand.g), pup: cand };
  if (found) {
    const item = LAB.find((it) => it.genes.includes(found.k));
    item.genes.forEach((k) => unlocked.add(k));
    store.set('gg-genes', [...unlocked]);
    S.discovered = item.name;
    oddsCache.clear();
    for (const p of [...S.kennel, ...pups, a, b]) p.ph = phen(p.g);
  }
  S.litter = { parents: [a, b], pups, done: {}, found: found && { name: S.discovered, pup: found.pup } };
  for (const p of pups) {
    if (p.mutation) S.mutations++;
    const key = lookKey(p);
    const seen = new Set([...traitList(a), ...traitList(b)]);
    p.surprise = traitList(p).filter((t) => !seen.has(t) && !SIZES.includes(t) && t !== 'Sparkle');
    p.newLook = !codex.has(key);
    if (p.newLook) { codex.add(key); S.newLooks++; }
  }
  store.set('gg-codex', [...codex]);
  S.sel = [];
  render();
  // Sounds follow the cards popping in, then a sparkle for a new look and a fanfare for a new gene.
  snd('litter', pups.length, 0.22);
  const end = 0.3 + pups.length * 0.22;
  if (found) snd('fanfare', end); else if (pups.some((p) => p.newLook || p.mutation)) snd('sparkle', end);
}

// Little family portraits, built from the name so a family always looks the same.
const SKIN = ['#f6d2b8', '#e9b48f', '#c98d63', '#a36b45', '#7a4a2e', '#f1c9a5'];
const HAIR = ['#2b1d14', '#5a3720', '#8a5a2b', '#c9873a', '#e8c66a', '#1c1c24', '#a33b2a'];
const SHIRT = ['#ff8fab', '#62bdff', '#5fd98a', '#ffd04a', '#b48cff', '#ff9a5c'];
const nameHash = (n) => [...n].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11);
function face(h, x, s, old, kid) {
  const skin = SKIN[h % SKIN.length], hair = old ? '#d9d6e6' : HAIR[(h >>> 3) % HAIR.length], shirt = SHIRT[(h >>> 6) % SHIRT.length];
  const style = (h >>> 9) % 4, y = kid ? 24 : 18, r = s;
  const hairSvg = style === 0 ? `<path d="M${x - r} ${y} a${r} ${r} 0 0 1 ${2 * r} 0 q-${r} -${r * 0.35} -${2 * r} 0z" fill="${hair}"/>`
    : style === 1 ? `<path d="M${x - r * 1.05} ${y + r * 0.5} a${r * 1.05} ${r * 1.1} 0 0 1 ${2.1 * r} 0 l0 ${r * 0.6} q-${r * 0.2} -${r * 0.9} -${r * 1.05} -${r * 1.1} q-${r * 0.85} ${r * 0.2} -${r * 1.05} ${r * 1.1}z" fill="${hair}"/>`
    : style === 2 ? `<circle cx="${x}" cy="${y - r * 1.05}" r="${r * 0.45}" fill="${hair}"/><path d="M${x - r} ${y} a${r} ${r} 0 0 1 ${2 * r} 0 q-${r} -${r * 0.3} -${2 * r} 0z" fill="${hair}"/>`
    : `<path d="M${x - r * 0.95} ${y - r * 0.2} q${r * 0.95} -${r * 1.3} ${r * 1.9} 0 q-${r * 0.95} -${r * 0.5} -${r * 1.9} 0z" fill="${hair}"/>`;
  return `<path d="M${x - r * 1.2} 48 q0 -${r * 1.5} ${r * 1.2} -${r * 1.5} q${r * 1.2} 0 ${r * 1.2} ${r * 1.5}z" fill="${shirt}"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${skin}"/>${hairSvg}
    <circle cx="${x - r * 0.35}" cy="${y + r * 0.1}" r="${r * 0.11}" fill="#2a1f2e"/><circle cx="${x + r * 0.35}" cy="${y + r * 0.1}" r="${r * 0.11}" fill="#2a1f2e"/>
    <path d="M${x - r * 0.3} ${y + r * 0.45} q${r * 0.3} ${r * 0.3} ${r * 0.6} 0" stroke="#2a1f2e" stroke-width="${r * 0.1}" fill="none" stroke-linecap="round"/>`;
}
function portrait(who) {
  if (who === 'Best in Show') return `<svg class="ppl" viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8h20v8a10 10 0 0 1-20 0z" fill="#ffd04a"/><path d="M14 10h-5a5 5 0 0 0 5 8M34 10h5a5 5 0 0 1-5 8" stroke="#ffd04a" stroke-width="3" fill="none"/><rect x="21" y="25" width="6" height="9" fill="#e0a92a"/><rect x="15" y="34" width="18" height="6" rx="2" fill="#ffd04a"/></svg>`;
  const h = nameHash(who), old = /Grandpa|Nana|Aunt/.test(who);
  let faces;
  if (/class/.test(who)) faces = [face(h, 11, 6, false, true), face(h >>> 2, 24, 6.5, false, true), face(h >>> 4, 37, 6, false, true)];
  else if (/twins/.test(who)) faces = [face(h, 16, 8, false, true), face(h, 32, 8, false, true)];
  else if (/^The /.test(who)) faces = [face(h, 18, 9.5), face(h >>> 5, 34, 7, false, true)];
  else faces = [face(h, 24, 11, old)];
  return `<svg class="ppl" viewBox="0 0 48 48" aria-hidden="true">${faces.join('')}</svg>`;
}
// A happy send-off when a puppy goes home.
let sendT;
function sendOff(p, who) {
  const el = $('#sendoff');
  if (!el) return;
  el.innerHTML = `<div class="so-card"><div class="so-row"><div class="art">${art(p)}</div><span class="so-heart">${heart}</span>${portrait(who)}</div><b>${esc(p.name)} is going home${who === 'Best in Show' ? ' a champion!' : ` with ${esc(who)}!`}</b></div>`;
  el.hidden = false; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(sendT); sendT = setTimeout(() => { el.hidden = true; }, 1900);
}
const byId = (id) => S.kennel.find((p) => p.id === id) || (S.litter && S.litter.pups.find((p) => p.id === id));

function addHof(p) {
  const hof = store.list('gg-hof').filter((h) => h && typeof h.name === 'string' && h.g && typeof h.g === 'object').filter((h) => h.name !== p.name);
  hof.unshift({ name: p.name, g: p.g, season: store.num('gg-seasons', 0) + 1 });
  store.set('gg-hof', hof.slice(0, 12));
}
function place(pupId, reqId) {
  const p = byId(pupId), r = reqId === 'bis' ? S.bis : S.requests.find((x) => x.id === reqId);
  if (!p || !r || !wishOk(r, p)) return;
  const bonus = fee(r, p) - r.reward;
  const before = repLevel();
  earn(r.reward + bonus);
  S.placed++;
  S.rep += reqId === 'bis' ? 3 : 1;
  if (repLevel() > before) { const msg = `Kennel reputation up! Pickier families now pay x${REP_PAY[repLevel() - 1]}.`; setTimeout(() => { if (S && !S.over && !atHome) { toast(msg); snd('sparkle'); } }, 1400); }
  if (reqId === 'bis') { S.bisDone = true; S.best = p; addHof(p); sendOff(p, 'Best in Show'); snd('fanfare'); burst(`${p.name} wins Best in Show! +${r.reward + bonus} coins`); }
  else { S.requests = S.requests.filter((x) => x !== r); sendOff(p, r.who); snd('coin'); snd('woof', 0.15); burst(`${p.name} joins ${r.who}! Adoption fee +${r.reward + bonus}`); }
  track('pup_placed', { week: S.week, bis: reqId === 'bis', quirk: !!p.quirk, _value: r.reward + bonus });
  removePup(p, 'placed');
  sheetClose();
}
function keep(pupId) {
  const p = byId(pupId);
  if (S.kennel.length >= kennelCap()) { toast('The kennel is full. Rehome a pup first.'); return; }
  S.kennel.push(p); S.litter.done[p.id] = 'kept'; snd('pick');
  render();
}
function rehome(pupId) {
  const p = byId(pupId);
  earn(1); snd('coin');
  removePup(p, 'home');
  sheetClose();
  toast(`${p.name} went to a happy home. +1 coin`);
}
function removePup(p, why) {
  if (S.litter && S.litter.pups.includes(p) && !S.litter.done[p.id]) S.litter.done[p.id] = why;
  S.kennel = S.kennel.filter((x) => x !== p);
  S.sel = S.sel.filter((x) => x !== p.id);
  render();
}
// What a family pays for this pup: its price, plus extra fur points, the wild bonus and the Matchmaker perk.
const fee = (r, p) => r.reward + Math.round(gradeBonus(r, p) * (r.gradeMult || 1) * (S.perks.groomer ? 2 : 1) * REP_PAY[repLevel() - 1]) + (S.perks.match ? 3 : 0) + (p.quirk ? 3 : 0);
// The five fur gene pairs count as one gene for the Genalyzer.
const scanGroups = () => ACTIVE().filter((g) => !g.grade || g.k === 'F1').map((g) => (g.grade ? FUR : [g.k]));
function test(pupId) {
  const p = byId(pupId);
  const unknown = scanGroups().filter((ks) => ks.some((k) => !proven(p, k))).map((ks) => ks[0]);
  if (S.kits <= 0 || (!unknown.length && (!gz().deep || p.deep))) return;
  S.kits--;
  // Genes the families are asking about get read first.
  const asked = new Set([...S.requests, ...(S.bisDone ? [] : [S.bis])].flatMap((r) => r.wishes.flatMap(geneUse)).map((k) => (G[k].grade ? 'F1' : k)));
  const order = [...unknown.filter((k) => asked.has(k)), ...shuffle(unknown.filter((k) => !asked.has(k)))];
  const read = order.slice(0, gz().genes);
  read.forEach((k) => (k === 'F1' ? FUR : [k]).forEach((x) => p.tested.add(x)));
  if (gz().deep) p.deep = true;
  snd('scan');
  toast(read.length ? `Genalyzer read ${read.map((k) => G[k].name).join(', ')}.` : 'Genalyzer deep scan done.');
  render(); if (sheetFor) openSheet(p.id);
}
function endWeek() {
  const L = S.litter;
  for (const a of L.parents) {
    if (a.litters >= maxLitters() && S.kennel.includes(a)) { S.kennel = S.kennel.filter((x) => x !== a); toast(`${a.name} retired to the sunny farm.`); }
  }
  S.litter = null;
  const bill = nextBill();
  if (bill && bill.week === S.week) {
    if (S.coins < bill.amount) { finishSeason(`You couldn't pay the ${bill.amount}-coin kennel bill after week ${S.week}, so the season ended early.`); return; }
    S.coins -= bill.amount;
    toast(`Paid the kennel bill: ${bill.amount} coins.`); snd('bill');
  }
  if (S.week >= WEEKS) { finishSeason(null); return; }
  S.week++; snd('page');
  S.kits = Math.min(S.kits + kitsPerWeek(), 6);
  S.requests.forEach((r) => r.left--);
  const gone = S.requests.filter((r) => r.left <= 0);
  S.requests = S.requests.filter((r) => r.left > 0);
  refillRequests();
  if (gone.length) toast(`${gone.length > 1 ? `${gone.slice(0, -1).map((r) => r.who).join(', ')} and ${gone[gone.length - 1].who}` : gone[0].who} found a pup elsewhere.`);
  if ([4, 7, 10].includes(S.week)) S.perkOffer = shuffle(PERKS.filter((p) => p.repeat || !S.perks[p.id])).slice(0, 3);
  render();
}
function finishSeason(why) {
  S.over = true; S.why = why;
  track('season_end', { week: S.week, early: !!why, daily: !!S.daily, placed: S.placed, bis: !!S.bisDone, _value: S.earned });
  snd(why ? 'sad' : 'fanfare');
  store.set('gg-tut', true);
  if (S.daily) { store.set('gg-daily', { date: S.daily.date, earned: S.earned }); restoreGenes(); }
  store.set('gg-seasons', store.num('gg-seasons', 0) + 1);
  S.banked = S.coins;
  store.set('gg-bank', store.num('gg-bank', 0) + S.coins);
  const best = store.num('gg-best', 0);
  S.prevBest = best;
  if (S.earned > best) store.set('gg-best', S.earned);
  render();
  maybeAskForRating(!why && (S.bisDone || STAR_AT.filter((x) => S.earned >= x).length >= 2));
}
// Apple's rating sheet after a happy season, once the end screen has had its moment (rules in native.js).
function maybeAskForRating(happy) {
  if (!Native || !Native.native || !Native.ratingDue) return;
  const now = Date.now(), asks = store.get('gg-rate', null);
  if (!Native.ratingDue(asks, store.num('gg-seasons', 0), happy, now)) return;
  const run = S;
  store.set('gg-rate', { count: ((asks && Number(asks.count)) || 0) + 1, last: now });
  track('rating_ask', {});
  setTimeout(() => { if (S === run && S.over && !atHome) Native.requestReview(); }, 1800);
}
function buyGz() {
  const next = GZ[gzLevel + 1], bank = store.num('gg-bank', 0);
  if (!next || bank < next.cost) return;
  store.set('gg-bank', bank - next.cost);
  gzLevel++; store.set('gg-gz', gzLevel);
  snd('fanfare'); burst(`Genalyzer upgraded to level ${gzLevel + 1}!`);
  render();
}
function buyLab(i) {
  const item = LAB[i], bank = store.num('gg-bank', 0);
  if (!item || bank < item.cost || item.genes.every(on)) return;
  store.set('gg-bank', bank - item.cost);
  item.genes.forEach((k) => unlocked.add(k));
  store.set('gg-genes', [...unlocked]);
  snd('fanfare'); burst(`${item.name} unlocked! It shows up from your next season.`);
  render();
}
function takePerk(id) {
  S.perks[id] = true;
  if (id === 'scout') refillRequests();
  if (id === 'friend') {
    if (S.kennel.length >= kennelCap()) S.perks.kennel = true;
    S.kennel.push(makePup(randomFounderGenes(), { founder: true, color: pick(FAMILY_COLORS) }));
    S.perks.friend = false;
  }
  if (id === 'dna') S.kits += 2;
  S.perkOffer = null;
  render();
}

// ------------------------------------------------------------------ views
const heart = '<svg class="hi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3 4.5 6.6 4.5c2.2 0 3.6 1.3 5.4 3.3 1.8-2 3.2-3.3 5.4-3.3 3.6 0 5.7 3.7 4.2 7.2C19.5 16.4 12 21 12 21z"/></svg>';
const coin = '<svg class="hi coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#ffd04a" stroke="#c99a12" stroke-width="2"/><g fill="#b57f0a"><ellipse cx="12" cy="14.5" rx="3.6" ry="3"/><circle cx="8" cy="10.3" r="1.6"/><circle cx="10.6" cy="8" r="1.6"/><circle cx="13.4" cy="8" r="1.6"/><circle cx="16" cy="10.3" r="1.6"/></g></svg>';
const helix = '<svg class="hi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M8.5 5h7M8.5 19h7M10 9.5h4M10 14.5h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
const chip = (id, met) => { const w = W[id]; const dot = w.coat ? (COATS[id] ? `<i style="background:${COATS[id].fur}"></i>` : `<i style="background:linear-gradient(135deg,${id.split('|').map((c) => COATS[c].fur).join(' 50%,')} 50%)"></i>`) : w.gene ? helix : w.grp === 'wild' ? '<b class="sq">~</b>' : ''; return `<span class="wish${met === true ? ' met' : met === false ? ' miss' : ''}">${dot}${w.text}</span>`; };

function reqCard(r, isBis) {
  const sel = S.sel.map(byId).filter(Boolean);
  let o = '';
  if (sel.length === 2 && !related(sel[0], sel[1])) {
    const od = odds(sel[0], sel[1], r.wishes);
    o = `<div class="odds"><b>${od.exact ? '' : '~'}${Math.round(od.p * 100)}%</b> chance per puppy${od.exact ? '' : ' (guess: scan both for exact)'}</div>`;
  }
  return `<article class="req${isBis ? ' bis' : ''}">
    <header>${portrait(r.who)}<h3>${esc(r.who)}</h3><span class="rw">${coin}${r.reward}</span></header>
    ${r.type && TYPES[r.type].label ? `<p class="type t-${r.type}"><b>${TYPES[r.type].label}</b> ${TYPES[r.type].note}</p>` : ''}
    <div class="wishes">${r.wishes.map((id) => chip(id)).join('')}</div>
    ${o}${r.wishes.some((id) => W[id].min) ? `<div class="odds">Pays ${coin}${Math.round(Genes.GRADE_BONUS * (r.gradeMult || 1) * (S.perks.groomer ? 2 : 1) * REP_PAY[repLevel() - 1])} more for every fur point above</div>` : ''}<footer>${isBis ? (S.bisDone ? 'Won!' : 'Enter any time before week 10 ends') : `Waits ${r.left} more week${r.left === 1 ? '' : 's'}`}</footer>
  </article>`;
}
function pupCard(p, opts) {
  const o = opts || {};
  const sel = S.sel.includes(p.id);
  const tags = [];
  if (p.champion) tags.push('<em class="tag champ">Hall of Fame</em>');
  if (p.fromYard) tags.push('<em class="tag yardt">From your yard</em>');
  if (p.tested.size) tags.push(`<em class="tag dna">${ACTIVE().every((g) => p.tested.has(g.k)) ? 'Fully scanned' : 'Scanned'}</em>`);
  if (p.surprise && p.surprise.length && o.litter) tags.push(`<em class="tag sur">Surprise: ${esc(p.surprise.join(', ').toLowerCase())}!</em>`);
  if (p.newLook) tags.push('<em class="tag new">New look</em>');
  if (p.mutation) tags.push(`<em class="tag mut">${esc(p.mutation)}</em>`);
  const matches = S.requests.filter((r) => wishOk(r, p)).length + (!S.bisDone && wishOk(S.bis, p) ? 1 : 0);
  return `<div class="pup${sel ? ' sel' : ''}${o.litter && !p.shown ? ' born' : ''}" style="--i:${o.i || 0}">
    <button class="pick" data-act="${o.litter ? 'info' : 'select'}" data-id="${p.id}" aria-pressed="${sel}">
      <div class="art">${art(p)}</div>
      <b>${esc(p.name)}</b>
      <small>${traitList(p).join(' · ')}</small>
      ${tags.length ? `<div class="tags">${tags.join('')}</div>` : ''}
      ${matches ? `<span class="fit">${heart}${matches} fit</span>` : ''}
      ${!o.litter ? `<span class="lit">${p.litters}/${maxLitters()} litters</span>` : ''}
    </button>
    <button class="info" data-act="info" data-id="${p.id}" aria-label="Genes of ${esc(p.name)}">${helix}</button>
  </div>`;
}

function render() { draw(); saveRun(); }
function draw() {
  const app = $('#app');
  if (atHome) { $('#hud').innerHTML = ''; app.innerHTML = homeView(); return; }
  $('#hud').innerHTML = S && !S.draft ? `<span><small class="wk">Week&nbsp;</small><b>${Math.min(S.week, WEEKS)}</b>/${WEEKS}</span><span class="h">${coin}<b>${S.coins}</b></span><span title="Genalyzer scans">${helix}<b>${S.kits}</b></span>` : '';
  if (S.draft) {
    app.innerHTML = `<section class="intro"><h1>Pick 3 founders</h1>
      ${dailyLine()}<p><button class="linkish cx-open" data-act="codex">Coat Codex: ${codex.size}/${CODEX_TOTAL} looks</button></p><p>You can only see their looks. Their hidden genes show up in their puppies, or in a Genalyzer scan. Some founders even carry genes nobody has discovered yet.</p></section>
      <div class="grid">${S.draft.map((p) => `<div class="pup${S.draftSel.includes(p.id) ? ' sel' : ''}"><button class="pick" data-act="draft" data-id="${p.id}" aria-pressed="${S.draftSel.includes(p.id)}"><div class="art">${art(p)}</div><b>${esc(p.name)}</b><small>${traitList(p).join(' · ')}</small>${p.champion ? '<span class="tags"><em class="tag champ">Hall of Fame</em></span>' : p.fromYard ? '<span class="tags"><em class="tag yardt">From your yard</em></span>' : ''}</button><button class="info" data-act="info" data-id="${p.id}" aria-label="Genes of ${esc(p.name)}">${helix}</button></div>`).join('')}</div>
      <div class="bar"><button class="go" data-act="start" ${S.draftSel.length === 3 ? '' : 'disabled'}>${S.draftSel.length === 3 ? 'Open the kennel' : `Pick ${3 - S.draftSel.length} more`}</button></div>`;
    return;
  }
  if (S.over) { app.innerHTML = endView(); return; }
  if (S.perkOffer) {
    app.innerHTML = `<section class="intro"><h1>Pick a perk</h1><p>Week ${S.week} is here. Choose one boost for the rest of this season.</p></section>
      <div class="perks">${S.perkOffer.map((p) => `<button class="perk" data-act="perk" data-id="${p.id}"><b>${p.name}</b><span>${p.text}</span></button>`).join('')}</div>`;
    return;
  }
  if (S.litter) { app.innerHTML = litterView(); S.litter.pups.forEach((p) => { p.shown = true; }); if (S.litter.found) S.litter.foundShown = true; return; }
  const sel = S.sel.map(byId).filter(Boolean);
  const rel = sel.length === 2 && related(sel[0], sel[1]);
  app.innerHTML = `${coachTip()}
    ${(() => { const b = nextBill(); return b ? `<p class="bill${S.coins >= b.amount ? ' ok' : ''}">${coin}<span>Kennel bill: <b>${b.amount}</b> coins after week ${b.week}. ${S.coins >= b.amount ? 'You can pay it.' : `You need ${b.amount - S.coins} more.`}</span></p>` : ''; })()}
    <h2>Families waiting <small>Kennel rep ${'★'.repeat(repLevel())}${'☆'.repeat(5 - repLevel())} · pay x${REP_PAY[repLevel() - 1]}</small></h2>
    <div class="reqs">${S.bisDone ? '' : reqCard(S.bis, true)}${S.requests.map((r) => reqCard(r)).join('')}</div>
    <h2>Your kennel <small>${S.kennel.length}/${kennelCap()}</small></h2>
    <div class="grid">${S.kennel.map((p) => pupCard(p)).join('')}</div>
    ${sel.length === 2 && !rel ? previewView(sel[0], sel[1]) : ''}
    <div class="bar">
      <div class="pair">${[0, 1].map((i) => sel[i] ? `<div class="mini">${art(sel[i])}</div>` : '<div class="mini empty"></div>').join(`<span class="plus">${heart}</span>`)}</div>
      <button class="go" data-act="breed" ${sel.length === 2 && !rel ? '' : 'disabled'}>${rel ? 'They are family' : sel.length === 2 ? `Breed ${esc(sel[0].name)} + ${esc(sel[1].name)}` : 'Pick two pups'}</button>
    </div>`;
}
function litterView() {
  const L = S.litter, left = L.pups.filter((p) => !L.done[p.id]);
  const full = S.kennel.length >= kennelCap();
  return `${coachTip()}<section class="intro"><h1>${L.pups.length} puppies!</h1><p>${esc(L.parents[0].name)} and ${esc(L.parents[1].name)} had a litter. Give each puppy a home, or keep it as a future parent.</p>
    ${L.found ? `<div class="found${L.foundShown ? ' still' : ''}"><b>New gene discovered: ${esc(L.found.name)}!</b><span>${esc(L.found.pup.name)} got two hidden copies from its parents, and now the gene shows. Every pup carrying two copies shows it too, and families can ask for it. It stays unlocked for future seasons.</span></div>` : ''}</section>
    <div class="litter">${L.pups.map((p, i) => {
      const d = L.done[p.id];
      const all = [...(S.bisDone ? [] : [Object.assign({ isBis: true }, S.bis)]), ...S.requests];
      const fits = all.filter((r) => wishOk(r, p)), proof = all.filter((r) => needsProof(r, p));
      return `<div class="born-wrap${d ? ' gone' : ''}">${pupCard(p, { litter: true, i })}
        <div class="acts">${d ? `<span class="done">${d === 'kept' ? 'In your kennel' : d === 'placed' ? 'With a family' : 'Happy home'}</span>` :
          fits.map((r) => `<button class="give" data-act="place" data-id="${p.id}" data-req="${r.isBis ? 'bis' : r.id}">To ${esc(r.who)} <span>${coin}${fee(r, p)}</span></button>`).join('') +
          proof.map((r) => `<button class="prove" data-act="test" data-id="${p.id}" ${S.kits ? '' : 'disabled'}>${helix} Scan to prove for ${esc(r.who)}</button>`).join('') +
          `<button data-act="keep" data-id="${p.id}" ${full ? 'disabled' : ''}>${full ? 'Kennel full' : 'Keep'}</button><button data-act="home" data-id="${p.id}">Happy home <span>${coin}1</span></button>`}
        </div></div>`;
    }).join('')}</div>
    <div class="bar"><button class="go" data-act="next" ${left.length ? 'disabled' : ''}>${left.length ? `${left.length} ${left.length === 1 ? 'puppy still needs' : 'puppies still need'} a plan` : S.week >= WEEKS ? 'Finish the season' : 'Next week'}</button></div>`;
}
const FEATURED = { E: 'Red', D: 'Dilute', S: 'Spots', N: 'Blue eyes' };
const niceDate = (d) => new Date(d + 'T12:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function dailyLine() {
  if (S.daily) return `<p class="daily-on">Daily season, ${niceDate(S.daily.date)}. Same founders and families for everyone today. Featured gene: ${FEATURED[S.daily.genes[S.daily.genes.length - 1]]}.</p>`;
  const d = store.get('gg-daily', null);
  if (d && d.date === today()) return `<p class="daily-done">Today's daily season: ${coin}${d.earned}. A new one comes tomorrow.</p>`;
  return `<p><button class="daily-btn" data-act="daily">Play today's daily season</button></p>`;
}
function shareText() {
  const stars = STAR_AT.filter((x) => S.earned >= x).length;
  return `Good Genes daily ${niceDate(S.daily.date)}: ${S.earned} coins ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}, ${S.placed} puppies matched${S.best ? `, ${S.best.name} won Best in Show` : ''}`;
}
function share() {
  const t = shareText();
  const n = Native && Native.share(t);
  if (n) return;
  if (navigator.share) navigator.share({ text: t }).catch(() => {});
  else if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => toast('Copied! Paste it to a friend.'), () => toast(t));
  else toast(t);
}
function endView() {
  const stars = STAR_AT.filter((x) => S.earned >= x).length;
  return `<section class="end"><h1>${S.why ? 'Season ended early' : 'Season over'}</h1>
    ${S.why ? `<p class="why">${S.why} You keep every coin you earned.</p>` : ''}
    <div class="stars">${[0, 1, 2].map((i) => `<span class="${i < stars ? 'on' : ''}">★</span>`).join('')}</div>
    <p class="big">${coin}<b>${S.earned}</b> coins earned</p>
    ${S.best ? `<div class="champ"><div class="art">${art(S.best)}</div><p><b>${esc(S.best.name)}</b> won Best in Show</p></div>` : '<p>No pup won Best in Show this time.</p>'}
    <dl><div><dt>Puppies matched</dt><dd>${S.placed}</dd></div><div><dt>New looks found</dt><dd>${S.newLooks}</dd></div><div><dt>Mutations</dt><dd>${S.mutations}</dd></div><div><dt>Kennel rep</dt><dd>${'★'.repeat(repLevel())}</dd></div><div><dt>Coat Codex</dt><dd><button class="linkish" data-act="codex">${codex.size}/${CODEX_TOTAL}</button></dd></div><div><dt>Best season</dt><dd>${Math.max(S.prevBest, S.earned)}</dd></div></dl>
    ${(() => {
      const cands = [...(S.best && !S.kennel.includes(S.best) ? [S.best] : []), ...S.kennel];
      if (!cands.length) return '';
      if (S.yardKept) { const k = cands.find((p) => p.id === S.yardKept); return `<p class="kept">${k ? esc(k.name) : 'Your pup'} lives in your kennel yard now.</p>`; }
      return `<section class="keep"><h2>Keep one in your kennel yard</h2><p class="fine">Pick a favourite to live in your yard between seasons.</p>
        <div class="keep-row">${cands.map((p) => `<button class="keepc" data-act="yardkeep" data-id="${p.id}"><div class="art">${art(p)}</div><b>${esc(p.name)}</b><small>${traitList(p).slice(0, 2).join(' · ')}</small></button>`).join('')}</div></section>`;
    })()}
    <p class="fine">${coin}${S.banked} coins went to your bank. Spend them on genes and Genalyzer upgrades at home.</p>
    ${S.daily ? '<button class="share" data-act="share">Share my daily score</button>' : ''}<button class="go" data-act="gohome">Continue</button></section>`;
}

// Home: the bank, upgrades, the Codex and the Hall of Fame, between seasons.
let atHome = false;
function hofPup(h, i) {
  const g = {};
  for (const gene of GENES) g[gene.k] = h.g[gene.k] || [gene.rec, gene.rec];
  return { id: 'hof' + i, name: h.name, g, hash: [...h.name].reduce((x, c) => x * 31 + c.charCodeAt(0), 7) >>> 0, ph: phen(g), founder: true, color: '#ffd04a' };
}
// Kennel yard: up to 8 favourite dogs kept between seasons, drawn playing in a backyard on the home screen.
const YARD_MAX = 8;
const yardList = () => store.list('gg-yard').filter((h) => h && typeof h.name === 'string' && h.g && typeof h.g === 'object');
function yardPup(h, i) { const p = hofPup(h, i); p.id = 'yd' + i; p.founder = false; p.quirk = h.quirk || null; return p; }
function keepInYard(id) {
  const p = byId(id) || (S.best && S.best.id === id ? S.best : null);
  if (!p || S.yardKept) return;
  const yard = yardList().filter((h) => h.name !== p.name);
  yard.push({ name: p.name, g: p.g, quirk: p.quirk || null, season: store.num('gg-seasons', 0) });
  const gone = yard.length > YARD_MAX ? yard.shift() : null;
  store.set('gg-yard', yard);
  S.yardKept = p.id;
  snd('sparkle');
  toast(`${p.name} moved into your kennel yard!${gone ? ` ${gone.name} retired to the sunny farm to make room.` : ''}`);
  render();
}
function yardView() {
  const yard = yardList();
  const spots = [[14, 62], [38, 70], [62, 64], [86, 71], [26, 40], [50, 44], [74, 39], [94, 46]];
  const dogs = yard.map((h, i) => {
    const [x, y] = spots[i], p = yardPup(h, i), back = y < 55;
    return `<button class="ydog${back ? ' back' : ''}" style="left:${x}%;top:${y}%;--d:${(i * 0.37) % 2.2}s" data-act="yardinfo" data-id="${i}" aria-label="${esc(h.name)}"><div class="art">${art(p)}</div><span>${esc(h.name)}</span></button>`;
  }).join('');
  return `<section class="yard-wrap"><h2>Kennel yard <small>${yard.length}/${YARD_MAX} dogs</small></h2>
    <div class="yard" role="group" aria-label="Kennel yard">
      <svg class="yard-bg" viewBox="0 0 400 240" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="ysky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb7a8"/><stop offset=".55" stop-color="#ffd9a0"/><stop offset="1" stop-color="#fff0c8"/></linearGradient>
        <linearGradient id="ygrass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fd46b"/><stop offset="1" stop-color="#5fae4a"/></linearGradient></defs>
        <rect width="400" height="240" fill="url(#ysky)"/>
        <circle cx="330" cy="46" r="22" fill="#fff6d6" opacity=".9"/>
        <ellipse cx="80" cy="40" rx="34" ry="10" fill="#fff" opacity=".7"/><ellipse cx="102" cy="34" rx="20" ry="9" fill="#fff" opacity=".7"/>
        <path d="M0 96 Q100 80 200 92 T400 88 V240 H0Z" fill="#a7dc86"/>
        <g fill="#f3e2c4" stroke="#c9a77a" stroke-width="2">${Array.from({ length: 17 }, (_, i) => `<path d="M${i * 25 + 4} 108 v-30 l8 -8 l8 8 v30z"/>`).join('')}<rect x="0" y="84" width="400" height="6"/><rect x="0" y="100" width="400" height="6"/></g>
        <path d="M0 112 Q120 100 240 110 T400 106 V240 H0Z" fill="url(#ygrass)"/>
        <g transform="translate(300 96)"><path d="M0 50 V20 L35 -6 L70 20 V50Z" fill="#e8734a" stroke="#a94a2c" stroke-width="3" stroke-linejoin="round"/><path d="M-6 22 L35 -12 L76 22" fill="none" stroke="#7a3a24" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M22 50 V32 a13 13 0 0 1 26 0 V50Z" fill="#4a2a20"/><circle cx="35" cy="10" r="5" fill="#ffd04a"/></g>
        <g fill="#ff8fab">${[[40, 200], [120, 226], [210, 214], [360, 222], [300, 190]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4"/><circle cx="${x + 7}" cy="${y + 2}" r="3" fill="#ffd04a"/>`).join('')}</g>
        <ellipse cx="170" cy="200" rx="22" ry="5" fill="#4f9a3d" opacity=".6"/><circle cx="170" cy="194" r="8" fill="#ff5f7e"/><path d="M163 194 h14" stroke="#fff" stroke-width="2"/>
      </svg>
      ${dogs || '<p class="yard-empty">Your yard is empty. At the end of each season you can keep one favourite pup here for good.</p>'}
    </div></section>`;
}
function homeView() {
  const bank = store.num('gg-bank', 0), best = store.num('gg-best', 0), seasons = store.num('gg-seasons', 0);
  const nextLab = LAB.findIndex((it) => !it.genes.every(on));
  const hof = store.list('gg-hof').filter((h) => h && typeof h.name === 'string' && h.g && typeof h.g === 'object');
  return `<section class="home"><h1>Your kennel</h1>
    <dl><div><dt>Bank</dt><dd>${coin}${bank}</dd></div><div><dt>Best season</dt><dd>${best}</dd></div><div><dt>Seasons</dt><dd>${seasons}</dd></div><div><dt>Coat Codex</dt><dd><button class="linkish" data-act="codex">${codex.size}/${CODEX_TOTAL}</button></dd></div></dl>
    ${yardView()}
    <div class="home-go"><button class="go" data-act="again">Start a season</button>${(() => { const d = store.get('gg-daily', null); return d && d.date === today() ? `<p class="daily-done">Today's daily: ${coin}${d.earned}. A new one comes tomorrow.</p>` : '<button class="daily-btn" data-act="daily">Play today\'s daily season</button>'; })()}</div>
    <section class="lab"><h2>Gene Lab <small>${coin}${bank} banked</small></h2>
      <p class="fine">Coins left after bills go to the bank. Unlock genes for more looks, pickier families and bigger fees.</p>
      ${LAB.map((it, i) => { const got = it.genes.every(on); return `<div class="labrow${got ? ' got' : ''}"><div><b>${it.name}</b><span>${it.text}</span></div>${got ? '<em>Unlocked</em>' : `<button data-act="lab" data-id="${i}" ${i === nextLab && bank >= it.cost ? '' : 'disabled'}>${coin}${it.cost}</button>`}</div>`; }).join('')}
    </section>
    <section class="lab"><h2>Genalyzer <small>Level ${gzLevel + 1} of ${GZ.length}</small></h2>
      <p class="fine">Now: ${GZ[gzLevel].genes >= 99 ? 'reads every gene' : `reads ${GZ[gzLevel].genes} genes per scan`}, ${GZ[gzLevel].scans} scans a week${GZ[gzLevel].deep ? ', deep scan' : ''}.</p>
      ${GZ.slice(1).map((it, i) => { const lv = i + 1, got = gzLevel >= lv; return `<div class="labrow${got ? ' got' : ''}"><div><b>Level ${lv + 1}</b><span>${it.text}</span></div>${got ? '<em>Installed</em>' : `<button data-act="gz" ${lv === gzLevel + 1 && bank >= it.cost ? '' : 'disabled'}>${coin}${it.cost}</button>`}</div>`; }).join('')}
    </section>
    <section class="lab"><h2>Hall of Fame <small>${hof.length} champion${hof.length === 1 ? '' : 's'}</small></h2>
      ${hof.length ? `<div class="hof">${hof.map((h, i) => `<div class="hofc"><div class="art">${art(hofPup(h, i))}</div><b>${esc(h.name)}</b></div>`).join('')}</div><p class="fine">Champions can show up as a sixth founder in later seasons.</p>` : '<p class="fine">Win Best in Show to put a pup here for good.</p>'}
    </section></section>`;
}

// Gene sheet
let sheetFor = null;

// Coat Codex: every coat color at every fur length, found or still a silhouette, with how many variants of it you've seen.
const BAND_NAMES = ['Sleek', 'Short', 'Fluffy', 'Huge mane'], BAND_FUR = [1, 4, 7, 10];
function openCodex() {
  sheetFor = null;
  const coats = Object.keys(COATS);
  const per = CODEX_TOTAL / (coats.length * 4);
  const rows = coats.map((c, ci) => `<div class="cx-row"><b class="cx-name">${COATS[c].label}</b>${[0, 1, 2, 3].map((band) => {
    const n = [...codex].filter((k) => { const a = k.split('|'); return a[0] === c && a[2] === String(band); }).length;
    const ph = { coat: c, spotted: false, fur: BAND_FUR[band], furBand: band, floppy: band % 2 === 1, blue: false, size: 2, sparkle: false, wild: false };
    const pup = { id: `cx${ci}${band}`, name: '', hash: 1 + ci * 4 + band, ph };
    return `<div class="cx${n ? '' : ' unseen'}"><div class="art">${art(pup)}</div><small>${BAND_NAMES[band]}</small><em>${n ? `${n}/${per}` : '?'}</em></div>`;
  }).join('')}</div>`).join('');
  $('#sheet').dataset.pup = 'codex';
  $('#sheet').innerHTML = `<div class="sheet-card codex" role="dialog" aria-modal="true" aria-label="Coat Codex">
    <button class="x" data-act="close" aria-label="Close">×</button>
    <h2>Coat Codex <small>${codex.size}/${CODEX_TOTAL} looks</small></h2>
    <p class="fine">Every new look a litter brings is saved here for good. The number counts the variants found: spots, ears, eyes and size. Unlock genes in the Gene Lab to reach more.</p>
    <div class="cx-grid">${rows}</div></div>`;
  $('#sheet').hidden = false;
}
function openSheet(id) {
  const p = byId(id) || (S.draft || []).find((x) => x.id === id);
  if (!p) return;
  sheetFor = id;
  const kn = knowledge(p);
  const rows = ACTIVE().map((gene) => {
    if (gene.grade) {
      if (gene.k !== 'F1') return '';
      const cells = FUR.map((fk) => `<span class="pairs">${kn[fk].map((a) => a ? `<span class="al sm ${a === 'F' ? 'd' : 'r'}">${a}</span>` : '<span class="al sm q">?</span>').join('')}</span>`).join('');
      const known = FUR.every((fk) => kn[fk][0] && kn[fk][1]);
      return `<tr><th>Fur</th><td class="als fur">${cells}</td><td><b>${p.ph.fur} of 10</b> long copies. ${known ? 'Every copy known.' : 'Scan to see which copies it can pass on.'}</td></tr>`;
    }
    const k = kn[gene.k];
    const cells = k.map((a) => a ? `<span class="al ${a === gene.dom ? 'd' : 'r'}">${a}</span>` : '<span class="al q">?</span>').join('');
    let note;
    const real = p.g[gene.k];
    if (gene.k === 'W') note = p.ph.wild ? 'Wild! Every puppy that gets this copy rolls a random quirk.' : 'Tame: no wild copy.';
    else if (gene.rare) note = p.ph.sparkle ? 'Sparkle! One copy is enough to show.' : 'No sparkle.';
    else if (k[0] && k[1]) note = k[0] === k[1] ? `Two ${k[0] === gene.dom ? gene.domW : gene.recW} copies` : `Shows ${gene.domW}, secretly carries ${gene.recW}`;
    else if (k[0] || k[1]) { const a = k[0] || k[1]; note = a === gene.dom ? `Shows ${gene.domW}. Might carry ${gene.recW}` : `Carries ${gene.recW}. Other copy unknown`; }
    else note = gene.k === 'B' && (p.ph.coat === 'red' || p.ph.coat === 'cream') ? 'Hidden under the red gene' : 'Unknown';
    void real;
    return `<tr><th>${gene.name}</th><td class="als">${cells}</td><td>${note}</td></tr>`;
  }).join('');
  const all = S.draft ? [] : [...(S.bisDone ? [] : [Object.assign({ isBis: true }, S.bis)]), ...S.requests];
  const fits = all.filter((r) => wishOk(r, p)), proof = all.filter((r) => needsProof(r, p));
  const inKennel = S.kennel.includes(p);
  const same = !$('#sheet').hidden && $('#sheet').dataset.pup === String(p.id);
  $('#sheet').dataset.pup = p.id;
  $('#sheet').innerHTML = `<div class="sheet-card${same ? ' still' : ''}" role="dialog" aria-modal="true" aria-label="${esc(p.name)}'s genes">
    <button class="x" data-act="close" aria-label="Close">×</button>
    <div class="sheet-top"><div class="art">${art(p)}</div><div><h2>${esc(p.name)}</h2><p>${traitList(p).join(' · ')}</p>
    <p class="fine">${p.founder ? 'Founder. Its hidden genes are a mystery until you scan it or see its puppies.' : `Puppy of ${esc(p.parents[0].name)} and ${esc(p.parents[1].name)}.`}</p></div></div>
    ${proof.length ? `<p class="hint">${helix} Its genes might fit ${proof.map((r) => esc(r.who)).join(' and ')}. A Genalyzer scan proves it.</p>` : ''}
    <table class="genes">${rows}</table>
    ${p.deep ? (() => { const n = GENES.filter((g) => !on(g.k) && !g.rare && g.k !== 'Z2' && p.g[g.k].includes(g.rec)).length; return `<p class="hint">${helix} Deep scan: ${n ? `carries ${n} undiscovered gene${n > 1 ? 's' : ''}! Pair it with another carrier to reveal one.` : 'no undiscovered genes.'}</p>`; })() : ''}
    <p class="fine">Big letter = the copy that shows when there is one. Small letter = only shows with two copies. Two copies, one from each parent.</p>
    <div class="acts">
      ${!S.draft && (ACTIVE().some((g) => !proven(p, g.k)) || (gz().deep && !p.deep)) ? `<button data-act="test" data-id="${p.id}" ${S.kits ? '' : 'disabled'}>${helix} Genalyzer scan: ${gz().genes >= 99 ? 'all genes' : `${gz().genes} genes`} (${S.kits} left)</button>` : ''}
      ${inKennel ? fits.map((r) => `<button class="give" data-act="place" data-id="${p.id}" data-req="${r.isBis ? 'bis' : r.id}">Give to ${esc(r.who)} <span>${coin}${fee(r, p)}</span></button>`).join('') : ''}
      ${inKennel ? `<button data-act="home" data-id="${p.id}">Happy home <span>${coin}1</span></button>` : ''}
    </div></div>`;
  $('#sheet').hidden = false;
}
function sheetClose() { sheetFor = null; $('#sheet').hidden = true; }

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }
function burst(msg) {
  toast(msg);
  const b = $('#burst');
  b.innerHTML = Array.from({ length: 14 }, (_, i) => `<span style="--a:${i * 25.7}deg;--d:${60 + rnd(60)}px">${heart}</span>`).join('');
  b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire');
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) { if (e.target.id === 'sheet') sheetClose(); return; }
  const id = el.dataset.id;
  switch (el.dataset.act) {
    case 'draft': { const i = S.draftSel.indexOf(id); if (i >= 0) S.draftSel.splice(i, 1); else if (S.draftSel.length < 3) S.draftSel.push(id); render(); break; }
    case 'start': startRun(); break;
    case 'select': select(id); break;
    case 'info': openSheet(id); break;
    case 'close': sheetClose(); break;
    case 'breed': doBreed(); window.scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'place': place(id, el.dataset.req); break;
    case 'keep': keep(id); break;
    case 'home': rehome(id); break;
    case 'test': test(id); break;
    case 'next': endWeek(); window.scrollTo({ top: 0 }); break;
    case 'perk': takePerk(id); break;
    case 'again': newRun(); break;
    case 'gohome': atHome = true; render(); window.scrollTo({ top: 0 }); break;
    case 'tutoff': store.set('gg-tut', true); render(); break;
    case 'snd': if (Sfx) { Sfx.setOn(!Sfx.isOn()); Sfx.unlock(); el.classList.toggle('off', !Sfx.isOn()); el.setAttribute('aria-pressed', Sfx.isOn()); snd('pick'); if (Native) Native.backup(); } break;
    case 'codex': openCodex(); break;
    case 'yardkeep': keepInYard(id); break;
    case 'yardinfo': { const h = yardList()[+id]; if (h) { const p = yardPup(h, +id); snd('woof'); toast(`${h.name}: ${traitList(p).join(', ')}${p.quirk ? `, ${QUIRKS.find((q) => q.id === p.quirk).name}` : ''}`); el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); } break; }
    case 'daily': newRun(null, true); break;
    case 'share': share(); break;
    case 'how': $('#how').hidden = !$('#how').hidden; break;
    case 'lab': buyLab(+id); break;
    case 'gz': buyGz(); break;
    case 'devall': GENES.forEach((g) => unlocked.add(g.k)); store.set('gg-genes', [...unlocked]); gzLevel = GZ.length - 1; store.set('gg-gz', gzLevel); toast('All genes and the top Genalyzer unlocked. Start a new season to use them.'); break;
    case 'devreset': Genes.setUnlocked(START_GENES); store.set('gg-genes', START_GENES); store.set('gg-bank', 0); gzLevel = 0; store.set('gg-gz', 0); toast('Back to 3 genes and an empty bank.'); break;
  }
});
document.addEventListener('pointerdown', (e) => { if (e.target.closest('#sendoff')) $('#sendoff').hidden = true; });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') sheetClose(); });
gzLevel = Math.min(store.num('gg-gz', 0), GZ.length - 1);
$('#how').insertAdjacentHTML('beforeend', `<p class="fine">Version ${APP_VERSION}</p>`);
if (Native && Native.native) document.querySelectorAll('#how .dev').forEach((e) => e.remove()); // no testing buttons in the app
track('app_open', { firstBoot: !store.num('gg-seasons', 0) && !store.get(SAVE_KEY, null) });
if (!loadRun()) { if (store.num('gg-seasons', 0) > 0) { atHome = true; render(); } else newRun(); }
if (Sfx && !Sfx.isOn()) { const b = $('[data-act=snd]'); if (b) { b.classList.add('off'); b.setAttribute('aria-pressed', 'false'); } }
}
