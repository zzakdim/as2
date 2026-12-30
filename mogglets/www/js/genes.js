// Mogglets genetics: the Good Genes engine (two copies per gene, one from each parent, additive graded traits,
// rare mutations) re-skinned for egg-laying mogglets and their looks grades.
// Pure logic with no DOM. Random numbers come from setRng (seeded per run).
(function (root) {
  'use strict';
  let rand = Math.random;
  function setRng(fn) { rand = fn; }
  const int = (n) => Math.floor(rand() * n);
  const pick = (a) => a[int(a.length)];

  // ------------------------------------------------------------------ looks
  // Each graded look comes from several gene pairs; every big-letter copy adds a step (like Good Genes' fur).
  // How a look scores depends on sex: 'more' (higher is better), or ['opt', n] (best at n, a point off per step
  // away). Some looks pull the sexes apart: a brick jaw mogs for him and reads as a man jaw on her.
  // look: id, gene prefix, gene pairs, raw max, rule per sex, names and words per sex, and the round verdict.
  const LOOKS = [
    { id: 'jaw', key: 'J', n: 4, max: 8, m: 'more', f: ['opt', 3], mog: 'JAWMOGGED',
      mw: { name: 'Jaw', low: 'noodle jaw', high: 'brick jaw' }, fw: { name: 'Jaw', low: 'no jawline', best: 'snatched jawline', high: 'man jaw' } },
    { id: 'clav', key: 'C', n: 3, max: 6, m: 'more', f: ['opt', 3], mog: 'CLAVMOGGED',
      mw: { name: 'Clavs', low: 'coat hanger', high: 'doorframe' }, fw: { name: 'Shoulders', low: 'no clavs', best: 'clavs for days', high: 'linebacker' } },
    { id: 'height', key: 'H', n: 3, max: 6, m: ['opt', 5], f: ['opt', 3], mog: 'HEIGHTMOGGED',
      mw: { name: 'Height', low: 'manlet', best: '6\'3" optimal', high: 'giraffe' }, fw: { name: 'Height', low: 'pocket size', best: 'model height', high: 'too tall for the group pic' } },
    { id: 'hair', key: null, n: 0, max: 3, m: 'more', f: 'more', mog: 'HAIRMOGGED',
      mw: { name: 'Hair', low: 'swoop', high: 'flow' }, fw: { name: 'Hair', low: 'side part', high: 'the flow' } },
    { id: 'eyes', key: 'T', n: 3, max: 6, m: ['opt', 4], f: ['opt', 5], mog: 'TILTMOGGED',
      mw: { name: 'Canthal tilt', low: 'prey eyes', best: 'hunter eyes', high: 'alien eyes' }, fw: { name: 'Fox eyes', low: 'doe eyes', best: 'fox eyes', high: 'cat-eye overload' } },
    { id: 'skin', key: 'K', n: 2, max: 4, m: 'more', f: 'more', mog: 'SKINMOGGED',
      mw: { name: 'Skin', low: 'acne arc', high: 'glass skin' }, fw: { name: 'Skin', low: 'acne arc', high: 'glass skin' } },
    { id: 'ipd', key: 'I', n: 3, max: 6, m: ['opt', 3], f: ['opt', 3], mog: 'IPDMOGGED',
      mw: { name: 'Eye spacing', low: 'close-set', best: 'ideal IPD', high: 'hammerhead' }, fw: { name: 'Eye spacing', low: 'close-set', best: 'ideal IPD', high: 'hammerhead' } },
    // Weight: genes set a starting point (0-4), then it drifts in play (up to 6). Cuts bring it down.
    { id: 'weight', key: 'W', n: 2, max: 6, m: ['opt', 1], f: ['opt', 2], mog: 'LEANMOGGED',
      mw: { name: 'Physique', low: 'skeletal', best: 'shredded', high: 'puffy face' }, fw: { name: 'Physique', low: 'skeletal', best: 'lean', high: 'puffy face' } },
    { id: 'gonial', key: 'Q', n: 2, max: 4, m: ['opt', 1], f: ['opt', 2], mog: 'ANGLEMOGGED',
      mw: { name: 'Gonial angle', low: 'Lego jaw', best: 'sharp angle', high: 'melted jaw' }, fw: { name: 'Gonial angle', low: 'Lego jaw', best: 'soft angle', high: 'melted jaw' } },
    { id: 'hairline', key: 'N', n: 2, max: 4, m: 'more', f: 'more', mog: 'HAIRLINEMOGGED',
      mw: { name: 'Hairline', low: 'Norwood 7', high: 'full hairline' }, fw: { name: 'Hairline', low: 'fivehead', high: 'full hairline' } },
    { id: 'midface', key: 'D', n: 2, max: 4, m: 'more', f: 'more', mog: 'MIDFACEMOGGED',
      mw: { name: 'Midface', low: 'horse face', high: 'compact midface' }, fw: { name: 'Midface', low: 'horse face', high: 'compact midface' } },
    { id: 'lips', key: 'V', n: 2, max: 4, m: ['opt', 1], f: 'more', mog: 'LIPMOGGED',
      mw: { name: 'Lips', low: 'no lips', best: 'just enough', high: 'filler era' }, fw: { name: 'Lips', low: 'thin lips', high: 'full lips' } },
    { id: 'frame', key: 'F', n: 2, max: 4, m: 'more', f: ['opt', 2], mog: 'FRAMEMOGGED',
      mw: { name: 'Frame', low: 'rectangle', high: 'V-taper' }, fw: { name: 'Frame', low: 'boxy', best: 'balanced', high: 'wasp waist' } },
  ];
  const LOOK = Object.fromEntries(LOOKS.map((c) => [c.id, c]));
  const ALL = LOOKS.map((c) => c.id);
  // Looks are discovered as you climb: the judges start with four and add more in each league.
  const UNLOCKS = [['jaw', 'clav', 'height', 'hair'], ['eyes', 'skin'], ['ipd', 'weight'], ['gonial', 'hairline'], ['midface', 'lips', 'frame'], []];
  const looksAt = (league) => UNLOCKS.slice(0, league + 1).flat();

  // ------------------------------------------------------------------ genes
  const graded = (c) => Array.from({ length: c.n }, (_, i) => ({ k: c.key + (i + 1), name: c.mw.name, dom: c.key, rec: c.key.toLowerCase(), look: c.id }));
  const GENES = [
    ...LOOKS.filter((c) => c.key).flatMap(graded),
    // Hair style: two plain genes. Small letters are rarer to see, so they look better.
    { k: 'R', name: 'Part', dom: 'R', rec: 'r', domW: 'swoop', recW: 'curtains' },
    { k: 'M', name: 'Back', dom: 'M', rec: 'm', domW: 'tidy back', recW: 'mullet' },
    // Color is just for fun and never scored.
    { k: 'P', name: 'Tone', dom: 'P', rec: 'p', domW: 'deeper', recW: 'lighter' },
    { k: 'L', name: 'Tone 2', dom: 'L', rec: 'l', domW: 'deeper', recW: 'lighter' },
    { k: 'A', name: 'Halo', dom: '*', rec: '-', domW: 'halo effect', recW: 'no halo', rare: true },
    // Sex: mothers pass an X, fathers an X or a Y. XY is male.
    { k: 'S', name: 'Sex', dom: 'Y', rec: 'X', domW: 'male', recW: 'female', sex: true },
  ];
  const G = Object.fromEntries(GENES.map((g) => [g.k, g]));
  const LOCI = Object.fromEntries(LOOKS.map((c) => [c.id, GENES.filter((g) => g.look === c.id).map((g) => g.k)]));

  // Skin tone: realistic-ish, light to deep, from how many big-letter copies of the two tone genes (0-4).
  // Never judged: every tone can hit Gigachad. Everyone can mog.
  const COLORS = {
    t0: { skin: '#f7dcc8', shade: '#d9ab8e', hair: '#8a5a2b', label: 'Porcelain' },
    t1: { skin: '#eebf9c', shade: '#cf946d', hair: '#5a3519', label: 'Light' },
    t2: { skin: '#cf9566', shade: '#a96e43', hair: '#3a2213', label: 'Golden' },
    t3: { skin: '#a2683f', shade: '#7c4a29', hair: '#2a180c', label: 'Brown' },
    t4: { skin: '#6b4128', shade: '#4a2a17', hair: '#2b1b10', label: 'Deep' },
  };

  const HAIRS = ['Swoop', 'Curtains', 'Mullet', 'Flow'];
  const FHAIRS = ['Side part', 'Curtain bangs', 'Wolf cut', 'Flow'];

  const words = (c, sex) => (sex === 'f' ? c.fw : c.mw);
  // One name per look for both sexes, so a mixed mog-off reads the same on both sides (the words for each end stay per sex).
  const catName = (c) => c.mw.name;
  const catWord = (c, sex, which) => words(c, sex)[which];
  const rule = (c, sex) => c[sex];

  // Looksmax tiers by PSL score. The joke is that these are made-up creatures graded by a made-up scale.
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
  // Raw looks from genes. Weight here is the genetic starting point; the game adds drift and cuts on top.
  function phen(g) {
    const curtains = hom(g, 'R'), mullet = hom(g, 'M');
    const hair = (curtains ? 1 : 0) + (mullet ? 1 : 0) + (curtains && mullet ? 1 : 0);
    const aura = g.A.includes('*');
    const color = 't' + count(g, ['P', 'L']);
    const sex = g.S.includes('Y') ? 'm' : 'f';
    const hairName = (sex === 'f' ? FHAIRS : HAIRS)[hair === 1 ? (curtains ? 1 : 2) : hair === 0 ? 0 : 3];
    const out = { sex, hair, curtains, mullet, hairName, color, aura };
    for (const c of LOOKS) if (c.key) out[c.id] = count(g, LOCI[c.id]);
    return out;
  }

  // Points for a raw value, and the most points a look can get, for one sex.
  const span = (c, sex) => { const r = rule(c, sex); return r === 'more' ? c.max : Math.max(r[1], c.max - r[1]); };
  const pts = (c, v, sex) => { const r = rule(c, sex); return r === 'more' ? v : span(c, sex) - Math.abs(v - r[1]); };
  const optOf = (c, sex) => { const r = rule(c, sex); return r === 'more' ? null : r[1]; };
  // bonus: { jaw: 1 } adds raw steps (gear), kept inside the look's range.
  const rawWith = (ph, id, bonus) => Math.max(0, Math.min(LOOK[id].max, ph[id] + ((bonus && bonus[id]) || 0)));
  // ph.farm: the aura-farming boost (0.03 = +3% to every look), earned by a mogglet, never inherited.
  const catScore = (ph, id, bonus) => Math.min(10, (pts(LOOK[id], rawWith(ph, id, bonus), ph.sex) / span(LOOK[id], ph.sex)) * 10 * (1 + (ph.farm || 0)));
  // Where a raw value sits: 'low', 'best' or 'high', for labels.
  const catSpot = (c, v, sex) => {
    const o = optOf(c, sex);
    if (o == null) return v / c.max >= 0.75 ? 'high' : v / c.max <= 0.25 ? 'low' : '';
    return v === o ? 'best' : v >= o + Math.max(1, Math.round((c.max - o) / 2)) ? 'high' : v <= o - Math.max(1, Math.round(o / 2)) ? 'low' : '';
  };
  const AURA_BONUS = 0.8;
  // Every look's points span divides 120, so a looks total is a whole number of 1/120ths: exact, no float drift.
  const UNIT = 120;
  const finalScore = (t, aura, n, farm) => Math.min(10, Math.round(((t * 10) / (UNIT * n) * (1 + (farm || 0)) + (aura ? AURA_BONUS : 0)) * 10) / 10);
  const lookUnits = (ph, id) => pts(LOOK[id], ph[id], ph.sex) * (UNIT / span(LOOK[id], ph.sex));
  // PSL: the average of the looks being judged (all of them unless a list is given).
  const mogScore = (ph, looks) => { const ls = looks || ALL; return finalScore(ls.reduce((n, id) => n + lookUnits(ph, id), 0), ph.aura, ls.length, ph.farm); };

  // A random genotype. good: how good the genes lean (0.5 is an average mogglet). For each look the odds of a
  // big-letter copy move from a coin flip toward that sex's best: the top for 'more', the optimum for sweet spots.
  function randomGenes(good, auraChance, sex) {
    const g = {};
    const s2 = sex || (rand() < 0.5 ? 'm' : 'f');
    for (const gene of GENES) {
      if (gene.sex) { g.S = ['X', s2 === 'm' ? 'Y' : 'X']; continue; }
      if (gene.rare) { g[gene.k] = ['-', rand() < (auraChance || 0) ? '*' : '-']; continue; }
      let p;
      if (gene.look) {
        const c = LOOK[gene.look], o = optOf(c, s2), geneMax = c.n * 2;
        p = o == null ? good : 0.5 + (Math.min(1, o / geneMax) - 0.5) * Math.min(1, good * 1.4);
      } else p = gene.k === 'R' || gene.k === 'M' ? 0.6 + (good - 0.5) * -0.6 : gene.k === 'P' || gene.k === 'L' ? 0.5 : 0.42;
      g[gene.k] = [0, 0].map(() => (rand() < p ? gene.dom : gene.rec));
    }
    return g;
  }
  // A genotype whose PSL (over the given looks) falls inside [lo, hi]. Used for rivals and starters.
  function genesInBand(lo, hi, auraChance, sex, looks) {
    const mid = (lo + hi) / 2;
    let best = null, bestD = Infinity;
    for (let tries = 0; tries < 800; tries++) {
      const good = Math.max(0.05, Math.min(0.98, mid / 10 + (tries % 5 - 2) * 0.04));
      const g = randomGenes(good, auraChance, sex);
      const s = mogScore(phen(g), looks);
      if (s >= lo && s <= hi) return g;
      const d = Math.abs(s - mid);
      if (d < bestD) { best = g; bestD = d; }
    }
    return best;
  }

  // Mutation odds per egg: a halo, else one graded gene copy glitches.
  const MUT_HALO = 0.012, MUT_GLITCH = 0.04;
  const GRADED = GENES.filter((x) => x.look);

  // One egg's genes from two parents, with a small chance of a mutation. boost multiplies mutation odds.
  function inherit(gm, gd, boost) {
    const g = {};
    for (const gene of GENES) g[gene.k] = [pick(gm[gene.k]), pick(gd[gene.k])];
    g.S = ['X', rand() < 0.5 ? 'Y' : 'X'];
    let mutation = null;
    const b = boost ?? 1;
    if (rand() < MUT_HALO * b) { g.A[int(2)] = '*'; mutation = 'Halo effect mutation'; }
    else if (rand() < MUT_GLITCH * b) {
      const gene = pick(GRADED), i = int(2);
      g[gene.k][i] = g[gene.k][i] === gene.dom ? gene.rec : gene.dom;
      mutation = `${gene.name} gene glitched ${g[gene.k][i] === gene.dom ? 'up (a lucky mutation)' : 'down (an unlucky mutation)'}`;
    }
    return { g, mutation };
  }

  // Exact chance that one egg from these parents reaches a PSL score over the given looks, mutations included.
  // Graded looks add up, so each gene's copies are worked out on their own and combined.
  function eggOdds(gm, gd, minScore, looks, boost) {
    const ls = looks || ALL, MH = MUT_HALO * (boost ?? 1), MG_ = MUT_GLITCH * (boost ?? 1);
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
    // Distribution of the looks total (in 1/120ths) for one sex, with an optional glitched gene copy.
    const totals = (sex, gk, flip) => {
      let sum = new Map([[0, 1]]);
      for (const id of ls) {
        const c = LOOK[id], unit = UNIT / span(c, sex);
        const d = id === 'hair' ? hairD : LOCI[id].reduce((acc, k) => conv(acc, locus(k, k === gk ? flip : -1)), [1]);
        const next = new Map();
        for (const [t, pt] of sum) d.forEach((pv, v) => { if (pv) { const k = t + pts(c, v, sex) * unit; next.set(k, (next.get(k) || 0) + pt * pv); } });
        sum = next;
      }
      return sum;
    };
    const share = (pm) => pm.filter((a) => a === '*').length / 2;
    const pHalo = 1 - (1 - share(gm.A)) * (1 - share(gd.A));
    const hits = (sum, halo) => { let p = 0; for (const [t, pt] of sum) p += pt * ((1 - halo) * (finalScore(t, false, ls.length) >= minScore) + halo * (finalScore(t, true, ls.length) >= minScore)); return p; };
    // Eggs are boys or girls 50/50, and the best looks differ by sex, so average the two.
    return ['m', 'f'].reduce((acc, sex) => {
      const plain = totals(sex, null, -1);
      const plainHit = hits(plain, pHalo);
      let glitch = 0;
      for (const gene of GRADED) {
        const judged = ls.includes(gene.look);
        for (const flip of [0, 1]) glitch += (judged ? hits(totals(sex, gene.k, flip), pHalo) : plainHit) / (GRADED.length * 2);
      }
      return acc + 0.5 * (MH * hits(plain, 1) + (1 - MH) * (MG_ * glitch + (1 - MG_) * plainHit));
    }, 0);
  }

  const Genes = {
    GENES, G, LOOKS, LOOK, ALL, UNLOCKS, LOCI, COLORS, HAIRS, FHAIRS, TIERS, AURA_BONUS, MUT_HALO, MUT_GLITCH,
    // Older names kept for callers: CATS/CAT are the looks.
    CATS: LOOKS, CAT: LOOK,
    setRng, phen, catScore, catSpot, span, pts, optOf, mogScore, tierOf, tierName, catName, catWord, looksAt,
    randomGenes, genesInBand, inherit, eggOdds,
  };
  root.MG = root.MG || {};
  root.MG.Genes = Genes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
