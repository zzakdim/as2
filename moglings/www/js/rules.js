// Moglings rules shared by the game and the balance bot: leagues, gear, prices and how a mog-off is judged.
(function (root) {
  'use strict';
  const Genes = root.MG ? root.MG.Genes : require('./genes.js');
  const LEAGUES = [
    { name: 'Basement League', band: [4.2, 5.0], need: 2, prize: 6 },
    { name: 'Gym League', band: [5.1, 5.9], need: 2, prize: 9 },
    { name: 'Campus League', band: [6.0, 6.8], need: 3, prize: 12 },
    { name: 'City League', band: [6.9, 7.7], need: 3, prize: 16 },
    { name: 'Mog Summit', band: [7.8, 8.6], need: 3, prize: 20 },
    { name: 'The Gigamog', band: [8.9, 9.2], need: 1, prize: 50, boss: true },
  ];
  const GEAR = [
    { id: 'mew', name: 'Mewing guide', cat: 'jaw', cost: 5, fraud: 0, text: '+1 Jaw for one mog-off. 100% natural, never fraud.' },
    { id: 'pads', name: 'Shoulder pads', cat: 'clav', cost: 6, fraud: 0.2, text: '+1 Clavs for one mog-off. Caught 1 time in 5.' },
    { id: 'shades', name: 'Hunter shades', cat: 'eyes', cost: 6, fraud: 0.2, text: '+1 canthal tilt for one mog-off. Past the sweet spot it\'s alien eyes. Caught 1 time in 5.' },
    { id: 'lifts', name: 'Lifts', cat: 'height', cost: 6, fraud: 0.2, text: '+1 Height for one mog-off (heels count). Giraffes, don\'t. Caught 1 time in 5.' },
  ];
  const GEAR_BY = Object.fromEntries(GEAR.map((g) => [g.id, g]));
  // Each day's mog-off is a men's bracket, a women's bracket or open (anyone, either sex). The Gigamog is always open.
  const FORMATS = [
    { id: 'm', name: 'Chad bracket', short: 'Men only', w: 0.35 },
    { id: 'f', name: 'Stacy bracket', short: 'Women only', w: 0.35 },
    { id: 'open', name: 'Open mog-off', short: 'Anyone, it\'s ambiguous', w: 0.3 },
  ];
  // Care items, used from a mogling's card. They unlock with their look.
  const CARE = [
    { id: 'cut', name: 'Cut', look: 'weight', cost: 5, drop: 2, text: 'Bodyfat down 2. It creeps back up over the days.' },
    { id: 'glow', name: 'Glass skin routine', look: 'skin', cost: 6, days: 5, text: 'Skin maxed out for 5 days. Bye, acne arc.' },
  ];
  const CARE_BY = Object.fromEntries(CARE.map((g) => [g.id, g]));
  // Bodyfat creeps up by 1 on this share of days.
  const WEIGHT_CREEP = 0.25;
  const NEST = { start: 8, max: 14, step: 2, cost: 20 };
  const SWAB_COST = 3, START_AURA = 10, LOSS_AURA = 1;

  // One round per look. The judges' focus counts double. bonus: raw points from gear; caught: looks zeroed for fraud.
  // looks: the ids being judged (the ones unlocked so far), defaulting to all of them.
  function judge(mine, theirs, focus, bonus, caught, looks) {
    const rounds = (looks || Genes.ALL).map((id) => Genes.LOOK[id]).map((c) => {
      const a = caught && caught[c.id] ? 0 : Genes.catScore(mine, c.id, bonus), b = Genes.catScore(theirs, c.id);
      const res = a > b + 1e-9 ? 'win' : b > a + 1e-9 ? 'lose' : 'tie';
      return { cat: c, a, b, w: c.id === focus ? 2 : 1, res, caught: (caught && caught[c.id]) || null };
    });
    const me = rounds.reduce((n, x) => n + (x.res === 'win' ? x.w : 0), 0);
    const them = rounds.reduce((n, x) => n + (x.res === 'lose' ? x.w : 0), 0);
    // A dead even mog-off goes to whoever has the aura, else the defending rival.
    return { rounds, me, them, win: me > them || (me === them && mine.aura && !theirs.aura) };
  }

  const Rules = { LEAGUES, FORMATS, GEAR, GEAR_BY, CARE, CARE_BY, WEIGHT_CREEP, NEST, SWAB_COST, START_AURA, LOSS_AURA, judge };
  root.MG = root.MG || {};
  root.MG.Rules = Rules;
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
})(typeof globalThis !== 'undefined' ? globalThis : this);
