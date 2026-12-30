// Every number and switch a table can change. The engine, the lobby screen and the
// "how this table plays" text all read this list, so a new house rule is added here once.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HRRules = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  const MIN = 5, MAX = 10;

  // 'auto' values, by number of players (tuned with tools/sim.js)
  const AUTO = {
    friends: { 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3 },
    warrants: { 5: 1, 6: 1, 7: 2, 8: 2, 9: 3, 10: 3 },
    eagles: { 5: 50, 6: 55, 7: 55, 8: 65, 9: 65, 10: 70 }, // percent of the deck
    unmaskAt: { 5: 3, 6: 3, 7: 3, 8: 3, 9: 3, 10: 3 },
  };

  // key, group, default, allowed values
  const SETTINGS = [
    { key: 'friends', group: 'teams', def: 'auto', values: ['auto', ...range(1, 3)] },
    { key: 'friendsKnow', group: 'teams', def: true, values: [true, false] },
    { key: 'leaderKnows', group: 'teams', def: false, values: [false, true] },
    { key: 'choose', group: 'keeper', def: 'point', values: ['point', 'propose'] },
    { key: 'repeat', group: 'keeper', def: false, values: [false, true] },
    { key: 'dealt', group: 'letters', def: 2, values: [2, 3, 4] },
    { key: 'hands', group: 'letters', def: 1, values: [1, 2, 3] },
    { key: 'eagles', group: 'letters', def: 'auto', values: ['auto', 30, 40, 50, 60, 70, 80] },
    { key: 'witness', group: 'talk', def: 'secret', values: ['secret', 'named', 'off'] },
    { key: 'claims', group: 'talk', def: true, values: [true, false] },
    { key: 'talk', group: 'talk', def: 0, values: [0, 60, 120, 180, 300] },
    { key: 'warrants', group: 'arrest', def: 'auto', values: ['auto', ...range(0, 5)] },
    { key: 'arrestOut', group: 'arrest', def: false, values: [false, true] },
    { key: 'rounds', group: 'win', def: 8, values: [0, ...range(4, 12)] },
    { key: 'crownsToWin', group: 'win', def: 0, values: [0, ...range(3, 8)] },
    { key: 'eaglesToWin', group: 'win', def: 0, values: [0, ...range(3, 8)] },
    { key: 'unmaskAt', group: 'win', def: 'auto', values: ['auto', ...range(0, 6)] },
    { key: 'hint', group: 'win', def: true, values: [true, false] },
  ];
  const DEFAULTS = Object.fromEntries(SETTINGS.map((s) => [s.key, s.def]));

  // Keeps only known keys with allowed values, then fixes combinations that can't be played.
  // Returns { rules, notes }: notes are codes saying what was changed and why.
  function clean(input) {
    const r = { ...DEFAULTS }, notes = [];
    for (const s of SETTINGS) if (input && s.values.includes(input[s.key])) r[s.key] = input[s.key];
    // each person burns one letter, and one must be left to seal
    if (r.dealt < r.hands + 1) { r.dealt = r.hands + 1; notes.push('dealt'); }
    // naming your friends is no test when you already know them
    if (r.leaderKnows && r.unmaskAt !== 0) { r.unmaskAt = 0; notes.push('unmask'); }
    if (r.unmaskAt === 0 && r.eaglesToWin === 0) { r.eaglesToWin = 5; notes.push('secretWin'); }
    // without a last round, both letter goals are needed or the game might never end
    if (r.rounds === 0) {
      if (!r.crownsToWin) { r.crownsToWin = 5; notes.push('crownWin'); }
      if (!r.eaglesToWin) { r.eaglesToWin = 5; notes.push('eagleWin'); }
    }
    return { rules: r, notes };
  }

  // The rules with every 'auto' turned into a number for n players.
  function resolve(rules, n) {
    const r = { ...rules };
    for (const k of Object.keys(AUTO)) if (r[k] === 'auto') r[k] = AUTO[k][n];
    // the leader and friends together must stay fewer than the loyal players
    r.friends = Math.max(1, Math.min(r.friends, Math.ceil(n / 2) - 2));
    return r;
  }
  return { SETTINGS, DEFAULTS, AUTO, MIN, MAX, clean, resolve };
});
