// Battle simulation. No DOM: the renderer reads the state, the UI calls the methods.
// Deterministic for a given seed and the same calls at the same ticks.
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('./data.js') : root.DATA;
const PATH = typeof module !== 'undefined' ? require('./path.js') : root.PATH;
const {ATK, UNITS, WARBANDS, RANKS, CARD, ENEMIES, POWERS, LEVELS} = D;
const TAU = Math.PI * 2;
const TICK = 1 / 60;
const WAVE_GAP = 18;      // seconds between the end of one wave's spawning and the next wave
const RALLY_RANGE = 135;  // how far from its barracks a rally point may be
const FORM = [[0, -11], [-12, 9], [12, 9], [-24, -4]];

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
    this.rnd = makeRng(opts.seed || 1234 + levelIndex * 77);
    this.loadout = opts.loadout || ['levy', 'archery', 'privateer'];
    this.cardLv = opts.cardLv || {};
    this.paths = L.paths.map(PATH.makePath);
    this.plots = L.plots.map(([x, y], i) => ({i, x, y, tower: null}));
    this.t = 0; this.gold = L.gold; this.lives = 20; this.maxLives = 20;
    this.wave = 0; this.waves = L.waves.length;     // wave = number of waves started
    this.nextWaveAt = null;                          // null: waiting for the player to start
    this.queue = []; this.spawnEndAt = 0;
    this.enemies = []; this.soldiers = []; this.towers = []; this.arrows = []; this.stones = []; this.parts = []; this.texts = []; this.rains = [];
    this.events = []; this.result = null; this.nextId = 1; this.kills = 0; this.leaked = 0;
    this.powers = {};
    for (const k in POWERS) this.powers[k] = {cd: POWERS[k].first, max: POWERS[k].cd};
  }

  // ------------------------------------------------------------ queries
  nearestRoad(x, y) { let best = null; this.paths.forEach((p, pi) => { const n = p.nearest(x, y); if (!best || n.dist < best.dist) best = {pi, d: n.d, dist: n.dist}; }); return best; }
  cardMul(wb) { const lv = (this.cardLv[wb] || 1); return 1 + (lv - 1) * CARD.bonus; }
  buildCost(wb) { return WARBANDS[wb].cost; }
  upgradeCost(tw) { return tw.rank >= 3 ? null : Math.round(WARBANDS[tw.wb].cost * RANKS.upCost[tw.rank] / 5) * 5; }
  sellValue(tw) { return Math.round(tw.spent * RANKS.sell); }
  canCallWave() { return !this.result && this.wave < this.waves && (this.wave === 0 || this.t >= this.spawnEndAt); }
  waveBonus() { return this.wave === 0 || this.nextWaveAt === null ? 0 : Math.max(0, Math.round(this.nextWaveAt - this.t)); }
  unitStats(type, wb, rank) {
    const U = UNITS[type], m = wb ? this.cardMul(wb) : 1;
    return {hp: Math.round(U.hp * RANKS.hp[rank - 1] * m), dmg: U.dmg * RANKS.dmg[rank - 1] * m};
  }

  // ------------------------------------------------------------ player actions
  build(plotIndex, wb) {
    const plot = this.plots[plotIndex]; const W = WARBANDS[wb];
    if (!plot || plot.tower || !W || this.result || this.gold < W.cost) return false;
    this.gold -= W.cost;
    const r = this.nearestRoad(plot.x, plot.y);
    const rp = this.paths[r.pi].at(r.d);
    const tw = {id: this.nextId++, plot: plotIndex, wb, rank: 1, x: plot.x, y: plot.y, spent: W.cost, units: [], kind: W.kind,
      rally: [rp[0], rp[1]], rallyD: r.d, rallyP: r.pi, built: this.t, cd: 0};
    plot.tower = tw; this.towers.push(tw);
    this.spawnUnits(tw);
    this.events.push({k: 'build', x: tw.x, y: tw.y});
    return true;
  }
  upgrade(towerId) {
    const tw = this.towers.find(t => t.id === towerId); if (!tw || this.result) return false;
    const c = this.upgradeCost(tw); if (c === null || this.gold < c) return false;
    this.gold -= c; tw.spent += c; tw.rank++;
    for (const s of tw.units) s.gone = true;
    this.soldiers = this.soldiers.filter(s => !s.gone);
    for (const e of this.enemies) e.blockers = e.blockers.filter(s => !s.gone);
    tw.units = []; this.spawnUnits(tw, true);
    this.events.push({k: 'upgrade', x: tw.x, y: tw.y});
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
    if (kind === 'volley') {
      const arrows = []; for (let i = 0; i < 16; i++) { const a = this.rnd() * TAU, r = Math.sqrt(this.rnd()) * POWERS.volley.r; arrows.push({x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.6, delay: this.rnd() * 0.35}); }
      this.rains.push({x, y, t: 0, arrows, done: false});
    } else if (kind === 'levy') {
      const r = this.nearestRoad(x, y); if (r.dist > 40) return false;
      const p = this.paths[r.pi].at(r.d), tg = this.paths[r.pi].tan(r.d);
      for (let i = 0; i < POWERS.levy.n; i++) {
        const [a, b] = FORM[i]; const home = [p[0] + tg[0] * a - tg[1] * b, p[1] + tg[1] * a + tg[0] * b];
        const s = this.mkSoldier('peasant', null, home, 2); s.x = home[0] + (this.rnd() - 0.5) * 6; s.y = home[1] - 30; s.temp = POWERS.levy.life; s.drop = 0.35;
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
    const W = WARBANDS[tw.wb];
    if (W.kind === 'ranged') {
      const n = RANKS.archers[tw.rank - 1];
      for (let i = 0; i < n; i++) {
        const s = this.mkSoldier(W.unit, tw.wb, [tw.x - 22 + i * 22 - (n === 3 ? 0 : -11), tw.y + 10 - (i % 2) * 6], tw.rank);
        s.archer = true; s.tower = tw; s.x = s.home[0]; s.y = s.home[1];
        tw.units.push(s); this.soldiers.push(s);
      }
      return;
    }
    for (let i = 0; i < 3; i++) {
      const type = (tw.rank >= 3 && W.elite && i === 0) ? W.elite : W.unit;
      const s = this.mkSoldier(type, tw.wb, this.formation(tw, i), tw.rank);
      s.tower = tw; s.x = tw.x + (i - 1) * 8; s.y = tw.y + 6;
      if (upgraded) { s.x = s.home[0]; s.y = s.home[1]; s.flash = 0.2; }
      tw.units.push(s); this.soldiers.push(s);
    }
  }
  mkSoldier(type, wb, home, rank) {
    const st = this.unitStats(type, wb, rank || 1);
    return {id: this.nextId++, type, wb, side: 0, home, x: home[0], y: home[1], hp: st.hp, max: st.hp, dmg: st.dmg, state: 'idle', target: null,
      face: 1, ph: this.rnd() * TAU, atk: null, cd: this.rnd() * 0.5, hurt: 0, flash: 0, kb: 0, die: 0, resp: 0, n: 0, slot: 0};
  }
  mkEnemy(type, pi) {
    const E = ENEMIES[type]; const hpMul = 1 + 0.0 * this.wave;
    return {id: this.nextId++, type, spr: E.spr, side: 1, pi, d: 0, x: -99, y: -99, hp: E.hp * hpMul, max: E.hp * hpMul, state: 'walk', blockers: [],
      ph: this.rnd() * TAU, atk: null, cd: 0.5, hurt: 0, flash: 0, kb: 0, die: 0, face: -1, lane: (this.rnd() - 0.5) * (E.big ? 6 : 18), slow: 0};
  }
  startWave() {
    const groups = this.L.waves[this.wave]; this.wave++;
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
  release(s) { if (s.target) { s.target.blockers = s.target.blockers.filter(b => b !== s); s.target = null; } }
  star(x, y, big) {
    this.parts.push({k: 'star', x, y, life: big ? 0.22 : 0.16, t: 0, r: big ? 11 : 7, rot: this.rnd() * TAU});
    for (let i = 0; i < (big ? 7 : 4); i++) this.parts.push({k: 'spark', x, y, vx: (this.rnd() - 0.5) * (big ? 160 : 100), vy: -this.rnd() * (big ? 110 : 70), life: 0.3, t: 0});
  }
  hit(u, dmg, src, heavy, pierce) {
    if (u.state === 'dying' || u.state === 'dead') return;
    const armor = u.side === 1 ? (ENEMIES[u.type].armor || 0) : (UNITS[u.type].armor || 0);
    if (!pierce) dmg *= 1 - armor;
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
      if (u.killer && u.killer.wb && WARBANDS[u.killer.wb] && WARBANDS[u.killer.wb].perk === 'plunder') g += 1;
      this.gold += g; this.kills++;
      this.texts.push({x: u.x, y: u.y - 34 * ENEMIES[u.type].sc / 0.3, s: '+' + g, t: 0});
      this.events.push({k: 'kill', big: ENEMIES[u.type].big || 0});
      for (const b of u.blockers) if (b.target === u) b.target = null;
      u.blockers = [];
    } else {
      this.release(u);
      this.events.push({k: 'fall'});
    }
  }
  startAtk(u, kind) { u.atk = {kind, t: 0, done: []}; u.n++; }
  runAtk(u, dt) {
    const A = ATK[u.atk.kind]; u.atk.t += dt / A.dur; const k = u.atk.t;
    A.hits.forEach((h, i) => {
      if (k < h || u.atk.done[i]) return; u.atk.done[i] = 1;
      const dmg = u.side === 1 ? ENEMIES[u.type].dmg : u.dmg;
      if (A.shot) {
        const tg = u.shot;
        if (tg && tg.state !== 'dying') {
          const fl = 0.55, E = ENEMIES[tg.type]; const ad = tg.state === 'walk' ? E.spd * fl : 0;
          const p = this.paths[tg.pi].at(tg.d + ad);
          this.arrows.push({sx: u.x + (u.face > 0 ? 8 : -8), sy: u.y - 18, tx: p[0] - this.paths[tg.pi].tan(tg.d + ad)[1] * tg.lane, ty: p[1] - 8, t: 0, fl, tg, dmg, from: u});
          this.events.push({k: 'arrow'});
        }
        return;
      }
      if (A.aoe) {
        const R = A.aoeR || 26; const foes = u.side === 1 ? this.soldiers : this.enemies;
        const cx = u.x + (u.side === 1 ? u.face * 10 * ENEMIES[u.type].sc / 0.37 : 0);
        for (const e of foes) if (e.state !== 'dying' && e.state !== 'dead' && !e.archer && Math.hypot(e.x - cx, e.y - u.y) < R * (u.side === 1 ? ENEMIES[u.type].sc / 0.37 : 1)) this.hit(e, dmg * (u.side === 1 ? 1 : 0.6), u, 1);
      } else if (u.target) {
        const bash = A.bash === h;
        const tgt = u.target;
        this.hit(tgt, bash ? dmg * 0.4 : dmg, u, bash ? 1 : A.heavy || 0);
        if (bash) tgt.cd += 0.5;
        const arc = u.side === 0 && UNITS[u.type].arc;
        if (arc) { // wide slash: also cuts the nearest foes beside the target
          const others = this.enemies.filter(e => e !== tgt && e.state !== 'dying' && !e.gone && Math.hypot(e.x - u.x, e.y - u.y) < 30).sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y)).slice(0, arc);
          for (const o of others) this.hit(o, dmg * (UNITS[u.type].arcMul || 0.75), u, 0);
        }
        const cleave = u.side === 0 && UNITS[u.type].cleave;
        if (cleave) { // pike runs through to the enemy behind
          const other = this.enemies.find(e => e !== tgt && e.state !== 'dying' && Math.hypot(e.x - tgt.x, e.y - tgt.y) < 22);
          if (other) this.hit(other, dmg * 0.7, u, 0);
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
    if (this.nextWaveAt !== null && this.wave > 0 && this.t >= this.nextWaveAt && this.wave < this.waves) this.startWave();
    while (this.queue.length && this.queue[0].t <= this.t) { const q = this.queue.shift(); this.enemies.push(this.mkEnemy(q.type, q.pi)); }
    for (const u of this.enemies) { u.hurt = Math.max(0, u.hurt - dt); u.flash = Math.max(0, u.flash - dt); u.kb *= Math.exp(-dt * 9); }
    for (const u of this.soldiers) { u.hurt = Math.max(0, u.hurt - dt); u.flash = Math.max(0, u.flash - dt); u.kb *= Math.exp(-dt * 9); }
    this.tickEnemies(dt);
    this.tickSoldiers(dt);
    this.tickShots(dt);
    this.fx(dt);
    // clean up
    this.enemies = this.enemies.filter(e => !(e.gone || (e.state === 'dying' && e.die > 2.2)));
    this.soldiers = this.soldiers.filter(s => !(s.gone));
    // end of battle
    if (this.lives <= 0) { this.lives = 0; this.result = 'lose'; this.events.push({k: 'lose'}); }
    else if (this.wave >= this.waves && !this.queue.length && !this.enemies.some(e => e.state !== 'dying')) {
      this.result = 'win'; this.stars = this.lives >= 18 ? 3 : this.lives >= 10 ? 2 : 1; this.events.push({k: 'win'});
    }
  }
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
      if (engaged.length) {
        e.state = 'fight'; const s = engaged[0]; e.target = s; e.face = s.x > e.x ? 1 : -1;
        if (e.atk) this.runAtk(e, dt);
        else { e.cd -= dt; if (e.cd <= 0 && e.hurt < 0.12) { this.startAtk(e, E.atk); e.cd = E.cd * (0.85 + this.rnd() * 0.3); } }
      } else if (E.sling && this.slingAt(e, E, dt)) {
        // throwing: stands still (handled in slingAt)
      } else {
        e.atk = null; e.state = 'walk'; e.target = null;
        e.d += E.spd * dt; e.ph += dt * E.spd * 0.32;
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
          if (s.temp !== undefined || !s.tower) s.gone = true; else { s.state = 'dead'; s.resp = U.resp; }
        }
        continue;
      }
      if (s.state === 'dead') {
        s.resp -= dt;
        if (s.resp <= 0) Object.assign(s, {state: 'move', hp: s.max, x: s.tower.x, y: s.tower.y + 6, target: null, atk: null, kb: 0, die: 0, dd: 0});
        continue;
      }
      if (s.temp !== undefined) {
        s.temp -= dt;
        if (s.drop > 0) { s.drop -= dt; s.y += (s.home[1] - s.y) * Math.min(1, dt * 12); continue; }
        if (s.temp <= 0) { this.release(s); s.gone = true; this.parts.push({k: 'dust', x: s.x, y: s.y - 4, vx: 0, vy: -10, life: 0.6, t: 0, r: 6}); continue; }
      }
      s.x += s.kb * dt * 6;
      if (s.archer) { this.tickArcher(s, dt); continue; }
      if (s.target && (s.target.state === 'dying' || s.target.gone || Math.hypot(s.target.x - s.home[0], s.target.y - s.home[1]) > 120)) this.release(s);
      const reachR = U.reach ? 95 : 80;
      if (!s.target) {
        let best = null, bv = 1e9;
        for (const e of this.enemies) {
          if (e.state === 'dying' || e.gone) continue;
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
        const sp = (U.spd || 50) * dt; s.x += dx / dist * Math.min(sp, dist); s.y += dy / dist * Math.min(sp, dist);
        s.ph += dt * 15; s.face = dx > 0 ? 1 : -1; s.state = 'move';
      } else if (s.target) {
        s.state = 'fight'; s.face = s.target.x > s.x ? 1 : -1; s.cd -= dt;
        if (s.cd <= 0 && s.hurt < 0.12) {
          const near = this.enemies.filter(e => e.state !== 'dying' && Math.hypot(e.x - s.x, e.y - s.y) < 26).length;
          if (U.charge) s.charge = {phase: 'back'};
          else { this.startAtk(s, U.spin && s.n % 3 === 2 && near >= 2 ? 'spin' : U.atk); s.cd = U.cd * (0.85 + this.rnd() * 0.3); }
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
      s.charge = null; this.startAtk(s, U.atk); s.cd = U.cd * (0.9 + this.rnd() * 0.2);
      for (let i = 0; i < 5; i++) this.parts.push({k: 'dust', x: s.x + (this.rnd() - 0.5) * 12, y: s.y, vx: (this.rnd() - 0.5) * 40, vy: -this.rnd() * 16, life: 0.6, t: 0, r: 3 + this.rnd() * 3});
      return;
    }
    const sp = U.charge * dt; s.x -= dx / d * Math.min(sp, d - 8); s.y -= dy / d * Math.min(sp, d - 8);
    if (this.rnd() < dt * 20) this.parts.push({k: 'dust', x: s.x, y: s.y, vx: 0, vy: -6, life: 0.4, t: 0, r: 2.5});
  }
  tickArcher(s, dt) {
    const U = UNITS[s.type];
    if (s.atk) { this.runAtk(s, dt); return; }
    s.state = 'idle'; s.cd -= dt;
    let tg = null, bd = -1;
    for (const e of this.enemies) {
      if (e.state === 'dying' || e.gone) continue;
      if (Math.hypot(e.x - s.tower.x, (e.y - s.tower.y) * 1.25) < U.ranged && e.d > bd) { bd = e.d + (this.paths[e.pi].len - e.d < 0 ? 0 : 0); tg = e; }
    }
    if (tg) { s.face = tg.x > s.x ? 1 : -1; if (s.cd <= 0) { s.shot = tg; this.startAtk(s, 'shoot'); s.cd = U.cd * (0.85 + this.rnd() * 0.3); } }
  }
  tickShots(dt) {
    for (const a of this.arrows) {
      a.t += dt;
      if (a.t >= a.fl && !a.done) {
        a.done = 1; const e = a.tg;
        if (e.state !== 'dying' && !e.gone && Math.hypot(e.x - a.tx, e.y - 8 - a.ty) < 22) { this.hit(e, a.dmg, {x: a.sx, wb: 'archery'}, 0); if (e.state === 'dying') e.killer = a.from; }
        else a.stuck = 1.2;
      }
    }
    for (let i = this.arrows.length - 1; i >= 0; i--) { const a = this.arrows[i]; if (a.stuck > 0) a.stuck -= dt; else if (a.done) this.arrows.splice(i, 1); }
    for (const r of this.rains) {
      r.t += dt;
      if (!r.done && r.t >= 0.75) {
        r.done = true; this.events.push({k: 'volley'});
        for (const e of this.enemies) if (e.state !== 'dying' && !e.gone && Math.hypot(e.x - r.x, (e.y - r.y) / 0.6) < POWERS.volley.r + 6) this.hit(e, POWERS.volley.dmg, {x: r.x}, 0, true);
      }
    }
    this.rains = this.rains.filter(r => r.t < 2.2);
    for (const st of this.stones) {
      st.t += dt; const s = st.tg; st.tx = s.x; st.ty = s.y - 10;
      if (st.t >= st.fl) { st.done = true; if (s.state !== 'dying' && s.state !== 'dead' && !s.gone) this.hit(s, st.dmg, st.src, 0); }
    }
    this.stones = this.stones.filter(st => !st.done);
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
