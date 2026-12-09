// node boba_rush/proto/engine.test.js
const R = require('./engine.js');
let fails = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };

// Days are deterministic and grow
const d1 = R.makeDay(1, 42), d1b = R.makeDay(1, 42);
ok(JSON.stringify(d1) === JSON.stringify(d1b), 'same seed, same day');
ok(JSON.stringify(R.makeDay(1, 43)) !== JSON.stringify(d1), 'different seed, different day');
ok(d1.arrivals.length === 5 && R.makeDay(10, 1).arrivals.length === 12, 'customer count grows and caps');
for (let day = 1; day <= 12; day++) for (let seed = 1; seed <= 30; seed++) {
  const d = R.makeDay(day, seed);
  const teas = R.unlocked(R.TEAS, day).map((t) => t.id), tops = R.unlocked(R.TOPPINGS, day).map((t) => t.id);
  const cast = R.unlocked(R.REGULARS, day).map((c) => c.id);
  const debut = R.REGULARS.find((c) => c.day === day);
  if (debut) ok(d.arrivals[0].order.who === debut.id, `debut regular first on day ${day}`);
  let last = -1;
  for (const a of d.arrivals) {
    const o = a.order;
    ok(a.at > last, 'arrivals in order'); last = a.at;
    ok(teas.includes(o.tea), `tea unlocked d${day}`);
    ok(cast.includes(o.who), 'customer unlocked');
    ok(Object.keys(o.toppings).every((t) => tops.includes(t)) && Object.keys(o.toppings).length >= 1, 'toppings unlocked, at least one');
    ok(o.teaTo > 0.3 && o.teaTo <= 0.85, 'tea line in range');
    if (o.milk) ok(o.milkTo > o.teaTo && o.milkTo <= 0.9, 'milk above tea, below rim');
    if (day < R.ICE_FROM_DAY) ok(o.ice === 0, 'no ice before it unlocks');
    if (o.who === 'cat') ok(!o.milk, 'Cat never takes milk');
  }
}

// Grading
const order = { who: 'witch', tea: 'taro', teaTo: 0.5, milk: 'milk', milkTo: 0.75, ice: 1, toppings: { pearls: 2 } };
const perfect = { tea: 'taro', teaAt: 0.5, milk: 'milk', milkAt: 0.75, ice: 1, toppings: { pearls: 2 }, pearlQ: 1, shake: 1 };
const g = R.grade(order, perfect, 10, {});
ok(g.total === 100 && g.stars === 3, 'perfect drink scores 100');
ok(R.gradePour(order, { ...perfect, teaAt: 0.55 }) === 80, '5% off the tea line costs 20');
ok(R.gradePour(order, { ...perfect, tea: 'black' }) === 50, 'wrong tea costs 50');
ok(R.gradePour(order, { ...perfect, milk: null }) === 60, 'missing milk costs 40');
ok(R.gradePour({ ...order, milk: null, milkTo: null }, { ...perfect }) === 70, 'unwanted milk costs 30');
ok(R.gradeToppings(order, { ...perfect, toppings: { pearls: 3 } }) === 75, 'one scoop extra costs 25');
ok(R.gradeToppings(order, { ...perfect, toppings: { pearls: 2, jelly: 1 } }) === 75, 'unwanted topping costs 25');
ok(R.gradeToppings(order, { ...perfect, pearlQ: 0.5 }) === 80, 'mushy pearls cost up to 40');
ok(R.gradeWait(order, 57, {}) === 100 && R.gradeWait(order, 67, {}) === 85, 'wait: par then 1.5/s');
ok(R.gradeWait(order, 67, { stools: 1 }) === 100, 'stools add patience');
ok(R.gradeWait(order, 1000, {}) === R.BAL.waitFloor, 'wait score has a floor');
ok(R.grade(order, perfect, 10, { jar: 1 }).tip > g.tip, 'tip jar raises tips');
ok(R.grade(order, { tea: null, toppings: {} }, 500, {}).tip >= 1, 'every drink tips at least 1');

// Pearls
ok(R.pearlState(2) === 'raw' && R.pearlQuality(2) === 0, 'raw pearls');
ok(R.pearlState(9) === 'chewy' && R.pearlQuality(9) > 0.4 && R.pearlQuality(9) < 1, 'chewy pearls');
ok(R.pearlState(15) === 'perfect' && R.pearlQuality(15) === 1, 'perfect pearls');
ok(R.pearlState(40) === 'mushy' && R.pearlQuality(40) === 0.3, 'mushy pearls bottom out');

// Shake
ok(R.shakeScore(0.5) === 1 && R.shakeScore(0.58) === 1, 'center of the meter is perfect');
ok(R.shakeScore(0) < 0.2, 'edge of the meter is poor');
ok(Math.abs(R.shakeNeedle(0.5 / 0.9) - 0.5) < 1e-9 && R.shakeNeedle(1 / 0.9) > 0.99, 'needle ping-pongs');

// Upgrades
ok(R.upgradeCost(R.UPGRADES[0], 0) === 30 && R.upgradeCost(R.UPGRADES[0], 1) === 48, 'upgrade cost grows');

console.log(`${n - fails}/${n} checks passed`);
process.exit(fails ? 1 : 0);
