// Balance bot: plays Mogglets with a simple greedy plan (breed the best, fight when it wins, buy mewing when it flips a loss)
// and reports how many days a run takes to beat the Gigamog. node scripts/balance.cjs [runs] [firstSeed]
const Rng = require('../www/js/rng.js');
const Genes = require('../www/js/genes.js');
const Rules = require('../www/js/rules.js');
const { LEAGUES, NEST, START_AURA, LOSS_AURA, GEAR_BY } = Rules;
const ASC = +(process.argv[4] || 0);

function play(seed, maxDays) {
  const rng = Rng.create(seed), r = () => rng.next();
  Genes.setRng(r);
  const pick = (a) => a[Math.floor(r() * a.length)];
  let id = 1;
  const mk = (g, parents) => ({ id: id++, g, ph: Genes.phen(g), parents, laid: false, fought: false });
  const looks = () => Genes.looksAt(league);
  const sc = (m) => Genes.mogScore(m.ph, looks());
  let nest = [[3.4, 4.2, 'f'], [3.8, 4.6, 'm'], [4.4, 5.2, 'm'], [4.6, 5.4, 'f']].map(([lo, hi, sex]) => mk(Genes.genesInBand(lo, hi, 0, sex, Genes.looksAt(0)), null));
  let aura = START_AURA, league = 0, wins = 0, cap = NEST.start, gearSpent = 0, gigs = 0, gigPay = 0, pickups = 0, landed = 0;
  const ups = Object.fromEntries((process.env.UPS || 'incub,vip').split(',').map((k) => [k, 0])); let upSpent = 0;
  const NOUPS = process.env.NOUPS === '1';
  let boss = false; const rule = () => (boss ? Rules.BOSSES[league].rule : null);
  const rollFormat = () => { if (LEAGUES[league].boss || boss) return 'open'; let x = r(); for (const f of Rules.FORMATS) if ((x -= f.w) < 0) return f.id; return 'open'; };
  let format = rollFormat();
  const rivalOf = () => { const L = LEAGUES[league]; if (boss) { const [lo, hi] = Rules.bossBand(L, ASC); return Genes.phen(Rules.bossGenes(Rules.BOSSES[league], lo, hi, looks())); } const sex = format === 'open' ? (r() < 0.5 ? 'm' : 'f') : format; const t = L.boss && !process.env.NOTIRE ? Math.min(Rules.GIGA_TIRE.max, gigaLoss * Rules.GIGA_TIRE.step) : 0; const [lo, hi] = Rules.bandAt(L, ASC).map((x) => x - t); return Genes.phen(Genes.genesInBand(lo, hi, L.boss ? 1 : 0.05, sex, looks())); };
  let bossNext = false, gigaLoss = 0; // a player who can't win a Gigamog day tries anyway and loses: the Gigamog tires
  let rival = rivalOf(), focus = pick(looks());
  const eligible = (m) => format === 'open' || m.ph.sex === format;
  const related = (a, b) => (a.parents && a.parents.includes(b.id)) || (b.parents && b.parents.includes(a.id)) || !!(a.parents && b.parents && a.parents.some((p) => b.parents.includes(p)));
  const leagueDay = [];
  for (let day = 1; day <= maxDays; day++) {
    // Fight: anyone who wins outright, then try mewing on the closest loss.
    for (const m of nest.slice().sort((a, b) => sc(b) - sc(a))) {
      if (m.fought || !eligible(m)) continue;
      let res = Rules.judge(m.ph, rival, focus, null, null, looks(), 2, rule());
      if (!res.win && rule() !== 'nogear') {
        // Try the cheapest set of gear that would win, then roll for fraud like the game does.
        const sets = [['mew'], ['pads'], ['shades'], ['lifts'], ['mew', 'pads'], ['mew', 'shades'], ['mew', 'lifts'], ['mew', 'pads', 'shades', 'lifts']].filter((set) => set.every((g) => looks().includes(GEAR_BY[g].cat)));
        for (const set of sets) {
          const cost = set.reduce((n, g) => n + GEAR_BY[g].cost, 0);
          if (aura < cost) continue;
          const bonus = Object.fromEntries(set.map((g) => [GEAR_BY[g].cat, 1]));
          if (!Rules.judge(m.ph, rival, focus, bonus, null, looks(), 2, rule()).win) continue;
          aura -= cost; gearSpent += cost;
          const caught = {};
          set.forEach((g) => { if (r() < GEAR_BY[g].fraud) caught[GEAR_BY[g].cat] = g; });
          res = Rules.judge(m.ph, rival, focus, bonus, caught, looks(), 2, rule());
          if (!res.win) { m.fought = true; aura += LOSS_AURA; }
          break;
        }
      }
      if (!res.win) continue;
      m.fought = true; aura += LEAGUES[league].prize * (boss ? Rules.BOSS_PRIZE : 1);
      if (!boss) wins++;
      if (!boss && wins >= LEAGUES[league].need && Rules.BOSSES[league]) { bossNext = true; break; } // the boss steps up tomorrow
      if (boss || wins >= LEAGUES[league].need) {
        boss = false;
        leagueDay.push(day);
        if (LEAGUES[league].boss) return { day, leagueDay, aura, gearSpent, gigs, gigPay, pickups, landed, upSpent };
        league++; wins = 0;
        if (LEAGUES[league].boss) format = 'open';
      }
      rival = rivalOf();
    }
    if (cap < NEST.max && aura >= NEST.cost + 10) { aura -= NEST.cost; cap += NEST.step; }
    // Upgrades: buy the cheapest open one when there's a cushion left (NOUPS=1 turns this off; UPS=kit,incub,vip picks
    // which. The kit is off by default: this greedy bot then spends its days on gigs instead of pick-ups and gets slower).
    if (!NOUPS) {
      const open = Rules.UPGRADES.filter((u) => ups[u.id] != null && league >= u.unlock && u.costs[ups[u.id]] != null).sort((a, b) => a.costs[ups[a.id]] - b.costs[ups[b.id]]);
      if (open.length && aura >= open[0].costs[ups[open[0].id]] + 20) { aura -= open[0].costs[ups[open[0].id]]; upSpent += open[0].costs[ups[open[0].id]]; ups[open[0].id] += 1; }
    }
    // Breed: best unrelated ♀/♂ pairs first; keep both sexes; release the worst to make room for eggs.
    nest.sort((a, b) => sc(b) - sc(a));
    // Hypergamy: each ♀ lays once, but one ♂ can sire with all of them, so every top ♀ gets the best unrelated ♂.
    const pairs = [];
    for (const f of nest.filter((m) => m.ph.sex === 'f')) {
      if (pairs.length >= 3) break;
      const dad = nest.find((m) => m.ph.sex === 'm' && !related(f, m));
      if (dad) pairs.push([f, dad]);
    }
    // Anyone not fighting: parents-to-be take a participation loss, the rest go on gigs.
    const paired = new Set(pairs.flat());
    for (const m of nest.slice()) {
      if (m.fought) continue;
      if (paired.has(m)) { m.fought = true; aura += LOSS_AURA; continue; }
      gigs += 1;
      m.up = m.up || {};
      const up = (g) => { aura -= g.cost; const d = r() < g.botch ? -1 : 1; m.up[g.look] = (m.up[g.look] || 0) + 1; m.ph = { ...m.ph, [g.look]: Math.max(0, Math.min(Genes.LOOK[g.look].max, m.ph[g.look] + d)) }; if (g.burn) m.ph = { ...m.ph, weight: Math.max(0, m.ph.weight - g.burn) }; };
      const helps = (g) => looks().includes(g.look) && (m.up[g.look] || 0) < g.cap + (ups.kit || 0) && aura >= g.cost + 6 && Genes.catScore({ ...m.ph, [g.look]: Math.min(Genes.LOOK[g.look].max, m.ph[g.look] + 1) }, g.look) > Genes.catScore(m.ph, g.look);
      const g = ['gym', 'smash', 'turkey', 'cantho'].map((id) => Rules.GIGS_BY[id]).find(helps);
      if (g) { up(g); continue; }
      // Shoot your shot when there's room and the stranger would be a keeper (fresh, unrelated blood).
      {
        const sex = m.ph.sex === 'm' ? 'f' : 'm', mine = sc(m);
        const [plo, phi0] = Rules.pickupBand(mine, league); const phi = Math.min(Math.max(Rules.VIP_MAX, phi0), phi0 + Rules.VIP_STEP * (ups.vip || 0)); const tg = Genes.genesInBand(plo, phi, 0.02, sex, looks());
        const t = mk(tg, null), ts = sc(t);
        const med = nest.map(sc).sort((a, b) => a - b)[Math.floor(nest.length / 2)];
        if (ts >= med && Rules.pickupChance(mine, ts) >= 0.35) { pickups++; if (r() < Rules.pickupChance(mine, ts)) {
          // Make room by sending the weakest unpaired mogglet to touch grass.
          if (nest.length >= cap) { const w = nest.filter((x) => !paired.has(x) && x !== m).sort((a, b) => sc(a) - sc(b))[0]; if (w) nest = nest.filter((x) => x !== w); }
          nest.push(t); landed++;
        }
        continue; }
      }
      const buxx = Rules.buxxPay(sc(m));
      aura += Math.max(buxx, Rules.GIGS_BY.wage.pay); gigPay += Math.max(buxx, Rules.GIGS_BY.wage.pay);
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
      for (let i = 0; i < n; i++) eggs.push({ g: Genes.inherit(mom.g, dad.g, 1 + (ups.incub || 0)).g, parents: [mom.id, dad.id] });
    }
    nest.push(...eggs.map((e) => mk(e.g, e.parents)));
    nest.forEach((m) => {
      m.laid = false; m.fought = false;
      // Bodyfat creeps like the game; once judged, the bot cuts anyone past their sweet spot.
      if (r() < Rules.WEIGHT_CREEP && m.ph.weight < 6) m.ph = { ...m.ph, weight: m.ph.weight + 1 };
      const o = Genes.optOf(Genes.LOOK.weight, m.ph.sex);
      if (looks().includes('weight') && m.ph.weight > o + 1 && aura >= Rules.CARE_BY.cut.cost + 6) { aura -= Rules.CARE_BY.cut.cost; m.ph = { ...m.ph, weight: Math.max(0, m.ph.weight - 2) }; }
    });
    if (LEAGUES[league].boss) gigaLoss++;
    if (bossNext) { bossNext = false; boss = true; }
    focus = pick(looks());
    format = boss ? 'open' : rollFormat(); rival = rivalOf();
  }
  return { day: null, leagueDay, aura, gearSpent };
}

const runs = +(process.argv[2] || 20), first = +(process.argv[3] || 1);
// Optional 4th arg: ascension level (rivals tougher by Rules.ASC_STEP each). The bot doesn't carry a champion, so this is a worst case.
const out = [];
for (let s = first; s < first + runs; s++) { const res = play(s, 200); out.push(res); console.log(`seed ${s}: ${res.day ? 'Gigamog beaten day ' + res.day : 'not beaten in 200 days'} · leagues cleared on days ${res.leagueDay.join(', ')} · gear ${res.gearSpent} aura · ${res.gigs} gigs, ${res.gigPay} aura from jobs · pick-ups ${res.landed}/${res.pickups}`); }
const done = out.filter((x) => x.day).map((x) => x.day).sort((a, b) => a - b);
console.log(`\n${done.length}/${runs} beat the Gigamog. Median day ${done[Math.floor(done.length / 2)]}, range ${done[0]}-${done[done.length - 1]}.`);
for (let i = 0; i < LEAGUES.length; i++) { const d = out.map((x) => x.leagueDay[i]).filter(Boolean).sort((a, b) => a - b); if (d.length) console.log(`${LEAGUES[i].name}: median day ${d[Math.floor(d.length / 2)]}`); }
