// Magic Boba: Rush Hour — game rules (no DOM). Runs in the browser and in node (tests).
// Everything random goes through a seeded RNG, so a day plays out the same for the same seed.
(function (root) {
  'use strict';

  // ---- Content ---------------------------------------------------------------------------
  // Teas, milks and toppings, with the day each one unlocks.
  const TEAS = [
    { id: 'black', name: 'Black tea', color: '#8a4b2a', day: 1 },
    { id: 'taro', name: 'Taro', color: '#a98be0', day: 1 },
    { id: 'mango', name: 'Mango', color: '#ffb23f', day: 2 },
    { id: 'matcha', name: 'Matcha', color: '#7cc46a', day: 3 },
    { id: 'straw', name: 'Strawberry', color: '#ff7f9c', day: 4 },
    { id: 'blue', name: 'Blueberry', color: '#6f8cff', day: 6 },
    { id: 'brown', name: 'Brown sugar', color: '#b8743a', day: 7 },
  ];
  const MILKS = [
    { id: 'milk', name: 'Milk', color: '#fbf3e6', day: 1 },
    { id: 'moon', name: 'Moon milk', color: '#dfe6ff', day: 5 },
  ];
  const TOPPINGS = [
    { id: 'pearls', name: 'Pearls', color: '#3b2418', day: 1, cooked: true },
    { id: 'jelly', name: 'Lychee jelly', color: '#f3f7d0', day: 2 },
    { id: 'pop', name: 'Popping boba', color: '#ff5d7a', day: 4 },
    { id: 'pudding', name: 'Pudding', color: '#ffd36a', day: 6 },
  ];
  const ICE_FROM_DAY = 3;

  // The café's regulars (same cast as Magic Boba). Each usually orders their favourite tea.
  const REGULARS = [
    { id: 'cat', emoji: '🐱', name: 'Cat', fav: 'black', noMilk: true, day: 1 },
    { id: 'witch', emoji: '🧙', name: 'Witch', fav: 'taro', day: 1 },
    { id: 'dragon', emoji: '🐉', name: 'Dragon', fav: 'mango', day: 2 },
    { id: 'frog', emoji: '🐸', name: 'Frog', fav: 'matcha', day: 3 },
    { id: 'fox', emoji: '🦊', name: 'Fox', fav: 'straw', day: 4 },
    { id: 'ghost', emoji: '👻', name: 'Ghost', fav: 'black', milk: 'moon', day: 5 },
    { id: 'owl', emoji: '🦉', name: 'Owl', fav: 'blue', day: 6 },
    { id: 'mushroom', emoji: '🍄', name: 'Mushroom', fav: 'brown', day: 7 },
  ];

  // ---- Balance -----------------------------------------------------------------------------
  const BAL = {
    pourRate: 0.32,          // cup fraction per second while the pour button is held
    pearlCook: 12,           // seconds until a pot of pearls is done
    pearlPerfect: 8,         // ...and how long after that they stay perfect
    pearlMushy: 10,          // ...then fade to mushy over this many seconds
    pearlBatch: 8,           // scoops per pot
    waitPar: 45,             // seconds a customer waits happily from ordering to served
    waitParPerItem: 6,       // extra patience per topping scoop
    waitDropPerSec: 1.5,     // score points lost per second past par
    waitFloor: 25,
    pourPtsPerPct: 4,        // points lost per 1% of cup the pour line is off
    shakeZone: 0.18,         // half-width of the perfect shake zone (0..1 meter)
    tipBase: 2, tipPerItem: 1,
  };

  // Upgrades bought between days with tips.
  const UPGRADES = [
    { id: 'pot', name: 'Bigger pearl pot', desc: '+4 scoops per pot', price: 30, max: 2 },
    { id: 'stools', name: 'Comfy stools', desc: 'Customers wait 10s longer', price: 40, max: 3 },
    { id: 'jar', name: 'Fancy tip jar', desc: '+1 tip per drink', price: 60, max: 2 },
    { id: 'timer', name: 'Pearl timer', desc: 'The pot chimes when pearls are perfect', price: 25, max: 1 },
  ];

  // ---- Helpers -----------------------------------------------------------------------------
  function rng(seed) {
    let s = (seed >>> 0) || 1;
    return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const round2 = (x) => Math.round(x * 100) / 100;
  const unlocked = (list, day) => list.filter((x) => x.day <= day);

  // ---- Orders ------------------------------------------------------------------------------
  // An order: { who, tea, teaTo, milk, milkTo, ice, toppings: {id: scoops} }.
  // teaTo / milkTo are fill lines as cup fractions (milk sits on top of the tea).
  function makeOrder(r, day, who) {
    const teas = unlocked(TEAS, day);
    const favOk = teas.some((t) => t.id === who.fav);
    const tea = favOk && r() < 0.7 ? who.fav : pick(r, teas).id;
    let milk = null;
    if (!who.noMilk && r() < 0.75) milk = who.milk && unlocked(MILKS, day).some((m) => m.id === who.milk) ? who.milk : pick(r, unlocked(MILKS, day)).id;
    // lines snap to 5% steps so tickets read cleanly
    const teaTo = milk ? round2(0.35 + Math.floor(r() * 5) * 0.05) : round2(0.6 + Math.floor(r() * 5) * 0.05);
    const milkTo = milk ? round2(Math.min(0.9, teaTo + 0.15 + Math.floor(r() * 4) * 0.05)) : null;
    const ice = day >= ICE_FROM_DAY ? Math.floor(r() * 3) : 0;
    const tops = unlocked(TOPPINGS, day);
    const toppings = {};
    const kinds = day === 1 ? 1 : 1 + (r() < Math.min(0.6, day * 0.08) ? 1 : 0);
    const pool = tops.slice();
    for (let k = 0; k < kinds && pool.length; k++) {
      const t = pool.splice(Math.floor(r() * pool.length), 1)[0];
      toppings[t.id] = 1 + Math.floor(r() * (day < 3 ? 2 : 3));
    }
    return { who: who.id, tea, teaTo, milk, milkTo, ice, toppings };
  }

  // A day's schedule: who arrives when, and what they order. Deterministic per (day, seed).
  function makeDay(day, seed) {
    const r = rng((seed * 7919 + day * 104729) >>> 0);
    const cast = unlocked(REGULARS, day);
    const count = Math.min(4 + day, 12);
    const arrivals = [];
    let t = 1.5, prev = null;
    for (let i = 0; i < count; i++) {
      // a newly unlocked regular always shows up first on their debut day
      let who = i === 0 ? cast.find((c) => c.day === day) : null;
      if (!who) { const opts = cast.filter((c) => c !== prev); who = pick(r, opts.length ? opts : cast); }
      arrivals.push({ at: round2(t), order: makeOrder(r, day, who) });
      prev = who;
      const gap = Math.max(10, 26 - day * 1.5);
      t += gap * (0.75 + r() * 0.5);
    }
    return { day, seed, arrivals };
  }

  // ---- Pearls ------------------------------------------------------------------------------
  // Quality (0..1) of pearls drained `t` seconds after the pot was started.
  function pearlQuality(t) {
    if (t < BAL.pearlCook * 0.5) return 0;                      // raw: can't drain
    if (t < BAL.pearlCook) return round2(0.4 + 0.6 * (t - BAL.pearlCook * 0.5) / (BAL.pearlCook * 0.5)); // a bit chewy
    if (t <= BAL.pearlCook + BAL.pearlPerfect) return 1;
    return round2(clamp(1 - 0.7 * (t - BAL.pearlCook - BAL.pearlPerfect) / BAL.pearlMushy, 0.3, 1));
  }
  function pearlState(t) {
    if (t < BAL.pearlCook * 0.5) return 'raw';
    if (t < BAL.pearlCook) return 'chewy';
    if (t <= BAL.pearlCook + BAL.pearlPerfect) return 'perfect';
    return 'mushy';
  }

  // ---- Grading -----------------------------------------------------------------------------
  // drink: { tea, teaAt, milk, milkAt, ice, toppings: {id: scoops}, pearlQ, shake (0..1 accuracy) }
  // teaAt / milkAt: where the player stopped pouring (cup fractions); milkAt is the total height.
  function gradePour(order, d) {
    let s = 100;
    if (d.tea !== order.tea) s -= 50;
    s -= Math.abs((d.teaAt || 0) - order.teaTo) * 100 * BAL.pourPtsPerPct;
    if (order.milk) {
      if (!d.milk) s -= 40;
      else {
        if (d.milk !== order.milk) s -= 20;
        s -= Math.abs((d.milkAt || 0) - order.milkTo) * 100 * BAL.pourPtsPerPct;
      }
    } else if (d.milk) s -= 30;
    s -= Math.abs((d.ice || 0) - (order.ice || 0)) * 10;
    return Math.round(clamp(s, 0, 100));
  }
  function gradeToppings(order, d) {
    const want = order.toppings, have = d.toppings || {};
    const ids = new Set([...Object.keys(want), ...Object.keys(have)]);
    let wanted = 0, off = 0;
    for (const id of ids) { wanted += want[id] || 0; off += Math.abs((want[id] || 0) - (have[id] || 0)); }
    let s = 100 - off * 25;
    if (want.pearls && have.pearls) s -= Math.round((1 - (d.pearlQ == null ? 1 : d.pearlQ)) * 40);
    return Math.round(clamp(s, 0, 100));
  }
  function gradeShake(d) { return Math.round(clamp(d.shake == null ? 0 : d.shake, 0, 1) * 100); }
  function gradeWait(order, waited, upgrades) {
    const items = Object.values(order.toppings).reduce((a, b) => a + b, 0);
    const par = BAL.waitPar + BAL.waitParPerItem * items + 10 * ((upgrades && upgrades.stools) || 0);
    return Math.round(clamp(100 - Math.max(0, waited - par) * BAL.waitDropPerSec, BAL.waitFloor, 100));
  }
  function grade(order, drink, waited, upgrades) {
    const parts = { wait: gradeWait(order, waited, upgrades), pour: gradePour(order, drink), toppings: gradeToppings(order, drink), shake: gradeShake(drink) };
    const total = Math.round((parts.wait + parts.pour + parts.toppings + parts.shake) / 4);
    const items = Object.values(order.toppings).reduce((a, b) => a + b, 0);
    const tipMax = BAL.tipBase + BAL.tipPerItem * items + ((upgrades && upgrades.jar) || 0);
    const tip = Math.max(1, Math.round(tipMax * (total / 100) * (total >= 90 ? 1.5 : 1)));
    const stars = total >= 90 ? 3 : total >= 70 ? 2 : total >= 45 ? 1 : 0;
    return { parts, total, tip, stars };
  }

  // Where the shake meter's needle is at time t (0..1, ping-pong), and how good a tap there is.
  function shakeNeedle(t, speed) { const x = (t * (speed || 0.9)) % 2; return x < 1 ? x : 2 - x; }
  function shakeScore(pos) { const off = Math.abs(pos - 0.5); return off <= BAL.shakeZone / 2 ? 1 : round2(clamp(1 - (off - BAL.shakeZone / 2) / 0.4, 0, 1)); }

  function upgradeCost(u, level) { return Math.round(u.price * Math.pow(1.6, level)); }

  const API = { TEAS, MILKS, TOPPINGS, REGULARS, UPGRADES, BAL, ICE_FROM_DAY, rng, unlocked, makeOrder, makeDay,
    pearlQuality, pearlState, gradePour, gradeToppings, gradeShake, gradeWait, grade, shakeNeedle, shakeScore, upgradeCost };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Rush = API;
})(this);
