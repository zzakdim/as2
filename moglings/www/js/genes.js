// Moglings genetics: the Good Genes engine (two copies per gene, one from each parent, additive graded traits,
// rare mutations) re-skinned for big-headed egg-laying moglings and their looks grades.
// Pure logic with no DOM. Random numbers come from setRng (seeded per run).
(function (root) {
  'use strict';
  let rand = Math.random;
  function setRng(fn) { rand = fn; }
  const int = (n) => Math.floor(rand() * n);
  const pick = (a) => a[int(a.length)];

  // ------------------------------------------------------------------ genes
  // Graded traits come from several gene pairs, and every big-letter copy adds a point (like Good Genes' fur).
  const graded = (prefix, n, name, domW, recW) => Array.from({ length: n }, (_, i) => ({ k: prefix + (i + 1), name, dom: prefix, rec: prefix.toLowerCase(), domW, recW, trait: name.toLowerCase() }));
  const GENES = [
    ...graded('J', 4, 'Jaw', 'chiseled', 'soft'),
    ...graded('C', 3, 'Clavs', 'wide', 'narrow'),
    ...graded('H', 3, 'Height', 'tall', 'short'),
    ...graded('T', 3, 'Eyes', 'tilted up', 'tilted down'),
    ...graded('I', 3, 'Spacing', 'wide-set', 'close-set'),
    // Hair style: two plain genes. Small letters are rarer to see, so they look better.
    { k: 'R', name: 'Part', dom: 'R', rec: 'r', domW: 'swoop', recW: 'curtains' },
    { k: 'M', name: 'Back', dom: 'M', rec: 'm', domW: 'tidy back', recW: 'mullet' },
    // Color is just for fun and never scored.
    { k: 'P', name: 'Hue', dom: 'P', rec: 'p', domW: 'purple', recW: 'orange' },
    { k: 'L', name: 'Shade', dom: 'L', rec: 'l', domW: 'deep', recW: 'pastel' },
    { k: 'A', name: 'Halo', dom: '*', rec: '-', domW: 'halo effect', recW: 'no halo', rare: true },
    // Sex: mothers pass an X, fathers an X or a Y. XY is male.
    { k: 'S', name: 'Sex', dom: 'Y', rec: 'X', domW: 'male', recW: 'female', sex: true },
  ];
  const G = Object.fromEntries(GENES.map((g) => [g.k, g]));
  const keysOf = (p) => GENES.filter((g) => g.k.startsWith(p) && g.k.length === 2 && /\d/.test(g.k[1])).map((g) => g.k);
  const JAW = keysOf('J'), CLAV = keysOf('C'), HEIGHT = keysOf('H'), TILT = keysOf('T'), IPD = keysOf('I');

  const COLORS = {
    grape: { skin: '#9b7bf0', shade: '#7656d6', hair: '#3b2370', label: 'Grape' },
    lavender: { skin: '#c9b6ff', shade: '#a68fe8', hair: '#5b3f9e', label: 'Lavender' },
    tangerine: { skin: '#ff9f4a', shade: '#e07b2a', hair: '#6b2f12', label: 'Tangerine' },
    lemon: { skin: '#ffe066', shade: '#e8bf3a', hair: '#7a4b12', label: 'Lemon' },
    gold: { skin: '#ffd04a', shade: '#e6a817', hair: '#fff3c4', label: 'Aura gold' },
  };
  const HAIRS = ['Swoop', 'Curtains', 'Mullet', 'Flow'];
  const FHAIRS = ['Side part', 'Curtain bangs', 'Wolf cut', 'Flow'];

  // The six things judges grade, each scored 0 to 10.
  // More-is-better looks score their raw value. Sweet-spot looks (opt) score best at the optimum for that sex
  // and lose a point for every step away from it, so both ends are bad: manlet and giraffe, prey eyes and alien eyes.
  // f: the same genes as women's brackets name them. mog: the verdict when this look wins a round.
  const CATS = [
    { id: 'jaw', name: 'Jaw', max: 8, low: 'noodle jaw', high: 'brick jaw', mog: 'JAWMOGGED', f: { name: 'Cheekbones', low: 'soft face', high: 'model bones' } },
    { id: 'clav', name: 'Clavs', max: 6, low: 'coat hanger', high: 'doorframe', mog: 'FRAMEMOGGED', f: { name: 'Collarbones', low: 'no clavs', high: 'clavs for days' } },
    { id: 'eyes', name: 'Canthal tilt', max: 6, opt: { m: 4, f: 5 }, low: 'prey eyes', best: 'hunter eyes', high: 'alien eyes', mog: 'TILTMOGGED', f: { name: 'Fox eyes', low: 'doe eyes', best: 'fox eyes', high: 'cat-eye overload' } },
    { id: 'ipd', name: 'Eye spacing', max: 6, opt: { m: 3, f: 3 }, low: 'close-set', best: 'ideal IPD', high: 'hammerhead', mog: 'IPDMOGGED', f: { name: 'Eye spacing', low: 'close-set', best: 'ideal IPD', high: 'hammerhead' } },
    { id: 'height', name: 'Height', max: 6, opt: { m: 5, f: 3 }, low: 'manlet', best: '6\'3" optimal', high: 'giraffe', mog: 'HEIGHTMOGGED', f: { name: 'Height', low: 'pocket size', best: 'model height', high: 'too tall for the group pic' } },
    { id: 'hair', name: 'Hair', max: 3, low: 'swoop', high: 'flow', mog: 'HAIRMOGGED', f: { name: 'Hair', low: 'side part', high: 'the flow' } },
  ];
  const catName = (c, sex) => (sex === 'f' ? c.f.name : c.name);
  const catWord = (c, sex, which) => (sex === 'f' ? c.f[which] : c[which]);
  const CAT = Object.fromEntries(CATS.map((c) => [c.id, c]));

  // Looksmax tiers by MOG score. The joke is that these are made-up creatures graded by a made-up scale.
  // Women's tiers use the same lines: Sub5, low/mid/high tier Becky, Stacylite, Stacy, Gigastacy.
  const TIERS = [
    { id: 'chud', name: 'Chud', fname: 'Sub5', min: 0, color: '#8a8f99' },
    { id: 'ltn', name: 'LTN', fname: 'LTB', min: 3.5, color: '#7cb7a3' },
    { id: 'mtn', name: 'MTN', fname: 'MTB', min: 4.8, color: '#62bdff' },
    { id: 'htn', name: 'HTN', fname: 'HTB', min: 6, color: '#5fd98a' },
    { id: 'chadlite', name: 'Chadlite', fname: 'Stacylite', min: 7.2, color: '#ffb84a' },
    { id: 'chad', name: 'Chad', fname: 'Stacy', min: 8.3, color: '#ff8fab' },
    { id: 'gigamog', name: 'Gigachad', fname: 'Gigastacy', min: 9.3, color: '#ffd04a' },
  ];
  const tierOf = (score) => TIERS.reduce((t, x) => (score >= x.min ? x : t), TIERS[0]);
  const tierName = (t, sex) => (sex === 'f' ? t.fname : t.name);

  const count = (g, keys) => keys.reduce((n, k) => n + g[k].filter((a) => a === G[k].dom).length, 0);
  const hom = (g, k) => g[k][0] === G[k].rec && g[k][1] === G[k].rec;
  function phen(g) {
    const curtains = hom(g, 'R'), mullet = hom(g, 'M');
    const hair = (curtains ? 1 : 0) + (mullet ? 1 : 0) + (curtains && mullet ? 1 : 0);
    const aura = g.A.includes('*');
    const color = aura ? 'gold' : hom(g, 'P') ? (hom(g, 'L') ? 'lemon' : 'tangerine') : hom(g, 'L') ? 'lavender' : 'grape';
    const sex = g.S.includes('Y') ? 'm' : 'f';
    const hairName = (sex === 'f' ? FHAIRS : HAIRS)[hair === 1 ? (curtains ? 1 : 2) : hair === 0 ? 0 : 3];
    return { sex, jaw: count(g, JAW), clav: count(g, CLAV), height: count(g, HEIGHT), eyes: count(g, TILT), ipd: count(g, IPD), hair, curtains, mullet, hairName, color, aura };
  }
  // Each category on a 0-10 scale. bonus: { jaw: 1 } adds raw points (gear), capped at the max.
  // Points for a raw value, and the most points a look can get, for one sex.
  const span = (c, sex) => (c.opt ? Math.max(c.opt[sex], c.max - c.opt[sex]) : c.max);
  const pts = (c, v, sex) => (c.opt ? span(c, sex) - Math.abs(v - c.opt[sex]) : v);
  const rawWith = (ph, id, bonus) => Math.max(0, Math.min(CAT[id].max, ph[id] + ((bonus && bonus[id]) || 0)));
  const catScore = (ph, id, bonus) => (pts(CAT[id], rawWith(ph, id, bonus), ph.sex) / span(CAT[id], ph.sex)) * 10;
  // Where a raw value sits: 'low', 'best' or 'high' (sweet-spot looks), for labels.
  const catSpot = (c, v, sex) => {
    if (!c.opt) return v / c.max >= 0.75 ? 'high' : v / c.max <= 0.25 ? 'low' : '';
    const o = c.opt[sex];
    return v === o ? 'best' : v >= o + Math.max(1, Math.round((c.max - o) / 2)) ? 'high' : v <= o - Math.max(1, Math.round(o / 2)) ? 'low' : '';
  };
  const AURA_BONUS = 0.8;
  // Every look's points span divides 120, so a looks total is a whole number of 1/120ths: exact, no float drift.
  const UNIT = 120;
  const finalScore = (t, aura) => Math.min(10, Math.round(((t * 10) / (UNIT * CATS.length) + (aura ? AURA_BONUS : 0)) * 10) / 10);
  const mogScore = (ph) => finalScore(CATS.reduce((n, c) => n + pts(c, ph[c.id], ph.sex) * (UNIT / span(c, ph.sex)), 0), ph.aura);

  // A random genotype. good: chance of each big-letter copy in graded genes (0.5 is an average mogling).
  // For sweet-spot looks, good moves the odds from a coin flip toward the optimum instead of the top.
  const TRAIT_CAT = { jaw: 'jaw', clavs: 'clav', eyes: 'eyes', spacing: 'ipd', height: 'height' };
  function randomGenes(good, auraChance, sex) {
    const g = {};
    const s2 = sex || (rand() < 0.5 ? 'm' : 'f');
    for (const gene of GENES) {
      if (gene.sex) { g.S = ['X', s2 === 'm' ? 'Y' : 'X']; continue; }
      if (gene.rare) { g[gene.k] = ['-', rand() < (auraChance || 0) ? '*' : '-']; continue; }
      const c = gene.trait && CAT[TRAIT_CAT[gene.trait]];
      const p = c && c.opt ? 0.5 + (c.opt[s2] / c.max - 0.5) * Math.min(1, good * 1.4) : gene.trait ? good : gene.k === 'R' || gene.k === 'M' ? 0.6 + (good - 0.5) * -0.6 : 0.42;
      g[gene.k] = [0, 0].map(() => (rand() < p ? gene.dom : gene.rec));
    }
    return g;
  }
  // A genotype whose MOG score falls inside [lo, hi]. Used for rivals and starters.
  function genesInBand(lo, hi, auraChance, sex) {
    const mid = (lo + hi) / 2;
    const good = Math.max(0.05, Math.min(0.97, mid / 10));
    let best = null, bestD = Infinity;
    for (let tries = 0; tries < 500; tries++) {
      const g = randomGenes(good, auraChance, sex);
      const s = mogScore(phen(g));
      if (s >= lo && s <= hi) return g;
      const d = Math.abs(s - mid);
      if (d < bestD) { best = g; bestD = d; }
    }
    return best;
  }

  // Mutation odds per egg: a halo, else one graded gene copy glitches.
  const MUT_HALO = 0.012, MUT_GLITCH = 0.04;

  // One egg's genes from two parents, with a small chance of a mutation. boost multiplies mutation odds.
  function inherit(gm, gd, boost) {
    const g = {};
    for (const gene of GENES) g[gene.k] = [pick(gm[gene.k]), pick(gd[gene.k])];
    g.S = ['X', rand() < 0.5 ? 'Y' : 'X'];
    let mutation = null;
    const b = boost ?? 1;
    if (rand() < MUT_HALO * b) { g.A[int(2)] = '*'; mutation = 'Halo effect mutation'; }
    else if (rand() < MUT_GLITCH * b) {
      const gene = pick(GENES.filter((x) => x.trait)), i = int(2);
      g[gene.k][i] = g[gene.k][i] === gene.dom ? gene.rec : gene.dom;
      mutation = `${gene.name} gene glitched`;
    }
    return { g, mutation };
  }

  // Exact chance that one egg from these parents reaches a MOG score, mutations included.
  // Graded traits add up, so each gene's copies are worked out on their own and combined.
  function eggOdds(gm, gd, minScore) {
    // Chance of 0, 1 or 2 big-letter copies at one gene. flip: which copy (0 mom, 1 dad) a glitch flips.
    const locus = (k, flip) => {
      const p = [0, 0, 0];
      for (const a of gm[k]) for (const b of gd[k]) {
        const da = (a === G[k].dom) !== (flip === 0), db = (b === G[k].dom) !== (flip === 1);
        p[da + db] += 0.25;
      }
      return p;
    };
    const conv = (d, p) => { const nd = new Array(d.length + p.length - 1).fill(0); d.forEach((x, i) => p.forEach((y, j) => { nd[i + j] += x * y; })); return nd; };
    const hairD = [0, 0, 0, 0];
    for (const r1 of gm.R) for (const r2 of gd.R) for (const m1 of gm.M) for (const m2 of gd.M) {
      const c = r1 === 'r' && r2 === 'r', m = m1 === 'm' && m2 === 'm';
      hairD[(c ? 1 : 0) + (m ? 1 : 0) + (c && m ? 1 : 0)] += 1 / 16;
    }
    const traits = [[JAW, CAT.jaw], [CLAV, CAT.clav], [TILT, CAT.eyes], [IPD, CAT.ipd], [HEIGHT, CAT.height]];
    // Distribution of the looks total (in 1/120ths) for one sex, with an optional glitched gene copy.
    const totals = (sex, gk, flip) => {
      let sum = new Map([[0, 1]]);
      const add = (d, c) => {
        const next = new Map(), unit = UNIT / span(c, sex);
        for (const [t, pt] of sum) d.forEach((pv, v) => { if (pv) { const k = t + pts(c, v, sex) * unit; next.set(k, (next.get(k) || 0) + pt * pv); } });
        sum = next;
      };
      for (const [keys, c] of traits) add(keys.reduce((d, k) => conv(d, locus(k, k === gk ? flip : -1)), [1]), c);
      add(hairD, CAT.hair);
      return sum;
    };
    const share = (pm) => pm.filter((a) => a === '*').length / 2;
    const pHalo = 1 - (1 - share(gm.A)) * (1 - share(gd.A));
    const hits = (sum, halo) => { let p = 0; for (const [t, pt] of sum) p += pt * ((1 - halo) * (finalScore(t, false) >= minScore) + halo * (finalScore(t, true) >= minScore)); return p; };
    const graded = GENES.filter((x) => x.trait);
    // Eggs are boys or girls 50/50, and sweet spots differ by sex, so average the two.
    return ['m', 'f'].reduce((acc, sex) => {
      const plain = totals(sex, null, -1);
      let glitch = 0;
      for (const gene of graded) for (const flip of [0, 1]) glitch += hits(totals(sex, gene.k, flip), pHalo) / (graded.length * 2);
      return acc + 0.5 * (MUT_HALO * hits(plain, 1) + (1 - MUT_HALO) * (MUT_GLITCH * glitch + (1 - MUT_GLITCH) * hits(plain, pHalo)));
    }, 0);
  }
  const Genes = {
    GENES, G, JAW, CLAV, HEIGHT, TILT, IPD, COLORS, HAIRS, FHAIRS, CATS, CAT, TIERS, AURA_BONUS, MUT_HALO, MUT_GLITCH,
    setRng, phen, catScore, catSpot, span, pts, mogScore, tierOf, tierName, catName, catWord, randomGenes, genesInBand, inherit, eggOdds,
  };
  root.MG = root.MG || {};
  root.MG.Genes = Genes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
