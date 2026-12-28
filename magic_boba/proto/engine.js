// Magic Boba — rules engine + solver. Works in Node and the browser.
//
// A cup is a string of ingredient codes, bottom -> top, e.g. "PTT" = pearls under two taro.
// Codes: see FLAVORS. 'P' (tapioca pearls) is solid: it always sinks below liquid.
// 'F' (sparkle soda) is the mirror image: it always floats on top, and other liquids poured onto
// it slide underneath. Invariant: pearls form a run at the bottom, soda a run at the top.
//
// Modes
//  - "sort":   win when every non-empty cup is full (to its own size) of a single ingredient. Most
//              flavours have 4 layers; a level may give one flavour 5 or 6, which can only be finished
//              with a matching odd jar (a tall jar holds 6; a cup plus a half jar holds 6, plus a single 5).
// Special cups (all optional, per cup index):
//  - caps[i]:  capacity. 2 = half jar, 1 = single jar, 6 = tall jar. 0 = an empty slot where a
//              customer took the jar away (nothing can go in or out; the shelf doesn't shift).
//  - uses[i]:  cracked cup: how many more pours (in or out) it can take; -1 = unlimited. At 0 it's
//              spent: nothing goes in or out any more.
//  - kind[i]:  experimental fat jars. 'pairs': pours into or out of it move exactly 2 layers (a
//              lone layer on top is stuck until paired). 'oneway': you can pour in, never out.
//  - lock[i]:  locked cup: opens once `progress` (cups finished in sort mode, customers served in
//              orders mode) reaches this number; 0 = never locked.
//  - "orders": customers queue at the counter, up to `slots` at a time, each showing a recipe
//              (bottom -> top). As soon as any jar on the shelf holds exactly that recipe, the
//              customer takes it: the jar leaves the shelf for good and the next customer steps
//              up. Win = everyone served. Serving costs you a jar, so space shrinks as you go.
(function (root) {
  const FLAVORS = {
    T: { name: 'Taro', color: '#a689e0' },
    M: { name: 'Matcha', color: '#7cc46a' },
    G: { name: 'Mango', color: '#f7b733' },
    S: { name: 'Strawberry', color: '#f47fa4' },
    B: { name: 'Blueberry', color: '#5b8def' },
    R: { name: 'Brown Sugar', color: '#a8693b' },
    L: { name: 'Lychee', color: '#e0474c' },
    K: { name: 'Black Tea', color: '#5a3b2e' },
    W: { name: 'Moon Milk', color: '#f8f8ff' },
    P: { name: 'Pearls', color: '#2b1d1d', solid: true },
    F: { name: 'Sparkle Soda', color: '#bdf2ff', floats: true },
    // Winter Café flavours (winter.js recolours campaign levels into these; they play like any liquid)
    C: { name: 'Hot Cocoa', color: '#7a4630' },
    N: { name: 'Peppermint', color: '#ff5f7a' },
    E: { name: 'Eggnog', color: '#f6e4a6' },
    U: { name: 'Spiced Plum', color: '#9a5cc8' },
    Y: { name: 'Frost Mint', color: '#4fd8c4' },
    Z: { name: 'Snowberry', color: '#6f9dff' },
    // Sweetheart Café flavours (February)
    A: { name: 'Strawberry Milk', color: '#ffa8c5' },
    O: { name: 'Rose', color: '#e2457c' },
    D: { name: 'Dark Chocolate', color: '#4b2a20' },
    V: { name: 'Vanilla Cream', color: '#fff1d2' },
    H: { name: 'Lavender', color: '#b58cff' },
    J: { name: 'Cherry', color: '#b5122f' },
  };

  const isPearl = (c) => c === 'P';
  const isSoda = (c) => c === 'F';
  // Index where the top soda run starts (cup.length if there is no soda).
  function sodaStart(cup) {
    let k = cup.length;
    while (k > 0 && isSoda(cup[k - 1])) k--;
    return k;
  }

  // Length of the run of identical ingredients on top of a cup.
  function topRun(cup) {
    if (!cup.length) return 0;
    const t = cup[cup.length - 1];
    let n = 0;
    for (let i = cup.length - 1; i >= 0 && cup[i] === t; i--) n++;
    return n;
  }

  // Insert `n` of ingredient `t` into a play cup, applying sink rules.
  function addToCup(cup, t, n) {
    const add = t.repeat(n);
    if (isSoda(t)) return cup + add; // soda floats: always on top
    if (isPearl(t)) {
      let k = 0; // pearls sink beneath all liquid, on top of existing pearls
      while (k < cup.length && isPearl(cup[k])) k++;
      return cup.slice(0, k) + add + cup.slice(k);
    }
    const k = sodaStart(cup); // liquids slide under any soda
    return cup.slice(0, k) + add + cup.slice(k);
  }

  // Where newly added units of t end up (index of the first one) — used for animation.
  function landIndex(cup, t) {
    if (isSoda(t)) return cup.length;
    if (isPearl(t)) { let k = 0; while (k < cup.length && isPearl(cup[k])) k++; return k; }
    return sodaStart(cup);
  }

  // Can ingredient t be poured onto this play cup at all?
  function accepts(cup, t, cap) {
    if (cup.length >= cap) return false;
    if (!cup.length) return true;
    if (isPearl(t) || isSoda(t)) return true; // pearls sink / soda floats past anything
    const k = sodaStart(cup);
    if (k === 0) return true; // only soda in the cup: liquid slides to the bottom
    const below = cup[k - 1]; // what the liquid will actually rest on
    return below === t || isPearl(below); // same liquid, or a pearl bed
  }

  // ---- State ---------------------------------------------------------------
  // { cups: string[], caps: int[] (per-cup size), cap (standard cup size), mode,
  //   orders?: string[], slots?, next?: int, open?: [{i, filled}] }

  const capOf = (s, i) => s.caps[i];

  function initState(level) {
    const s = { cups: level.cups.slice(), cap: level.cap || 4, mode: level.mode || 'sort' };
    s.caps = level.caps ? level.caps.slice() : s.cups.map(() => s.cap);
    s.uses = level.uses ? level.uses.slice() : s.cups.map(() => -1);
    s.lock = level.lock ? level.lock.slice() : s.cups.map(() => 0);
    s.kind = level.kind ? level.kind.slice() : s.cups.map(() => '');
    if (s.mode === 'orders') {
      s.orders = level.orders.slice();
      s.slots = level.slots || 2;
      s.open = [];
      s.next = 0;
      refillSlots(s);
      return serveAll(s);
    }
    return s;
  }

  function refillSlots(s) {
    while (s.open.length < s.slots && s.next < s.orders.length) s.open.push({ i: s.next++, filled: 0 });
  }

  function clone(s) {
    const c = { ...s, cups: s.cups.slice(), caps: s.caps.slice(), uses: s.uses.slice(), lock: s.lock.slice(), kind: s.kind.slice() };
    if (s.vial) c.vial = s.vial.slice();
    if (s.open) c.open = s.open.map((o) => ({ ...o }));
    return c;
  }

  // Customer rule: a pour that would normally be refused (e.g. moon milk onto black tea) is allowed
  // when the jar then holds the start of a drink a customer at the counter is waiting for. That's how
  // layered orders get built.
  function buildsOrder(s, dst, t, run, cap) {
    if (s.mode !== 'orders' || dst.length >= cap) return false;
    const result = addToCup(dst, t, Math.min(run, cap - dst.length));
    return s.open.some((o) => s.orders[o.i].startsWith(result));
  }

  // Finished cups (sort mode): a flavour is complete when every layer of it sits in cups that are full
  // to their own size with nothing else in them. Only then do its cups count as done (and stay put):
  // four mango in a cup isn't done if the level has six mango and they belong in the tall jar.
  function finished(s) {
    const out = s.cups.map(() => false);
    if (s.mode !== 'sort') return out;
    const bad = new Set(), full = {};
    s.cups.forEach((c, i) => {
      if (!c.length) return;
      if (c.length === s.caps[i] && topRun(c) === c.length) (full[c[0]] = full[c[0]] || []).push(i);
      else for (const ch of c) bad.add(ch);
    });
    for (const ch in full) {
      if (bad.has(ch)) continue;
      // a standard flavour finishes in a single cup; only a longer one (5-6 layers) may be split
      const total = full[ch].reduce((n, i) => n + s.cups[i].length, 0);
      if (full[ch].length === 1 || total > s.cap) for (const i of full[ch]) out[i] = true;
    }
    return out;
  }

  // Progress that opens locked cups: cups finished (sort) or customers served (orders).
  function progress(s, fin) {
    if (s.mode === 'orders') return s.next - s.open.length;
    return (fin || finished(s)).filter(Boolean).length;
  }
  const isLocked = (s, i, prog = progress(s)) => s.lock[i] > prog;
  // Can this cup take part in a pour right now? (not a gone slot, not locked, not spent)
  const usable = (s, i, prog) => s.caps[i] > 0 && s.uses[i] !== 0 && !isLocked(s, i, prog);

  // How many layers a pour from i to j moves (0 = not allowed by a fat jar's rule).
  function pourAmount(s, i, j) {
    const run = topRun(s.cups[i]), space = capOf(s, j) - s.cups[j].length;
    if (s.kind[i] === 'oneway') return 0;
    if (s.kind[i] === 'pairs' || s.kind[j] === 'pairs') return run >= 2 && space >= 2 ? 2 : 0;
    return Math.min(run, space);
  }

  // Moves are [from, to] cup indices.
  function legalMoves(s) {
    const moves = [];
    const fin = finished(s), prog = progress(s, fin);
    for (let i = 0; i < s.cups.length; i++) {
      const src = s.cups[i];
      if (!src.length || !usable(s, i, prog)) continue;
      const t = src[src.length - 1];
      const run = topRun(src);
      const uniform = run === src.length;
      if (fin[i]) continue; // finished cup
      for (let j = 0; j < s.cups.length; j++) {
        if (i === j) continue;
        const dst = s.cups[j];
        if (!usable(s, j, prog)) continue;
        if (!accepts(dst, t, capOf(s, j)) && !buildsOrder(s, dst, t, run, capOf(s, j))) continue;
        if (!pourAmount(s, i, j)) continue;
        if (uniform && !dst.length && !s.kind[i] && !s.kind[j] && s.caps[i] === s.caps[j]) continue; // pointless: a pure cup into an empty one of the same size
        moves.push([i, j]);
      }
    }
    return moves;
  }

  // Returns new state (does not mutate). Also returns how many units moved.
  // Pour only (no serving). The UI uses this to animate the pour before customers take jars.
  function pour(s, [i, j]) {
    const n = clone(s);
    const src = n.cups[i];
    const t = src[src.length - 1];
    const amount = pourAmount(s, i, j);
    n.cups[j] = addToCup(n.cups[j], t, amount);
    n.cups[i] = src.slice(0, src.length - amount);
    if (n.uses[i] > 0) n.uses[i]--; // cracked cups wear out with every pour, in or out
    if (n.uses[j] > 0) n.uses[j]--;
    n.lastAmount = amount;
    return n;
  }

  // One round of serving: every open customer whose recipe exactly matches a jar takes it. The jar
  // leaves an empty slot (capacity 0) so the shelf doesn't shift. Returns { state, taken: [{ cup, order }] }.
  function serveStep(s) {
    if (s.mode !== 'orders') return { state: s, taken: [] };
    const n = clone(s), taken = [], claimed = new Set();
    for (const o of s.open) {
      const cup = n.cups.findIndex((c, ci) => !claimed.has(ci) && c === n.orders[o.i] && !isLocked(n, ci));
      if (cup >= 0) { claimed.add(cup); taken.push({ cup, order: o.i }); }
    }
    if (!taken.length) return { state: s, taken };
    for (const ci of claimed) { n.cups[ci] = ''; n.caps[ci] = 0; n.uses[ci] = -1; n.lock[ci] = 0; n.kind[ci] = ''; }
    n.open = n.open.filter((o) => !taken.some((t) => t.order === o.i));
    refillSlots(n);
    return { state: n, taken };
  }

  function serveAll(s) {
    let r = serveStep(s);
    while (r.taken.length) { s = r.state; r = serveStep(s); }
    return s;
  }

  function applyMove(s, m) {
    return serveAll(pour(s, m)); // clones keep lastAmount from the pour
  }

  // Sort win: every cup is empty or finished (see `finished`). With 4-layer flavours the odd jars must
  // end empty; a 6-layer flavour must fill the tall jar (or a cup + a half jar).
  function isWon(s) {
    if (s.mode === 'orders') return s.open.length === 0 && s.next === s.orders.length;
    const fin = finished(s);
    return s.cups.every((c, i) => !c.length || fin[i]);
  }

  function key(s) {
    // Cups are interchangeable only if everything about them matches, so it's all in the key.
    let k = s.cups.map((c, i) => s.caps[i] + ':' + s.uses[i] + ':' + s.lock[i] + ':' + s.kind[i] + ':' + c).sort().join('|');
    if (s.mode === 'orders') k += '#' + s.next + ':' + s.open.map((o) => o.i + '.' + o.filled).join(',');
    return k;
  }

  // Breadth-first search -> optimal move count. Also reports how "trappy" the level is.
  // Pass `startState` to solve from a mid-game position (used for in-game hints).
  function solve(level, maxStates = 400000, startState) {
    const start = startState ? clone(startState) : initState(level);
    if (isWon(start)) return { solvable: true, optimal: 0, path: [], states: 1 };
    const seen = new Map([[key(start), null]]);
    let frontier = [start];
    const parents = new Map();
    let depth = 0;
    let states = 1;
    let branchSum = 0;
    let expanded = 0;
    while (frontier.length) {
      depth++;
      const nextF = [];
      for (const s of frontier) {
        const moves = legalMoves(s);
        branchSum += moves.length;
        expanded++;
        for (const m of moves) {
          const n = applyMove(s, m);
          const k = key(n);
          if (seen.has(k)) continue;
          seen.set(k, true);
          parents.set(n, [s, m]);
          states++;
          if (isWon(n)) {
            const path = [];
            let cur = n;
            while (parents.has(cur)) {
              const [p, mv] = parents.get(cur);
              path.unshift(mv);
              cur = p;
            }
            return { solvable: true, optimal: depth, path, states, branching: +(branchSum / expanded).toFixed(2) };
          }
          if (states > maxStates) return { solvable: null, states, reason: 'state cap' };
          nextF.push(n);
        }
      }
      frontier = nextF;
    }
    return { solvable: false, states };
  }

  // How far a position looks from solved (lower is better): mixed seams, flavours split across cups,
  // and for customers, drinks still to serve. Used to steer the fast solver.
  function estimate(s) {
    let h = 0;
    const where = {};
    s.cups.forEach((c, i) => {
      for (let k = 1; k < c.length; k++) if (c[k] !== c[k - 1]) h += 2;
      for (const ch of new Set(c)) (where[ch] = where[ch] || new Set()).add(i);
    });
    for (const ch in where) h += where[ch].size - 1;
    if (s.mode === 'orders') h += 3 * (s.orders.length - (s.next - s.open.length));
    return h;
  }

  // Finds A solution quickly (not necessarily the shortest) with weighted A*. Big shelves have far too
  // many positions for the optimal search; this proves they're solvable and gives a par move count.
  function solveAny(level, maxStates = 300000, startState) {
    const start = startState ? clone(startState) : initState(level);
    if (isWon(start)) return { solvable: true, optimal: 0, path: [], states: 1, exact: false };
    // binary min-heap of [f, tie, node]; ties go to the earlier node
    const heap = [];
    const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
    const push = (x) => {
      heap.push(x);
      for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (!less(heap[i], heap[p])) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) {
          const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < heap.length && less(heap[l], heap[m])) m = l;
          if (r < heap.length && less(heap[r], heap[m])) m = r;
          if (m === i) break;
          [heap[i], heap[m]] = [heap[m], heap[i]]; i = m;
        }
      }
      return top;
    };
    const seen = new Set([key(start)]);
    let tie = 0, states = 1;
    push([3 * estimate(start), tie++, { s: start, g: 0, parent: null, move: null }]);
    while (heap.length) {
      const node = pop()[2];
      for (const m of legalMoves(node.s)) {
        const n = applyMove(node.s, m), k = key(n);
        if (seen.has(k)) continue;
        seen.add(k); states++;
        const child = { s: n, g: node.g + 1, parent: node, move: m };
        if (isWon(n)) {
          const path = []; for (let c = child; c.parent; c = c.parent) path.unshift(c.move);
          return { solvable: true, optimal: path.length, path, states, exact: false };
        }
        if (states > maxStates) return { solvable: null, states, reason: 'state cap' };
        push([child.g + 3 * estimate(n), tie++, child]);
      }
    }
    return { solvable: false, states };
  }

  // Monte-Carlo "trap" estimate: % of random-ish playthroughs that get stuck (no legal moves
  // or only revisiting states) before winning. Higher = more punishing level.
  function trapRate(level, runs = 200, rng = Math.random) {
    let stuck = 0;
    for (let r = 0; r < runs; r++) {
      let s = initState(level);
      const seen = new Set([key(s)]);
      let ok = false;
      for (let step = 0; step < 200; step++) {
        if (isWon(s)) { ok = true; break; }
        const opts = legalMoves(s).map((m) => applyMove(s, m)).filter((n) => !seen.has(key(n)));
        if (!opts.length) break;
        s = opts[Math.floor(rng() * opts.length)];
        seen.add(key(s));
      }
      if (!ok) stuck++;
    }
    return Math.round((100 * stuck) / runs);
  }

  // Fat jar trap: how often a careless pour into or out of a fat jar loses the level. Each run plays a
  // few random moves, then one random fat-jar pour, and asks the solver whether the level can still be
  // won. Returns the % of decided runs that became unwinnable (null if the level has no fat jar move).
  function fatTrapRate(level, runs = 16, rng = Math.random, budget = 40000) {
    let lost = 0, decided = 0;
    for (let r = 0; r < runs; r++) {
      let s = initState(level);
      const isFat = (m) => typeof m[1] === 'number' && (s.kind[m[0]] || s.kind[m[1]]);
      let fatMove = null;
      for (let step = 0; step < 8 && !fatMove; step++) {
        const moves = legalMoves(s);
        const fats = moves.filter(isFat);
        if (fats.length && (step >= 1 || rng() < 0.4)) fatMove = fats[Math.floor(rng() * fats.length)];
        else { const rest = moves.filter((m) => !isFat(m)); if (!rest.length) break; s = applyMove(s, rest[Math.floor(rng() * rest.length)]); }
      }
      if (!fatMove) continue;
      const after = applyMove(s, fatMove);
      const res = solveAny(level, budget, after);
      if (res.solvable === null) continue;
      decided++;
      if (!res.solvable) lost++;
    }
    return decided ? Math.round((100 * lost) / decided) : null;
  }

  // Bonus vial (e.g. reward for watching an ad): an extra empty cup of the given size.
  function addVial(s, size) {
    const n = clone(s);
    n.vial = (n.vial || n.cups.map(() => false)).concat(true); // which cups are bonus vials
    n.cups.push('');
    n.caps.push(size);
    n.uses.push(-1);
    n.lock.push(0);
    n.kind.push('');
    return n;
  }

  // "Casual player" model, closer to a person than pure random play:
  //  - prefers productive pours (onto the same flavour, or into an order cup) ~75% of the time
  //  - looks one move ahead and avoids moves that leave no fresh moves at all
  // Returns the % of playthroughs that get stuck without any bonus vials.
  // `carefulFat`: on fat-jar levels, model a player who is careful with the fat jar (the point of the
  // mechanic): fat-jar pours the solver says would lose are skipped; everything else stays casual.
  function casualStuckRate(level, runs = 200, rng = Math.random, carefulFat = false) {
    let stuck = 0;
    for (let r = 0; r < runs; r++) {
      let s = initState(level);
      const seen = new Set([key(s)]);
      let ok = false;
      for (let step = 0; step < 200; step++) {
        if (isWon(s)) { ok = true; break; }
        let opts = legalMoves(s)
          .map((m) => ({ m, n: applyMove(s, m) }))
          .filter((o) => !seen.has(key(o.n)));
        if (!opts.length) break;
        if (carefulFat) {
          const safe = opts.filter(({ m, n }) => !(typeof m[1] === 'number' && (s.kind[m[0]] || s.kind[m[1]])) || solveAny(level, 4000, n).solvable !== false);
          if (safe.length) opts = safe;
        }
        const alive = opts.filter((o) => isWon(o.n) || legalMoves(o.n).some((m2) => !seen.has(key(applyMove(o.n, m2)))));
        if (alive.length) opts = alive;
        const productive = opts.filter(({ m }) => typeof m[1] === 'string' || s.cups[m[1]].length > 0);
        const pool = productive.length && rng() < 0.75 ? productive : opts;
        s = pool[Math.floor(rng() * pool.length)].n;
        seen.add(key(s));
      }
      if (!ok) stuck++;
    }
    return Math.round((100 * stuck) / runs);
  }

  const api = { FLAVORS, finished, addVial, fatTrapRate, pourAmount, solveAny, estimate, progress, isLocked, usable, pour, serveStep, serveAll, landIndex, sodaStart, casualStuckRate, topRun, addToCup, accepts, initState, legalMoves, applyMove, isWon, key, solve, trapRate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Boba = api;
})(typeof window !== 'undefined' ? window : globalThis);
