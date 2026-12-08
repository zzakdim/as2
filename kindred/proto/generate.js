// Builds the level pack: node kindred/proto/generate.js [--plan]
// Each chapter (trip) has LEVELS_PER_CHAPTER levels. For each level the spec comes from one smooth
// difficulty curve over the whole pack; categories rotate so every category of the chapter gets used
// about equally. Many seeds are dealt per level; only deals the solver proves winnable are kept, and
// of those the one whose casual "stuck rate" is closest to the target wins.
const fs = require('fs');
const path = require('path');
const E = require('./engine');
const { CHAPTERS } = require('./decks');

const LEVELS_PER_CHAPTER = 10;
const SEEDS_PER_LEVEL = 40;

const lerp = (a, b, t) => a + (b - a) * t;

// difficulty spec for level index i of n (0-based)
function spec(i, n) {
  const t = n <= 1 ? 0 : i / (n - 1);
  if (i === 0) return { cats: 2, sizes: [3, 3], trays: 2, cols: 3, depth: [1, 2, 2], stuck: [0, 0] }; // first-run lesson
  if (i === 1) return { cats: 3, sizes: [3, 4], trays: 2, cols: 3, depth: [1, 2, 3], stuck: [0, 10] };
  const cats = Math.round(lerp(3, 7, Math.pow(t, 0.8)));
  const lo = Math.round(lerp(3, 5, t));
  const hi = Math.round(lerp(4, 7, t));
  const cols = 4; // four piles keep the cards wide enough for big type
  const trays = cats <= 4 ? 2 : 3;
  const maxDepth = Math.round(lerp(3, 7, t));
  const depth = Array.from({ length: cols }, (_, j) => Math.max(1, Math.min(maxDepth, 1 + Math.round((j * (maxDepth - 1)) / (cols - 1)))));
  // breather every 5th level: a level that feels easy after a hard one
  const breather = i % 5 === 4;
  const target = breather ? [0, 10] : [Math.round(lerp(5, 25, t)), Math.round(lerp(20, 55, t))];
  return { cats: breather ? Math.max(3, cats - 1) : cats, sizes: [lo, hi], trays, cols, depth, stuck: target };
}

function shuffle(a, rng) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const norm = (w) => w.toLowerCase().replace(/[^a-z]/g, '');

// choose categories for one level: least used first, no clashes, no shared words
function pickCats(chapter, k, used, rng) {
  const order = shuffle(chapter.cats.slice(), rng).sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0));
  const chosen = [];
  for (const c of order) {
    if (chosen.length === k) break;
    if (chosen.some((o) => (o.clash || []).includes(c.id) || (c.clash || []).includes(o.id))) continue;
    chosen.push(c);
  }
  if (chosen.length < k) throw new Error(`${chapter.id}: cannot pick ${k} compatible categories`);
  for (const c of chosen) used[c.id] = (used[c.id] || 0) + 1;
  return chosen;
}

function pickWords(chosen, sizes, rng) {
  // a word that appears (normalized) in two chosen categories is dropped from both
  const count = {};
  for (const c of chosen) for (const w of new Set(c.words.map(norm))) count[w] = (count[w] || 0) + 1;
  return chosen.map((c) => {
    const pool = shuffle(c.words.filter((w) => count[norm(w)] === 1), rng);
    const n = Math.min(pool.length, sizes[0] + Math.floor(rng() * (sizes[1] - sizes[0] + 1)));
    return { id: c.id, name: c.name, words: pool.slice(0, n) };
  });
}

function deal(cats, sp, rng) {
  const cards = [];
  cats.forEach((c, ci) => {
    cards.push('c' + ci);
    c.words.forEach((_, wi) => cards.push(`w${ci}.${wi}`));
  });
  shuffle(cards, rng);
  const cols = [];
  const down = [];
  for (const d of sp.depth) {
    cols.push(cards.splice(0, d));
    down.push(d - 1);
  }
  return { cats, trays: sp.trays, cols, down, deck: cards };
}

function build({ plan = false } = {}) {
  const n = CHAPTERS.length * LEVELS_PER_CHAPTER;
  const levels = [];
  CHAPTERS.forEach((ch, chi) => {
    const used = {};
    for (let k = 0; k < LEVELS_PER_CHAPTER; k++) {
      const i = chi * LEVELS_PER_CHAPTER + k;
      const sp = spec(i, n);
      if (plan) { console.log(i + 1, ch.id, JSON.stringify(sp)); continue; }
      const rng = E.rngFrom(1000 + i * 7919);
      const chosen = pickWords(pickCats(ch, sp.cats, used, rng), sp.sizes, rng);
      let best = null;
      for (let s = 0; s < SEEDS_PER_LEVEL; s++) {
        const lvl = deal(chosen, sp, E.rngFrom(i * 1000 + s + 1));
        const r = E.solve(lvl, 60000);
        if (r.solvable !== true) continue;
        const stuck = E.stuckRate(lvl, 40, s + 1);
        const mid = (sp.stuck[0] + sp.stuck[1]) / 2;
        const off = stuck < sp.stuck[0] || stuck > sp.stuck[1] ? 100 + Math.abs(stuck - mid) : Math.abs(stuck - mid);
        if (!best || off < best.off) best = { lvl, stuck, off, steps: r.path.length };
        if (off < 3) break;
      }
      if (!best) throw new Error(`level ${i + 1}: no solvable deal`);
      levels.push({ n: i + 1, chapter: ch.id, ...best.lvl, stuck: best.stuck, steps: best.steps });
      console.log(`${String(i + 1).padStart(2)} ${ch.id.padEnd(8)} cats ${chosen.length} cards ${chosen.reduce((a, c) => a + c.words.length + 1, 0)} trays ${sp.trays} stuck ${best.stuck}% (want ${sp.stuck.join('-')}) steps ${best.steps}`);
    }
  });
  if (plan) return;
  const chapters = CHAPTERS.map((c) => ({ id: c.id, name: c.name, levels: LEVELS_PER_CHAPTER }));
  const pack = { chapters, levels };
  fs.writeFileSync(path.join(__dirname, 'levels.json'), JSON.stringify(pack));
  fs.writeFileSync(path.join(__dirname, 'levels.js'), '// generated by generate.js\nwindow.KINDRED_PACK = ' + JSON.stringify(pack) + ';\n');
  console.log(`wrote ${levels.length} levels`);
}

if (require.main === module) build({ plan: process.argv.includes('--plan') });
module.exports = { spec, pickCats, pickWords, deal };
