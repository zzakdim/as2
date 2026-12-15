// Good Genes genetics: genes, looks, what the player can know, odds and inheritance.
// Pure logic with no DOM. Random numbers come from setRng (seeded per season), and locked genes from `unlocked`.
(function (root) {
  'use strict';
  let rand = Math.random;
  function setRng(fn) { rand = fn; }
  const int = (n) => Math.floor(rand() * n);
  const pick = (a) => a[int(a.length)];

  // ------------------------------------------------------------------ genes
  // Each gene: dominant and recessive letter, and what each copy means in plain words.
  const GENES = [
    { k: 'E', name: 'Red', dom: 'E', rec: 'e', domW: 'normal color', recW: 'red' },
    { k: 'B', name: 'Color', dom: 'B', rec: 'b', domW: 'black', recW: 'chocolate' },
    { k: 'D', name: 'Dilute', dom: 'D', rec: 'd', domW: 'rich color', recW: 'soft color' },
    { k: 'S', name: 'Spots', dom: 'S', rec: 's', domW: 'solid', recW: 'spotted' },
    { k: 'L', name: 'Coat', dom: 'L', rec: 'l', domW: 'short coat', recW: 'fluffy coat' },
    { k: 'U', name: 'Ears', dom: 'U', rec: 'u', domW: 'pointy ears', recW: 'floppy ears' },
    { k: 'N', name: 'Eyes', dom: 'N', rec: 'n', domW: 'brown eyes', recW: 'blue eyes' },
    { k: 'Z1', name: 'Size A', dom: 'Z', rec: 'z', domW: 'big', recW: 'small', add: true },
    { k: 'Z2', name: 'Size B', dom: 'Z', rec: 'z', domW: 'big', recW: 'small', add: true },
    { k: 'X', name: 'Sparkle', dom: '*', rec: '-', domW: 'sparkle', recW: 'no sparkle', rare: true },
    { k: 'W', name: 'Wild', dom: '~', rec: '-', domW: 'wild', recW: 'tame', rare: true },
  ];
  const G = Object.fromEntries(GENES.map((g) => [g.k, g]));
  // New players start with three genes. The Gene Lab unlocks the rest between seasons with banked coins.
  const START_GENES = ['B', 'L', 'U'];
  const LAB = [
    { genes: ['E'], name: 'Red', text: 'Red and golden coats, and a gene that hides black.', cost: 30 },
    { genes: ['S'], name: 'Spots', text: 'White coats with patches.', cost: 45 },
    { genes: ['D'], name: 'Dilute', text: 'Blue, lilac and cream coats.', cost: 60 },
    { genes: ['N'], name: 'Blue eyes', text: 'Bright blue eyes.', cost: 75 },
    { genes: ['Z1', 'Z2'], name: 'Size', text: 'Tiny to big pups from two genes that add up.', cost: 90 },
    { genes: ['X', 'W'], name: 'Mutations', text: 'Sparkle coats and the wild gene with its random quirks.', cost: 110 },
  ];
  const unlocked = new Set(START_GENES);
  function setUnlocked(keys) { unlocked.clear(); keys.forEach((k) => unlocked.add(k)); }
  const on = (k) => unlocked.has(k);
  const ACTIVE = () => GENES.filter((g) => on(g.k));
  const COATS = {
    black: { fur: '#3a3542', light: '#6f697a', label: 'Black' },
    chocolate: { fur: '#7b4a2d', light: '#bd8660', label: 'Chocolate' },
    blue: { fur: '#8590a8', light: '#cdd3e0', label: 'Blue' },
    lilac: { fur: '#b89cad', light: '#ead9e3', label: 'Lilac' },
    red: { fur: '#e3923f', light: '#fde4bf', label: 'Red' },
    cream: { fur: '#efd6a6', light: '#fff8ea', label: 'Cream' },
  };
  const SIZES = ['Tiny', 'Small', 'Medium', 'Large', 'Big'];
  // The wild gene rolls one of these for every puppy that gets it, fresh each time.
  const QUIRKS = [
    { id: 'brows', name: 'Bushy brows', f: (l) => { l.brows = true; } },
    { id: 'beard', name: 'Wizard beard', f: (l) => { l.beard = true; } },
    { id: 'mask', name: 'Snow mask', f: (l) => { l.marks = [...l.marks, 'huskymask']; l.light = '#ffffff'; } },
    { id: 'blaze', name: 'White blaze', f: (l) => { l.marks = [...l.marks, 'blaze']; l.light = '#ffffff'; } },
    { id: 'ruff', name: 'Lion ruff', f: (l) => { l.ruff = true; } },
    { id: 'lashes', name: 'Long lashes', f: (l) => { l.eyes = 'lashes'; } },
    { id: 'curls', name: 'Curly coat', f: (l) => { l.marks = [...l.marks, 'curls']; l.tail = 'pompom'; } },
    { id: 'saddle', name: 'Dark saddle', f: (l) => { l.marks = [...l.marks, 'saddle']; l.dark = l.dark || '#2e2730'; } },
    { id: 'wink', name: 'Cheeky wink', f: (l) => { l.eyes = 'wink'; l.mouth = 'smug'; } },
    { id: 'topknot', name: 'Topknot bow', f: (l) => { l.marks = [...l.marks, 'topknot']; } },
  ];

  // Locked genes are still carried, hidden, but they don't show until the gene is discovered or unlocked.
  function phen(g) {
    const hom = (k) => on(k) && g[k][0] === G[k].rec && g[k][1] === G[k].rec;
    const ee = hom('E'), bb = hom('B'), dd = hom('D');
    const coat = ee ? (dd ? 'cream' : 'red') : bb ? (dd ? 'lilac' : 'chocolate') : (dd ? 'blue' : 'black');
    const size = on('Z1') ? [...g.Z1, ...g.Z2].filter((a) => a === 'Z').length : 2;
    return { coat, spotted: hom('S'), fluffy: hom('L'), floppy: hom('U'), blue: hom('N'), size, sparkle: on('X') && g.X.includes('*'), wild: on('W') && g.W.includes('~') };
  }
  // Would this genotype show a locked gene, if that gene were on? Returns the gene key or null.
  function hiddenShow(g) {
    for (const k of ['E', 'D', 'S', 'N']) if (!on(k) && g[k][0] === G[k].rec && g[k][1] === G[k].rec) return k;
    if (!on('Z1')) { const n = [...g.Z1, ...g.Z2].filter((a) => a === 'Z').length; if (n === 0 || n === 4) return 'Z1'; }
    return null;
  }

  // Wishes families can make. need(): which recessive alleles must exist in the kennel for it to be possible.
  const WISHES = [
    { id: 'black', text: 'Black', d: 1, coat: 1, t: (p) => p.coat === 'black' },
    { id: 'red', text: 'Red', d: 1, coat: 1, t: (p) => p.coat === 'red', need: ['e'] },
    { id: 'chocolate', text: 'Chocolate', d: 2, coat: 1, t: (p) => p.coat === 'chocolate', need: ['b'] },
    { id: 'blue', text: 'Blue coat', d: 2, coat: 1, t: (p) => p.coat === 'blue', need: ['d'] },
    { id: 'cream', text: 'Cream', d: 3, coat: 1, t: (p) => p.coat === 'cream', need: ['e', 'd'] },
    { id: 'lilac', text: 'Lilac', d: 4, coat: 1, t: (p) => p.coat === 'lilac', need: ['b', 'd'] },
    { id: 'fluffy', text: 'Fluffy', d: 2, grp: 'coat', t: (p) => p.fluffy, need: ['l'] },
    { id: 'short', text: 'Short coat', d: 1, grp: 'coat', t: (p) => !p.fluffy },
    { id: 'floppy', text: 'Floppy ears', d: 1, grp: 'ears', t: (p) => p.floppy, need: ['u'] },
    { id: 'pointy', text: 'Pointy ears', d: 1, grp: 'ears', t: (p) => !p.floppy },
    { id: 'spotted', text: 'Spotted', d: 2, grp: 'spots', t: (p) => p.spotted, need: ['s'] },
    { id: 'blueeyes', text: 'Blue eyes', d: 3, grp: 'eyes', t: (p) => p.blue, need: ['n'] },
    { id: 'tiny', text: 'Tiny', d: 2, grp: 'size', t: (p) => p.size <= 1, need: ['z'] },
    { id: 'big', text: 'Big', d: 2, grp: 'size', t: (p) => p.size >= 3 },
  ];
  const W = Object.fromEntries(WISHES.map((w) => [w.id, w]));
  // Gene wishes need proof: the pup's copies of that gene must be known (papers or a DNA test).
  const ALLELE_GENE = { e: 'E', b: 'B', d: 'D', s: 'S', l: 'L', u: 'U', n: 'N', z: 'Z1', '~': 'W' };
  const carrier = (k) => (ph, g) => g && g[k].includes(G[k].rec) && g[k].includes(G[k].dom);
  const pure = (k) => (ph, g) => g && g[k][0] === G[k].dom && g[k][1] === G[k].dom;
  WISHES.push(
    { id: 'wild', text: 'Wild quirk', d: 3, grp: 'wild', t: (p) => p.wild, need: ['~'], rep: 2 },
    { id: 'c-b', text: 'Carries chocolate', d: 3, grp: 'gB', gene: 'B', t: carrier('B'), need: ['b'], rep: 2 },
    { id: 'c-l', text: 'Carries fluffy', d: 3, grp: 'gL', gene: 'L', t: carrier('L'), need: ['l'], rep: 2 },
    { id: 'c-n', text: 'Carries blue eyes', d: 3, grp: 'gN', gene: 'N', t: carrier('N'), need: ['n'], rep: 2 },
    { id: 'c-s', text: 'Carries spots', d: 3, grp: 'gS', gene: 'S', t: carrier('S'), need: ['s'], rep: 2 },
    { id: 'p-u', text: 'Pure pointy ears', d: 3, grp: 'gU', gene: 'U', t: pure('U'), rep: 3 },
    { id: 'p-e', text: 'No hidden red', d: 3, grp: 'gE', gene: 'E', t: pure('E'), rep: 3 },
  );
  WISHES.forEach((w) => { W[w.id] = w; });
  const proven = (p, k) => p.tested.has(k) || (() => { const kn = knowledge(p)[k]; return kn[0] && kn[1]; })();
  const looksOk = (req, p) => req.wishes.every((id) => W[id].t(p.ph, p.g));
  const wishOk = (req, p) => looksOk(req, p) && req.wishes.every((id) => !W[id].gene || proven(p, W[id].gene));
  const needsProof = (req, p) => looksOk(req, p) && !wishOk(req, p);

  function randomFounderGenes() {
    const g = {};
    for (const gene of GENES) {
      // A locked gene is the same in every pup, so it never changes a look.
      if (!on(gene.k) && gene.rare) { g[gene.k] = ['-', '-']; continue; }
      if (gene.rare) { g[gene.k] = ['-', gene.k === 'W' && rand() < 0.15 ? '~' : '-']; continue; }
      const recP = gene.add ? 0.5 : 0.42;
      g[gene.k] = [0, 0].map(() => (rand() < recP ? gene.rec : gene.dom));
    }
    return g;
  }

  const lookKey = (p) => [p.ph.coat, p.ph.spotted, p.ph.fluffy, p.ph.floppy, p.ph.blue, p.ph.size].join('|');
  // What the player knows of each gene copy: [allele|null, allele|null]. Founders and tested pups know everything.
  function knowledge(p) {
    const out = {};
    for (const gene of GENES) {
      const k = gene.k, real = p.g[k];
      if (p.tested.has(k)) { out[k] = real.slice(); continue; }
      const kn = [null, null];
      // From each parent: a parent known to carry two of the same copy can only pass that copy on.
      if (p.parents) p.parents.forEach((par, i) => { const pk = knowledge(par)[k]; if (pk[0] && pk[0] === pk[1]) kn[i] = pk[0]; });
      out[k] = kn;
    }
    // What the look shows.
    const ph = p.ph, setAll = (k, a) => { out[k] = [a, a]; };
    const showDom = (k) => { const kn = out[k], d = G[k].dom, r = G[k].rec; if (kn[0] === r) kn[1] = d; else if (kn[1] === r) kn[0] = d; else if (!kn.includes(d)) { if (kn[0] == null) kn[0] = d; else kn[1] = d; } };
    if (ph.coat === 'red' || ph.coat === 'cream') setAll('E', 'e'); else showDom('E');
    if (ph.coat === 'chocolate' || ph.coat === 'lilac') setAll('B', 'b'); else if (ph.coat === 'black' || ph.coat === 'blue') showDom('B');
    if (['blue', 'lilac', 'cream'].includes(ph.coat)) setAll('D', 'd'); else showDom('D');
    ph.spotted ? setAll('S', 's') : showDom('S');
    ph.fluffy ? setAll('L', 'l') : showDom('L');
    ph.floppy ? setAll('U', 'u') : showDom('U');
    ph.blue ? setAll('N', 'n') : showDom('N');
    if (ph.size === 0) { setAll('Z1', 'z'); setAll('Z2', 'z'); }
    if (ph.size === 4) { setAll('Z1', 'Z'); setAll('Z2', 'Z'); }
    ph.sparkle ? showDom('X') : setAll('X', '-');
    ph.wild ? showDom('W') : setAll('W', '-');
    for (const k of p.tested) out[k] = p.g[k].slice();
    return out;
  }
  const fullyKnown = (p) => { const k = knowledge(p); return ACTIVE().every((g) => k[g.k][0] && k[g.k][1]); };

  // A genotype consistent with what is known (unknown copies filled in at random, rejecting ones that break the look).
  function guessGenes(p) {
    const kn = knowledge(p);
    for (let tries = 0; tries < 60; tries++) {
      const g = {};
      for (const gene of GENES) g[gene.k] = kn[gene.k].map((a) => a || (gene.rare ? '-' : rand() < 0.5 ? gene.dom : gene.rec));
      const ph = phen(g);
      if (lookKey({ ph }) === lookKey(p) && ph.sparkle === p.ph.sparkle && ph.wild === p.ph.wild) return g;
    }
    return p.g; // never shown; only a fallback
  }

  // Exact chance that a puppy of these genotypes fits a set of wishes (mutations aside).
  function exactOdds(gm, gd, wishes) {
    const keys = GENES.map((g) => g.k);
    let total = 0;
    const child = {};
    (function rec(i, pr) {
      if (i === keys.length) { if (wishes.every((id) => W[id].t(phen(child), child))) total += pr; return; }
      const k = keys[i];
      const used = wishes.some((id) => geneUse(id).includes(k));
      if (!used) { child[k] = [gm[k][0], gd[k][0]]; rec(i + 1, pr); return; }
      for (const a of gm[k]) for (const b of gd[k]) { child[k] = [a, b]; rec(i + 1, pr / 4); }
    })(0, 1);
    return total;
  }
  function geneUse(id) {
    const w = W[id];
    if (w.coat) return ['E', 'B', 'D'];
    if (w.gene) return [w.gene];
    if (w.grp === 'wild') return ['W'];
    return { coat: ['L'], ears: ['U'], spots: ['S'], eyes: ['N'], size: ['Z1', 'Z2'] }[w.grp];
  }
  // One puppy's genes from two parents, with the chance of a mutation. boost multiplies mutation odds.
  function inherit(gm, gd, boost) {
    const g = {};
    for (const gene of GENES) g[gene.k] = [pick(gm[gene.k]), pick(gd[gene.k])];
    let mutation = null;
    if (on('X') && rand() < 0.01 * boost) { g.X[int(2)] = '*'; mutation = 'Sparkle mutation'; }
    else if (on('W') && rand() < 0.02 * boost) { g.W[int(2)] = '~'; mutation = 'Wild gene mutation'; }
    else if (rand() < 0.03 * boost) {
      const gene = pick(ACTIVE().filter((x) => !x.rare)), i = int(2);
      g[gene.k][i] = g[gene.k][i] === gene.dom ? gene.rec : gene.dom;
      mutation = `${gene.name} gene changed`;
    }
    return { g, mutation };
  }

  const Genes = {
    GENES, G, START_GENES, LAB, COATS, SIZES, QUIRKS, WISHES, W, ALLELE_GENE,
    unlocked, setUnlocked, on, ACTIVE, setRng,
    phen, hiddenShow, lookKey, proven, looksOk, wishOk, needsProof,
    knowledge, fullyKnown, guessGenes, exactOdds, geneUse, randomFounderGenes, inherit,
  };
  root.GG = root.GG || {};
  root.GG.Genes = Genes;
  if (typeof module !== 'undefined' && module.exports) module.exports = Genes;
})(typeof globalThis !== 'undefined' ? globalThis : this);
