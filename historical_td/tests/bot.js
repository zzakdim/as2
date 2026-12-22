// A simple scripted player used by the balance tests.
const {Battle} = require('../game/engine.js');
const D = require('../game/data.js');
function play(levelIndex, loadout, opts = {}) {
  const b = new Battle(levelIndex, {loadout, seed: opts.seed || 7, cardLv: opts.cardLv, hero: opts.hero, heroXp: opts.heroXp, diff: opts.diff, iron: opts.iron, council: opts.council, endless: opts.endless, mods: opts.mods, weekly: opts.weekly});
  const melee = loadout.filter(w => D.WARBANDS[w].kind === 'melee'), ranged = loadout.filter(w => D.WARBANDS[w].kind !== 'melee'); let rn = 0;
  let n = 0; let t = 0; const dt = 1 / 30;
  const skill = opts.skill ?? 1; // 0 = builds nothing
  while (!b.result && t < (opts.endless ? 5400 : 1800)) {
    if (Math.round(t * 30) % 15 === 0) {
     if (skill === 0) { if (b.canCallWave()) b.callWave(); } else {
      // build / upgrade
      const free = b.plots.filter(p => !p.tower);
      const wantArch = b.towers.filter(x => x.kind !== 'melee').length < Math.ceil((b.towers.length + 1) * (opts.archShare || 1 / 3));
      const wb = wantArch ? ranged[rn % ranged.length] : melee[n % melee.length];
      if (free.length && b.gold >= D.WARBANDS[wb].cost) { if (b.build(free[0].i, wb)) { if (wantArch) rn++; else n++; } }
      else if (!free.length || b.gold > 260) {
        const tw = b.towers.filter(x => x.rank < 3).sort((a, c) => a.rank - c.rank)[0];
        if (tw && (skill > 1 || opts.upgrade) && b.gold >= b.upgradeCost(tw)) b.upgrade(tw.id);
        else if (tw && !free.length && b.gold >= b.upgradeCost(tw)) b.upgrade(tw.id);
        else if (!tw && skill > 1) { for (const v of b.towers) for (const sk of D.SKILLS[v.wb] || []) if (b.skillCost(v, sk.id) !== null && b.gold >= sk.cost + 60) b.buySkill(v.id, sk.id); }
      }
      if (b.canCallWave() && (b.wave === 0 || b.enemies.length < (opts.eager ?? 4))) b.callWave();
      // powers on the most advanced enemy
      if (skill > 1 || opts.powers) {
        const lead = b.enemies.filter(e => e.state !== 'dying').sort((a, c) => c.d - a.d)[0];
        if (lead) { b.usePower('volley', lead.x, lead.y); b.usePower('levy', lead.x, lead.y); }
        const h = b.hero; if (h && opts.useSkill !== false && b.heroSkillReady() && b.enemies.filter(e => e.state !== 'dying' && Math.hypot(e.x - h.x, e.y - h.y) < 90).length >= 2) b.useHeroSkill();
      }
    }}
    b.step(dt); b.drainEvents(); t += dt;
  }
  return {level: levelIndex + 1, result: b.result, stars: b.stars || 0, lives: b.lives, wave: b.wave, gold: b.gold, t: Math.round(b.t), towers: b.towers.map(x => x.wb[0] + x.rank).join(' ')};
}
module.exports = {play};
if (require.main === module) {
  // A player who has opened about one war chest per level, with the Marshal and no council upgrades.
  const order = D.WARBAND_ORDER.filter(w => !D.STARTER.includes(w));
  const only = process.argv[2] ? [+process.argv[2] - 1] : D.LEVELS.map((_, i) => i);
  for (const i of only) {
    const have = [...D.STARTER, ...order.slice(0, Math.min(order.length, Math.round(i * 1.1)))];
    const armored = D.LEVELS[i].waves.some(w => w.some(g => (D.ENEMIES[g[0]].armor || 0) >= 0.4));
    const loadout = armored && have.includes('crossbow') ? ['archery', 'crossbow', ...have.filter(w => D.WARBANDS[w].kind === 'melee').slice(-2)]
      : ['archery', ...have.filter(w => w !== 'archery' && D.WARBANDS[w].kind === 'melee').slice(-3)];
    const xp = D.HERO_XP[Math.min(D.HERO_XP.length - 1, Math.floor(i * 0.7))];
    // by Act II a player has spent stars at the council and levelled a few cards
    const council = i >= 6 ? {bows: 2, foot: 2, coffers: 2, volley: 1} : i >= 3 ? {foot: 1, coffers: 1} : {};
    const cardLv = Object.fromEntries(have.map(w => [w, i >= 6 ? 3 : i >= 3 ? 2 : 1]));
    const flyers = D.LEVELS[i].waves.some(w => w.some(g => D.ENEMIES[g[0]].fly));
    for (const skill of [0, 1, 2]) console.log(JSON.stringify({...play(i, loadout, {skill, hero: 'marshal', heroXp: xp, council, cardLv, archShare: flyers ? 0.45 : 1 / 3}), skill, loadout: loadout.join(',')}));
  }
}
