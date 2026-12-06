// A/B tests. Each install is put in one variant per experiment, picked by hashing its random install ID
// with the experiment's name, so the same player always gets the same variant (no server needed) and
// different experiments split players independently of each other.
//
// Every analytics signal carries the player's variants (as exp_<name>), so any metric in TelemetryDeck
// (levels cleared, games played, days retained, purchases) can be split by variant.
//
// To run a test: add an entry below, read it in the game with exp.value('name'), ship, wait for enough
// players, compare. To end one: set `winner` to the variant that won (everyone gets it, nothing is
// tagged any more), and later delete the entry and hard-code the value.
(function (root) {
  'use strict';

  // name: {
  //   variants: { variantName: value, ... }   the first one is the control (what the game did before)
  //   weights:  { variantName: share, ... }   optional, defaults to an even split
  //   start:    'YYYY-MM-DD'                  optional: only installs from this day on are enrolled
  //                                           (use for anything about a player's first sessions)
  //   salt:     'v2'                          optional: change to reshuffle players for a rerun
  //   winner:   'variantName'                 optional: the test is over; everyone gets this variant
  // }
  const EXPERIMENTS = {
    // How often a deal includes the piece that fills a gap, as a multiplier on the current schedule.
    // Does a friendlier dealer keep new players longer, or make the game feel too easy to bother?
    assist: { variants: { control: 1, plus: 1.2 }, start: '2026-12-08' },
    // How long the board waits on an idle player before outlining a good spot.
    hint_delay: { variants: { control: 6000, fast: 4000 } },
    // Days between gentle "bones are in the shop" reminders.
    nudge_gap: { variants: { control: 3, short: 2 } },
  };

  // FNV-1a: tiny, fast and evenly spread, which is all bucketing needs.
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }

  // Which variant this install lands in, by weight. Pure, so it can be tested.
  function bucket(id, name, def) {
    const names = Object.keys(def.variants);
    const w = def.weights || {};
    const total = names.reduce((s, n) => s + (w[n] == null ? 1 : w[n]), 0);
    let x = (hash(`${id}:${name}:${def.salt || ''}`) / 4294967296) * total;
    for (const n of names) { x -= w[n] == null ? 1 : w[n]; if (x < 0) return n; }
    return names[names.length - 1];
  }

  // opts: { id, since (install time, ms), defs, forced: () => ({name: variant}), track(event, params) }
  function create(opts) {
    const o = opts || {};
    const defs = o.defs || EXPERIMENTS;
    const forced = o.forced || (() => ({}));
    const seen = {};

    // { variant, enrolled }: enrolled is false for finished tests and for players who started before one.
    function assign(name) {
      const def = defs[name];
      if (!def) return null;
      const names = Object.keys(def.variants);
      const f = forced()[name];
      if (f && def.variants[f] !== undefined) return { variant: f, enrolled: true, forced: true };
      if (def.winner) return { variant: def.winner, enrolled: false };
      if (def.start && !(o.since >= Date.parse(def.start))) return { variant: names[0], enrolled: false };
      return { variant: bucket(String(o.id || ''), name, def), enrolled: true };
    }

    // The variant's value. The first read in a session logs an exposure, so analysis can count only
    // players who actually reached the thing being tested.
    function value(name) {
      const a = assign(name);
      if (!a) return undefined;
      if (a.enrolled && !seen[name]) {
        seen[name] = true;
        if (o.track) o.track('exp_exposure', { experiment: name, variant: a.variant });
      }
      return defs[name].variants[a.variant];
    }

    function variant(name) { const a = assign(name); return a ? a.variant : null; }

    // Tags for every analytics signal: { exp_assist: 'plus', ... }, enrolled players only.
    function tags() {
      const out = {};
      Object.keys(defs).forEach((n) => { const a = assign(n); if (a && a.enrolled) out[`exp_${n}`] = a.variant; });
      return out;
    }

    function list() {
      return Object.keys(defs).map((n) => Object.assign({ name: n, variants: Object.keys(defs[n].variants) }, assign(n)));
    }

    return { value, variant, tags, list };
  }

  root.PB = root.PB || {};
  root.PB.Experiments = { create, bucket, hash, EXPERIMENTS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.PB.Experiments;
})(typeof globalThis !== 'undefined' ? globalThis : this);
