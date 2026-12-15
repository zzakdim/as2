// Seeded random numbers (mulberry32). A season keeps its own generator so it can be saved and resumed exactly.
(function (root) {
  'use strict';
  function create(seed) {
    let a = seed >>> 0;
    return {
      next() {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      state() { return a; },
      setState(s) { a = s >>> 0; },
    };
  }
  const Rng = { create };
  root.GG = root.GG || {};
  root.GG.Rng = Rng;
  if (typeof module !== 'undefined' && module.exports) module.exports = Rng;
})(typeof globalThis !== 'undefined' ? globalThis : this);
