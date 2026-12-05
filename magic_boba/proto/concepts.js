// Which mechanics a level uses, and a check that each one keeps appearing once introduced.
// Used by generate.js (refuses to write a campaign with gaps) and engine.test.js.
// ---- Coverage: once a mechanic is introduced it keeps coming back in every later block of 10 ----
const CONCEPTS = {
  customers: (l) => l.mode === 'orders',
  tall: (l) => l.caps.some((c) => c === 6),
  pearls: (l) => l.cups.some((c) => c.includes('P')),
  'half/single jars': (l) => l.caps.some((c) => c < l.cap),
  'locked cup': (l) => (l.lock || []).some((k, i) => k > 0 && !l.cups[i].length),
  vault: (l) => (l.lock || []).some((k, i) => k > 0 && l.cups[i].length),
  soda: (l) => l.cups.some((c) => c.includes('F')),
  cracked: (l) => (l.uses || []).some((u) => u >= 0),
  fog: (l) => !!l.fog,
};
function coverage(levels) {
  const missing = [];
  for (const [name, has] of Object.entries(CONCEPTS)) {
    const first = levels.findIndex(has);
    if (first < 0) { missing.push(`${name}: never used`); continue; }
    for (let b = Math.floor(first / 10) + 1; b * 10 < levels.length; b++) {
      const n = levels.slice(b * 10, b * 10 + 10).filter(has).length;
      if (n < 1) missing.push(`${name}: missing from levels ${b * 10 + 1}–${b * 10 + 10}`);
    }
  }
  return missing;
}
module.exports = { CONCEPTS, coverage };
