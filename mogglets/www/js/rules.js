// Mogglets rules shared by the game and the balance bot: leagues, gear, prices and how a mog-off is judged.
(function (root) {
  'use strict';
  const Genes = root.MG ? root.MG.Genes : require('./genes.js');
  const LEAGUES = [
    { name: 'Basement League', band: [4.2, 5.0], need: 3, prize: 6 },
    { name: 'Gym League', band: [5.1, 5.9], need: 4, prize: 9 },
    { name: 'Campus League', band: [6.0, 6.8], need: 3, prize: 12 },
    { name: 'City League', band: [6.9, 7.7], need: 3, prize: 16 },
    { name: 'Mog Summit', band: [7.4, 8.2], need: 3, prize: 20 },
    { name: 'The Gigamog', band: [8.6, 8.9], need: 1, prize: 50, boss: true },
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
  // Care items, used from a mogglet's card. They unlock with their look.
  const CARE = [
    { id: 'cut', name: 'Cut', look: 'weight', cost: 5, drop: 2, text: 'Drops bodyfat 2 steps, toward lean. Bodyfat creeps back up over the days.' },
    { id: 'glow', name: 'Glass skin routine', look: 'skin', cost: 6, days: 5, text: 'Skin maxed out for 5 days. Bye, acne arc.' },
  ];
  const CARE_BY = Object.fromEntries(CARE.map((g) => [g.id, g]));
  // Gigs: instead of pairing or a mog-off, a mogglet can spend the day on one gig.
  // 'up' gigs change one look for good (cap = most it can go up), but it is acquired, so eggs never inherit it.
  // botch: chance it goes wrong and the look drops 1 instead. 'pay' gigs earn aura.
  const GIGS = [
    { id: 'gym', kind: 'up', name: 'Gym', look: 'clav', cost: 3, cap: 2, botch: 0, burn: 1, text: 'One Clavs step up (up to 2) and burns a little bodyfat. Men want max clavs; women score best in the middle (★ on the card marks a look at its best).' },
    { id: 'smash', kind: 'up', name: 'Bonesmashing', look: 'jaw', cost: 0, cap: 2, botch: 0.3, text: 'Hammer to the jaw. One Jaw step up (up to 2), but 3 in 10 go wrong: one step down.' },
    { id: 'cantho', kind: 'up', name: 'Canthoplasty', look: 'eyes', cost: 12, cap: 1, botch: 0.15, text: 'One canthal tilt step, once. 15% botch rate. Past its sweet spot (★) it\'s alien eyes.' },
    { id: 'turkey', kind: 'up', name: 'Hair transplant in Turkey', look: 'hairline', cost: 10, cap: 2, botch: 0, text: 'One Hairline step up (up to 2). Norwood reversal arc.' },
    { id: 'pickup', kind: 'pickup', name: 'Shoot your shot', text: 'Hit the club and pick who they approach. Pure RNG, bet aura on them. Needs nest room.' },
    { id: 'farm', kind: 'farm', name: 'Aura farming', farm: 2, text: 'Post a mog montage. +2 aura farmed. Aura levels boost every look a little.' },
    { id: 'wage', kind: 'pay', name: 'Wagecage shift', pay: 2, text: 'Anyone can do it. 2 aura. The cage is the cage.' },
    { id: 'buxx', kind: 'pay', name: 'Collect betabuxx', min: 5, text: 'Simps pay for the face. Aura = PSL minus 3, rounded down. Needs 5+ PSL.' },
  ];
  const GIGS_BY = Object.fromEntries(GIGS.map((g) => [g.id, g]));
  const buxxPay = (psl) => (psl >= 5 ? Math.floor(psl) - 3 : 0);
  // Pick-ups: a coin flip against an equal, +20 points per PSL you mog them by, never certain either way.
  const pickupChance = (mine, theirs) => Math.max(0.05, Math.min(0.95, 0.5 + 0.2 * (mine - theirs)));
  // Strangers you meet rate from 1.5 below you to 1 above, but never above your league's cap (its top rival band),
  // so a Basement nest can't pick up a Gigachad by spamming.
  const PICKUP_BAND = [-1.5, 1];
  const PICKUP_CAP = [5.0, 5.9, 6.8, 7.7, 8.6, 9.0];
  function pickupBand(mine, league) {
    const cap = PICKUP_CAP[Math.min(league, PICKUP_CAP.length - 1)];
    const hi = Math.min(cap, mine + PICKUP_BAND[1]);
    return [Math.max(2, Math.min(hi - 0.6, mine + PICKUP_BAND[0])), hi];
  }

  // Aura farming: each mogglet farms aura from wins, pick-ups and farming gigs. Every level is +1% to every look,
  // up to +8%. It's the mogglet's own, never inherited: worth keeping a favorite, but a better egg still wins in the end.
  const FARM = { win: 3, loss: 1, pickup: 2 };
  const FARM_LEVELS = [4, 10, 18, 28, 40, 55, 72, 92];
  const farmLevel = (pts) => FARM_LEVELS.filter((x) => pts >= x).length;
  const farmBoost = (pts) => farmLevel(pts) * 0.01;
  // Pick-up bets pay even money. The pick-up itself is a straight roll at pickupChance.
  const BETS = [0, 2, 5, 10];
  // A winning bet pays by the odds: a sure thing pays little, a longshot pays big. Never less than 1.
  const betPay = (bet, chance) => (bet ? Math.max(1, Math.round(bet * (1 - chance) / Math.max(0.05, chance))) : 0);

  // Bodyfat creeps up by 1 on this share of days.
  const WEIGHT_CREEP = 0.25;
  const NEST = { start: 8, max: 14, step: 2, cost: 20 };
  const SWAB_COST = 3, START_AURA = 10, LOSS_AURA = 1;

  // Upgrades: permanent for the run, bought with earned aura only. Each unlocks with a league, so the late
  // leagues (the Mog Summit especially) always have something new to save up for. costs: one price per level.
  const UPGRADES = [
    { id: 'kit', name: 'Maxxing kit', unlock: 0, costs: [20, 45], text: 'Every maxxing gig can go one point further per level.' },
    { id: 'light', name: 'Ring light', unlock: 1, costs: [25, 55], text: 'Aura farming +50% per level.' },
    { id: 'incub', name: 'Lucky incubator', unlock: 2, costs: [35, 75], text: 'Egg mutations (halos and glitches) twice as likely per level. Glitches can still go down.' },
    { id: 'vip', name: 'VIP list', unlock: 3, costs: [50, 100], text: 'Club strangers rate up to 0.3 higher and one more shows up each day, per level.' },
    { id: 'scout', name: 'Scouting report', unlock: 4, costs: [40], text: 'See the rival\'s score on every look before you mog off.' },
  ];
  const UPGRADES_BY = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));
  const VIP_STEP = 0.3, VIP_MAX = 9.1;

  // Daily events: some days (never day 1, never the boss) bend one rule. Small and readable, one at a time.
  const EVENTS = [
    { id: 'influencer', name: 'Looksmax influencer in town', text: 'Gene swabs are free today.' },
    { id: 'gymfree', name: 'Gym bro discount', text: 'The gym is free today.' },
    { id: 'clubnight', name: 'Club night', text: 'Pick-up odds +15% today.' },
    { id: 'harsh', name: 'Hungover judges', text: 'The focus look counts ×3 today.' },
    { id: 'glow', name: 'Main character energy', text: 'Aura farming is doubled today.' },
    { id: 'payday', name: 'Betabuxx payday', text: 'Money gigs pay double today.' },
  ];
  const EVENTS_BY = Object.fromEntries(EVENTS.map((e) => [e.id, e]));
  const EVENT_CHANCE = 0.35;
  // Ascension: beat the Gigamog, then start over with one champion. Every rival band rises by this much per ascension.
  const ASC_STEP = 0.25;
  const bandAt = (L, asc) => [Math.min(9.5, L.band[0] + (asc || 0) * ASC_STEP), Math.min(9.8, L.band[1] + (asc || 0) * ASC_STEP)];

  // League bosses: once you have a league's wins, its boss stands between you and the next league. Each has one
  // signature rule. Boss days are open (anyone can step up), have no daily event, and the boss stays until beaten.
  // rule: mew = Jaw counts ×3 and gear can't be used; legday = Clavs and Height count ×2, no focus; curve = your worst look counts ×3,
  // no focus; angles = your best look counts ×3, no focus; hidden = the focus counts ×3 and isn't shown until the reveal.
  const BOSSES = [
    { name: 'Mewcus', title: 'Lord of the Basement', sex: 'm', rule: 'mew', ruleName: 'Mew check', ruleText: 'Jaw counts ×3 and gear is banned. He can smell a mewing guide.', quote: 'I mew 22 hours a day. Lifts are a war crime.' },
    { name: 'Gymnastacia', title: 'Queen of the Squat Rack', sex: 'f', rule: 'legday', ruleName: 'Leg day', ruleText: 'Clavs (shoulders) and Height count ×2. The judges skip their focus.', quote: 'Never skipped leg day. Never skipped a mog.' },
    { name: 'Dr. Canthia Tilt', title: 'Tenured Mogger', sex: 'f', rule: 'curve', ruleName: 'Graded on a curve', ruleText: 'Your worst look counts ×3. She reads the whole transcript.', quote: 'Your weakest feature is your final grade.' },
    { name: 'Lux Ringlight', title: 'The City\'s Main Character', sex: 'm', rule: 'angles', ruleName: 'Good angles', ruleText: 'Your best look counts ×3. Find your light.', quote: 'Everyone has one angle. Most people never find it.' },
    { name: 'The Hooded Mogger', title: 'Hermit of the Summit', sex: 'm', rule: 'hidden', ruleName: 'Silent judges', ruleText: 'One hidden look counts ×3. Nobody knows which until the reveal.', quote: '...' },
  ];
  // Hard mog: winning a look by this many points (out of 10) scores the bonus on top of the look's weight.
  const HARD_MOG = { gap: 2.5, bonus: 1 };
  // The first mog-off of a fresh save is against a soft rival (below the Basement band), so a newcomer's first fight can be won.
  const FIRST_RIVAL = [3.6, 4.2];
  // The Gigamog gets tired of you: each loss to it makes the next one this much weaker, up to the cap.
  const GIGA_TIRE = { step: 0.1, max: 0.5 };
  // Hype team: a repeatable late-game aura sink. Everyone in the nest gets farm points; the price climbs each time.
  const HYPE = { unlock: 2, base: 20, step: 10, farm: 3 };
  const BOSS_PRIZE = 2; // a boss pays this many times the league prize; losing to a boss pays nothing
  // Bosses stand past the top of their league's band, so a lucky early egg can't one-shot them.
  // Never past the middle of the next league's band, so a boss is a step up, not a wall.
  const bossBand = (L, asc) => {
    const i = LEAGUES.indexOf(L), [, hi] = bandAt(L, asc), nx = LEAGUES[i + 1] ? bandAt(LEAGUES[i + 1], asc) : [9.8, 9.8];
    const top = Math.min(9.8, hi + 0.45, (nx[0] + nx[1]) / 2);
    return [Math.min(top - 0.1, hi + 0.1), top];
  };
  // How a boss rule changes the round weights. mineScores: { lookId: my score } for the looks judged.
  function ruleWeights(rule, ids, mineScores) {
    if (rule === 'mew') return Object.fromEntries(ids.map((id) => [id, id === 'jaw' ? 3 : 1]));
    if (rule === 'legday') return Object.fromEntries(ids.map((id) => [id, id === 'clav' || id === 'height' ? 2 : 1]));
    if (rule === 'curve' || rule === 'angles') {
      const pickId = ids.reduce((best, id) => (best == null || (rule === 'curve' ? mineScores[id] < mineScores[best] : mineScores[id] > mineScores[best]) ? id : best), null);
      return Object.fromEntries(ids.map((id) => [id, id === pickId ? 3 : 1]));
    }
    return null;
  }

  // How well a look set does under a boss rule: the rule's weighted average (no rule: the plain average).
  function ruleFit(ph, rule, ids) {
    const sc = Object.fromEntries(ids.map((id) => [id, Genes.catScore(ph, id)]));
    const rw = ruleWeights(rule, ids, sc) || Object.fromEntries(ids.map((id) => [id, 1]));
    const tw = ids.reduce((n, id) => n + rw[id], 0);
    return ids.reduce((n, id) => n + sc[id] * rw[id], 0) / tw;
  }
  // A boss is built for its own rule: of a few rolls in its band, it keeps the one that fits the rule best,
  // so the rule's key look is the boss's strength and the highest PSL alone doesn't beat it.
  const BOSS_ROLLS = 5;
  function bossGenes(B, lo, hi, ids) {
    let best = null, bf = -1;
    for (let i = 0; i < BOSS_ROLLS; i++) {
      const g = Genes.genesInBand(lo, hi, 0.05, B.sex, ids), f = ruleFit(Genes.phen(g), B.rule, ids);
      if (f > bf) { best = g; bf = f; }
    }
    return best;
  }

  // One round per look. The judges' focus counts double (triple on a Hungover judges day: focusW). bonus: raw points from gear; caught: looks zeroed for fraud.
  // looks: the ids being judged (the ones unlocked so far), defaulting to all of them.
  // rule: a boss rule (see BOSSES); it can replace the focus weights.
  function judge(mine, theirs, focus, bonus, caught, looks, focusW, rule) {
    const ids = looks || Genes.ALL;
    const score = Object.fromEntries(ids.map((id) => [id, caught && caught[id] ? 0 : Genes.catScore(mine, id, bonus)]));
    const rw = ruleWeights(rule, ids, score);
    const fw = rule === 'hidden' ? 3 : focusW || 2;
    const rounds = ids.map((id) => Genes.LOOK[id]).map((c) => {
      const a = score[c.id], b = Genes.catScore(theirs, c.id);
      const res = a > b + 1e-9 ? 'win' : b > a + 1e-9 ? 'lose' : 'tie';
      const w = rw ? rw[c.id] : c.id === focus ? fw : 1;
      // A look won by a wide gap is a hard mog: it scores an extra point, so a big lead counts for more than a hair.
      const hard = res !== 'tie' && Math.abs(a - b) >= HARD_MOG.gap - 1e-9;
      return { cat: c, a, b, w, res, hard, pts: w + (hard ? HARD_MOG.bonus : 0), caught: (caught && caught[c.id]) || null };
    });
    const me = rounds.reduce((n, x) => n + (x.res === 'win' ? x.pts : 0), 0);
    const them = rounds.reduce((n, x) => n + (x.res === 'lose' ? x.pts : 0), 0);
    // A tie on points goes to whoever has more total look score (weighted), then the aura, then the defending rival.
    const tot = (side) => rounds.reduce((n, x) => n + x[side] * x.w, 0);
    const edge = tot('a') - tot('b');
    const tieBreak = Math.abs(edge) > 1e-9 ? (edge > 0 ? 'total' : 'rtotal') : mine.aura && !theirs.aura ? 'halo' : 'defend';
    return { rounds, me, them, tieBreak: me === them ? tieBreak : null, win: me > them || (me === them && (tieBreak === 'total' || tieBreak === 'halo')) };
  }

  const Rules = { HYPE, GIGA_TIRE, HARD_MOG, FIRST_RIVAL, ruleFit, bossGenes, BOSS_ROLLS, LEAGUES, FORMATS, GEAR, GEAR_BY, CARE, CARE_BY, WEIGHT_CREEP, GIGS, GIGS_BY, buxxPay, pickupChance, PICKUP_BAND, PICKUP_CAP, pickupBand, FARM, FARM_LEVELS, farmLevel, farmBoost, BETS, betPay, EVENTS, EVENTS_BY, EVENT_CHANCE, ASC_STEP, bandAt, UPGRADES, UPGRADES_BY, VIP_STEP, VIP_MAX, BOSSES, BOSS_PRIZE, bossBand, ruleWeights, NEST, SWAB_COST, START_AURA, LOSS_AURA, judge };
  root.MG = root.MG || {};
  root.MG.Rules = Rules;
  if (typeof module !== 'undefined' && module.exports) module.exports = Rules;
})(typeof globalThis !== 'undefined' ? globalThis : this);
