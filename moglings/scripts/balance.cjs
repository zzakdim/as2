// Balance bot: plays Moglings with a simple greedy plan (breed the best, fight when it wins, buy mewing when it flips a loss)
// and reports how many days a run takes to beat the Gigamog. node scripts/balance.cjs [runs] [firstSeed]
const Rng = require('../www/js/rng.js');
const Genes = require('../www/js/genes.js');
const Rules = require('../www/js/rules.js');
const { LEAGUES, NEST, START_AURA, LOSS_AURA, GEAR_BY } = Rules;

function play(seed, maxDays) {
  const rng = Rng.create(seed), r = () => rng.next();
  Genes.setRng(r);
  const pick = (a) => a[Math.floor(r() * a.length)];
  let id = 1;
  const mk = (g, parents) => ({ id: id++, g, ph: Genes.phen(g), parents, laid: false, fought: false });
  const sc = (m) => Genes.mogScore(m.ph);
  let nest = [[2.6, 3.6, 'f'], [3.0, 4.0, 'm'], [3.6, 4.6, 'm'], [3.9, 4.9, 'f']].map(([lo, hi, sex]) => mk(Genes.genesInBand(lo, hi, 0, sex), null));
  let aura = START_AURA, league = 0, wins = 0, cap = NEST.start, gearSpent = 0;
  const rollFormat = () => { if (LEAGUES[league].boss) return 'open'; let x = r(); for (const f of Rules.FORMATS) if ((x -= f.w) < 0) return f.id; return 'open'; };
  let format = rollFormat();
  const rivalOf = () => { const L = LEAGUES[league]; const sex = format === 'open' ? (r() < 0.5 ? 'm' : 'f') : format; return Genes.phen(Genes.genesInBand(L.band[0], L.band[1], L.boss ? 1 : 0.05, sex)); };
  let rival = rivalOf(), focus = pick(Genes.CATS).id;
  const eligible = (m) => format === 'open' || m.ph.sex === format;
  const related = (a, b) => (a.parents && a.parents.includes(b.id)) || (b.parents && b.parents.includes(a.id)) || !!(a.parents && b.parents && a.parents.some((p) => b.parents.includes(p)));
  const leagueDay = [];
  for (let day = 1; day <= maxDays; day++) {
    // Fight: anyone who wins outright, then try mewing on the closest loss.
    for (const m of nest.slice().sort((a, b) => sc(b) - sc(a))) {
      if (m.fought || !eligible(m)) continue;
      let res = Rules.judge(m.ph, rival, focus, null, null);
      if (!res.win) {
        // Try the cheapest set of gear that would win, then roll for fraud like the game does.
        const sets = [['mew'], ['pads'], ['shades'], ['lifts'], ['mew', 'pads'], ['mew', 'shades'], ['mew', 'lifts'], ['mew', 'pads', 'shades', 'lifts']];
        for (const set of sets) {
          const cost = set.reduce((n, g) => n + GEAR_BY[g].cost, 0);
          if (aura < cost) continue;
          const bonus = Object.fromEntries(set.map((g) => [GEAR_BY[g].cat, 1]));
          if (!Rules.judge(m.ph, rival, focus, bonus, null).win) continue;
          aura -= cost; gearSpent += cost;
          const caught = {};
          set.forEach((g) => { if (r() < GEAR_BY[g].fraud) caught[GEAR_BY[g].cat] = g; });
          res = Rules.judge(m.ph, rival, focus, bonus, caught);
          if (!res.win) { m.fought = true; aura += LOSS_AURA; }
          break;
        }
      }
      if (!res.win) continue;
      m.fought = true; aura += LEAGUES[league].prize; wins++;
      if (wins >= LEAGUES[league].need) {
        leagueDay.push(day);
        if (LEAGUES[league].boss) return { day, leagueDay, aura, gearSpent };
        league++; wins = 0;
        if (LEAGUES[league].boss) format = 'open';
      }
      rival = rivalOf();
    }
    // Losers still show up for the participation aura.
    nest.filter((m) => !m.fought).forEach((m) => { m.fought = true; aura += LOSS_AURA; });
    if (cap < NEST.max && aura >= NEST.cost + 10) { aura -= NEST.cost; cap += NEST.step; }
    // Breed: best unrelated ♀/♂ pairs first; keep both sexes; release the worst to make room for eggs.
    nest.sort((a, b) => sc(b) - sc(a));
    const pairs = [];
    const free = nest.slice();
    while (free.length >= 2 && pairs.length < 3) {
      const a = free.shift();
      const bi = free.findIndex((b) => b.ph.sex !== a.ph.sex && !related(a, b));
      if (bi < 0) continue;
      pairs.push([a, free.splice(bi, 1)[0]]);
    }
    const eggs = [];
    for (const [a, b] of pairs) {
      while (cap - nest.length - eggs.length < 2 && nest.length > 4) {
        const spare = nest.filter((m) => !pairs.flat().includes(m));
        const keep = (m) => nest.filter((x) => x.ph.sex === m.ph.sex).length > 2;
        const worst = spare.filter(keep).pop();
        if (!worst) break;
        nest = nest.filter((m) => m !== worst);
      }
      const n = Math.min(cap - nest.length - eggs.length, 2 + (r() < 0.35 ? 1 : 0));
      const [mom, dad] = a.ph.sex === 'f' ? [a, b] : [b, a];
      for (let i = 0; i < n; i++) eggs.push({ g: Genes.inherit(mom.g, dad.g).g, parents: [mom.id, dad.id] });
    }
    nest.push(...eggs.map((e) => mk(e.g, e.parents)));
    nest.forEach((m) => { m.laid = false; m.fought = false; });
    focus = pick(Genes.CATS).id;
    format = rollFormat(); rival = rivalOf();
  }
  return { day: null, leagueDay, aura, gearSpent };
}

const runs = +(process.argv[2] || 20), first = +(process.argv[3] || 1);
const out = [];
for (let s = first; s < first + runs; s++) { const res = play(s, 200); out.push(res); console.log(`seed ${s}: ${res.day ? 'Gigamog beaten day ' + res.day : 'not beaten in 200 days'} · leagues cleared on days ${res.leagueDay.join(', ')} · gear ${res.gearSpent} aura`); }
const done = out.filter((x) => x.day).map((x) => x.day).sort((a, b) => a - b);
console.log(`\n${done.length}/${runs} beat the Gigamog. Median day ${done[Math.floor(done.length / 2)]}, range ${done[0]}-${done[done.length - 1]}.`);
for (let i = 0; i < LEAGUES.length; i++) { const d = out.map((x) => x.leagueDay[i]).filter(Boolean).sort((a, b) => a - b); if (d.length) console.log(`${LEAGUES[i].name}: median day ${d[Math.floor(d.length / 2)]}`); }
