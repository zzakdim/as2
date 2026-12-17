// Which mechanics a level uses, and a check that each one keeps coming back once introduced.
// Used by generate.js (refuses to write a campaign with gaps) and engine.test.js.
const CONCEPTS = {
  customers: (l) => l.mode === 'orders',
  tall: (l) => l.caps.some((c) => c === 6),
  pearls: (l) => l.cups.some((c) => c.includes('P')),
  'half jar': (l) => l.caps.some((c) => c === 2 && c < l.cap),
  'single jar': (l) => l.caps.some((c) => c === 1),
  'locked cup': (l) => (l.lock || []).some((k, i) => k > 0 && !l.cups[i].length),
  vault: (l) => (l.lock || []).some((k, i) => k > 0 && l.cups[i].length),
  soda: (l) => l.cups.some((c) => c.includes('F')),
  cracked: (l) => (l.uses || []).some((u) => u >= 0),
  fog: (l) => !!l.fog,
  'fat jar': (l) => (l.kind || []).includes('pairs'),
  'one-way jar': (l) => (l.kind || []).includes('oneway'),
};
// After its debut, a mechanic may go at most `window` levels without appearing (and must be in the last stretch too).
function coverage(levels, window = 8) {
  const gaps = [];
  for (const [name, has] of Object.entries(CONCEPTS)) {
    const uses = levels.map((l, i) => (has(l) ? i : -1)).filter((i) => i >= 0);
    if (!uses.length) { gaps.push(`${name}: never used`); continue; }
    uses.push(levels.length - 1 + 1);
    for (let k = 1; k < uses.length; k++) {
      if (uses[k] - uses[k - 1] > window) gaps.push(`${name}: missing from levels ${uses[k - 1] + 2}–${Math.min(levels.length, uses[k])}`);
    }
  }
  return gaps;
}
module.exports = { CONCEPTS, coverage };
