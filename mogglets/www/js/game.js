// Mogglets: breed mogglets, hatch eggs, and mog off against league rivals in men's, women's and open brackets.
// State lives in one object saved to localStorage (mg-run). All randomness comes from the run's seeded generator.
(function () {
  'use strict';
  const { Genes, Draw, Rng, Sfx, Rules } = window.MG;
  const { LOOK, ALL, TIERS, tierOf, tierName, catName, catWord, phen, mogScore, optOf } = Genes;
  const CAT = LOOK;
  const { LEAGUES, FORMATS, GEAR, GEAR_BY, CARE, CARE_BY, WEIGHT_CREEP, GIGS, GIGS_BY, buxxPay, pickupChance, PICKUP_BAND, NEST, SWAB_COST, START_AURA, LOSS_AURA } = Rules;
  const $ = (s) => document.querySelector(s);
  const app = $('#app'), bar = $('#bar'), sheet = $('#sheet'), hud = $('#hud');
  const SAVE = 'mg-run', BEST = 'mg-best', VERSION = 4;

  const TIER_LINE = {
    m: {
      chud: "It's over. Back to the mewing mines.",
      ltn: 'Low tier normie. Has potential (has none).',
      mtn: 'Mid tier normie. Extremely mid.',
      htn: 'High tier normie. Gym membership energy.',
      chadlite: 'Chadlite. The jaw is jawing.',
      chad: 'Chad. Mogs on sight.',
      gigamog: 'GIGACHAD. Ascended. The halo effect is real.',
    },
    f: {
      chud: "It's over. Even the bangs can't save this.",
      ltn: 'Low tier Becky. Mewing in the group chat.',
      mtn: 'Mid tier Becky. Mid, but committed.',
      htn: 'High tier Becky. Pilates energy.',
      chadlite: 'Stacylite. Fox eyes loading.',
      chad: 'Stacy. Mogs the whole brunch.',
      gigamog: 'GIGASTACY. Ascended. Hunter eyes, fox eyes, all the eyes.',
    },
  };
  const NAMES = {
    m: [['Chad', 'Brad', 'Thad', 'Trev', 'Kev', 'Bort', 'Jaw', 'Clav', 'Mew', 'Brayd', 'Dex', 'Grim', 'Tyl', 'Kyl', 'Jax'], ['ley', 'ton', 'ward', 'ius', 'bert', 'o', 'ster', 'worth', 'ington', 'den', 'mus', 'en', 'son']],
    f: [['Stac', 'Beck', 'Brit', 'Kayl', 'Mad', 'Ash', 'Jess', 'Tiff', 'Lex', 'Bri', 'Sav', 'Mack', 'Ayl', 'Jayl', 'Kenz'], ['ey', 'ii', 'lyn', 'a', 'ie', 'ella', 'ee', 'anna', 'leigh', 'ynn', 'ah', 'ette']],
  };
  const RIVAL_TITLES = {
    m: ['the Clavicled', 'Who Mews', 'of the Basement', 'the Tall-ish', 'Hunter-Eyed', 'Jawson', 'the Frame', 'Three Swoops', 'the Ascended'],
    f: ['the Fox-Eyed', 'Who Mews', 'of Pilates', 'the Runway', 'Cheekbones', 'Curtain Bangs', 'the Unbothered', 'Clavs for Days', 'the Ascended'],
  };
  const SEX_MARK = { m: '♂', f: '♀' };

  // ------------------------------------------------------------------ state
  let S = null, rng = null;
  let sel = [];
  let tab = 'nest';
  let pickedFighter = null;
  const equipped = new Set();

  const r = () => rng.next();
  const pick = (a) => a[Math.floor(r() * a.length)];
  const save = () => { S.rng = rng.state(); try { localStorage.setItem(SAVE, JSON.stringify(S, (k, v) => (k === '_base' ? undefined : v))); } catch (e) { /* private mode */ } };
  const byId = (id) => S.nest.find((m) => m.id === id);
  // Looks the judges know about so far: four at the start, more with each league.
  const looks = () => (S.won ? ALL : Genes.looksAt(S.league));
  const cats = () => looks().map((id) => LOOK[id]);
  const known = (id) => looks().includes(id);
  // A mogglet's looks: genes, plus gig upgrades (gym, bonesmashing...), bodyfat drift and cuts, plus an active skin routine.
  // Upgrades are acquired, so they never reach the eggs: inherit() only reads m.g.
  const clampLook = (id, v) => Math.max(0, Math.min(LOOK[id].max, v));
  const ph = (m) => {
    const base = m._base || (m._base = phen(m.g));
    const o = Object.assign({}, base);
    for (const id in m.up || {}) o[id] = clampLook(id, base[id] + m.up[id]);
    o.weight = clampLook('weight', base.weight + (m.bulk || 0));
    if (m.glow >= S.day) o.skin = LOOK.skin.max;
    return o;
  };
  const busyWith = (m) => (m.gig ? GIGS_BY[m.gig].name : '');
  const sexOf = (m) => ph(m).sex;
  const score = (m) => mogScore(ph(m), looks());
  const name = (sex) => pick(NAMES[sex][0]) + pick(NAMES[sex][1]);
  const fmtOf = () => FORMATS.find((x) => x.id === S.format);

  function rollFormat() {
    if (LEAGUES[S.league].boss) return 'open';
    let x = r();
    for (const f of FORMATS) { if ((x -= f.w) < 0) return f.id; }
    return 'open';
  }
  function newRun(seed) {
    S = { v: VERSION, seed, day: 1, aura: START_AURA, league: 0, wins: 0, nest: [], eggs: [], cap: NEST.start, gear: { mew: 0, pads: 0, shades: 0, lifts: 0 }, care: { cut: 0, glow: 0 }, nextId: 1, focus: null, format: 'open', rival: null, won: false, record: { w: 0, l: 0, eggs: 0 } };
    rng = Rng.create(seed);
    Genes.setRng(r);
    // Four starters, two of each: a couple of low tiers and a couple of mids.
    [[3.4, 4.2, 'f'], [3.8, 4.6, 'm'], [4.4, 5.2, 'm'], [4.6, 5.4, 'f']].forEach(([lo, hi, sex]) => addMog(Genes.genesInBand(lo, hi, 0, sex, Genes.looksAt(0)), null));
    newDay();
    save();
  }
  function newDay() {
    S.focus = pick(looks());
    S.format = rollFormat();
    newRival();
  }
  function addMog(g, parents) {
    const sex = g.S.includes('Y') ? 'm' : 'f';
    const m = { id: S.nextId++, name: name(sex), g, parents: parents || null, gen: parents ? Math.max(...parents.map((p) => (byId(p) || { gen: 0 }).gen)) + 1 : 0, laid: false, fought: false, swab: false, wins: 0 };
    S.nest.push(m);
    return m;
  }
  function newRival() {
    const L = LEAGUES[S.league];
    const sex = S.format === 'open' ? (r() < 0.5 ? 'm' : 'f') : S.format;
    const g = Genes.genesInBand(L.band[0], L.band[1], L.boss ? 1 : 0.05, sex, looks());
    S.rival = { name: L.boss ? 'THE GIGAMOG' : `${name(sex)} ${pick(RIVAL_TITLES[sex])}`, g };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE));
      if (raw && (raw.v === VERSION || raw.v === 3) && Array.isArray(raw.nest)) {
        S = raw; rng = Rng.create(S.seed); rng.setState(S.rng); Genes.setRng(r);
        return true;
      }
    } catch (e) { /* fall through */ }
    return false;
  }

  const related = (a, b) => {
    if (a.parents && a.parents.includes(b.id)) return true;
    if (b.parents && b.parents.includes(a.id)) return true;
    return !!(a.parents && b.parents && a.parents.some((p) => b.parents.includes(p)));
  };
  const room = () => S.cap - S.nest.length - S.eggs.length;
  const eligible = (m) => S.format === 'open' || sexOf(m) === S.format;
  // Hypergamy: a ♂ can lay eggs with any number of ♀ in a day; each ♀ lays once a day.
  const pairProblem = (a, b) => (sexOf(a) === sexOf(b) ? 'takes a ♂ and a ♀' : (sexOf(a) === 'f' ? a : b).laid ? 'she already laid today' : a.gig || b.gig ? 'one of them is busy on a gig today' : related(a, b) ? 'too related. Even mogglets have standards' : room() <= 0 ? 'nest is full (tap i on someone to send them to touch grass)' : '');

  // ------------------------------------------------------------------ actions
  function layEggs() {
    const pair = sel.map(byId);
    if (pair.length < 2 || pair.some((m) => !m)) return;
    const why = pairProblem(pair[0], pair[1]);
    if (why) return toast(`Can't pair: ${why}.`);
    const mom = pair.find((m) => sexOf(m) === 'f'), dad = pair.find((m) => sexOf(m) === 'm');
    const n = Math.min(room(), 2 + (r() < 0.35 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const { g, mutation } = Genes.inherit(mom.g, dad.g);
      S.eggs.push({ g, parents: [mom.id, dad.id], colors: [ph(mom).color, ph(dad).color], mutation });
    }
    mom.laid = true; dad.sired = (dad.sired || 0) + 1;
    S.record.eggs += n;
    sel = [];
    Sfx.lay(n);
    toast(`${mom.name} laid ${n} egg${n > 1 ? 's' : ''} with ${dad.name}. They hatch tonight.`);
    save(); render();
  }

  function endDay() {
    const eggs = S.eggs;
    S.eggs = [];
    const born = eggs.map((e) => Object.assign(addMog(e.g, e.parents), { mutation: e.mutation, colors: e.colors }));
    S.nest.forEach((m) => {
      m.laid = false; m.fought = false; m.gig = null; m.sired = 0; m.target = null;
      if (r() < WEIGHT_CREEP && ph(m).weight < LOOK.weight.max) m.bulk = (m.bulk || 0) + 1;
    });
    S.day += 1;
    newDay();
    sel = []; pickedFighter = null; equipped.clear();
    save(); render();
    if (born.length) showHatch(born);
    else toast(dayLine());
  }
  const dayLine = () => `Day ${S.day}: ${fmtOf().name}. Judges are looksmaxxing ${catName(CAT[S.focus], S.format === 'f' ? 'f' : 'm').toLowerCase()} today.`;

  function release(m) {
    S.nest = S.nest.filter((x) => x.id !== m.id);
    sel = sel.filter((id) => id !== m.id);
    if (pickedFighter === m.id) pickedFighter = null;
    closeSheet();
    toast(`${m.name} went to touch grass. Forever.`);
    save(); render();
  }

  function swab(m) {
    if (S.aura < SWAB_COST) return toast(`A swab costs ${SWAB_COST} aura.`);
    S.aura -= SWAB_COST; m.swab = true;
    Sfx.scan();
    save(); render(); showMog(m);
  }

  function useCare(m, id) {
    const c = CARE_BY[id];
    if (!S.care[id]) return toast(`Buy a ${c.name.toLowerCase()} in the shop first.`);
    S.care[id] -= 1;
    if (id === 'cut') { m.bulk = (m.bulk || 0) - c.drop; toast(`${m.name} is in a cut. Jawline loading.`); }
    else { m.glow = S.day + c.days - 1; toast(`${m.name} started the glass skin routine. ${c.days} days of glow.`); }
    Sfx.sparkle(0); save(); render(); showMog(m);
  }

  function buy(id) {
    if (CARE_BY[id]) {
      const c = CARE_BY[id];
      if (S.aura < c.cost) return toast('Not enough aura.');
      S.aura -= c.cost; S.care[id] += 1;
    } else if (id === 'nest') {
      if (S.cap >= NEST.max) return;
      if (S.aura < NEST.cost) return toast('Not enough aura.');
      S.aura -= NEST.cost; S.cap += NEST.step;
    } else {
      const g = GEAR_BY[id];
      if (S.aura < g.cost) return toast('Not enough aura.');
      S.aura -= g.cost; S.gear[id] += 1;
    }
    Sfx.coin(); save(); render();
  }

  // A gig takes the mogglet's whole day: no pairing, no mog-off. Upgrades stick; pay gigs pay now.
  const gigProblem = (m, g) => {
    if (m.gig) return `already on a gig (${busyWith(m)})`;
    if (m.laid || m.fought) return 'already busy today';
    if (g.kind === 'up') {
      if (!known(g.look)) return 'judges don\'t care about that look yet';
      if (((m.up || {})[g.look] || 0) >= g.cap) return 'maxed out';
      if (S.aura < g.cost) return `costs ${g.cost} aura`;
    } else if (g.kind === 'pickup') { if (room() <= 0) return 'nest is full'; }
    else if (g.min && score(m) < g.min) return `needs ${g.min}+ PSL`;
    return '';
  };
  // Pick-ups: strangers are capped by the league you've reached, so spamming pick-ups in the Basement can't land a Gigachad.
  // The stranger is rolled once per mogglet per day (kept on m.target), so closing and reopening can't reroll.
  function pickupTarget(m) {
    if (!m.target) {
      const mine = score(m), sex = sexOf(m) === 'm' ? 'f' : 'm';
      const [lo, hi] = Rules.pickupBand(mine, S.won ? LEAGUES.length - 1 : S.league);
      m.target = { g: Genes.genesInBand(lo, hi, 0.02, sex, looks()), name: name(sex) };
      save();
    }
    return m.target;
  }
  const PICKUP_WIN = ['Rizz confirmed.', 'Unspoken rizz.', 'Mogged into a yes.', 'The halo effect is real.'];
  const PICKUP_FAIL = ['Got curved.', 'Left on read.', 'Friendzoned on sight.', 'Mogged by the bouncer.'];
  function showPickup(m) {
    const t = pickupTarget(m), tp = phen(t.g), ts = mogScore(tp, looks()), ms = score(m);
    const ch = pickupChance(ms, ts), why = gigProblem(m, GIGS_BY.pickup);
    const gap = ms - ts;
    const line = gap >= 1 ? 'You mog them. Easy mode.' : gap > -0.2 ? 'Same league. Coin flip.' : 'Out of your league. Hypergamy says good luck.';
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><h2>Shoot your shot</h2>
      <section class="arena"><div class="side">${Draw.mogglet(ph(m), { title: m.name })}<p><b>${mark(sexOf(m))} ${m.name}</b><br>${tierBadge(ms, sexOf(m))} ${fmt(ms)}</p></div><div class="vs">♥</div><div class="side">${Draw.mogglet(tp, { title: t.name })}<p><b>${mark(tp.sex)} ${t.name}</b><br>${tierBadge(ts, tp.sex)} ${fmt(ts)}</p></div></section>
      <p class="hint">${line} Odds: <b class="gold">${Math.round(ch * 100)}%</b>. If it works, ${t.name} moves into your nest. Either way it takes ${m.name}'s day.</p>
      <p class="row"><button class="ghost" data-act="info" data-id="${m.id}">Back</button><button class="go" data-act="shoot" data-id="${m.id}"${why ? ' disabled' : ''}>${why ? why[0].toUpperCase() + why.slice(1) : 'Shoot your shot'}</button></p>`);
  }
  function shoot(m) {
    const why = gigProblem(m, GIGS_BY.pickup);
    if (why) return toast(`${m.name}: ${why}.`);
    const t = pickupTarget(m), ts = mogScore(phen(t.g), looks());
    const ok = r() < pickupChance(score(m), ts);
    m.gig = 'pickup'; m.target = null;
    if (ok) {
      const nm = addMog(t.g, null); nm.name = t.name; nm.from = m.id;
      S.record.pickups = (S.record.pickups || 0) + 1;
      Sfx.fanfare(0); toast(`${pick(PICKUP_WIN)} ${t.name} moved into the nest.`);
      save(); render(); showMog(nm);
    } else {
      Sfx.sad(0); toast(`${pick(PICKUP_FAIL)} ${m.name} goes home alone.`);
      save(); render(); closeSheet();
    }
  }
  function doGig(m, id) {
    const g = GIGS_BY[id];
    if (g.kind === 'pickup') return showPickup(m);
    const why = gigProblem(m, g);
    if (why) return toast(`${m.name}: ${why}.`);
    m.gig = id;
    if (g.kind === 'up') {
      S.aura -= g.cost;
      m.up = m.up || {};
      const botched = r() < g.botch;
      m.up[g.look] = (m.up[g.look] || 0) + (botched ? -1 : 1);
      if (g.burn) m.bulk = (m.bulk || 0) - g.burn;
      const nm = catName(LOOK[g.look], sexOf(m));
      if (botched) { Sfx.sad(0); toast(`${g.name} went wrong. ${m.name} lost a point of ${nm}. It's over (for that look).`); }
      else { Sfx.sparkle(0); toast(`${m.name}: +1 ${nm}. ${id === 'smash' ? 'Bones: smashed.' : id === 'gym' ? 'Clavs: pumped.' : 'Ascending.'}`); }
    } else {
      const pay = id === 'buxx' ? buxxPay(score(m)) : g.pay;
      S.aura += pay; S.record.gigs = (S.record.gigs || 0) + pay;
      Sfx.coin();
      toast(id === 'buxx' ? `${m.name} collected ${pay} aura in betabuxx. The simps thank you.` : `${m.name} did a wagecage shift. +${pay} aura. Grim.`);
    }
    save(); render(); showMog(m);
  }

  // One mog-off: six rounds, the judges' focus counts double. Gear adds a raw point; fraud zeroes that round.
  function mogOff(m) {
    if (m.gig) return toast(`${m.name} is busy: ${busyWith(m)}.`);
    if (!eligible(m)) return toast(`${fmtOf().name} today: ${fmtOf().short.toLowerCase()}.`);
    const L = LEAGUES[S.league];
    const mine = ph(m), theirs = phen(S.rival.g);
    const bonus = {}, caught = {};
    for (const id of equipped) {
      if (!S.gear[id]) continue;
      S.gear[id] -= 1;
      const g = GEAR_BY[id];
      bonus[g.cat] = 1;
      if (r() < g.fraud) caught[g.cat] = id;
    }
    const { rounds, me, them, win } = Rules.judge(mine, theirs, S.focus, bonus, caught, looks());
    m.fought = true;
    const result = { m, rival: S.rival, rounds, me, them, win, league: S.league, prize: win ? L.prize : LOSS_AURA, promoted: false, champion: false };
    S.aura += result.prize;
    if (win) {
      m.wins += 1; S.record.w += 1; S.wins += 1;
      if (S.wins >= L.need) {
        if (L.boss) { S.won = true; result.champion = true; saveBest(); }
        else {
          S.league += 1; S.wins = 0; result.promoted = true;
          result.unlocked = Genes.UNLOCKS[S.league].map((id) => LOOK[id]);
          if (LEAGUES[S.league].boss) S.format = 'open';
          if (!looks().includes(S.focus)) S.focus = pick(looks());
        }
      }
      if (!S.won) newRival();
    } else S.record.l += 1;
    equipped.clear(); pickedFighter = null;
    save();
    showFight(result);
  }
  function saveBest() {
    try {
      const best = +localStorage.getItem(BEST) || 0;
      if (!best || S.day < best) localStorage.setItem(BEST, String(S.day));
    } catch (e) { /* ignore */ }
  }

  // ------------------------------------------------------------------ views
  const fmt = (n) => (Math.round(n * 10) / 10).toFixed(1);
  const tierBadge = (s, sex) => { const t = tierOf(s); return `<span class="tier" style="--t:${t.color}">${tierName(t, sex)}</span>`; };
  const mark = (sex) => `<i class="sx ${sex}">${SEX_MARK[sex]}</i>`;

  function renderHud() {
    hud.innerHTML = `<span>Day <b>${S.day}</b></span><span class="au">Aura <b>${S.aura}</b></span>`;
  }
  function render() {
    renderHud();
    if (S.won) return renderWon();
    if (tab === 'mog') return renderMog();
    if (tab === 'nest') renderNest(); else renderShop();
    renderBar();
  }
  function leagueCard() {
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp, looks());
    const pips = Array.from({ length: L.need }, (_, i) => `<i class="${i < S.wins ? 'on' : ''}"></i>`).join('');
    return `<button class="league" data-act="tab" data-tab="mog"><div class="rv">${Draw.mogglet(rp)}</div><div><small>${L.name} · <b class="fm ${S.format}">${fmtOf().name}</b></small><h3>${mark(rp.sex)} ${S.rival.name}</h3><p>${tierBadge(rs, rp.sex)} <b>${fmt(rs)}</b> PSL <span class="pips">${pips}</span></p><p class="focus">Judges want <b>${catName(CAT[S.focus], rp.sex)}</b> (×2)</p></div></button>`;
  }
  function mogCard(m) {
    const s = score(m), p = ph(m);
    const chips = [m.laid ? '<em>laid</em>' : '', m.sired ? `<em>${m.sired > 1 ? `${m.sired} ♀` : 'sired'}</em>` : '', m.fought ? '<em>mogged</em>' : '', m.gig ? `<em>${({ up: 'maxxing', pickup: 'out' })[GIGS_BY[m.gig].kind] || 'working'}</em>` : '', p.aura ? '<em class="gold">halo</em>' : '', m.wins ? `<em>${m.wins}W</em>` : ''].join('');
    const on = sel.includes(m.id);
    return `<div class="card${on ? ' on' : ''}${m.fought || m.gig ? ' tired' : ''}"><button class="pick" data-act="sel" data-id="${m.id}" aria-pressed="${on}">${Draw.mogglet(p, { title: m.name })}<span class="nm">${mark(p.sex)} ${m.name}</span><span class="sc">${tierBadge(s, p.sex)} <b>${fmt(s)}</b></span><span class="chips">${chips}</span></button><button class="info" data-act="info" data-id="${m.id}" aria-label="About ${m.name}">i</button></div>`;
  }
  function renderNest() {
    const eggs = S.eggs.map((e) => `<div class="eggc">${Draw.egg(e.colors[0], e.colors[1], 0)}</div>`).join('');
    const order = S.nest.slice().sort((a, b) => (sexOf(a) === sexOf(b) ? score(b) - score(a) : sexOf(a) === 'm' ? -1 : 1));
    app.innerHTML = `${leagueCard()}
      ${S.eggs.length ? `<h2>Eggs <small>hatch when you end the day</small></h2><div class="eggs">${eggs}</div>` : ''}
      <h2>Nest <small>${S.nest.length + S.eggs.length}/${S.cap} · tap a ♂ and a ♀ to pair</small></h2>
      <div class="grid">${order.map((m) => mogCard(m)).join('')}</div>`;
  }
  function oddsLine(a, b) {
    if (!(a.swab && b.swab)) return '<span class="odds">Swab both to see egg odds.</span>';
    const mom = sexOf(a) === 'f' ? a : b, dad = mom === a ? b : a;
    const top = Math.max(score(a), score(b));
    const nextT = TIERS.find((t) => t.min > top) || TIERS[TIERS.length - 1];
    const pBetter = Genes.eggOdds(mom.g, dad.g, Math.round((top + 0.1) * 10) / 10, looks());
    const pNext = Genes.eggOdds(mom.g, dad.g, nextT.min, looks());
    return `<span class="odds">Per egg: <b>${Math.round(pBetter * 100)}%</b> mogs both parents · <b>${Math.round(pNext * 100)}%</b> ${nextT.name}/${nextT.fname}+</span>`;
  }
  function tabs() {
    return `<nav class="tabs">${[['nest', 'Nest'], ['mog', 'Mog-off'], ['shop', 'Shop']].map(([id, t]) => `<button data-act="tab" data-tab="${id}" class="${tab === id ? 'on' : ''}">${t}</button>`).join('')}</nav>`;
  }
  function renderBar() {
    let h = '';
    if (tab === 'nest' && sel.length === 2) {
      const [a, b] = sel.map(byId);
      const why = pairProblem(a, b);
      h = `<div class="ctx">${why ? `<span class="odds warn">Can't pair: ${why}.</span>` : oddsLine(a, b)}</div><div class="row"><button class="ghost" data-act="clear">Cancel</button><button class="go" data-act="lay"${why ? ' disabled' : ''}>Lay eggs</button></div>`;
    } else if (tab === 'nest' && sel.length === 1) {
      const m = byId(sel[0]);
      const label = m.gig ? `Busy: ${busyWith(m)}` : m.fought ? 'Already mogged today' : !eligible(m) ? `${fmtOf().name}: ${fmtOf().short.toLowerCase()}` : 'Send to mog-off';
      h = `<div class="row"><button class="ghost" data-act="clear">Cancel</button><button class="ghost" data-act="info" data-id="${m.id}">Gigs</button><button class="go" data-act="fight" data-id="${m.id}"${m.fought || m.gig || !eligible(m) ? ' disabled' : ''}>${label}</button></div>`;
    } else {
      h = `<div class="row"><button class="go end" data-act="end">End day${S.eggs.length ? ` · hatch ${S.eggs.length}` : ''}</button></div>`;
    }
    bar.innerHTML = `<div class="inner">${h}${tabs()}</div>`;
  }

  function renderMog() {
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp, looks());
    const ready = S.nest.filter((m) => !m.fought && !m.gig && eligible(m)).sort((a, b) => score(b) - score(a));
    if (pickedFighter && !ready.some((m) => m.id === pickedFighter)) pickedFighter = null;
    if (!pickedFighter && ready.length) pickedFighter = ready[0].id;
    const f = pickedFighter && byId(pickedFighter);
    const fs = f ? sexOf(f) : rp.sex;
    const ladder = LEAGUES.map((x, i) => `<li class="${i < S.league ? 'done' : i === S.league ? 'now' : ''}">${x.name.replace(' League', '')}</li>`).join('');
    const gear = GEAR.filter((g) => known(g.cat)).map((g) => `<button class="gear${equipped.has(g.id) ? ' on' : ''}" data-act="equip" data-id="${g.id}"${S.gear[g.id] ? '' : ' disabled'} aria-pressed="${equipped.has(g.id)}"><b>${g.name}</b><small>+1 ${catName(CAT[g.cat], fs)} · ${S.gear[g.id]}</small></button>`).join('');
    const gb = {}; for (const id of equipped) if (S.gear[id]) gb[GEAR_BY[id].cat] = 1;
    const vs = f ? cats().map((c) => `<tr class="${c.id === S.focus ? 'fx' : ''}"><th>${catName(c, fs)}${c.id === S.focus ? ' ×2' : ''}</th><td>${fmt(Genes.catScore(ph(f), c.id, gb))}${gb[c.id] ? '<small class="gd">gear</small>' : ''}</td><td class="vsb">vs</td><td>?</td></tr>`).join('') : '';
    const empty = S.nest.some((m) => !m.fought && !m.gig) ? `No one rested fits the ${fmtOf().name}. End the day for a new bracket.` : 'Everyone has mogged today. End the day to rest.';
    const left = L.need - S.wins;
    app.innerHTML = `<ol class="ladder">${ladder}</ol>
      <p class="bracket ${S.format}"><b>${fmtOf().name}</b> · ${fmtOf().short} · judges want <b>${catName(CAT[S.focus], fs)}</b> ×2 · ${left} win${left > 1 ? 's' : ''} to ${L.boss ? 'ascend' : 'move up'}</p>
      <section class="arena">
        <div class="side">${f ? Draw.mogglet(ph(f), { gear: gearLook(), title: f.name }) : `<div class="empty">${empty}</div>`}<p>${f ? `<b>${mark(fs)} ${f.name}</b><br>${tierBadge(score(f), fs)} ${fmt(score(f))}` : ''}</p></div>
        <div class="vs">VS</div>
        <div class="side">${Draw.mogglet(rp, { title: S.rival.name })}<p><b>${mark(rp.sex)} ${S.rival.name}</b><br>${tierBadge(rs, rp.sex)} ${fmt(rs)}</p></div>
      </section>
      ${f ? `<table class="pre">${vs}</table>` : ''}
      <h2>Contestant <small>${ready.length} eligible</small></h2>
      <div class="strip">${ready.map((m) => `<button class="mini${m.id === pickedFighter ? ' on' : ''}" data-act="pickf" data-id="${m.id}">${Draw.mogglet(ph(m))}<span>${mark(sexOf(m))} ${m.name}</span><span>${fmt(score(m))}</span></button>`).join('') || '<p class="hint">No one eligible.</p>'}</div>
      <h2>Gear <small>one use each</small></h2>
      <div class="gears">${gear}</div>`;
    bar.innerHTML = `<div class="inner"><div class="row"><button class="go big" data-act="fight" data-id="${f ? f.id : ''}"${f ? '' : ' disabled'}>MOG OFF</button></div>${tabs()}</div>`;
  }
  function gearLook() { const o = {}; for (const id of equipped) o[id] = 1; return o; }

  function renderShop() {
    const care = CARE.filter((c) => known(c.look)).map((c) => `<div class="item"><div><h3>${c.name} <small>own ${S.care[c.id]}</small></h3><p>${c.text} Use it from a mogglet's card.</p></div><button class="go" data-act="buy" data-id="${c.id}"${S.aura < c.cost ? ' disabled' : ''}>${c.cost}</button></div>`).join('');
    const items = GEAR.filter((g) => known(g.cat)).map((g) => `<div class="item"><div><h3>${g.name} <small>own ${S.gear[g.id]}</small></h3><p>${g.text}</p></div><button class="go" data-act="buy" data-id="${g.id}"${S.aura < g.cost ? ' disabled' : ''}>${g.cost}</button></div>`).join('');
    const nest = S.cap < NEST.max ? `<div class="item"><div><h3>Bigger nest</h3><p>Room for ${NEST.step} more mogglets or eggs (now ${S.cap}).</p></div><button class="go" data-act="buy" data-id="nest"${S.aura < NEST.cost ? ' disabled' : ''}>${NEST.cost}</button></div>` : '';
    app.innerHTML = `<h1>Looksmax shop</h1><p class="hint">Prices in aura. Wins pay the league prize, a loss pays ${LOSS_AURA} for showing up. Gene swabs (${SWAB_COST}) are on each mogglet's info card.</p><div class="shop">${items}${care}${nest}</div>
      <p class="fine">Record: ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs. <button class="linkish" data-act="restart">Start a new run</button></p>`;
  }

  function renderWon() {
    const champ = S.nest.slice().sort((a, b) => score(b) - score(a))[0];
    let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch (e) { /* ignore */ }
    app.innerHTML = `<section class="won"><h1>You mogged the Gigamog.</h1>${champ ? Draw.mogglet(ph(champ), { mood: 'win', title: champ.name }) : ''}<p>Ascended on day <b>${S.day}</b>${best ? ` (best: day ${best})` : ''}. ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs laid. We're so back.</p><p class="row"><button class="ghost" data-act="share">Copy brag</button><button class="go" data-act="restart">New run</button></p></section>`;
    bar.innerHTML = '';
  }

  // ------------------------------------------------------------------ sheets
  function openSheet(html) { sheet.innerHTML = `<div class="panel">${html}</div>`; sheet.hidden = false; }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

  function showMog(m) {
    const p = ph(m), s = score(m), sx = p.sex;
    const bars = cats().map((c) => { const v = Genes.catScore(p, c.id), o = optOf(c, sx); return `<div class="stat"><span>${catName(c, sx)}</span><div class="meter"><i style="width:${v * 10}%"></i></div><b>${o != null ? `${p[c.id]} <i class="opt">★${o}</i>` : `${p[c.id]}/${c.max}`}</b><small>${(() => { const w = Genes.catSpot(c, p[c.id], sx); return w ? catWord(c, sx, w) : ''; })()}</small></div>`; }).join('');
    const hidden = ALL.length - looks().length;
    const careBtns = CARE.filter((c) => known(c.look)).map((c) => `<button class="ghost" data-act="care" data-care="${c.id}" data-id="${m.id}"${S.care[c.id] ? '' : ' disabled'}>${c.name} · ${S.care[c.id]}</button>`).join('');
    const status = [m.glow >= S.day ? `glass skin for ${m.glow - S.day + 1} more day${m.glow > S.day ? 's' : ''}` : '', known('weight') && (m.bulk || 0) < 0 ? 'in a cut' : ''].filter(Boolean).join(' · ');
    const genes = m.swab ? `<div class="genes">${Genes.GENES.filter((g) => !g.sex && (!g.look || known(g.look))).map((g) => `<span title="${g.domW} / ${g.recW}"><small>${g.name}</small>${m.g[g.k].join('')}</span>`).join('')}</div>` : `<p class="row"><button class="ghost" data-act="swab" data-id="${m.id}"${S.aura < SWAB_COST ? ' disabled' : ''}>Gene swab · ${SWAB_COST} aura</button></p>`;
    const ups = Object.entries(m.up || {}).filter(([, v]) => v).map(([id, v]) => `${v > 0 ? '+' : ''}${v} ${catName(LOOK[id], sx)}`).join(', ');
    const gigs = GIGS.filter((g) => g.kind !== 'up' || known(g.look)).map((g) => {
      // A full nest still lets you look at the stranger; the pick-up sheet says why you can't shoot.
      const why = g.kind === 'pickup' && room() <= 0 && !m.gig && !m.laid && !m.fought ? '' : gigProblem(m, g);
      const tag = g.kind === 'pickup' ? 'free · new mogglet' : g.kind === 'up' ? (g.cost ? `${g.cost} aura` : 'free') : g.id === 'buxx' ? `+${buxxPay(s)} aura` : `+${g.pay} aura`;
      return `<button class="gig ${g.kind}" data-act="gig" data-gig="${g.id}" data-id="${m.id}"${why ? ` disabled title="${why}"` : ''}><b>${g.name}</b><small>${tag}${why && !m.gig && !m.laid && !m.fought ? ` · ${why}` : ''}</small><span>${g.text}</span></button>`;
    }).join('');
    const gigHead = m.gig ? `Busy today: ${busyWith(m)}` : m.laid || m.fought ? 'Already busy today' : 'Send on a gig instead of a mog-off or pairing';
    const parents = m.from ? `a pick-up by ${(byId(m.from) || { name: 'a legend' }).name}` : m.parents ? m.parents.map((id) => (byId(id) || { name: 'someone who touched grass' }).name).join(' and ') : 'a founder';
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><div class="mhead"><div class="hero">${Draw.mogglet(p, { title: m.name })}</div><div><h2>${mark(sx)} ${m.name}</h2><p>${tierBadge(s, sx)} <b class="bigs">${fmt(s)}</b> PSL</p><p class="quip">${TIER_LINE[sx][tierOf(s).id]}</p></div></div>
      ${bars}${hidden ? `<p class="hint">${hidden} more looks are hidden. Climb leagues to discover them.</p>` : ''}${careBtns ? `<p class="row care">${careBtns}</p>` : ''}${status ? `<p class="hint gold">${status}</p>` : ''}<h3 class="gh">Gigs <small>${gigHead}</small></h3><div class="gigs">${gigs}</div>${ups ? `<p class="hint gold">Changes: ${ups} (not passed to eggs)</p>` : ''}<p class="hint">${Genes.COLORS[p.color].label} · ${p.hairName}${p.aura ? ' · halo effect' : ''} · gen ${m.gen} · from ${parents}</p>${genes}
      <p class="row"><button class="ghost danger" data-act="release" data-id="${m.id}">Send to touch grass</button></p>`);
  }

  function showHatch(born) {
    let i = 0;
    const step = () => {
      const m = born[i], p = ph(m), s = score(m), t = tierOf(s);
      const pa = m.parents.map((id) => byId(id)).filter(Boolean);
      const beat = pa.length && s > Math.max(...pa.map(score));
      openSheet(`<p class="c sm">Egg ${i + 1} of ${born.length} · it's a ${p.sex === 'm' ? 'boy ♂' : 'girl ♀'}</p><div class="hatch"><div class="shell">${Draw.egg(m.colors[0], m.colors[1], 2)}</div><div class="baby">${Draw.mogglet(p, { mood: s >= 7.2 ? 'win' : 'smug', title: m.name })}</div><div class="stamp" style="--t:${t.color}">${tierName(t, p.sex)}</div></div>
        <h2 class="c">${m.name}</h2><p class="c"><b class="bigs">${fmt(s)}</b> PSL${beat ? ' <span class="up">mogs both parents</span>' : ''}</p><p class="c quip">${TIER_LINE[p.sex][t.id]}</p>${m.mutation ? `<p class="c gold">${m.mutation}!</p>` : ''}
        <p class="row"><button class="go" data-act="hatchnext">${i + 1 < born.length ? 'Next egg' : 'Nice'}</button></p>`);
      Sfx.crack(0); Sfx.crack(0.25);
      if (t.min >= 7.2 || p.aura) Sfx.sparkle(0.6); else Sfx.pick();
    };
    hatchNext = () => { i += 1; if (i < born.length) step(); else { closeSheet(); toast(dayLine()); } };
    step();
  }
  let hatchNext = () => {};

  function showFight(res) {
    const mp = ph(res.m), rp = phen(res.rival.g), sx = mp.sex;
    const cross = mp.sex !== rp.sex;
    const rows = res.rounds.map((x, i) => {
      const vd = x.caught ? `FRAUD: ${GEAR_BY[x.caught].name.toLowerCase()}` : x.res === 'win' ? x.cat.mog : x.res === 'lose' ? `got ${x.cat.mog.toLowerCase()}` : 'tie';
      return `<div class="rnd" style="--d:${0.4 + i * 0.5}s"><span class="cn">${catName(x.cat, sx)}${x.w > 1 ? ' <i>×2</i>' : ''}</span><span class="a ${x.res === 'win' ? 'w' : ''}">${x.caught ? '0' : fmt(x.a)}</span><span class="vd ${x.res}">${vd}</span><span class="b ${x.res === 'lose' ? 'w' : ''}">${fmt(x.b)}</span></div>`;
    }).join('');
    const end = 0.4 + res.rounds.length * 0.5 + 0.2;
    const verdict = res.champion ? 'ASCENDED' : res.win ? "WE'RE SO BACK" : "IT'S OVER";
    const sub = res.win ? `${res.m.name} mogged ${res.rival.name} ${res.me}-${res.them}${cross ? ' in an ambiguous mog-off' : ''}.` : `${res.m.name} got mogged by ${res.rival.name}, ${res.me}-${res.them}. Cope.`;
    const extra = res.promoted ? `<p class="c up">Promoted to the ${LEAGUES[S.league].name}!</p>${res.unlocked && res.unlocked.length ? `<p class="c gold">New looks discovered: ${res.unlocked.map((c) => catName(c, sx)).join(', ')}. The judges see more now.</p>` : ''}` : '';
    openSheet(`<div class="fight ${res.win ? 'won' : 'lost'}" style="--end:${end}s"><div class="duel"><div class="me">${Draw.mogglet(mp, { title: res.m.name })}<div class="after">${Draw.mogglet(mp, { mood: res.win ? 'win' : 'mogged' })}</div><b>${mark(mp.sex)} ${res.m.name}</b></div><div class="them">${Draw.mogglet(rp, { title: res.rival.name })}<div class="after">${Draw.mogglet(rp, { mood: res.win ? 'mogged' : 'win' })}</div><b>${mark(rp.sex)} ${res.rival.name}</b></div></div>
      <div class="rounds">${rows}</div><div class="verdict"><h2>${verdict}</h2><p>${sub} +${res.prize} aura.</p>${extra}<p class="row"><button class="go" data-act="close">${res.champion ? 'Take the crown' : 'Back'}</button></p></div></div>`);
    res.rounds.forEach((x, i) => Sfx.hit(x.caught ? 'lose' : x.res, 0.4 + i * 0.5));
    if (res.promoted || res.champion) Sfx.fanfare(end); else if (res.win) Sfx.boom(end); else Sfx.sad(end);
    tab = 'mog'; render();
    sheet.querySelector('.fight').addEventListener('click', (e) => { if (!e.target.closest('button')) sheet.querySelector('.fight').classList.add('skip'); });
  }

  function toast(t) {
    const el = $('#toast');
    el.textContent = t; el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600);
  }

  // ------------------------------------------------------------------ input
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, id = +b.dataset.id;
    Sfx.tap();
    switch (act) {
      case 'sel':
        if (sel.includes(id)) sel = sel.filter((x) => x !== id);
        else {
          // A second pick of the same sex replaces the first, so pairing stays one tap each.
          const same = sel.find((x) => sexOf(byId(x)) === sexOf(byId(id)));
          if (same) sel = sel.filter((x) => x !== same);
          sel.push(id); if (sel.length > 2) sel.shift();
          Sfx.pick();
        }
        render(); break;
      case 'clear': sel = []; render(); break;
      case 'info': showMog(byId(id)); break;
      case 'close': closeSheet(); render(); break;
      case 'lay': layEggs(); break;
      case 'end': endDay(); break;
      case 'tab': tab = b.dataset.tab; sel = []; render(); window.scrollTo(0, 0); break;
      case 'fight':
        if (tab !== 'mog') { pickedFighter = id; tab = 'mog'; sel = []; render(); window.scrollTo(0, 0); break; }
        if (byId(id)) mogOff(byId(id));
        break;
      case 'pickf': pickedFighter = id; render(); break;
      case 'equip': { const g = b.dataset.id; if (equipped.has(g)) equipped.delete(g); else equipped.add(g); render(); break; }
      case 'buy': buy(b.dataset.id); break;
      case 'swab': swab(byId(id)); break;
      case 'care': useCare(byId(id), b.dataset.care); break;
      case 'gig': doGig(byId(id), b.dataset.gig); break;
      case 'shoot': shoot(byId(id)); break;
      case 'release': release(byId(id)); break;
      case 'hatchnext': hatchNext(); break;
      case 'restart': closeSheet(); sel = []; tab = 'nest'; newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); render(); break;
      case 'share': {
        const text = `I mogged the Gigamog on day ${S.day} in Mogglets. ${S.record.w}W ${S.record.l}L. It's over for everyone else.`;
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Copied.'), () => toast(text));
        break;
      }
      case 'how': { const h = $('#how'); h.hidden = !h.hidden; if (!h.hidden) window.scrollTo(0, 0); break; }
      case 'snd': { const m = Sfx.next(); b.setAttribute('aria-pressed', String(Sfx.isOn())); b.classList.toggle('off', !Sfx.isOn()); toast(m === 'all' ? 'Music and sounds on' : m === 'fx' ? 'Music off, sounds on' : 'All sound off'); break; }
      default: break;
    }
  });
  sheet.addEventListener('click', (e) => { if (e.target === sheet && !sheet.querySelector('.hatch')) { closeSheet(); render(); } });

  // ------------------------------------------------------------------ start
  const params = new URLSearchParams(location.search);
  const seedParam = params.get('seed');
  if (seedParam || !load()) newRun(seedParam ? +seedParam >>> 0 : (Date.now() ^ (Math.random() * 1e9)) >>> 0);
  const sb = document.querySelector('[data-act="snd"]');
  sb.setAttribute('aria-pressed', String(Sfx.isOn())); sb.classList.toggle('off', !Sfx.isOn());
  render();
  // Hooks for tests.
  window.MG.Game = { get state() { return S; }, score, ph, doGig, related, room, eligible };
})();
