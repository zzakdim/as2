// Battle simulation. No DOM: the renderer reads the state, the UI calls the methods.
// Deterministic for a given seed and the same calls at the same ticks.
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
const PATH = typeof module !== 'undefined' ? require('./path.js') : root.PATH;
const {ATK, UNITS, WARBANDS, RANKS, CARD, ENEMIES, POWERS, LEVELS, SKILLS, HEROES, HERO_XP, HERO_GROW, DIFF, WEEKLY} = D;
const TAU = Math.PI * 2;
const TICK = 1 / 60;
const WAVE_GAP = 18;      // seconds between the end of one wave's spawning and the next wave
const RALLY_RANGE = 135;  // how far from its barracks a rally point may be
const FORM = [[0, -11], [-12, 9], [12, 9], [-24, -4]];
const FLY = 34;           // how high flyers ride above the road (world units)
const SIEGE = {range: 235, cd: 3.4, dmg: 58, r: 40, fl: 1.1};

function makeRng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const ease = t => t * t * (3 - 2 * t);
function track(tr, t) {
  if (!tr) return null; if (t <= tr[0][0]) return tr[0][1];
  for (let i = 1; i < tr.length; i++) { const [t1, v1] = tr[i], [t0, v0] = tr[i - 1]; if (t <= t1) return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0 || 1)); }
  return tr[tr.length - 1][1];
}

class Battle {
  constructor(levelIndex, opts = {}) {
    const L = LEVELS[levelIndex];
    this.L = L; this.levelIndex = levelIndex;
    this.seed = opts.seed || 1234 + levelIndex * 77;
    this.rnd = makeRng(this.seed);
    this.loadout = opts.loadout || ['levy', 'archery', 'privateer'];
    this.cardLv = opts.cardLv || {};
    this.paths = L.paths.map(PATH.makePath);
    this.plots = L.plots.map(([x, y], i) => ({i, x, y, tower: null}));
    // council: {track: rank 0..3} from the War Council; diff: casual/normal/veteran; iron: one life
    this.council = opts.council || {}; this.diff = DIFF[opts.diff] ? opts.diff : 'normal'; this.iron = !!opts.iron;
    this.hpMul = (this.iron ? DIFF.veteran.hp : DIFF[this.diff].hp) * (this.L.hp || 1);
    // Weekly Orders: a list of rule changes (WEEKLY.mods) on Normal, a little tougher.
    this.mods = (opts.mods || []).filter(k => WEEKLY.mods[k]); this.weekly = !!opts.weekly;
    const M = k => this.mods.map(m => WEEKLY.mods[m][k]).filter(v => v !== undefined);
    if (this.weekly) this.hpMul = (WEEKLY.hp[levelIndex] || 1) * (this.L.hp || 1);
    for (const v of M('hp')) this.hpMul *= v;
    this.spdMul = M('spd').reduce((a, v) => a * v, 1); this.armorAdd = M('armor').reduce((a, v) => a + v, 0);
    this.killGold = M('killGold').reduce((a, v) => a + v, 0);
    const C = this.council;
    this.t = 0; this.gold = L.gold + [0, 30, 60, 100][C.coffers || 0] + (opts.bonusGold || 0);
    this.gold = Math.round(this.gold * M('gold').reduce((a, v) => a * v, 1)) + M('bonus').reduce((a, v) => a + v, 0);
    this.lives = this.iron ? 1 : 20; this.maxLives = this.lives;
    this.seen = new Set(); this.boulders = []; this.javelins = [];
    this.wave = 0; this.waves = L.waves.length;     // wave = number of waves started
    // Last Stand: endless generated waves on this map; the score is how many waves you hold.
    this.endless = !!opts.endless && !this.iron; this.baseHp = this.hpMul;
    if (this.endless) this.waves = Infinity;
    this.nextWaveAt = null;                          // null: waiting for the player to start
    this.queue = []; this.spawnEndAt = 0;
    this.enemies = []; this.soldiers = []; this.towers = []; this.arrows = []; this.stones = []; this.parts = []; this.texts = []; this.rains = [];
    this.events = []; this.result = null; this.nextId = 1; this.kills = 0; this.leaked = 0;
    this.powers = {};
    const pMul = M('powerCd').reduce((a, v) => a * v, 1);
    if (!M('nopower').length) for (const k in POWERS) this.powers[k] = {cd: POWERS[k].first, max: POWERS[k].cd * pMul * (k === 'volley' && (C.volley || 0) >= 3 ? 0.75 : 1)};
    this.hero = null; this.hornT = 0;
    if (opts.hero && HEROES[opts.hero]) this.spawnHero(opts.hero, opts.heroXp || 0);
    const HS = this.hero && HEROES[this.hero.hero].skill;
    this.heroSk = HS ? {cd: HS.first, max: HS.cd * M('skillCd').reduce((a, v) => a * v, 1)} : null;
  }

  // ------------------------------------------------------------ queries
  nearestRoad(x, y) { let best = null; this.paths.forEach((p, pi) => { const n = p.nearest(x, y); if (!best || n.dist < best.dist) best = {pi, d: n.d, dist: n.dist}; }); return best; }
  cardMul(wb) { const lv = (this.cardLv[wb] || 1); return 1 + (lv - 1) * CARD.bonus; }
  buildCost(wb) { return WARBANDS[wb].cost; }
  upgradeCost(tw) { return tw.rank >= 3 ? null : Math.round(WARBANDS[tw.wb].cost * RANKS.upCost[tw.rank] / 5) * 5; }
  // Veteran skills: summed effects of the skills bought on a tower.
  skillFx(tw) {
    const fx = {dmg: 0, hp: 0, cdMul: 1, armor: 0, extra: 0, respMul: 1, pierce: 0, range: 0, arc: 0, gold: 0, cleave: 0, stun: 0, pila: 0, regen: 0, iai: 0, aoe: 0};
    if (!tw || !tw.skills) return fx;
    for (const sk of SKILLS[tw.wb] || []) if (tw.skills[sk.id]) for (const k in sk.fx) { if (k === 'cdMul' || k === 'respMul') fx[k] *= sk.fx[k]; else fx[k] += sk.fx[k]; }
    return fx;
  }
  skillCost(tw, id) { const sk = (SKILLS[tw.wb] || []).find(x => x.id === id); return sk && tw.rank >= 3 && !tw.skills[id] ? sk.cost : null; }
  sellValue(tw) { return Math.round(tw.spent * RANKS.sell); }
  canCallWave() { return !this.result && this.wave < this.waves && (this.wave === 0 || this.t >= this.spawnEndAt); }
  waveBonus() { return this.wave === 0 || this.nextWaveAt === null ? 0 : Math.max(0, Math.round(this.nextWaveAt - this.t)); }
  unitStats(type, wb, rank, tw) {
    const U = UNITS[type], m = wb ? this.cardMul(wb) : 1, fx = this.skillFx(tw), C = this.council;
    const foot = !U.ranged && wb ? [1, 1.1, 1.2, 1.3][C.foot || 0] : 1;
    const bows = U.ranged && wb && (C.bows || 0) >= 2 ? 1.15 : 1;
    return {hp: Math.round(U.hp * RANKS.hp[rank - 1] * m * foot * (1 + fx.hp)), dmg: U.dmg * RANKS.dmg[rank - 1] * m * bows * (1 + fx.dmg)};
  }
  rangeOf(s) {
    const U = UNITS[s.type]; let r = U.ranged || 0;
    if (s.wb) { r *= 1 + this.skillFx(s.tower).range; if ((this.council.bows || 0) >= 1) r *= 1.1; }
    return r;
  }

  // ------------------------------------------------------------ player actions
  build(plotIndex, wb) {
    const plot = this.plots[plotIndex]; const W = WARBANDS[wb];
    if (!plot || plot.tower || !W || this.result || this.gold < W.cost) return false;
    this.gold -= W.cost;
    const r = this.nearestRoad(plot.x, plot.y);
    const rp = this.paths[r.pi].at(r.d);
    const tw = {id: this.nextId++, plot: plotIndex, wb, rank: 1, x: plot.x, y: plot.y, spent: W.cost, units: [], kind: W.kind,
      rally: [rp[0], rp[1]], rallyD: r.d, rallyP: r.pi, built: this.t, cd: 1.5, skills: {}, pilaCd: 0};
    plot.tower = tw; this.towers.push(tw);
    this.spawnUnits(tw);
    this.events.push({k: 'build', x: tw.x, y: tw.y});
    return true;
  }
  upgrade(towerId) {
    const tw = this.towers.find(t => t.id === towerId); if (!tw || this.result) return false;
    const c = this.upgradeCost(tw); if (c === null || this.gold < c) return false;
    this.gold -= c; tw.spent += c; tw.rank++; tw.upAt = this.t;
    this.respawnTower(tw);
    this.events.push({k: 'upgrade', x: tw.x, y: tw.y});
    return true;
  }
  buySkill(towerId, id) {
    const tw = this.towers.find(t => t.id === towerId); if (!tw || this.result) return false;
    const c = this.skillCost(tw, id); if (c === null || this.gold < c) return false;
    this.gold -= c; tw.spent += c; tw.skills[id] = 1;
    this.respawnTower(tw);
    this.events.push({k: 'upgrade', x: tw.x, y: tw.y});
    return true;
  }
  respawnTower(tw) {
    for (const s of tw.units) s.gone = true;
    this.soldiers = this.soldiers.filter(s => !s.gone);
    for (const e of this.enemies) e.blockers = e.blockers.filter(s => !s.gone);
    tw.units = []; this.spawnUnits(tw, true);
  }
  // Heroes: one per battle; the player moves them by tapping the field.
  spawnHero(key, xp) {
    const H = HEROES[key], U = UNITS[H.unit];
    const P = this.paths[0], d = P.len * 0.62, p = P.at(d);
    const s = this.mkSoldier(H.unit, null, [p[0], p[1]], 1);
    s.hero = key; s.lv = 1; s.xp = 0; s.auraT = H.aura ? H.aura.every : 0;
    this.hero = s; this.soldiers.push(s);
    // xp is the hero's saved total from earlier battles (already multiplied when it was earned)
    s.xp = Math.max(xp || 0, (this.council.heroes || 0) >= 3 ? HERO_XP[1] : 0);
    this.heroXp(0, true);
    return s;
  }
  heroXp(n, quiet) {
    const h = this.hero; if (!h) return;
    h.xp += n * [1, 1.3, 1.6, 1.6][this.council.heroes || 0];
    while (h.lv < HERO_XP.length && h.xp >= HERO_XP[h.lv]) {
      h.lv++; const U = UNITS[h.type], g = 1 + (h.lv - 1) * HERO_GROW;
      const frac = h.hp / h.max; h.max = Math.round(U.hp * g); h.hp = Math.min(h.max, h.max * frac + h.max * 0.3); h.dmg = U.dmg * g;
      if (quiet) { h.hp = h.max; continue; }
      this.events.push({k: 'herolv', lv: h.lv, x: h.x, y: h.y});
      this.texts.push({x: h.x, y: h.y - 46, s: 'Level ' + h.lv, t: 0});
    }
  }
  moveHero(x, y) {
    const h = this.hero; if (!h || this.result || h.state === 'dying' || h.state === 'dead') return false;
    x = Math.max(20, Math.min(1260, x)); y = Math.max(40, Math.min(580, y));
    h.home = [x, y]; if (h.target) this.release(h);
    this.events.push({k: 'rally', x, y});
    return true;
  }
  // Hero skill: one active ability per hero on its own cooldown. Stronger as the hero levels.
  heroSkillReady() { const h = this.hero; return !!(h && this.heroSk && this.heroSk.cd <= 0 && !this.result && h.state !== 'dying' && h.state !== 'dead'); }
  // The Chieftain: soldiers near her hit harder; her War Horn makes every soldier hit harder for a while.
  rallyMul(u) {
    let m = 1; const h = this.hero; if (!h) return m;
    if (this.hornT > 0) m += HEROES.chieftain.skill.dmg;
    const R = HEROES[h.hero].rally;
    if (R && u !== h && h.state !== 'dying' && h.state !== 'dead' && Math.hypot(u.x - h.x, u.y - h.y) < R.r) m += R.dmg;
    return m;
  }
  useHeroSkill() {
    if (!this.heroSkillReady()) return false;
    const h = this.hero, K = HEROES[h.hero].skill, g = 1 + (h.lv - 1) * HERO_GROW;
    if (K.id === 'slam') {
      for (const e of this.enemies) if (e.state !== 'dying' && !e.gone && !e.fly && !e.under && Math.hypot(e.x - h.x, (e.y - h.y) * 1.25) < K.r) {
        this.hit(e, K.dmg * g, h, 1); if (e.state !== 'dying') { e.stun = Math.max(e.stun, K.stun); e.atk = null; }
      }
      this.parts.push({k: 'ring', x: h.x, y: h.y, life: 0.55, t: 0, r: K.r / 30});
      for (let j = 0; j < 12; j++) { const a = this.rnd() * TAU; this.parts.push({k: 'dust', x: h.x + Math.cos(a) * 20, y: h.y + Math.sin(a) * 8, vx: Math.cos(a) * 70, vy: -this.rnd() * 25, life: 0.7, t: 0, r: 4 + this.rnd() * 3}); }
      this.startAtk(h, 'bigsweep');
    } else if (K.id === 'deadeye') h.buffT = K.dur;
    else if (K.id === 'horn') {
      this.hornT = K.dur;
      for (const o of this.soldiers) if (o.state !== 'dying' && o.state !== 'dead') { o.hp = Math.min(o.max, o.hp + o.max * K.heal); o.glow = K.dur; this.parts.push({k: 'heal', x: o.x, y: o.y - 20, life: 0.8, t: 0}); }
      this.parts.push({k: 'healring', x: h.x, y: h.y, life: 0.7, t: 0, r: 140, gold: 1});
    }
    else if (K.id === 'whirl') { h.whirl = K.dur; h.atk = null; }
    this.heroSk.cd = this.heroSk.max;
    this.texts.push({x: h.x, y: h.y - 46, s: K.name + '!', t: 0});
    this.events.push({k: 'heroskill', id: K.id, x: h.x, y: h.y});
    return true;
  }
  sell(towerId) {
    const tw = this.towers.find(t => t.id === towerId); if (!tw || this.result) return false;
    this.gold += this.sellValue(tw);
    for (const s of tw.units) s.gone = true;
    this.soldiers = this.soldiers.filter(s => !s.gone);
    for (const e of this.enemies) e.blockers = e.blockers.filter(s => !s.gone);
    this.towers = this.towers.filter(t => t !== tw); this.plots[tw.plot].tower = null;
    this.events.push({k: 'sell', x: tw.x, y: tw.y});
    return true;
  }
  canRally(tw, x, y) {
    if (!tw || tw.kind !== 'melee') return null;
    if (Math.hypot(x - tw.x, y - tw.y) > RALLY_RANGE) return null;
    const r = this.nearestRoad(x, y); if (r.dist > 34) return null;
    return r;
  }
  setRally(towerId, x, y) {
    const tw = this.towers.find(t => t.id === towerId); const r = this.canRally(tw, x, y); if (!r) return false;
    const p = this.paths[r.pi].at(r.d); tw.rally = [p[0], p[1]]; tw.rallyD = r.d; tw.rallyP = r.pi;
    tw.units.forEach((s, i) => { s.home = this.formation(tw, i); if (s.target) this.release(s); });
    this.events.push({k: 'rally', x: p[0], y: p[1]});
    return true;
  }
  callWave() {
    if (!this.canCallWave()) return false;
    const bonus = this.waveBonus();
    if (bonus > 0) { this.gold += bonus; this.texts.push({x: 1200, y: 80, s: '+' + bonus, t: 0}); }
    this.startWave();
    return true;
  }
  usePower(kind, x, y) {
    const P = this.powers[kind]; if (!P || P.cd > 0 || this.result) return false;
    const C = this.council;
    if (kind === 'volley') {
      const R = POWERS.volley.r * ((C.volley || 0) >= 1 ? 1.2 : 1);
      const arrows = []; for (let i = 0; i < 16; i++) { const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * R; arrows.push({x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, delay: this.rnd() * 0.35}); }
      this.rains.push({x, y, t: 0, arrows, done: false, r: R, dmg: POWERS.volley.dmg * ((C.volley || 0) >= 2 ? 1.4 : 1)});
    } else if (kind === 'levy') {
      const r = this.nearestRoad(x, y); if (r.dist > 40) return false;
      const p = this.paths[r.pi].at(r.d), tg = this.paths[r.pi].tan(r.d);
      const n = POWERS.levy.n + ((C.levy || 0) >= 1 ? 1 : 0), life = POWERS.levy.life + ((C.levy || 0) >= 2 ? 8 : 0), type = (C.levy || 0) >= 3 ? 'militia' : 'peasant';
      for (let i = 0; i < n; i++) {
        const [a, b] = FORM[i]; const home = [p[0] + tg[0] * a - tg[1] * b, p[1] + tg[1] * a + tg[0] * b];
        const s = this.mkSoldier(type, null, home, 2); s.x = home[0] + (this.rnd() - 0.5) * 6; s.y = home[1] - 30; s.temp = life; s.drop = 0.35;
        this.soldiers.push(s);
      }
    } else return false;
    P.cd = P.max; this.events.push({k: 'power', p: kind, x, y});
    return true;
  }

  // ------------------------------------------------------------ setup helpers
  formation(tw, i) {
    const p = this.paths[tw.rallyP]; const c = tw.rally, t = p.tan(tw.rallyD);
    const [a, b] = FORM[i % FORM.length]; return [c[0] + t[0] * a - t[1] * b, c[1] + t[1] * a + t[0] * b];
  }
  spawnUnits(tw, upgraded) {
    const W = WARBANDS[tw.wb], fx = this.skillFx(tw);
    if (W.kind === 'siege') return;
    if (W.kind === 'ranged') {
      const n = Math.min(4, RANKS.archers[tw.rank - 1] + fx.extra);
      for (let i = 0; i < n; i++) {
        const s = this.mkSoldier(W.unit, tw.wb, [tw.x - 22 + i * 22 - (n === 3 ? 0 : n === 4 ? 11 : -11), tw.y + 10 - (i % 2) * 6], tw.rank, tw);
        s.archer = true; s.tower = tw; s.x = s.home[0]; s.y = s.home[1];
        tw.units.push(s); this.soldiers.push(s);
      }
      return;
    }
    for (let i = 0; i < 3 + fx.extra; i++) {
      const type = (tw.rank >= 3 && W.elite && i === 0) ? W.elite : W.unit;
      const s = this.mkSoldier(type, tw.wb, this.formation(tw, i), tw.rank, tw);
      s.tower = tw; s.x = tw.x + (i - 1) * 8; s.y = tw.y + 6;
      if (upgraded) { s.x = s.home[0]; s.y = s.home[1]; s.flash = 0.2; }
      tw.units.push(s); this.soldiers.push(s);
    }
  }
  mkSoldier(type, wb, home, rank, tw) {
    const st = this.unitStats(type, wb, rank || 1, tw);
    return {id: this.nextId++, type, wb, side: 0, home, x: home[0], y: home[1], hp: st.hp, max: st.hp, dmg: st.dmg, state: 'idle', target: null,
      face: 1, ph: this.rnd() * TAU, atk: null, cd: this.rnd() * 0.5, hurt: 0, flash: 0, kb: 0, die: 0, resp: 0, n: 0, slot: 0};
  }
  mkEnemy(type, pi) {
    const E = ENEMIES[type]; const hpMul = this.hpMul;
    return {id: this.nextId++, type, spr: E.spr, side: 1, pi, d: 0, x: -99, y: -99, hp: E.hp * hpMul, max: E.hp * hpMul, state: 'walk', blockers: [],
      ph: this.rnd() * TAU, atk: null, cd: 0.5, hurt: 0, flash: 0, kb: 0, die: 0, face: -1, lane: (this.rnd() - 0.5) * (E.big ? 6 : E.fly ? 40 : 18), slow: 0,
      stun: 0, fly: E.fly ? 1 : 0, healT: E.heal ? E.heal.every * 0.5 : 0, sumT: E.summon ? E.summon.every * 0.6 : 0,
      under: 0, burT: E.burrow ? E.burrow.first : 0};
  }
  // The groups of wave n (1-based): the level's own, or generated for the Last Stand.
  waveGroups(n) { return this.endless ? this.genWave(n) : this.L.waves[n - 1] || []; }
  // Last Stand waves: drawn from the foes of this map, a little bigger each wave, a boss every tenth.
  // Seeded by the battle seed and the wave number only, so the UI can preview the next wave.
  genWave(n) {
    const R = makeRng((this.seed * 7919 + n * 104729) >>> 0);
    const types = [...new Set(this.L.waves.flat().map(g => g[0]))];
    const pool = types.filter(t => ENEMIES[t].big !== 2 && !(ENEMIES[t].big && n < 5));
    const bosses = types.filter(t => ENEMIES[t].big === 2);
    const base = Math.max(500, this.L.waves[0].reduce((a, g) => a + g[1] * ENEMIES[g[0]].hp, 0));
    const budget = base * Math.pow(1.16, n - 1), k = n < 3 ? 1 : n < 8 ? 2 : 3, np = this.paths.length, out = [];
    for (let g = 0; g < k; g++) {
      const type = pool[Math.floor(R() * pool.length)], E = ENEMIES[type];
      const count = Math.max(1, Math.min(E.big ? 4 : 36, Math.round(budget / k / E.hp)));
      const gap = Math.max(0.28, Math.min(E.big ? 7 : 2.6, (E.big ? 14 : 12) / count));
      out.push([type, count, +gap.toFixed(2), g * 2.5, Math.floor(R() * np)]);
    }
    if (n % 10 === 0) out.push([bosses.length && n % 20 === 0 ? bosses[Math.floor(R() * bosses.length)] : 'titan', 1, 0, 4, Math.floor(R() * np)]);
    return out;
  }
  startWave() {
    if (this.endless) this.hpMul = this.baseHp * (1 + 0.05 * Math.max(0, this.wave + 1 - 10));
    const groups = this.waveGroups(this.wave + 1); this.wave++;
    let end = this.t;
    for (const [type, n, gap, at, pi] of groups) for (let i = 0; i < n; i++) {
      const t = this.t + at + i * gap; this.queue.push({t, type, pi: Math.min(pi, this.paths.length - 1)}); end = Math.max(end, t);
    }
    this.queue.sort((a, b) => a.t - b.t);
    this.spawnEndAt = end;
    this.nextWaveAt = this.wave < this.waves ? end + WAVE_GAP : null;
    this.events.push({k: 'wave', n: this.wave});
  }

  // ------------------------------------------------------------ combat
  // Standard-bearers: foes near a living bearer (not the bearer itself) shrug off part of each blow.
  wardOn(e) {
    let best = 0;
    for (const o of this.enemies) {
      const W = ENEMIES[o.type].ward;
      if (W && o !== e && o.state !== 'dying' && !o.gone && !o.under && W.armor > best && Math.hypot(o.x - e.x, o.y - e.y) < W.r) best = W.armor;
    }
    return best;
  }
  // Foes that can't be touched right now (burrowed under the road).
  hidden(e) { return e.under > 0; }
  release(s) { if (s.target) { s.target.blockers = s.target.blockers.filter(b => b !== s); s.target = null; } }
  star(x, y, big) {
    this.parts.push({k: 'star', x, y, life: big ? 0.22 : 0.16, t: 0, r: big ? 11 : 7, rot: this.rnd() * TAU});
    for (let i = 0; i < (big ? 7 : 4); i++) this.parts.push({k: 'spark', x, y, vx: (this.rnd() - 0.5) * (big ? 160 : 100), vy: -this.rnd() * (big ? 110 : 70), life: 0.3, t: 0});
  }
  hit(u, dmg, src, heavy, pierce) {
    if (u.state === 'dying' || u.state === 'dead') return;
    const armor = u.side === 1 ? Math.min(0.85, (ENEMIES[u.type].armor || 0) + this.wardOn(u) + this.armorAdd) : Math.min(0.7, (UNITS[u.type].armor || 0) + (u.tower ? this.skillFx(u.tower).armor : 0) + (u.whirl > 0 ? HEROES[u.hero].skill.armor : 0));
    dmg *= 1 - armor * (1 - (pierce === true ? 1 : pierce || 0));
    u.hp -= dmg; u.hurt = 0.28; u.flash = 0.08;
    const dir = Math.sign(u.x - src.x) || 1; u.kb += dir * (heavy ? 9 : 5) * (u.side === 1 && ENEMIES[u.type].big ? 0.3 : 1);
    const sc = u.side === 1 ? ENEMIES[u.type].sc : UNITS[u.type].sc;
    this.star((u.x + src.x) / 2, u.y - 12 * sc / 0.3, heavy);
    if (heavy) this.events.push({k: 'heavy'}); else this.events.push({k: 'hit'});
    if (u.hp <= 0) { u.killer = src; this.kill(u); }
  }
  kill(u) {
    u.state = 'dying'; u.die = 0; u.atk = null; u.dd = Math.sign(u.x - (u.killer ? u.killer.x : u.x - 1)) || 1;
    for (let i = 0; i < 6; i++) this.parts.push({k: 'dust', x: u.x + (this.rnd() - 0.5) * 10, y: u.y - 2, vx: (this.rnd() - 0.5) * 30, vy: -this.rnd() * 14, life: 0.7, t: 0, r: 3 + this.rnd() * 3});
    if (u.side === 1) {
      let g = ENEMIES[u.type].gold;
      this.parts.push({k: 'coin', x: u.x, y: u.y - 18, life: 0.9, t: 0});
      const kr = u.killer;
      if (kr && kr.wb && WARBANDS[kr.wb] && WARBANDS[kr.wb].perk === 'plunder') g += 1;
      if (kr && kr.tower) g += this.skillFx(kr.tower).gold;
      const h = this.hero;
      if (h && h.state !== 'dying' && h.state !== 'dead' && (kr === h || Math.hypot(h.x - u.x, h.y - u.y) < 150)) this.heroXp(ENEMIES[u.type].gold);
      g += this.killGold; this.gold += g; this.kills++;
      this.texts.push({x: u.x, y: u.y - 34 * ENEMIES[u.type].sc / 0.3, s: '+' + g, t: 0});
      this.events.push({k: 'kill', big: ENEMIES[u.type].big || 0, x: u.x, y: u.y});
      for (const b of u.blockers) if (b.target === u) b.target = null;
      u.blockers = [];
    } else {
      this.release(u); u.whirl = 0; u.buffT = 0;
      this.events.push({k: 'fall'});
    }
  }
  startAtk(u, kind) { u.atk = {kind, t: 0, done: []}; u.n++; }
  runAtk(u, dt) {
    const A = ATK[u.atk.kind]; u.atk.t += dt / A.dur; const k = u.atk.t;
    A.hits.forEach((h, i) => {
      if (k < h || u.atk.done[i]) return; u.atk.done[i] = 1;
      const dmg = u.side === 1 ? ENEMIES[u.type].dmg : u.dmg * this.rallyMul(u);
      if (A.shot) {
        const U = UNITS[u.type], fx = this.skillFx(u.tower);
        const pierce = U.pierce || fx.pierce ? true : (this.council.bows || 0) >= 3 ? 0.5 : 0;
        const targets = [u.shot, ...(u.shot2 || [])];
        for (const tg of targets) {
          if (!tg || tg.state === 'dying' || tg.gone) continue;
          const fl = U.pierce ? 0.4 : 0.55, E = ENEMIES[tg.type]; const ad = tg.state === 'walk' && !tg.stun ? E.spd * fl : 0;
          const p = this.paths[tg.pi].at(tg.d + ad);
          this.arrows.push({sx: u.x + (u.face > 0 ? 8 : -8), sy: u.y - 18, tx: p[0] - this.paths[tg.pi].tan(tg.d + ad)[1] * tg.lane, ty: p[1] - 8 - (tg.fly ? FLY : 0), t: 0, fl, tg, dmg, from: u, pierce, bolt: U.pierce ? 1 : 0});
        }
        this.events.push({k: 'arrow'});
        return;
      }
      if (A.aoe) {
        const R = A.aoeR || 26; const foes = u.side === 1 ? this.soldiers : this.enemies;
        const cx = u.x + (u.side === 1 ? u.face * 10 * ENEMIES[u.type].sc / 0.37 : 0);
        for (const e of foes) if (e.state !== 'dying' && e.state !== 'dead' && !e.archer && !e.fly && !e.under && Math.hypot(e.x - cx, e.y - u.y) < R * (u.side === 1 ? ENEMIES[u.type].sc / 0.37 : 1)) this.hit(e, dmg * (u.side === 1 ? 1 : 0.6) * (u.whirl > 0 ? HEROES[u.hero].skill.dmgMul : 1), u, 1);
      } else if (u.target) {
        const bash = A.bash === h;
        const tgt = u.target;
        const fx = u.side === 0 ? this.skillFx(u.tower) : null;
        let d = bash ? dmg * 0.4 : dmg;
        const iai = u.side === 0 && UNITS[u.type].iai;
        if (iai && u.iaiOn !== tgt.id) { u.iaiOn = tgt.id; d *= iai + fx.iai; this.texts.push({x: tgt.x, y: tgt.y - 30, s: 'Iai!', t: 0}); }
        this.hit(tgt, d, u, bash ? 1 : A.heavy || 0);
        if (bash) tgt.cd += 0.5;
        if (fx && fx.stun && (bash || A.heavy) && tgt.state !== 'dying') tgt.stun = Math.max(tgt.stun, fx.stun);
        const arc = u.side === 0 && (UNITS[u.type].arc ? UNITS[u.type].arc + fx.arc : 0);
        if (arc) { // wide slash: also cuts the nearest foes beside the target
          const others = this.enemies.filter(e => e !== tgt && e.state !== 'dying' && !e.gone && !e.fly && !e.under && Math.hypot(e.x - u.x, e.y - u.y) < 30).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y)).slice(0, arc);
          for (const o of others) this.hit(o, dmg * (UNITS[u.type].arcMul || 0.75), u, 0);
        }
        const cleave = u.side === 0 && (UNITS[u.type].cleave ? UNITS[u.type].cleave - 1 + fx.cleave : 0);
        if (cleave) { // pike runs through to the enemies behind
          const others = this.enemies.filter(e => e !== tgt && e.state !== 'dying' && !e.fly && !e.under && Math.hypot(e.x - tgt.x, e.y - tgt.y) < 22 + cleave * 4).slice(0, cleave);
          for (const o of others) this.hit(o, dmg * 0.7, u, 0);
        }
      }
      if (A.heavy === 2) {
        this.parts.push({k: 'ring', x: u.x + (u.face > 0 ? 10 : -10), y: u.y, life: 0.45, t: 0, r: ENEMIES[u.type] ? ENEMIES[u.type].sc / 0.37 : 1});
        for (let j = 0; j < 8; j++) this.parts.push({k: 'dust', x: u.x + (u.face > 0 ? 12 : -12) + (this.rnd() - 0.5) * 20, y: u.y, vx: (this.rnd() - 0.5) * 60, vy: -this.rnd() * 20, life: 0.6, t: 0, r: 3 + this.rnd() * 3});
        if (u.side === 1 && ENEMIES[u.type].big) this.events.push({k: 'slam', big: ENEMIES[u.type].big});
      }
    });
    if (k >= 1) u.atk = null;
  }

  // ------------------------------------------------------------ main loop
  step(dt) {
    let left = dt;
    while (left > 1e-9) { const s = Math.min(left, TICK); this.tick(s); left -= s; }
  }
  tick(dt) {
    if (this.result) { this.t += dt; this.fx(dt); return; }
    this.t += dt;
    for (const k in this.powers) this.powers[k].cd = Math.max(0, this.powers[k].cd - dt);
    if (this.heroSk) this.heroSk.cd = Math.max(0, this.heroSk.cd - dt);
    if (this.hornT > 0) this.hornT -= dt;
    if (this.nextWaveAt !== null && this.wave > 0 && this.t >= this.nextWaveAt && this.wave < this.waves) this.startWave();
    while (this.queue.length && this.queue[0].t <= this.t) {
      const q = this.queue.shift(); this.enemies.push(this.mkEnemy(q.type, q.pi));
      if (!this.seen.has(q.type)) { this.seen.add(q.type); this.events.push({k: 'newfoe', type: q.type}); }
    }
    for (const u of this.enemies) { u.hurt = Math.max(0, u.hurt - dt); u.flash = Math.max(0, u.flash - dt); u.kb *= Math.exp(-dt * 9); }
    for (const u of this.soldiers) { u.hurt = Math.max(0, u.hurt - dt); u.flash = Math.max(0, u.flash - dt); u.kb *= Math.exp(-dt * 9); }
    this.tickEnemies(dt);
    this.tickSoldiers(dt);
    this.tickTowers(dt);
    this.tickShots(dt);
    this.fx(dt);
    // clean up
    this.enemies = this.enemies.filter(e => !(e.gone || (e.state === 'dying' && e.die > 2.2)));
    this.soldiers = this.soldiers.filter(s => !(s.gone));
    // end of battle
    if (this.lives <= 0) { this.lives = 0; this.result = 'lose'; this.events.push({k: 'lose'}); }
    else if (this.wave >= this.waves && !this.queue.length && !this.enemies.some(e => e.state !== 'dying')) {
      this.result = 'win'; this.stars = this.iron ? 3 : this.lives >= 18 ? 3 : this.lives >= 10 ? 2 : 1; this.events.push({k: 'win'});
    }
  }
  dust(x, y, n) { for (let i = 0; i < n; i++) this.parts.push({k: 'dust', x: x + (this.rnd() - 0.5) * 16, y: y + (this.rnd() - 0.5) * 4, vx: (this.rnd() - 0.5) * 50, vy: -this.rnd() * 24, life: 0.6, t: 0, r: 3 + this.rnd() * 3}); }
  slingAt(e, E, dt) {
    let tg = null, bd = E.sling;
    for (const s of this.soldiers) { if (s.state === 'dying' || s.state === 'dead' || s.gone) continue; const dd = Math.hypot(s.x - e.x, s.y - e.y); if (dd < bd) { bd = dd; tg = s; } }
    if (!tg) return false;
    e.state = 'fight'; e.face = tg.x > e.x ? 1 : -1;
    if (e.atk) { e.atk.t += dt / ATK[e.atk.kind].dur; if (e.atk.t >= 1) e.atk = null; return true; }
    e.cd -= dt;
    if (e.cd <= 0) {
      e.atk = {kind: 'jab', t: 0, done: [1]}; e.cd = E.cd * (0.85 + this.rnd() * 0.3);
      this.stones.push({sx: e.x + e.face * 6, sy: e.y - 16, tg, t: 0, fl: 0.5, dmg: E.dmg, src: e});
    }
    return true;
  }
  tickEnemies(dt) {
    for (const e of this.enemies) {
      if (e.state === 'dying') { e.die += dt; continue; }
      const E = ENEMIES[e.type]; const P = this.paths[e.pi];
      e.blockers = e.blockers.filter(s => s.state !== 'dying' && s.state !== 'dead' && !s.gone && s.target === e);
      const engaged = e.blockers.filter(s => s.state === 'fight');
      if (E.heal && (e.healT -= dt) <= 0) {
        e.healT = E.heal.every; let any = false;
        for (const o of this.enemies) if (o !== e && o.state !== 'dying' && !o.gone && o.hp < o.max && Math.hypot(o.x - e.x, o.y - e.y) < E.heal.r) { o.hp = Math.min(o.max, o.hp + E.heal.amt * this.hpMul); any = true; this.parts.push({k: 'heal', x: o.x, y: o.y - 20, life: 0.8, t: 0}); }
        if (any) { this.parts.push({k: 'healring', x: e.x, y: e.y, life: 0.6, t: 0, r: E.heal.r}); this.events.push({k: 'heal'}); }
      }
      if (E.summon && (e.sumT -= dt) <= 0) {
        e.sumT = E.summon.every;
        for (let i = 0; i < E.summon.n; i++) { const m = this.mkEnemy(E.summon.type, e.pi); m.d = Math.max(0, e.d - 20 - i * 14); this.enemies.push(m); }
        this.events.push({k: 'summon', x: e.x, y: e.y}); this.texts.push({x: e.x, y: e.y - 70, s: 'To me!', t: 0});
      }
      if (E.burrow && !(e.stun > 0) && e.under <= 0 && (e.burT -= dt) <= 0) {   // dive under the road
        e.burT = E.burrow.every; e.under = E.burrow.dur; e.atk = null;
        for (const b of e.blockers) b.target = null; e.blockers = [];
        this.dust(e.x, e.y, 7); this.events.push({k: 'burrow', x: e.x, y: e.y});
      }
      if (e.under > 0) {
        e.under -= dt; e.state = 'walk'; e.target = null; e.d += E.spd * this.spdMul * E.burrow.spd * dt;
        if (this.rnd() < dt * 10) this.dust(e.x, e.y, 1);
        if (e.under <= 0) { e.under = 0; this.dust(e.x, e.y, 8); this.events.push({k: 'surface', x: e.x, y: e.y}); }
        if (e.d >= P.len - 4) { e.gone = true; this.lives -= E.lives; this.leaked += E.lives; this.events.push({k: 'leak', n: E.lives}); continue; }
      }
      else if (e.stun > 0) { e.stun -= dt; e.atk = null; e.state = engaged.length ? 'fight' : 'stun'; }
      else if (e.fly) {
        e.state = 'walk'; e.d += E.spd * this.spdMul * dt; e.ph += dt * 9;
        if (e.d >= P.len - 4) { e.gone = true; this.lives -= E.lives; this.leaked += E.lives; this.events.push({k: 'leak', n: E.lives}); continue; }
      } else if (engaged.length) {
        e.state = 'fight'; const s = engaged[0]; e.target = s; e.face = s.x > e.x ? 1 : -1;
        if (e.atk) this.runAtk(e, dt);
        else { e.cd -= dt; if (e.cd <= 0 && e.hurt < 0.12) { this.startAtk(e, E.atk); e.cd = E.cd * (0.85 + this.rnd() * 0.3); } }
      } else if (E.sling && this.slingAt(e, E, dt)) {
        // throwing: stands still (handled in slingAt)
      } else {
        e.atk = null; e.state = 'walk'; e.target = null;
        e.d += E.spd * this.spdMul * dt; e.ph += dt * E.spd * 0.32;
        if (e.d >= P.len - 4) { e.gone = true; this.lives -= E.lives; this.leaked += E.lives; this.events.push({k: 'leak', n: E.lives}); for (const b of e.blockers) b.target = null; continue; }
      }
      const p = P.at(e.d), t = P.tan(e.d);
      e.x = p[0] - t[1] * e.lane + e.kb; e.y = p[1] + t[0] * e.lane;
      if (e.state === 'walk') e.face = t[0] > 0 ? 1 : -1;
    }
  }
  tickSoldiers(dt) {
    for (const s of this.soldiers) {
      const U = UNITS[s.type];
      if (s.state === 'dying') {
        s.die += dt;
        if (s.die > 2.2) {
          if (s.hero) { s.state = 'dead'; s.resp = U.resp; }
          else if (s.temp !== undefined || !s.tower) s.gone = true; else { s.state = 'dead'; s.resp = U.resp * this.skillFx(s.tower).respMul; }
        }
        continue;
      }
      if (s.state === 'dead') {
        s.resp -= dt;
        if (s.resp <= 0) { const o = s.hero ? s.home : [s.tower.x, s.tower.y + 6]; Object.assign(s, {state: 'move', hp: s.max, x: o[0], y: o[1], target: null, atk: null, kb: 0, die: 0, dd: 0}); }
        continue;
      }
      if (s.temp !== undefined) {
        s.temp -= dt;
        if (s.drop > 0) { s.drop -= dt; s.y += (s.home[1] - s.y) * Math.min(1, dt * 12); continue; }
        if (s.temp <= 0) { this.release(s); s.gone = true; this.parts.push({k: 'dust', x: s.x, y: s.y - 4, vx: 0, vy: -10, life: 0.6, t: 0, r: 6}); continue; }
      }
      s.x += s.kb * dt * 6;
      if (U.regen && s.hp < s.max) s.hp = Math.min(s.max, s.hp + U.regen * (1 + this.skillFx(s.tower).regen) * dt);
      if (s.hero && HEROES[s.hero].aura && (s.auraT -= dt) <= 0) {
        const A = HEROES[s.hero].aura; s.auraT = A.every;
        for (const o of this.soldiers) if (o.state !== 'dying' && o.state !== 'dead' && Math.hypot(o.x - s.x, o.y - s.y) < A.r) { o.hp = Math.min(o.max, o.hp + A.heal * (1 + (s.lv - 1) * 0.1)); this.parts.push({k: 'heal', x: o.x, y: o.y - 20, life: 0.8, t: 0}); }
        this.parts.push({k: 'healring', x: s.x, y: s.y, life: 0.6, t: 0, r: A.r, gold: 1}); this.events.push({k: 'heal'});
      }
      if (s.buffT > 0) s.buffT -= dt;
      if (s.glow > 0) s.glow -= dt;
      if (s.whirl > 0) {
        s.whirl -= dt; s.state = 'fight';
        if (!s.atk) this.startAtk(s, 'spin');
        this.runAtk(s, dt * 1.3);
        if (s.whirl <= 0) { s.atk = null; s.cd = 0.3; }
        continue;
      }
      if (s.archer || (s.hero && U.ranged)) { if (s.hero) this.tickHeroWalk(s, U, dt); this.tickArcher(s, dt); continue; }
      if (s.tower && s.tower.skills && s.tower.skills.pila) this.tickPila(s, dt);
      if (s.target && (s.target.state === 'dying' || s.target.gone || Math.hypot(s.target.x - s.home[0], s.target.y - s.home[1]) > 120)) this.release(s);
      const reachR = U.reach ? 95 : 80;
      if (!s.target) {
        let best = null, bv = 1e9;
        for (const e of this.enemies) {
          if (e.state === 'dying' || e.gone || e.fly || e.under) continue;
          const dh = Math.hypot(e.x - s.home[0], e.y - s.home[1]); if (dh > reachR) continue;
          const load = e.blockers.length, cap = ENEMIES[e.type].big ? 3 : 2; const v = dh + load * 160;
          if (load < cap && v < bv) { bv = v; best = e; }
        }
        if (best) { s.target = best; best.blockers.push(s); s.slot = best.blockers.length - 1; }
      }
      let gx = s.home[0], gy = s.home[1];
      if (s.target) {
        const e = s.target, P = this.paths[e.pi], t = P.tan(e.d);
        const sz = (ENEMIES[e.type].big === 2 ? 34 : ENEMIES[e.type].big ? 21 : 14) + (U.reach || 0);
        const side = [0, 1, -1][s.slot % 3];
        gx = e.x - t[0] * sz * (s.slot === 1 ? -1 : 1) - t[1] * side * 9; gy = e.y - t[1] * sz * (s.slot === 1 ? -1 : 1) + t[0] * side * 9;
      }
      const dx = gx - s.x, dy = gy - s.y, dist = Math.hypot(dx, dy);
      if (s.atk) { this.runAtk(s, dt); continue; }
      if (s.charge) { if (s.target) { this.tickCharge(s, U, dt); continue; } s.charge = null; }
      if (dist > 2.5) {
        const sp = (U.spd || 50) * (s.hero && !s.target ? 1.4 : 1) * dt; s.x += dx / dist * Math.min(sp, dist); s.y += dy / dist * Math.min(sp, dist);
        s.ph += dt * 15; s.face = dx > 0 ? 1 : -1; s.state = 'move';
      } else if (s.target) {
        s.state = 'fight'; s.face = s.target.x > s.x ? 1 : -1; s.cd -= dt;
        if (s.cd <= 0 && s.hurt < 0.12) {
          const near = this.enemies.filter(e => e.state !== 'dying' && Math.hypot(e.x - s.x, e.y - s.y) < 26).length;
          if (U.charge) s.charge = {phase: 'back'};
          else { this.startAtk(s, U.spin && s.n % 3 === 2 && (near >= 2 || s.hero) ? 'spin' : U.atk); s.cd = U.cd * this.skillFx(s.tower).cdMul * (0.85 + this.rnd() * 0.3); }
        }
      } else { s.state = 'idle'; s.face = s.home[0] < (s.tower ? s.tower.x : s.home[0]) ? -1 : 1; s.hp = Math.min(s.max, s.hp + dt * 6); }
    }
  }
  // Cavalry: ride back from the foe, then gallop into it for one heavy lance hit.
  tickCharge(s, U, dt) {
    const e = s.target; const dx = s.x - e.x, dy = s.y - e.y, d = Math.hypot(dx, dy) || 1;
    s.state = 'move'; s.ph += dt * 24;
    if (s.charge.phase === 'back') {
      const side = dx >= 0 ? 1 : -1; const bx = e.x + side * 52, by = e.y + dy * 0.3;
      const mx = bx - s.x, my = by - s.y, md = Math.hypot(mx, my);
      if (md < 3 || (s.charge.t = (s.charge.t || 0) + dt) > 1.2) { s.charge.phase = 'run'; return; }
      const sp = 120 * dt; s.x += mx / md * Math.min(sp, md); s.y += my / md * Math.min(sp, md); s.face = mx > 0 ? 1 : -1;
      return;
    }
    s.face = e.x > s.x ? 1 : -1;
    if (d < 16) {
      s.charge = null; this.startAtk(s, U.atk); s.cd = U.cd * this.skillFx(s.tower).cdMul * (0.9 + this.rnd() * 0.2);
      for (let i = 0; i < 5; i++) this.parts.push({k: 'dust', x: s.x + (this.rnd() - 0.5) * 12, y: s.y, vx: (this.rnd() - 0.5) * 40, vy: -this.rnd() * 16, life: 0.6, t: 0, r: 3 + this.rnd() * 3});
      return;
    }
    const sp = U.charge * dt; s.x -= dx / d * Math.min(sp, d - 8); s.y -= dy / d * Math.min(sp, d - 8);
    if (this.rnd() < dt * 20) this.parts.push({k: 'dust', x: s.x, y: s.y, vx: 0, vy: -6, life: 0.4, t: 0, r: 2.5});
  }
  tickArcher(s, dt) {
    const U = UNITS[s.type];
    if (s.atk) { this.runAtk(s, dt); return; }
    if (s.state !== 'move') s.state = 'idle'; s.cd -= dt;
    const ox = s.tower ? s.tower.x : s.x, oy = s.tower ? s.tower.y : s.y, R = this.rangeOf(s);
    const inR = this.enemies.filter(e => e.state !== 'dying' && !e.gone && !e.under && Math.hypot(e.x - ox, (e.y - oy) * 1.25) < R).sort((a, b) => b.d - a.d);
    const tg = inR[0];
    if (tg && s.state !== 'move') {
      s.face = tg.x > s.x ? 1 : -1;
      if (s.cd <= 0) {
        const K = s.buffT > 0 ? HEROES[s.hero].skill : null, multi = K ? K.multi : U.multi;
        s.shot = tg; s.shot2 = multi ? inR.slice(1, multi) : null; this.startAtk(s, 'shoot'); s.cd = U.cd * this.skillFx(s.tower).cdMul * (K ? K.cdMul : 1) * (0.85 + this.rnd() * 0.3);
      }
    }
  }
  // A ranged hero walks to wherever the player sends it, then shoots from there.
  tickHeroWalk(s, U, dt) {
    const dx = s.home[0] - s.x, dy = s.home[1] - s.y, dist = Math.hypot(dx, dy);
    if (dist > 2.5 && !s.atk) { const sp = (U.spd || 60) * 1.4 * dt; s.x += dx / dist * Math.min(sp, dist); s.y += dy / dist * Math.min(sp, dist); s.ph += dt * 15; s.face = dx > 0 ? 1 : -1; s.state = 'move'; }
    else if (s.state === 'move') s.state = 'idle';
    if (s.state === 'idle') s.hp = Math.min(s.max, s.hp + dt * 10);
  }
  // Legion skill: idle legionaries throw a javelin at a foe walking in.
  tickPila(s, dt) {
    const tw = s.tower; if (tw.units[0] !== s) return;
    tw.pilaCd -= dt; if (tw.pilaCd > 0) return;
    const tg = this.enemies.find(e => e.state === 'walk' && !e.fly && !e.under && !e.blockers.length && Math.hypot(e.x - tw.rally[0], e.y - tw.rally[1]) < 150 && Math.hypot(e.x - tw.rally[0], e.y - tw.rally[1]) > 40);
    if (!tg) return;
    tw.pilaCd = 6;
    for (const u of tw.units) if (u.state !== 'dying' && u.state !== 'dead') this.javelins.push({sx: u.x, sy: u.y - 20, tg, t: 0, fl: 0.6, dmg: this.skillFx(tw).pila, from: u});
    this.events.push({k: 'arrow'});
  }
  // Trebuchets: throw a boulder at the lead ground foe in range; it lands where the foe will be.
  tickTowers(dt) {
    for (const tw of this.towers) {
      if (tw.kind !== 'siege') continue;
      tw.cd -= dt; if (tw.cd > 0) continue;
      const fx = this.skillFx(tw);
      const tg = this.enemies.filter(e => e.state !== 'dying' && !e.gone && !e.fly && !e.under && Math.hypot(e.x - tw.x, (e.y - tw.y) * 1.2) < SIEGE.range && Math.hypot(e.x - tw.x, e.y - tw.y) > 50).sort((a, b) => b.d - a.d)[0];
      if (!tg) { tw.cd = 0.25; continue; }
      const ad = tg.state === 'walk' && !tg.stun ? ENEMIES[tg.type].spd * SIEGE.fl : 0;
      const p = this.paths[tg.pi].at(Math.min(this.paths[tg.pi].len, tg.d + ad));
      const dmg = SIEGE.dmg * RANKS.dmg[tw.rank - 1] * this.cardMul(tw.wb) * (1 + fx.dmg);
      this.boulders.push({sx: tw.x - 30, sy: tw.y - 60, tx: p[0], ty: p[1], t: 0, fl: SIEGE.fl, dmg, r: SIEGE.r * (1 + fx.aoe) * (1 + (tw.rank - 1) * 0.1), tw});
      tw.cd = SIEGE.cd * fx.cdMul; tw.throwT = this.t;
      this.events.push({k: 'throw'});
    }
  }
  tickShots(dt) {
    for (const a of this.arrows) {
      a.t += dt;
      if (a.t >= a.fl && !a.done) {
        a.done = 1; const e = a.tg;
        if (e.state !== 'dying' && !e.gone && !e.under && Math.hypot(e.x - a.tx, e.y - 8 - (e.fly ? FLY : 0) - a.ty) < 22) { this.hit(e, a.dmg, {x: a.sx, wb: 'archery'}, 0, a.pierce); if (e.state === 'dying') { e.killer = a.from; } }
        else a.stuck = 1.2;
      }
    }
    for (let i = this.arrows.length - 1; i >= 0; i--) { const a = this.arrows[i]; if (a.stuck > 0) a.stuck -= dt; else if (a.done) this.arrows.splice(i, 1); }
    for (const r of this.rains) {
      r.t += dt;
      if (!r.done && r.t >= 0.75) {
        r.done = true; this.events.push({k: 'volley'});
        for (const e of this.enemies) if (e.state !== 'dying' && !e.gone && !e.under && Math.hypot(e.x - r.x, (e.y - r.y) / 0.6) < r.r + 6) this.hit(e, r.dmg, {x: r.x}, 0, true);
      }
    }
    this.rains = this.rains.filter(r => r.t < 2.2);
    for (const st of this.stones) {
      st.t += dt; const s = st.tg; st.tx = s.x; st.ty = s.y - 10;
      if (st.t >= st.fl) { st.done = true; if (s.state !== 'dying' && s.state !== 'dead' && !s.gone) this.hit(s, st.dmg, st.src, 0); }
    }
    this.stones = this.stones.filter(st => !st.done);
    for (const b of this.boulders) {
      b.t += dt;
      if (b.t >= b.fl && !b.done) {
        b.done = true; this.events.push({k: 'boulder'});
        this.parts.push({k: 'ring', x: b.tx, y: b.ty, life: 0.45, t: 0, r: b.r / 30});
        for (let j = 0; j < 8; j++) this.parts.push({k: 'dust', x: b.tx + (this.rnd() - 0.5) * b.r, y: b.ty, vx: (this.rnd() - 0.5) * 70, vy: -this.rnd() * 30, life: 0.7, t: 0, r: 3 + this.rnd() * 4});
        for (const e of this.enemies) if (e.state !== 'dying' && !e.gone && !e.fly && !e.under && Math.hypot(e.x - b.tx, (e.y - b.ty) * 1.3) < b.r) { this.hit(e, b.dmg, {x: b.tx, wb: 'siege'}, 1, true); if (e.state === 'dying') e.killer = {x: b.tx, tower: b.tw, wb: 'siege'}; }
      }
    }
    this.boulders = this.boulders.filter(b => b.t < b.fl + 0.05);
    for (const j of this.javelins) {
      j.t += dt; const e = j.tg; j.tx = e.x; j.ty = e.y - 10;
      if (j.t >= j.fl && !j.done) { j.done = true; if (e.state !== 'dying' && !e.gone && !e.under) this.hit(e, j.dmg, j.from, 0, 0.5); }
    }
    this.javelins = this.javelins.filter(j => !j.done);
  }
  fx(dt) {
    for (const p of this.parts) { p.t += dt; if (p.vx !== undefined) { p.x += p.vx * dt; p.y += p.vy * dt; if (p.k === 'spark') p.vy += 260 * dt; } }
    for (const t of this.texts) t.t += dt;
    this.parts = this.parts.filter(p => p.t <= p.life);
    this.texts = this.texts.filter(t => t.t <= 1);
    for (const e of this.enemies) if (e.state === 'dying') e.die += 0; // dying timers advance in tickEnemies
  }
  drainEvents() { const ev = this.events; this.events = []; return ev; }
}

const ENGINE = {Battle, track, ease, TICK, RALLY_RANGE, makeRng};
if (typeof module !== 'undefined') module.exports = ENGINE; else root.ENGINE = ENGINE;
})(this);
