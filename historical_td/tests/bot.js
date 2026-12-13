// A simple scripted player used by the balance tests.
const {Battle} = require('../game/engine.js');
const D = require('../game/data.js');
function play(levelIndex, loadout, opts = {}) {
  const b = new Battle(levelIndex, {loadout, seed: opts.seed || 7, cardLv: opts.cardLv});
  const melee = loadout.filter(w => D.WARBANDS[w].kind === 'melee');
  let n = 0; let t = 0; const dt = 1 / 30;
  const skill = opts.skill ?? 1; // 0 = builds nothing
  while (!b.result && t < 1800) {
    if (Math.round(t * 30) % 15 === 0) {
     if (skill === 0) { if (b.canCallWave()) b.callWave(); } else {
      // build / upgrade
      const free = b.plots.filter(p => !p.tower);
      const wantArch = b.towers.filter(x => x.kind === 'ranged').length < Math.ceil((b.towers.length + 1) / 3);
      const wb = wantArch ? 'archery' : melee[n % melee.length];
      if (free.length && b.gold >= D.WARBANDS[wb].cost) { if (b.build(free[0].i, wb) && wb !== 'archery') n++; }
      else if (!free.length || b.gold > 260) {
        const tw = b.towers.filter(x => x.rank < 3).sort((a, c) => a.rank - c.rank)[0];
        if (tw && skill > 1 && b.gold >= b.upgradeCost(tw)) b.upgrade(tw.id);
        else if (tw && !free.length && b.gold >= b.upgradeCost(tw)) b.upgrade(tw.id);
      }
      if (b.canCallWave() && (b.wave === 0 || b.enemies.length < (opts.eager ?? 4))) b.callWave();
      // powers on the most advanced enemy
      if (skill > 1) {
        const lead = b.enemies.filter(e => e.state !== 'dying').sort((a, c) => c.d - a.d)[0];
        if (lead) { b.usePower('volley', lead.x, lead.y); b.usePower('levy', lead.x, lead.y); }
      }
    }}
    b.step(dt); b.drainEvents(); t += dt;
  }
  return {level: levelIndex + 1, result: b.result, stars: b.stars || 0, lives: b.lives, wave: b.wave, gold: b.gold, t: Math.round(b.t), towers: b.towers.map(x => x.wb[0] + x.rank).join(' ')};
}
module.exports = {play};
if (require.main === module) {
  const unlock = ['levy', 'archery', 'privateer'];
  const order = ['comanche', 'norman', 'landsknecht', 'aztec', 'viking'];
  for (let i = 0; i < D.LEVELS.length; i++) {
    const have = [...unlock, ...order.slice(0, i)];
    const loadout = ['archery', ...have.filter(w => w !== 'archery').slice(-3)];
    for (const skill of [0, 1, 2]) console.log(JSON.stringify({...play(i, loadout, {skill}), skill, loadout: loadout.join(',')}));
  }
}
