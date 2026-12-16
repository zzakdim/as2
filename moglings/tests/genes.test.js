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

test('MOG score runs from chud to gigamog', () => {
  assert.equal(mogScore(phen(geno())), 0);
  assert.equal(tierOf(0).name, 'Chud');
  // Sweet-spot looks max out at their optimum: a 5/6 height, a 4/6 tilt and a 3/6 eye spacing for men.
  const maxed = geno({ ...all(Genes.JAW, 'JJ'), ...all(Genes.CLAV, 'CC'), H1: 'HH', H2: 'HH', H3: 'Hh', T1: 'TT', T2: 'TT', I1: 'II', I2: 'Ii', R: 'rr', M: 'mm' });
  assert.equal(mogScore(phen(maxed)), 10);
  assert.equal(tierOf(10).name, 'Gigachad');
  assert.equal(tierOf(5).name, 'MTN');
  // Aura adds 0.8 and turns the mogling gold.
  const aura = phen(geno({ A: '-*' }));
  assert.equal(aura.color, 'gold'); assert.equal(mogScore(aura), 0.8);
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
  const a = genesInBand(4, 5, 0, 'f'), b = genesInBand(6, 7, 0, 'm');
  const N = 40000;
  for (const min of [5, 6]) {
    let hit = 0;
    for (let i = 0; i < N; i++) if (mogScore(phen(inherit(a, b).g)) >= min) hit++;
    assert.ok(Math.abs(hit / N - eggOdds(a, b, min)) < 0.01, `min ${min}: ${hit / N} vs ${eggOdds(a, b, min)}`);
  }
});

test('a glitch or a halo can lift an egg past parents whose genes cannot', () => {
  const flat = geno();
  const p = eggOdds(flat, flat, 0.1);
  let hit = 0; const N = 40000;
  for (let i = 0; i < N; i++) if (mogScore(phen(inherit(flat, flat).g)) >= 0.1) hit++;
  assert.ok(p > 0.04 && p < 0.06, String(p));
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
  const het = geno({ ...all(Genes.JAW, 'Jj'), ...all(Genes.CLAV, 'Cc'), ...all(Genes.HEIGHT, 'Hh'), ...all(Genes.TILT, 'Tt'), R: 'Rr', M: 'Mm' });
  const s = mogScore(phen(het));
  assert.ok(eggOdds(het, het, s + 1) > 0.05);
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
