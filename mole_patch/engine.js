// Mole Patch engine: logic solver, difficulty grading and level generator.
// Shared by the game page (window.MoleEngine) and the level builder (require('./engine.js')).
(function (root) {
  const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], GLYPHS = "ABCDEFGHIJ";

  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function* subsets(arr, k, start = 0, pre = []) {
    if (pre.length === k) { yield pre; return; }
    for (let i = start; i < arr.length; i++) yield* subsets(arr, k, i + 1, [...pre, arr[i]]);
  }
  const numList = a => a.map(v => v + 1).join(", ");
  // Hint sentences are English templates with {names}; the game page sets api.tr to its translator.
  const tr = (s, v) => (api.tr ? api.tr(s, v) : s.replace(/\{(\w+)\}/g, (_, k) => v[k]));
  const conflictIdx = (n, beds, a, b) => {
    const ay = Math.floor(a / n), ax = a % n, by = Math.floor(b / n), bx = b % n;
    return ay === by || ax === bx || beds[ay][ax] === beds[by][bx] || (Math.abs(ay - by) < 2 && Math.abs(ax - bx) < 2);
  };

  const clone = st => ({ ...st, open: st.open.slice(), mole: st.mole.slice() });

  // ---------- one deduction step ----------
  // state: { n, beds, open: Uint8Array (square may still hold a mole), mole: Uint8Array }
  // Steps are tried easiest-first, and each carries a grade:
  // 1 one open square left · 2 one bed in one line (or one line in one bed) · 3 "nowhere to go"
  // 4 two-way squeeze · 5 three-or-more-way squeeze · 6 short what-if chain (see chainStep)
  function units(n, beds) {
    const u = [];
    for (let i = 0; i < n; i++) {
      const r = [], c = [], b = [];
      for (let j = 0; j < n; j++) { r.push(i * n + j); c.push(j * n + i); }
      for (let k = 0; k < n * n; k++) if (beds[Math.floor(k / n)][k % n] === i) b.push(k);
      u.push({ kind: "row", i, name: tr("Row {k}", { k: i + 1 }), cells: r }, { kind: "col", i, name: tr("Column {k}", { k: i + 1 }), cells: c }, { kind: "bed", i, name: tr("Bed {k}", { k: GLYPHS[i] }), cells: b });
    }
    return u;
  }
  function liveUnits({ n, beds, open, mole }) {
    return units(n, beds).filter(u => !u.cells.some(c => mole[c])).map(u => ({ ...u, open: u.cells.filter(c => open[c]) }));
  }
  function logicStep(st) {
    const { n, beds, open } = st;
    const live = liveUnits(st);
    if (live.some(u => !u.open.length)) return { type: "stuck" };
    for (const u of live) if (u.open.length === 1)
      return { type: "place", g: 1, cells: [u.open[0]], why: [u], text: tr("{u} has only one open square left, so the mole is there. Double-tap it.", { u: u.name }) };
    const liveBeds = live.filter(u => u.kind === "bed"), bedOf = c => beds[Math.floor(c / n)][c % n];
    const squeeze = size => {
      for (const kind of ["row", "col"]) {
        const lineOf = c => kind === "row" ? Math.floor(c / n) : c % n, rows = kind === "row";
        for (const sub of subsets(liveBeds, size)) {
          const L = [...new Set(sub.flatMap(b => b.open.map(lineOf)))].sort((a, b) => a - b);
          if (L.length !== size) continue;
          const ids = new Set(sub.map(b => b.i)), kill = [];
          for (let c = 0; c < n * n; c++) if (open[c] && L.includes(lineOf(c)) && !ids.has(bedOf(c))) kill.push(c);
          if (kill.length) return { cells: kill, why: [...sub, ...L.map(i => ({ kind, i }))], text: size === 1
            ? tr(rows ? "{b} fits only in row {k}, so the rest of that row is empty." : "{b} fits only in column {k}, so the rest of that column is empty.", { b: sub[0].name, k: L[0] + 1 })
            : tr(rows ? "{b} fit only in rows {k}, so no other bed can use those rows." : "{b} fit only in columns {k}, so no other bed can use those columns.", { b: sub.map(b => b.name).join(", "), k: numList(L) }) };
        }
        for (const sub of subsets(live.filter(u => u.kind === kind), size)) {
          const B = [...new Set(sub.flatMap(l => l.open.map(bedOf)))].sort((a, b) => a - b);
          if (B.length !== size) continue;
          const ids = new Set(sub.map(l => l.i)), kill = [];
          for (let c = 0; c < n * n; c++) if (open[c] && B.includes(bedOf(c)) && !ids.has(lineOf(c))) kill.push(c);
          if (kill.length) return { cells: kill, why: [...sub, ...B.map(i => ({ kind: "bed", i }))], text: size === 1
            ? tr("{u} only touches bed {b}, so the rest of that bed is empty.", { u: sub[0].name, b: GLYPHS[B[0]] })
            : tr(rows ? "Rows {k} only touch beds {b}, so the rest of those beds is empty." : "Columns {k} only touch beds {b}, so the rest of those beds is empty.", { k: numList(sub.map(l => l.i)), b: B.map(k => GLYPHS[k]).join(", ") }) };
        }
      }
      return null;
    };
    let sq = squeeze(1);
    if (sq) return { type: "elim", g: 2, ...sq };
    for (let c = 0; c < n * n; c++) {
      if (!open[c]) continue;
      for (const v of live) if (!v.cells.includes(c) && v.open.every(o => conflictIdx(n, beds, c, o)))
        return { type: "elim", g: 3, cells: [c], why: [v], text: tr("A mole here would leave {u} with nowhere to go, so it gets an X.", { u: v.name }) };
    }
    for (let size = 2; size < liveBeds.length; size++) if ((sq = squeeze(size))) return { type: "elim", g: size === 2 ? 4 : 5, ...sq };
    const chain = chainStep(st);
    if (chain) return { type: "elim", g: 6, ...chain };
    return null;
  }
  // Grade 6, a short "what if": a mole here would force one or two other moles (each the last open square
  // of its row, column or bed), and then some row, column or bed would have nowhere to go.
  // Grade 3 is the same idea with no forced moles in between.
  const MAX_CHAIN = 2;

  function chainStep(st) {
    const { n, open } = st;
    for (let c = 0; c < n * n; c++) {
      if (!open[c]) continue;
      const alt = clone(st); place(alt, c);
      const forced = [];
      for (;;) {
        const live = liveUnits(alt), dead = live.find(u => !u.open.length);
        if (dead) {
          if (!forced.length) break; // a grade 3 step; logicStep already looked for those
          const via = forced.map(([u, m]) => tr("{u} would need its mole at row {r}, column {c}", { u: u.name, r: Math.floor(m / n) + 1, c: m % n + 1 })).join(tr(", then "));
          return { cells: [c], chain: forced.length, why: [dead, ...forced.map(([u]) => u)],
            text: tr("Suppose a mole were here: {via}, and that leaves {u} with nowhere to go. So this square gets an X.", { via, u: dead.name }) };
        }
        if (forced.length >= MAX_CHAIN) break;
        const single = live.find(u => u.open.length === 1);
        if (!single) break;
        forced.push([single, single.open[0]]); place(alt, single.open[0]);
      }
    }
    return null;
  }
  function place(st, m) {
    const { n, beds, open, mole } = st;
    mole[m] = 1; open[m] = 0;
    for (let c = 0; c < n * n; c++) if (open[c] && conflictIdx(n, beds, m, c)) open[c] = 0;
  }
  function applyLogic(st, step) {
    if (step.type === "place") place(st, step.cells[0]);
    else step.cells.forEach(c => st.open[c] = 0);
  }
  const freshState = (n, beds) => ({ n, beds, open: new Uint8Array(n * n).fill(1), mole: new Uint8Array(n * n) });
  const placedCount = st => st.mole.reduce((a, b) => a + b, 0);

  // Run logic until solved or stuck. Returns { done, stuck, hardest, hardSteps, squeezes }.
  // hardSteps counts grade 3+ steps; squeezes counts grade 4+ steps, the ones that actually stop a player.
  function runLogic(st) {
    let hardest = 0, hardSteps = 0, squeezes = 0;
    for (;;) {
      if (placedCount(st) === st.n) return { done: true, hardest, hardSteps, squeezes };
      const step = logicStep(st);
      if (!step || step.type === "stuck") return { done: false, stuck: step?.type === "stuck", hardest, hardSteps, squeezes };
      hardest = Math.max(hardest, step.g);
      if (step.g >= 3) hardSteps++;
      if (step.g >= 4) squeezes++;
      applyLogic(st, step);
    }
  }

  // A true 50/50: a row, column or bed with exactly two open squares, where both choices finish as a valid garden
  // (so no amount of reasoning can tell them apart). `sol` picks which one is the real mole.
  function findCoinFlip(st, sol) {
    const n = st.n;
    for (const u of liveUnits(st)) {
      if (u.open.length !== 2) continue;
      const real = u.open.find(c => sol[Math.floor(c / n)] === c % n);
      if (real === undefined) continue;
      const decoy = u.open.find(c => c !== real);
      const alt = clone(st); place(alt, decoy);
      if (solveWithGuesses(alt, null).done) return { unit: u, real, decoy };
    }
    return null;
  }
  // Solve along the real answer, taking coin flips where logic runs out. With sol = null any branch may be followed.
  function solveWithGuesses(st, sol) {
    let hardest = 0, hardSteps = 0, squeezes = 0, guesses = 0;
    for (;;) {
      const r = runLogic(st);
      hardest = Math.max(hardest, r.hardest); hardSteps += r.hardSteps; squeezes += r.squeezes;
      if (r.done || r.stuck) return { done: r.done, hardest, hardSteps, squeezes, guesses };
      if (!sol) {
        // any valid completion: try each pair branch
        for (const u of liveUnits(st)) if (u.open.length === 2) for (const c of u.open) {
          const alt = clone(st); place(alt, c);
          const s = solveWithGuesses(alt, null);
          if (s.done) return { done: true, hardest: Math.max(hardest, s.hardest), hardSteps: hardSteps + s.hardSteps, squeezes: squeezes + s.squeezes, guesses: guesses + 1 + s.guesses };
        }
        return { done: false, hardest, hardSteps, squeezes, guesses };
      }
      const flip = findCoinFlip(st, sol);
      if (!flip) return { done: false, hardest, hardSteps, squeezes, guesses };
      guesses++;
      place(st, flip.real);
    }
  }
  // Grade a board against its real answer. ok = solvable with logic plus `guesses` fair coin flips.
  function analyze(n, beds, sol) {
    const st = freshState(n, beds);
    const r = solveWithGuesses(st, sol);
    return { ok: r.done, hardest: r.hardest, hardSteps: r.hardSteps, squeezes: r.squeezes, guesses: r.guesses };
  }

  // ---------- generator ----------
  function countSolutions(n, g, limit) {
    const sols = [], s = [];
    const go = (row, cm, rm) => {
      if (sols.length >= limit) return;
      if (row === n) { sols.push([...s]); return; }
      for (let c = 0; c < n && sols.length < limit; c++) {
        const k = g[row][c];
        if (cm >> c & 1 || rm >> k & 1 || (row && Math.abs(c - s[row - 1]) < 2)) continue;
        s[row] = c; go(row + 1, cm | 1 << c, rm | 1 << k);
      }
    };
    go(0, 0, 0); return sols;
  }
  // spec: { n, grade: [lo, hi], minHard, maxHard, minSq, maxSq, guesses, climb }. Deterministic for a given seed.
  function generate(spec, seed, maxBoards = 20000) {
    const N = spec.n, r = rng(seed), wantFlips = spec.guesses || 0, maxSols = 1 << wantFlips;
    const inside = (y, x) => y >= 0 && y < N && x >= 0 && x < N;
    const placeMoles = () => {
      const p = [], used = Array(N).fill(false);
      const go = row => {
        if (row === N) return true;
        for (const c of shuffle([...Array(N).keys()], r)) {
          if (used[c] || (row && Math.abs(c - p[row - 1]) < 2)) continue;
          used[c] = true; p[row] = c;
          if (go(row + 1)) return true;
          used[c] = false;
        }
        return false;
      };
      go(0); return p;
    };
    const growBeds = p => {
      const g = Array.from({ length: N }, () => Array(N).fill(-1));
      p.forEach((c, i) => g[i][c] = i);
      for (let left = N * N - N; left; left--) {
        const cands = [];
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] < 0)
          for (const [dy, dx] of D4) { const yy = y + dy, xx = x + dx; if (inside(yy, xx) && g[yy][xx] >= 0) cands.push([y, x, g[yy][xx]]); }
        const [y, x, k] = cands[Math.floor(r() * cands.length)]; g[y][x] = k;
      }
      return g;
    };
    const connected = (g, k) => {
      let start = null, cnt = 0;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (g[y][x] === k) { cnt++; start = start || [y, x]; }
      const seen = new Set([start + ""]), q = [start];
      while (q.length) { const [y, x] = q.pop(); for (const [dy, dx] of D4) { const yy = y + dy, xx = x + dx, key = yy + "," + xx; if (inside(yy, xx) && g[yy][xx] === k && !seen.has(key)) { seen.add(key); q.push([yy, xx]); } } }
      return seen.size === cnt;
    };
    const fits = a => a.ok && a.guesses === wantFlips && a.hardest >= spec.grade[0] && a.hardest <= spec.grade[1]
      && a.hardSteps >= (spec.minHard || 0) && a.hardSteps <= (spec.maxHard ?? 99)
      && a.squeezes >= (spec.minSq || 0) && a.squeezes <= (spec.maxSq ?? 99);
    // Hill-climb a valid board toward spec.minSq grade 4+ steps: move one square to a neighbouring bed at a time,
    // keeping the answer, the solution count and the coin flips, and keep the move if the puzzle got no easier.
    // spec.climb is the move budget. Returns the analysis once the board fits, or null (the board is left changed).
    const climb = (g, p, a) => {
      const maxSq = spec.maxSq ?? 99, score = x => Math.min(x.squeezes, maxSq) * 10 + x.hardest;
      let best = score(a);
      for (let it = 0; it < spec.climb; it++) {
        if (fits(a)) return a;
        const y = Math.floor(r() * N), x = Math.floor(r() * N), k = g[y][x], [dy, dx] = D4[Math.floor(r() * 4)];
        const yy = y + dy, xx = x + dx;
        if (p[y] === x || !inside(yy, xx) || g[yy][xx] === k) continue;
        g[y][x] = g[yy][xx];
        let keep = connected(g, k) && countSolutions(N, g, maxSols + 1).length <= maxSols;
        if (keep) {
          const b = analyze(N, g, p);
          keep = b.ok && b.guesses === wantFlips && b.hardest <= spec.grade[1] && b.squeezes <= maxSq && score(b) >= best;
          if (keep) { a = b; best = score(b); }
        }
        if (!keep) g[y][x] = k;
      }
      return fits(a) ? a : null;
    };
    for (let board = 0; board < maxBoards; board++) {
      const p = placeMoles(), g = growBeds(p);
      for (let it = 0; it < 300; it++) {
        const sols = countSolutions(N, g, maxSols + 1);
        if (sols.length <= maxSols) {
          const a = analyze(N, g, p);
          if (fits(a)) return { n: N, sol: p, beds: g, ...a, solutions: sols.length };
          if (spec.climb && a.ok && a.guesses === wantFlips && a.hardest <= spec.grade[1]) {
            const c = climb(g, p, a);
            if (c) return { n: N, sol: p, beds: g, ...c, solutions: countSolutions(N, g, maxSols + 1).length };
          }
          if (sols.length === 1) break; // can't add solutions back; start a new board
        }
        // move one square of a rival solution into a neighbouring bed to break it
        const s = sols.find(x => x.some((c, i) => c !== p[i]));
        let done = false;
        for (const y of shuffle(s.map((_, i) => i).filter(i => s[i] !== p[i]), r)) {
          const x = s[y], k = g[y][x];
          for (const [dy, dx] of shuffle([...D4], r)) {
            const yy = y + dy, xx = x + dx;
            if (!inside(yy, xx) || g[yy][xx] === k) continue;
            g[y][x] = g[yy][xx];
            if (connected(g, k)) { done = true; break; }
            g[y][x] = k;
          }
          if (done) break;
        }
        if (!done) break;
      }
    }
    return null;
  }

  const api = { GLYPHS, rng, conflictIdx, logicStep, applyLogic, place, freshState, liveUnits, findCoinFlip, analyze, countSolutions, generate };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MoleEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
