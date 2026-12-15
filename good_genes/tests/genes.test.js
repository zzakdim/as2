const test = require('node:test');
const assert = require('node:assert/strict');
const Rng = require('../www/js/rng.js');
const Genes = require('../www/js/genes.js');

const { GENES, phen, exactOdds, inherit, knowledge, hiddenShow, wishOk, needsProof, guessGenes, lookKey, setUnlocked, START_GENES } = Genes;
const ALL = GENES.map((g) => g.k);

// A plain genotype: every gene two dominant copies, nothing rare. Overrides set single genes, e.g. { B: 'Bb' }.
function geno(over) {
  const g = {};
  for (const gene of GENES) g[gene.k] = gene.rare ? ['-', '-'] : gene.k === 'Z2' ? ['z', 'z'] : [gene.dom, gene.dom];
  for (const [k, v] of Object.entries(over || {})) g[k] = [...v];
  return g;
}
const pup = (g, extra) => Object.assign({ g, ph: phen(g), tested: new Set(), parents: null }, extra || {});
function seeded(seed) { const r = Rng.create(seed); Genes.setRng(() => r.next()); }

test.beforeEach(() => { setUnlocked(ALL); seeded(7); });

test('the seeded generator repeats from a saved state', () => {
  const a = Rng.create(42); a.next(); a.next();
  const b = Rng.create(1); b.setState(a.state());
  assert.deepEqual([a.next(), a.next()], [b.next(), b.next()]);
});

test('coat colors follow the B, E and D loci', () => {
  assert.equal(phen(geno()).coat, 'black');
  assert.equal(phen(geno({ B: 'bb' })).coat, 'chocolate');
  assert.equal(phen(geno({ D: 'dd' })).coat, 'blue');
  assert.equal(phen(geno({ B: 'bb', D: 'dd' })).coat, 'lilac');
  assert.equal(phen(geno({ E: 'ee', B: 'bb' })).coat, 'red');
  assert.equal(phen(geno({ E: 'ee', D: 'dd' })).coat, 'cream');
});

test('carrier x carrier gives about one recessive puppy in four', () => {
  const m = geno({ B: 'Bb' }), d = geno({ B: 'Bb' });
  let choc = 0;
  for (let i = 0; i < 4000; i++) if (phen(inherit(m, d, 0).g).coat === 'chocolate') choc++;
  assert.ok(Math.abs(choc / 4000 - 0.25) < 0.03, `got ${choc / 4000}`);
});

test('exact odds match Punnett squares', () => {
  assert.equal(exactOdds(geno({ B: 'Bb' }), geno({ B: 'Bb' }), ['chocolate']), 0.25);
  assert.equal(exactOdds(geno({ B: 'Bb' }), geno({ B: 'bb' }), ['chocolate']), 0.5);
  assert.equal(exactOdds(geno({ U: 'Uu' }), geno({ U: 'Uu' }), ['floppy', 'black']), 0.25);
  assert.equal(exactOdds(geno({ E: 'Ee', B: 'Bb' }), geno({ E: 'Ee', B: 'Bb' }), ['chocolate']), 0.75 * 0.25);
  assert.equal(exactOdds(geno({ B: 'Bb' }), geno({ B: 'Bb' }), ['c-b']), 0.5);
});

test('locked genes stay hidden and can be discovered', () => {
  setUnlocked(START_GENES);
  const g = geno({ E: 'ee', S: 'ss' });
  assert.equal(phen(g).coat, 'black', 'red is locked, so the pup still looks black');
  assert.equal(phen(g).spotted, false);
  assert.equal(hiddenShow(g), 'E');
  assert.equal(hiddenShow(geno()), null);
  assert.equal(phen(geno({ Z1: 'zz', Z2: 'zz' })).size, 2, 'size is medium while locked');
});

test('mutations only touch unlocked genes', () => {
  setUnlocked(START_GENES);
  for (let i = 0; i < 300; i++) {
    const { g, mutation } = inherit(geno(), geno(), 50);
    assert.deepEqual(g.X, ['-', '-']);
    assert.deepEqual(g.W, ['-', '-']);
    if (mutation) assert.match(mutation, /^(Color|Fur|Ears) gene changed$/);
  }
});

test('a puppy shows what it can prove from its look and its parents', () => {
  const mom = pup(geno({ B: 'bb' }), { tested: new Set(ALL) });
  const dad = pup(geno({ B: 'BB' }), { tested: new Set(ALL) });
  const kid = pup(geno({ B: 'bB' }), { parents: [mom, dad] });
  assert.deepEqual(knowledge(kid).B, ['b', 'B'], 'got b from mom, so the black look means B from dad');
  const loner = pup(geno({ U: 'Uu' }));
  const kn = knowledge(loner).U;
  assert.equal(kn.filter((a) => a === 'U').length, 1);
  assert.ok(kn.includes(null), 'the second ear copy is unknown');
  assert.deepEqual(knowledge(pup(geno({ U: 'uu' }))).U, ['u', 'u'], 'floppy ears prove both copies');
});

test('gene wishes need proof', () => {
  const req = { wishes: ['c-n'] };
  const p = pup(geno({ N: 'Nn' }));
  assert.equal(wishOk(req, p), false);
  assert.equal(needsProof(req, p), true);
  p.tested.add('N');
  assert.equal(wishOk(req, p), true);
});

test('guessed genes always fit the look', () => {
  const p = pup(geno({ B: 'Bb', F1: 'FF', F2: 'Ff', F3: 'fF', U: 'Uu', E: 'Ee' }));
  for (let i = 0; i < 50; i++) assert.equal(lookKey({ ph: phen(guessGenes(p)) }), lookKey(p));
});

test('fur is graded from 0 to 10 and pays a bonus above the minimum', () => {
  const f = (n) => { const o = {}; Genes.FUR.forEach((k, i) => { const c = Math.max(0, Math.min(2, n - i * 2)); o[k] = 'F'.repeat(c) + 'f'.repeat(2 - c); }); return o; };
  assert.equal(phen(geno(f(0))).fur, 0);
  assert.equal(phen(geno(f(7))).fur, 7);
  assert.equal(phen(geno(f(10))).fur, 10);
  const req = { wishes: ['fur7'] };
  assert.equal(wishOk(req, pup(geno(f(6)))), false);
  assert.equal(Genes.gradeBonus(req, pup(geno(f(7)))), 0);
  assert.equal(Genes.gradeBonus(req, pup(geno(f(10)))), 3 * Genes.GRADE_BONUS);
});

test('graded odds add up across the five fur pairs', () => {
  // Every pair Ff x Ff: each puppy's fur is a sum of 10 coin flips, so fur 10 is 1 in 1024.
  const het = {}; Genes.FUR.forEach((k) => { het[k] = 'Ff'; });
  assert.equal(exactOdds(geno(het), geno(het), ['fur9']), 11 / 1024);
  assert.equal(exactOdds(geno(het), geno(het), ['fur4']), 1 - (1 + 10 + 45 + 120) / 1024);
  // Fur and coat color are separate genes, so their odds multiply.
  assert.equal(exactOdds(geno({ ...het, B: 'Bb' }), geno({ ...het, B: 'Bb' }), ['fur9', 'chocolate']), (11 / 1024) * 0.25);
});

test('range and either-or wishes', () => {
  const f = (n) => { const o = {}; Genes.FUR.forEach((k, i) => { const c = Math.max(0, Math.min(2, n - i * 2)); o[k] = 'F'.repeat(c) + 'f'.repeat(2 - c); }); return o; };
  const ok = (id, g) => wishOk({ wishes: [id] }, pup(geno(g)));
  assert.equal(ok('fur4-7', f(3)), false);
  assert.equal(ok('fur4-7', f(4)), true);
  assert.equal(ok('fur4-7', f(7)), true);
  assert.equal(ok('fur4-7', f(8)), false);
  assert.equal(ok('fur=5', f(5)), true);
  assert.equal(ok('fur=5', f(6)), false);
  assert.equal(ok('black|chocolate', { B: 'bb' }), true);
  // Ff x Ff on all five pairs: fur 5 exactly is C(10,5)/1024.
  const het = {}; Genes.FUR.forEach((k) => { het[k] = 'Ff'; });
  assert.equal(exactOdds(geno(het), geno(het), ['fur=5']), 252 / 1024);
  // Bb x Bb: black or chocolate is certain.
  assert.equal(exactOdds(geno({ B: 'Bb' }), geno({ B: 'Bb' }), ['black|chocolate']), 1);
});
