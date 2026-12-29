const test = require('node:test');
const assert = require('node:assert/strict');
const Rng = require('../www/js/rng.js');
const Genes = require('../www/js/genes.js');
const Rules = require('../www/js/rules.js');

const CAT_H = Genes.CAT.height;
const { GENES, phen, mogScore, tierOf, eggOdds, inherit, genesInBand, catScore } = Genes;

// A plain genotype: every gene two small-letter copies (the lowest looks). Overrides set single genes, e.g. { J1: 'JJ' }.
function geno(over) {
  const g = {};
  for (const gene of GENES) g[gene.k] = gene.rare ? ['-', '-'] : [gene.rec, gene.rec];
  g.R = ['R', 'R']; g.M = ['M', 'M']; g.S = ['X', 'Y'];
  for (const [k, v] of Object.entries(over || {})) g[k] = [...v];
  return g;
}
const all = (keys, v) => Object.fromEntries(keys.map((k) => [k, v]));
function seeded(seed) { const r = Rng.create(seed); Genes.setRng(() => r.next()); }
test.beforeEach(() => seeded(7));

test('graded looks count big-letter copies', () => {
  const p = phen(geno({ J1: 'JJ', J2: 'Jj', C1: 'Cc', T1: 'TT', T2: 'TT' }));
  assert.equal(p.jaw, 3); assert.equal(p.clav, 1); assert.equal(p.height, 0); assert.equal(p.eyes, 4);
});

test('hair gets better the more it hides: swoop, curtains or mullet, then the flow', () => {
  assert.equal(phen(geno()).hairName, 'Swoop');
  assert.equal(phen(geno({ R: 'rr' })).hairName, 'Curtains');
  assert.equal(phen(geno({ M: 'mm' })).hairName, 'Mullet');
  assert.equal(phen(geno({ M: 'mm', S: 'XX' })).hairName, 'Wolf cut');
  const flow = phen(geno({ R: 'rr', M: 'mm' }));
  assert.equal(flow.hairName, 'Flow'); assert.equal(flow.hair, 3);
});

// The best genotype for one sex: every look at its top or its sweet spot, the Flow, no halo.
function best(sex) {
  const g = geno({ R: 'rr', M: 'mm', S: sex === 'f' ? 'XX' : 'XY' });
  for (const c of Genes.LOOKS) {
    if (!c.key) continue;
    let want = Genes.optOf(c, sex) ?? c.n * 2;
    for (const k of Genes.LOCI[c.id]) { const d = Math.min(2, want); want -= d; g[k] = [d >= 1 ? c.key : c.key.toLowerCase(), d >= 2 ? c.key : c.key.toLowerCase()]; }
  }
  return g;
}

test('PSL runs from chud to gigachad', () => {
  assert.equal(mogScore(phen(geno({ ...all(Genes.LOCI.height, 'HH') }))) < 5, true);
  assert.equal(tierOf(0).name, 'Chud');
  for (const sex of ['m', 'f']) assert.equal(mogScore(phen(best(sex))), 10, sex);
  assert.equal(tierOf(10).name, 'Gigachad');
  assert.equal(Genes.tierName(tierOf(10), 'f'), 'Gigastacy');
  // Halo adds 0.8 and keeps the mogglet's own skin tone.
  const plain = mogScore(phen(geno())), halo = phen(geno({ A: '-*' }));
  assert.ok(halo.aura); assert.equal(halo.color, phen(geno()).color); assert.equal(Math.round((mogScore(halo) - plain) * 10) / 10, 0.8);
});

test('some looks pull the sexes apart: his brick jaw is her man jaw', () => {
  const brick = { ...phen(geno()), jaw: 8 };
  assert.equal(Genes.catScore({ ...brick, sex: 'm' }, 'jaw'), 10);
  assert.ok(Genes.catScore({ ...brick, sex: 'f' }, 'jaw') < 2);
  const full = { ...phen(geno()), lips: 4 };
  assert.equal(Genes.catScore({ ...full, sex: 'f' }, 'lips'), 10);
  assert.ok(Genes.catScore({ ...full, sex: 'm' }, 'lips') === 0);
  // So the best father and the best mother are different genes.
  assert.ok(mogScore(phen({ ...best('m'), S: ['X', 'X'] })) < 9);
});

test('looks are discovered league by league', () => {
  assert.deepEqual(Genes.looksAt(0), ['jaw', 'clav', 'height', 'hair']);
  assert.equal(Genes.looksAt(4).length, 13);
  assert.deepEqual(new Set(Genes.looksAt(5)), new Set(Genes.ALL));
  // A hidden look doesn't count yet.
  const p = phen(best('m'));
  assert.equal(mogScore({ ...p, lips: 4 }, Genes.looksAt(0)), 10);
  assert.ok(mogScore({ ...p, lips: 4 }) < 10);
});

test('sweet-spot looks are worst at both ends and best in the middle', () => {
  const h = (n, sex) => Genes.catScore({ ...phen(geno()), height: n, sex }, 'height');
  assert.equal(h(5, 'm'), 10); assert.equal(h(0, 'm'), 0);
  assert.ok(h(6, 'm') < 10 && h(4, 'm') < 10);
  assert.equal(h(3, 'f'), 10); assert.ok(h(6, 'f') < h(3, 'f') && h(0, 'f') < h(3, 'f'));
  const tilt = (n) => Genes.catScore({ ...phen(geno()), eyes: n, sex: 'm' }, 'eyes');
  assert.ok(tilt(6) < tilt(4) && tilt(0) < tilt(4));
  // Lifts on a giraffe make it worse.
  const giraffe = { ...phen(geno()), height: 5, sex: 'm' };
  assert.ok(Genes.catScore(giraffe, 'height', { height: 1 }) < Genes.catScore(giraffe, 'height'));
  assert.equal(Genes.catSpot(CAT_H, 6, 'm'), 'high'); assert.equal(Genes.catSpot(CAT_H, 5, 'm'), 'best'); assert.equal(Genes.catSpot(CAT_H, 1, 'm'), 'low');
});

test('egg odds match thousands of real eggs, mutations included', () => {
  const a = genesInBand(4.5, 5.5, 0, 'f'), b = genesInBand(6, 7, 0, 'm');
  const N = 40000;
  for (const min of [5, 6]) {
    let hit = 0;
    for (let i = 0; i < N; i++) if (mogScore(phen(inherit(a, b).g)) >= min) hit++;
    assert.ok(Math.abs(hit / N - eggOdds(a, b, min)) < 0.01, `min ${min}: ${hit / N} vs ${eggOdds(a, b, min)}`);
  }
});

test('a glitch or a halo can lift an egg past parents whose genes cannot', () => {
  const flat = geno();
  // Judged on skin alone: only a halo or a skin glitch can lift an all-acne egg.
  const p = eggOdds(flat, flat, 0.1, ['skin']);
  let hit = 0; const N = 40000;
  for (let i = 0; i < N; i++) if (mogScore(phen(inherit(flat, flat).g), ['skin']) >= 0.1) hit++;
  assert.ok(p > 0.01 && p < 0.025, String(p));
  assert.ok(Math.abs(hit / N - p) < 0.005);
});

test('mothers pass an X and fathers an X or a Y', () => {
  const mom = geno({ S: 'XX' }), dad = geno();
  assert.equal(phen(mom).sex, 'f'); assert.equal(phen(dad).sex, 'm');
  let males = 0;
  for (let i = 0; i < 4000; i++) if (phen(inherit(mom, dad).g).sex === 'm') males++;
  assert.ok(Math.abs(males / 4000 - 0.5) < 0.04);
  assert.equal(Genes.tierName(tierOf(8.5), 'f'), 'Stacy');
  assert.equal(Genes.tierName(tierOf(8.5), 'm'), 'Chad');
});

test('two mid parents can hatch something better than both', () => {
  const het = geno({ ...all(Genes.LOCI.jaw, 'Jj'), ...all(Genes.LOCI.clav, 'Cc'), ...all(Genes.LOCI.height, 'Hh'), ...all(Genes.LOCI.eyes, 'Tt'), R: 'Rr', M: 'Mm' });
  const first = Genes.looksAt(0), s = mogScore(phen(het), first);
  assert.ok(eggOdds(het, het, s + 1, first) > 0.05);
});

test('rivals and starters land inside their score band', () => {
  for (const L of Rules.LEAGUES) {
    const s = mogScore(phen(genesInBand(L.band[0], L.band[1], L.boss ? 1 : 0)));
    assert.ok(s >= L.band[0] && s <= L.band[1], `${L.name}: ${s}`);
  }
});

test('the same seed gives the same eggs', () => {
  const run = () => { seeded(99); const a = genesInBand(4, 5), b = genesInBand(4, 5); return JSON.stringify(inherit(a, b).g); };
  assert.equal(run(), run());
});

test('judges double the focus, gear adds a point and fraud zeroes a look', () => {
  const mine = phen(geno({ J1: 'JJ' })); // jaw 2, nothing else
  const theirs = phen(geno({ C1: 'CC' })); // clav 2, nothing else
  assert.equal(Rules.judge(mine, theirs, 'eyes').win, false); // 1 to 1: the rival defends
  assert.equal(Rules.judge(mine, theirs, 'jaw').win, true); // 2 to 1
  assert.equal(Rules.judge(mine, theirs, 'eyes', { height: 1 }).win, true); // lifts: 2 to 1
  const caught = Rules.judge(mine, theirs, 'eyes', { height: 1 }, { height: 'lifts' });
  assert.equal(caught.win, false);
  assert.equal(caught.rounds.find((x) => x.cat.id === 'height').a, 0);
  assert.equal(catScore(mine, 'jaw', { jaw: 1 }), 3.75);
});

test('gigs: upgrade gigs target real looks, betabuxx pays by PSL', () => {
  for (const g of Rules.GIGS) {
    if (g.kind === 'up') { assert.ok(Genes.LOOK[g.look], g.id); assert.ok(g.cap >= 1 && g.botch >= 0 && g.botch < 0.5); }
    else if (g.kind === 'pay') assert.ok(g.pay || g.min);
  }
  assert.equal(Rules.buxxPay(4.9), 0);
  assert.equal(Rules.buxxPay(5.0), 2);
  assert.equal(Rules.buxxPay(8.7), 5);
  assert.ok(Rules.buxxPay(5) >= Rules.GIGS_BY.wage.pay, 'betabuxx never pays less than the wagecage once you qualify');
});

test('skin tone: five tones from the two tone genes, and tone never changes the score', () => {
  const base = Genes.randomGenes(0.5, 0, "m");
  const scores = new Set(), tones = new Set();
  for (const P of [['p', 'p'], ['P', 'p'], ['P', 'P']]) for (const L of [['l', 'l'], ['L', 'l'], ['L', 'L']]) {
    const ph = phen({ ...base, P, L });
    tones.add(ph.color); scores.add(mogScore(ph));
    assert.ok(Genes.COLORS[ph.color], ph.color);
  }
  assert.equal(tones.size, 5);
  assert.equal(scores.size, 1, 'everyone can mog');
});

test('pick-ups: better odds the more you mog the stranger, never certain', () => {
  const { pickupChance } = Rules;
  assert.equal(pickupChance(6, 6), 0.5);
  assert.ok(pickupChance(7, 5.5) > pickupChance(6, 5.5));
  assert.ok(pickupChance(5, 6) < 0.5);
  assert.equal(pickupChance(9, 2), 0.95);
  assert.equal(pickupChance(2, 9), 0.05);
});

test('pick-ups are capped by league: no Gigachad strangers in the Basement', () => {
  const { pickupBand, PICKUP_CAP } = Rules;
  const [lo, hi] = pickupBand(9.5, 0);
  assert.equal(hi, PICKUP_CAP[0]); assert.ok(lo < hi);
  assert.deepEqual(pickupBand(5, 3), [3.5, 6]);
  Genes.setRng(Rng.create(5).next);
  for (let i = 0; i < 30; i++) {
    const [a, b] = pickupBand(9, 0);
    assert.ok(mogScore(phen(genesInBand(a, b, 0.02, 'f', Genes.looksAt(0))), Genes.looksAt(0)) <= 5.3);
  }
});

test('aura farming: levels add +1% per level to every look, capped, and never reach the eggs', () => {
  const { farmLevel, farmBoost, FARM_LEVELS } = Rules;
  assert.equal(farmLevel(0), 0); assert.equal(farmLevel(FARM_LEVELS[0]), 1);
  assert.equal(farmLevel(10000), FARM_LEVELS.length);
  assert.equal(farmBoost(10000), 0.08);
  Genes.setRng(Rng.create(9).next);
  const g = Genes.randomGenes(0.5, 0, 'm'), base = phen(g), boosted = { ...base, farm: 0.05 };
  const ls = Genes.looksAt(0);
  assert.ok(mogScore(boosted, ls) > mogScore(base, ls));
  assert.ok(mogScore(boosted, ls) <= Math.round(mogScore(base, ls) * 1.05 * 10) / 10 + 0.1);
  for (const id of ls) assert.ok(catScore(boosted, id) <= 10);
  assert.ok(!('farm' in phen(g)), 'phen of the genes has no farm: eggs start at zero');
});

test('events and ascension: events are well formed, ascension raises rival bands but stays under 10', () => {
  for (const e of Rules.EVENTS) assert.ok(e.id && e.name && e.text);
  const giga = Rules.LEAGUES[Rules.LEAGUES.length - 1];
  assert.deepEqual(Rules.bandAt(giga, 0), giga.band);
  const [lo1, hi1] = Rules.bandAt(giga, 1), [lo9, hi9] = Rules.bandAt(giga, 9);
  assert.ok(lo1 > giga.band[0] && hi1 > giga.band[1]);
  assert.ok(lo9 <= hi9 && hi9 <= 9.8);
  // A hungover-judges day makes the focus round count triple.
  const a = { sex: 'm', jaw: 8, clav: 0, height: 5, hair: 0 }, b = { sex: 'm', jaw: 0, clav: 6, height: 5, hair: 0 };
  const ls = ['jaw', 'clav', 'height', 'hair'];
  assert.equal(Rules.judge(a, b, 'jaw', null, null, ls, 3).rounds.find((x) => x.cat.id === 'jaw').w, 3);
});

test('league bosses: one per league before the Gigamog, each rule changes the round weights as described; bets pay by the odds', () => {
  const { BOSSES, LEAGUES, ruleWeights, bossBand, bandAt, judge } = Rules;
  assert.equal(BOSSES.length, LEAGUES.length - 1);
  for (const B of BOSSES) for (const k of ['name', 'title', 'sex', 'rule', 'ruleName', 'ruleText', 'quote']) assert.ok(B[k], `${B.name} ${k}`);
  const ids = ['jaw', 'clav', 'height', 'hair'], sc = { jaw: 6, clav: 2, height: 9, hair: 4 };
  assert.deepEqual(ruleWeights('legday', ids, sc), { jaw: 1, clav: 2, height: 2, hair: 1 });
  assert.deepEqual(ruleWeights('curve', ids, sc), { jaw: 1, clav: 3, height: 1, hair: 1 });
  assert.deepEqual(ruleWeights('angles', ids, sc), { jaw: 1, clav: 1, height: 3, hair: 1 });
  assert.equal(ruleWeights('nogear', ids, sc), null);
  assert.deepEqual(ruleWeights('mew', ids, sc), { jaw: 3, clav: 1, height: 1, hair: 1 });
  assert.equal(Rules.betPay(10, 0.5), 10); assert.equal(Rules.betPay(10, 0.9), 1); assert.equal(Rules.betPay(10, 0.2), 40); assert.equal(Rules.betPay(0, 0.2), 0);
  // Bosses stand at the top of their league, never past 9.8.
  LEAGUES.slice(0, -1).forEach((L, i) => { const [lo, hi] = bossBand(L, 0); const nx = bandAt(LEAGUES[i + 1], 0); assert.ok(lo > bandAt(L, 0)[1] - 0.2 && hi <= (nx[0] + nx[1]) / 2 + 1e-9 && lo < hi, `league ${i}`); });
  LEAGUES.forEach((L) => { const [lo, hi] = bossBand(L, 9); assert.ok(hi <= 9.8 && lo < hi); });
  // Hidden focus counts ×3; the curve weights the fighter's worst look.
  const a = phen(geno({ J1: 'JJ', J2: 'JJ' })), b = phen(geno());
  const looks = Genes.looksAt(0);
  assert.equal(judge(a, b, 'jaw', null, null, looks, 2, 'hidden').rounds.find((x) => x.cat.id === 'jaw').w, 3);
  const cur = judge(a, b, 'jaw', null, null, looks, 2, 'curve').rounds;
  const worst = cur.reduce((m, x) => (x.a < m.a ? x : m));
  assert.equal(worst.w, 3);
  assert.equal(cur.filter((x) => x.w === 3).length, 1);
});

test('upgrades: one unlocks per league, prices rise, and the lucky incubator raises egg odds exactly as eggs do', () => {
  const { UPGRADES } = Rules;
  assert.deepEqual(UPGRADES.map((u) => u.unlock), [0, 1, 2, 3, 4]);
  for (const u of UPGRADES) { assert.ok(u.costs.length >= 1 && u.text); u.costs.forEach((c, i) => assert.ok(c > 0 && (!i || c > u.costs[i - 1]))); }
  const mom = genesInBand(5, 5.6, 0, 'f', Genes.looksAt(2)), dad = genesInBand(5, 5.6, 0, 'm', Genes.looksAt(2));
  const looks = Genes.looksAt(2), bar = 6.2;
  const p1 = Genes.eggOdds(mom, dad, bar, looks), p3 = Genes.eggOdds(mom, dad, bar, looks, 3);
  assert.notEqual(p1, p3);
  // Thousands of real eggs at boost 3 land on the boosted odds.
  seeded(11);
  let hit = 0; const N = 6000;
  for (let i = 0; i < N; i++) if (mogScore(phen(Genes.inherit(mom, dad, 3).g), looks) >= bar) hit++;
  assert.ok(Math.abs(hit / N - p3) < 0.025, `${hit / N} vs ${p3}`);
});

test('a hard mog scores an extra point, and a points tie goes to the higher total', () => {
  const ls = ['jaw', 'clav', 'height', 'hair'];
  const a = { sex: 'm', jaw: 8, clav: 4, height: 5, hair: 0 }, b = { sex: 'm', jaw: 4, clav: 5, height: 5, hair: 0 };
  const res = Rules.judge(a, b, 'height', null, null, ls, 2);
  const jaw = res.rounds.find((x) => x.cat.id === 'jaw');
  assert.ok(jaw.hard && jaw.pts === 1 + Rules.HARD_MOG.bonus);
  assert.ok(!res.rounds.find((x) => x.cat.id === 'clav').hard);
  assert.equal(res.me, 2); assert.equal(res.them, 1);
  // 1 to 1 on points, but a's looks add up to more: a wins the tie.
  const c = { sex: 'm', jaw: 6, clav: 4, height: 5, hair: 0 }, d = { sex: 'm', jaw: 5, clav: 4.5, height: 5, hair: 0 };
  const t = Rules.judge(c, d, 'height', null, null, ls, 2);
  assert.equal(t.me, t.them); assert.equal(t.tieBreak, 'total'); assert.equal(t.win, true);
  assert.equal(Rules.judge(d, c, 'height', null, null, ls, 2).win, false);
});

test('bosses are built for their rule', () => {
  seeded(5);
  const ls = Genes.looksAt(0), B = Rules.BOSSES[0];
  let fitBoss = 0, fitPlain = 0;
  for (let i = 0; i < 40; i++) {
    fitBoss += Rules.ruleFit(phen(Rules.bossGenes(B, 5.2, 5.6, ls)), B.rule, ls);
    fitPlain += Rules.ruleFit(phen(genesInBand(5.2, 5.6, 0.05, B.sex, ls)), B.rule, ls);
  }
  assert.ok(fitBoss > fitPlain, `${fitBoss} vs ${fitPlain}`);
});
