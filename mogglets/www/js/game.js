// Mogglets: breed mogglets, hatch eggs, and mog off against league rivals in men's, women's and open brackets.
// State lives in one object saved to localStorage (mg-run). All randomness comes from the run's seeded generator.
(function () {
  'use strict';
  const { Genes, Draw, Rng, Sfx, Rules } = window.MG;
  // iOS helpers (haptics, native save backup, share sheet). Absent or inert in a browser.
  const Native = window.MG.Native || { backup() {}, impact() {}, notify() {}, pattern() {}, share() { return null; } };
  const { LOOK, ALL, TIERS, tierOf, tierName, catName, catWord, phen, mogScore, optOf } = Genes;
  const CAT = LOOK;
  const { HYPE, GIGA_TIRE, HARD_MOG, FIRST_RIVAL, LEAGUES, FORMATS, GEAR, GEAR_BY, CARE, CARE_BY, WEIGHT_CREEP, GIGS, GIGS_BY, buxxPay, pickupChance, PICKUP_BAND, FARM, FARM_LEVELS, farmLevel, farmBoost, BETS, betPay, EVENTS, EVENTS_BY, EVENT_CHANCE, bandAt, BOSSES, BOSS_PRIZE, bossBand, ruleWeights, UPGRADES, UPGRADES_BY, VIP_STEP, VIP_MAX, NEST, SWAB_COST, START_AURA, LOSS_AURA } = Rules;
  const $ = (s) => document.querySelector(s);
  const app = $('#app'), bar = $('#bar'), sheet = $('#sheet'), hud = $('#hud');
  const SAVE = 'mg-run', BEST = 'mg-best', TIPS = 'mg-tips', DEX_KEY = 'mg-dex', VERSION = 4;
  // Anonymous play statistics to our own analytics Worker (home-analytics.js, as2/analytics). Browser previews count as test data.
  const Stats = window.HomeAnalytics ? window.HomeAnalytics.create({
    app: 'mogglets', version: '0.9', testMode: () => !Native.native,
    onResume: () => track('app_open', { resumed: true }),
    context: () => (S ? { day: S.day, league: S.league, asc: S.asc, nest: S.nest.length } : {}),
  }) : null;
  function track(event, params) { try { if (Stats) Stats.track(event, params || {}); } catch (e) { /* never break the game */ } }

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
    m: ['the Clavicled', 'Who Mews', 'of the Basement', 'the Tall-ish', 'Hunter-Eyed', 'Jawson', 'the Frame', 'Three Swoops', 'the Glowed-Up'],
    f: ['the Fox-Eyed', 'Who Mews', 'of Pilates', 'the Runway', 'Cheekbones', 'Curtain Bangs', 'the Unbothered', 'Clavs for Days', 'the Glowed-Up'],
  };
  const SEX_MARK = { m: '♂', f: '♀' };
  // iOS has no ♂/♀ in the game's fonts, and its fallback glyphs sit low and get clipped, so markup draws them as SVG.
  const SEX_SVG = {
    '♂': '<svg class="sxi" viewBox="0 0 12 12" aria-label="male"><circle cx="4.8" cy="7.2" r="3.3"/><path d="M7.2 4.8 10.8 1.2M7.4 1.2h3.4v3.4"/></svg>',
    '♀': '<svg class="sxi" viewBox="0 0 12 12" aria-label="female"><circle cx="6" cy="4.2" r="3.3"/><path d="M6 7.5v4.3M3.9 9.8h4.2"/></svg>',
  };
  // Works as a plain call or as a template tag (app.innerHTML = sexify`...`).
  const sexify = (html, ...vals) => (Array.isArray(html) && html.raw ? html.reduce((o, str, i) => o + str + (i < vals.length ? vals[i] : ''), '') : String(html)).replace(/[♂♀]/g, (c) => SEX_SVG[c]);
  const escHtml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  // ------------------------------------------------------------------ state
  let S = null, rng = null;
  let sel = [];
  let tab = 'nest';
  let pickedFighter = null;
  let clubWing = null, clubPick = null, clubBet = 0;
  const equipped = new Set();

  const r = () => rng.next();
  const pick = (a) => a[Math.floor(r() * a.length)];
  const save = () => { dexScan(); tipScan(); S.rng = rng.state(); try { localStorage.setItem(SAVE, JSON.stringify(S, (k, v) => (k === '_base' ? undefined : v))); } catch (e) { /* private mode */ } Native.backup(); };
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
    o.farm = farmBoost(m.farm || 0);
    return o;
  };
  const busyWith = (m) => (m.gig ? GIGS_BY[m.gig].name : '');
  const sexOf = (m) => ph(m).sex;
  const score = (m) => mogScore(ph(m), looks());
  const name = (sex) => pick(NAMES[sex][0]) + pick(NAMES[sex][1]);
  const fmtOf = () => FORMATS.find((x) => x.id === S.format);
  const ev = (id) => S.event === id;
  const evOf = () => (S.event ? EVENTS_BY[S.event] : null);
  const swabCost = () => (ev('influencer') ? 0 : SWAB_COST);
  const gigCost = (g) => (g.id === 'gym' && ev('gymfree') ? 0 : g.cost || 0);
  const focusW = () => (ev('harsh') ? 3 : 2);
  const clubChance = (mine, theirs) => Math.min(0.95, pickupChance(mine, theirs) + (ev('clubnight') ? 0.15 : 0));
  const band = (L) => bandAt(L, S.asc || 0);
  // Upgrade levels (permanent for the run).
  const lvl = (id) => ((S.ups || {})[id] || 0);
  const upOpen = (u) => S.league >= u.unlock || S.won;
  // The league boss you're facing, if any (see Rules.BOSSES).
  const bossNow = () => (S.boss ? BOSSES[S.league] : null);
  const rule = () => (bossNow() ? bossNow().rule : null);
  // The very first mog-off of a fresh save (no ascension) is a soft one, so the guide's first fight can be won.
  const gigaTire = () => Math.min(GIGA_TIRE.max, (S.gigaLoss || 0) * GIGA_TIRE.step);
  const firstFight = () => !S.asc && S.record.w + S.record.l === 0;
  const wouldWin = (m) => Rules.judge(ph(m), phen(S.rival.g), S.focus, null, null, looks(), focusW(), rule()).win;
  // Round weights for the pre-fight table, from the fighter's own scores (curve and angles depend on them).
  const weightsFor = (m, gb) => {
    const ids = looks(), R = rule();
    if (R === 'hidden') return Object.fromEntries(ids.map((id) => [id, 1]));
    const rw = ruleWeights(R, ids, Object.fromEntries(ids.map((id) => [id, Genes.catScore(ph(m), id, gb)])));
    return rw || Object.fromEntries(ids.map((id) => [id, id === S.focus ? focusW() : 1]));
  };
  // One line on what the judges want today.
  const judgeLine = (sex) => {
    const B = bossNow();
    if (B) return `<b>${B.ruleName}:</b> ${B.ruleText}`;
    return `Judges want <b>${catName(CAT[S.focus], sex)}</b> (×${focusW()})`;
  };

  // ------------------------------------------------------------------ tips and the Mogdex (both kept across runs)
  const loadJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } };
  let tipsSeen = loadJSON(TIPS, []);
  if (!Array.isArray(tipsSeen)) tipsSeen = [];
  // First-days coaching: one tip at a time, each retires for good once its lesson is done (or it's dismissed).
  const TIP_LIST = [
    { id: 'pair', step: 1, done: () => S.record.eggs > 0, text: 'Breed: tap a ♂ and a ♀ (the glowing ones are your best pair), then Lay eggs. Kids mix their parents\' genes.', coach: () => (tab !== 'nest' ? '.tabs [data-tab=nest]' : sel.length === 2 ? '[data-act=lay]' : coachPair()) },
    { id: 'mog', step: 2, done: () => S.record.w + S.record.l > 0, text: 'Mog off: open the Mog-off tab and hit MOG OFF. Your mogglet and the rival are scored look by look. Each look you win scores points; most points wins.', coach: () => (tab === 'mog' ? '#bar [data-act=fight]' : '.tabs [data-tab=mog]') },
    { id: 'end', step: 3, show: () => S.record.eggs > 0 && S.record.w + S.record.l > 0, done: () => S.day > 1, text: 'End the day: eggs hatch overnight and everyone rests. Each day a mogglet can breed once and mog off once.', coach: () => (tab === 'nest' ? '[data-act=end]' : '.tabs [data-tab=nest]') },
    { id: 'gigs', show: () => S.day >= 2, done: () => (S.record.gigN || 0) > 0, text: 'Tap i on a mogglet for gigs: the gym, bonesmashing, jobs and aura farming. A gig takes its whole day.' },
    { id: 'club', show: () => S.day >= 3, done: () => (S.record.shots || 0) > 0, text: 'The Club tab: send a mogglet out to pick up fresh blood. Bet aura on them if you believe.' },
    { id: 'ups', show: () => S.aura >= 30, done: () => Object.keys(S.ups || {}).length > 0, text: 'Sitting on aura? The Shop has permanent upgrades, and a new one unlocks in every league.' },
  ];
  function tipScan() {
    let changed = false;
    for (const t of TIP_LIST) if (!tipsSeen.includes(t.id) && t.done()) { tipsSeen.push(t.id); changed = true; }
    if (changed) saveJSON(TIPS, tipsSeen);
  }
  const tipNow = () => TIP_LIST.find((t) => !tipsSeen.includes(t.id) && (!t.show || t.show()));
  // The best unrelated ♀/♂ pair that can lay today, for the first-day guide.
  function coachPair() {
    const fs = S.nest.filter((m) => sexOf(m) === 'f' && !m.laid && !m.gig).sort((a, b) => score(b) - score(a));
    const ms = S.nest.filter((m) => sexOf(m) === 'm' && !m.gig).sort((a, b) => score(b) - score(a));
    for (const f of fs) for (const m of ms) if (!related(f, m)) return [f, m].filter((x) => !sel.includes(x.id)).map((x) => `.card .pick[data-id="${x.id}"]`).join(',');
    return null;
  }
  // The guide: the current step's tip shows on every tab, and its target glows.
  function coach() {
    document.querySelectorAll('.coach').forEach((e) => e.classList.remove('coach'));
    const t = tipNow();
    if (!t || !t.coach || S.won) return;
    const q = t.coach();
    if (q) document.querySelectorAll(q).forEach((e) => e.classList.add('coach'));
  }
  const tipHtml = (tp) => (tp ? `<div class="tip"><b>${tp.step ? `Step ${tp.step} of 3` : 'Tip'}</b><span>${tp.text}</span><button data-act="tipx" data-tip="${tp.id}" aria-label="Dismiss tip">×</button></div>` : '');

  const FEATS = [
    ['firstwin', 'First win', 'Win a mog-off', () => S.record.w > 0],
    ...BOSSES.map((B, i) => [`boss${i}`, `${B.name} mogged`, `Beat the ${LEAGUES[i].name} boss`, () => (S.record.bosses || []).includes(i), 'Bosses']),
    ['league1', 'Gym rat', 'Reach the Gym League', () => S.league >= 1],
    ['league2', 'Campus legend', 'Reach the Campus League', () => S.league >= 2],
    ['league3', 'City mogger', 'Reach the City League', () => S.league >= 3],
    ['league4', 'Summit climber', 'Reach the Mog Summit', () => S.league >= 4],
    ['gigamog', 'Ascended', 'Mog the Gigamog', () => S.won],
    ['asc', 'Ascended again', 'Mog the Gigamog after ascending', () => S.won && S.asc >= 1],
    ['pickup', 'Unspoken rizz', 'Land a pick-up', () => (S.record.pickups || 0) >= 1],
    ['pickup5', 'Rizzler', 'Land 5 pick-ups in one run', () => (S.record.pickups || 0) >= 5],
    ['farm8', 'Aura farmer', 'Get a mogglet to Glow Lv 8', () => S.nest.some((m) => farmLevel(m.farm || 0) >= 8)],
    ['botch', 'Bonesmashed wrong', 'Botch a bonesmash', () => !!S.record.botch],
    ['gen5', 'Bloodline', 'Hatch a 5th-generation mogglet', () => S.nest.some((m) => m.gen >= 5)],
    ['hyper', 'Hypergamy', 'One ♂ has eggs with 3 ♀ in a day', () => S.nest.some((m) => (m.sired || 0) >= 3)],
    ['fullnest', 'Full house', 'Fill a 14-slot nest', () => S.cap >= NEST.max && S.nest.length + S.eggs.length >= NEST.max],
  ];
  // Every Mogdex entry: tiers and hairstyles per sex, skin tones, the halo, and feats.
  const DEX = [].concat(
    ...['m', 'f'].map((sx) => TIERS.map((t) => ({ k: `tier:${sx}:${t.id}`, group: sx === 'm' ? 'Men' : 'Women', name: tierName(t, sx), color: t.color }))),
    ...['m', 'f'].map((sx) => (sx === 'm' ? Genes.HAIRS : Genes.FHAIRS).map((h) => ({ k: `hair:${sx}:${h}`, group: 'Hair', name: `${h} ${SEX_MARK[sx]}` }))),
    Object.keys(Genes.COLORS).map((c) => ({ k: `tone:${c}`, group: 'Skin tones', name: Genes.COLORS[c].label, swatch: Genes.COLORS[c].skin })),
    [{ k: 'halo', group: 'Skin tones', name: 'Halo effect', swatch: '#ffd04a' }],
    FEATS.map(([id, nm, how, , group]) => ({ k: `feat:${id}`, group: group || 'Feats', name: nm, how })),
  );
  let dex = loadJSON(DEX_KEY, {});
  function dexScan() {
    if (!S) return;
    const got = [];
    const add = (k) => { if (!dex[k]) { dex[k] = S.day; got.push(k); } };
    for (const m of S.nest) {
      const p = ph(m);
      add(`tier:${p.sex}:${tierOf(score(m)).id}`); add(`hair:${p.sex}:${p.hairName}`); add(`tone:${p.color}`);
      if (p.aura) add('halo');
    }
    for (const [id, , , test] of FEATS) if (test()) add(`feat:${id}`);
    if (!got.length) return;
    dex._new = true;
    saveJSON(DEX_KEY, dex);
    const feats = got.filter((k) => k.startsWith('feat:')).map((k) => FEATS.find((f) => `feat:${f[0]}` === k)[1]);
    if (feats.length && S.day >= 3) setTimeout(() => toast(`Mogdex: ${feats.join(', ')}!`), 2800);
  }
  const dexCount = () => DEX.filter((e) => dex[e.k]).length;
  function showDex() {
    dex._new = false; saveJSON(DEX_KEY, dex);
    const groups = [...new Set(DEX.map((e) => e.group))];
    const body = groups.map((g) => `<h3 class="gh">${g}</h3><div class="dex">${DEX.filter((e) => e.group === g).map((e) => {
      const on = !!dex[e.k];
      const icon = e.color ? `<span class="tier" style="--t:${on ? e.color : '#4a4380'}">${on ? e.name : '???'}</span>` : e.swatch ? `<i class="sw" style="background:${on ? e.swatch : '#4a4380'}"></i>` : '';
      return `<div class="dx${on ? ' on' : ''}">${icon}${e.color ? '' : `<b>${on ? e.name : '???'}</b>`}${e.how ? `<small>${e.how}</small>` : ''}</div>`;
    }).join('')}</div>`).join('');
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><h2>Mogdex <small>${dexCount()}/${DEX.length}</small></h2><p class="hint">Everything you've hatched, picked up and pulled off, across every run.</p>${body}`);
  }

  function rollFormat() {
    if (LEAGUES[S.league].boss || S.boss) return 'open';
    let x = r();
    for (const f of FORMATS) { if ((x -= f.w) < 0) return f.id; }
    return 'open';
  }
  function newRun(seed, carry) {
    S = { v: VERSION, seed, asc: carry ? carry.asc : 0, day: 1, aura: START_AURA, league: 0, wins: 0, nest: [], eggs: [], cap: NEST.start, gear: { mew: 0, pads: 0, shades: 0, lifts: 0 }, care: { cut: 0, glow: 0 }, nextId: 1, focus: null, format: 'open', rival: null, won: false, record: { w: 0, l: 0, eggs: 0 } };
    rng = Rng.create(seed);
    Genes.setRng(r);
    // Four starters, two of each: a couple of low tiers and a couple of mids.
    [[3.4, 4.2, 'f'], [3.8, 4.6, 'm'], [4.4, 5.2, 'm'], [4.6, 5.4, 'f']].forEach(([lo, hi, sex]) => addMog(Genes.genesInBand(lo, hi, 0, sex, Genes.looksAt(0)), null));
    // Ascension: the champion comes along with its name, aura farming and gig upgrades. Not its family.
    if (carry) {
      const c = addMog(carry.m.g, null);
      Object.assign(c, { name: carry.m.name, farm: carry.m.farm || 0, up: carry.m.up || null, wins: carry.m.wins || 0, champ: (carry.m.champ || 0) + 1 });
    }
    newDay();
    save();
    track('run_start', { asc: S.asc, carry: !!carry });
  }
  function newDay() {
    S.focus = pick(looks());
    S.format = rollFormat();
    // Some days bend one rule. Never day 1 and never against the boss, so the first day and the finale stay clean.
    S.event = S.day > 1 && !LEAGUES[S.league].boss && !S.boss && r() < EVENT_CHANCE ? pick(EVENTS).id : null;
    if (S.bossNext) { S.bossNext = false; S.boss = true; S.format = 'open'; S.event = null; }
    if (!(S.boss && S.rival && S.rival.boss === S.league)) newRival(); // a boss waits for you until beaten
  }
  function addMog(g, parents) {
    const sex = g.S.includes('Y') ? 'm' : 'f';
    let nm = name(sex);
    for (let k = 0; k < 8 && S.nest.some((x) => x.name === nm); k++) nm = name(sex); // no two of the same name in a nest
    const m = { id: S.nextId++, name: nm, g, parents: parents || null, gen: parents ? Math.max(...parents.map((p) => (byId(p) || { gen: 0 }).gen)) + 1 : 0, laid: false, fought: false, swab: false, wins: 0 };
    S.nest.push(m);
    return m;
  }
  function newRival() {
    const L = LEAGUES[S.league], B = bossNow();
    if (B) {
      const [lo, hi] = bossBand(L, S.asc || 0);
      S.rival = { name: B.name, g: Rules.bossGenes(B, lo, hi, looks()), boss: S.league };
      return;
    }
    const sex = S.format === 'open' ? (r() < 0.5 ? 'm' : 'f') : S.format;
    const tire = L.boss ? gigaTire() : 0;
    const [lo, hi] = firstFight() ? FIRST_RIVAL : band(L).map((x) => x - tire);
    const g = Genes.genesInBand(lo, hi, L.boss ? 1 : 0.05, sex, looks());
    S.rival = { name: L.boss ? (sex === 'f' ? 'THE GIGASTACY' : 'THE GIGAMOG') : `${name(sex)} ${pick(RIVAL_TITLES[sex].filter((t) => S.league === 0 || t !== 'of the Basement'))}`, g };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE));
      const ok = raw && (raw.v === VERSION || raw.v === 3) && Array.isArray(raw.nest) && raw.nest.length && raw.rival && raw.rival.g &&
        raw.record && raw.gear && raw.care && Array.isArray(raw.eggs) && raw.nest.every((m) => m && m.g && m.g.S);
      if (ok) {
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
      const { g, mutation } = Genes.inherit(mom.g, dad.g, 1 + lvl('incub'));
      S.eggs.push({ g, parents: [mom.id, dad.id], colors: [ph(mom).color, ph(dad).color], mutation });
    }
    mom.laid = true; dad.sired = (dad.sired || 0) + 1;
    S.record.eggs += n;
    track('lay', { eggs: n, day: S.day });
    sel = [];
    Sfx.lay(n);
    toast(`${mom.name} laid ${n} egg${n > 1 ? 's' : ''} with ${dad.name}. ${n > 1 ? 'They hatch' : 'It hatches'} tonight.${room() <= 0 ? ' Nest is full now: tap a mogglet and Send to touch grass to free a spot.' : ''}`);
    save(); render();
  }

  function endDay() {
    const eggs = S.eggs;
    S.eggs = [];
    // Morning report: what changed overnight for the mogglets already in the nest, so a drop never looks like a bug.
    const before = new Map(S.nest.map((m) => [m.id, score(m)]));
    const news = [];
    const born = eggs.map((e) => Object.assign(addMog(e.g, e.parents), { mutation: e.mutation, colors: e.colors }));
    S.nest.forEach((m) => {
      m.laid = false; m.fought = false; m.gig = null; m.sired = 0;
      if (r() < WEIGHT_CREEP && ph(m).weight < LOOK.weight.max) { m.bulk = (m.bulk || 0) + 1; if (known('weight')) news.push({ id: m.id, why: 'put on a little bodyfat' }); }
      if (m.glow === S.day) news.push({ id: m.id, why: 'glass skin wore off' });
    });
    track('day_end', { day: S.day, hatched: born.length });
    S.day += 1;
    newDay();
    S.news = news.map((n) => { const m = byId(n.id), a = before.get(n.id), b = m ? score(m) : a; return m && fmt(a) !== fmt(b) ? `${m.name} ${n.why}: PSL ${fmt(a)} → ${fmt(b)}${n.why.includes('bodyfat') ? (b > a ? ' (closer to lean, nice)' : ' (past lean, a cut fixes it)') : ''}` : ''; }).filter(Boolean);
    if (born.length) S.news.push(`${born.length} egg${born.length > 1 ? 's' : ''} hatched.`);
    if (S.news.length === (born.length ? 1 : 0)) S.news = [];
    sel = []; pickedFighter = null; equipped.clear();
    save(); render();
    if (born.length) showHatch(born);
    else if (bossNow() && S.bossSeen !== S.league) showBoss();
    else toast(dayLine());
  }
  const dayLine = () => bossNow() ? `Day ${S.day}: ${bossNow().name} is waiting. ${bossNow().ruleName}: ${bossNow().ruleText}` : `Day ${S.day}: ${fmtOf().name}. Judges are looksmaxxing ${catName(CAT[S.focus], S.format === 'f' ? 'f' : 'm').toLowerCase()} today.${evOf() ? ` ${evOf().name}: ${evOf().text}` : ''}`;

  // Aura farming: returns a level-up line, or ''.
  function farm(m, n) {
    const before = farmLevel(m.farm || 0);
    m.farm = (m.farm || 0) + Math.round(n * (ev('glow') ? 2 : 1) * (1 + 0.5 * lvl('light')));
    const after = farmLevel(m.farm);
    return after > before ? `${m.name} hit Glow Lv ${after}: +${after}% to every look.` : '';
  }
  // Everyone who ever lived in the nest, for the family tree (the nest itself, plus S.past for those who left).
  const anyMog = (id) => byId(id) || (S.past && S.past[id]) || null;
  function remember(m) {
    S.past = S.past || {};
    S.past[m.id] = { id: m.id, name: m.name, g: m.g, parents: m.parents, from: m.from || null, gen: m.gen, gone: true };
    // Keep the save small: forget the oldest once there are more than 150.
    const ids = Object.keys(S.past).map(Number).sort((a, b) => a - b);
    for (const id of ids.slice(0, Math.max(0, ids.length - 150))) delete S.past[id];
  }
  function rename(m) {
    const el = document.getElementById('rn');
    const v = (el ? el.value : '').replace(/[^A-Za-z0-9 '.-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!v) return toast('Names need letters.');
    const old = m.name; m.name = v;
    toast(`${old} is now ${v}. New name, same jaw.`);
    save(); render(); showMog(m);
  }
  function release(m) {
    if (!m) return;
    if (!S.nest.some((x) => x !== m && sexOf(x) === sexOf(m))) return toast(`${m.name} is your last ${sexOf(m) === 'm' ? '♂' : '♀'}. Keep them, or there's no one left to breed.`);
    remember(m);
    S.nest = S.nest.filter((x) => x.id !== m.id);
    sel = sel.filter((id) => id !== m.id);
    if (pickedFighter === m.id) pickedFighter = null;
    closeSheet();
    toast(`${m.name} went to touch grass. Forever.`);
    save(); render();
  }

  function swab(m) {
    if (S.aura < swabCost()) return toast(`A swab costs ${swabCost()} aura.`);
    S.aura -= swabCost(); m.swab = true;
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

  function buyUpgrade(id) {
    const u = UPGRADES_BY[id], l = lvl(id), cost = u.costs[l];
    if (!upOpen(u) || cost == null) return;
    if (S.aura < cost) return toast('Not enough aura.');
    S.aura -= cost; S.ups = S.ups || {}; S.ups[id] = l + 1;
    Sfx.sparkle(0); toast(`${u.name}${u.costs.length > 1 ? ` level ${l + 1}` : ''}: ${u.text}${id === 'vip' ? ' From tomorrow.' : ''}`);
    save(); render();
  }
  const hypeCost = () => HYPE.base + HYPE.step * (S.hype || 0);
  function buyHype() {
    if (S.league < HYPE.unlock && !S.won) return;
    const cost = hypeCost();
    if (S.aura < cost) return toast('Not enough aura.');
    S.aura -= cost; S.hype = (S.hype || 0) + 1;
    const ups = S.nest.filter((m) => { const b = farmLevel(m.farm || 0); m.farm = (m.farm || 0) + HYPE.farm; return farmLevel(m.farm) > b; });
    Sfx.sparkle(0); toast(`The hype team posted everyone. +${HYPE.farm} toward Glow Lv for the whole nest.${ups.length ? ` Level up: ${ups.map((m) => m.name).join(', ')}.` : ''}`);
    save(); render();
  }
  function buy(id) {
    track('buy_tap', { item: id });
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
    if (m.laid || m.fought) return m.laid ? 'already laid eggs today' : 'already mogged off today';
    if (g.kind === 'up') {
      if (!known(g.look)) return 'judges don\'t care about that look yet';
      if (((m.up || {})[g.look] || 0) >= g.cap + lvl('kit')) return 'maxed out';
      if (S.aura < gigCost(g)) return `costs ${gigCost(g)} aura`;
    } else if (g.kind === 'pickup') { if (room() <= 0) return 'nest is full'; }
    else if (g.kind === 'farm') { /* always fine */ }
    else if (g.min && score(m) < g.min) return `needs ${g.min}+ PSL`;
    return '';
  };
  // The club: four strangers a day (two ♂, two ♀), capped by the league you've reached, so spamming pick-ups in
  // the Basement can't land a Gigachad. Pick who goes out and who they approach, bet aura on them, and the dice decide.
  function clubList() {
    if (!S.club || S.club.day !== S.day || S.club.league !== S.league) {
      const L = S.won ? LEAGUES.length - 1 : S.league;
      // The VIP list lifts the cap and adds a top-tier stranger per level.
      const cap = Math.min(Math.max(VIP_MAX, Rules.PICKUP_CAP[Math.min(L, Rules.PICKUP_CAP.length - 1)]), Rules.PICKUP_CAP[Math.min(L, Rules.PICKUP_CAP.length - 1)] + VIP_STEP * lvl('vip'));
      const sexes = ['m', 'f', 'm', 'f', 'm', 'f'].slice(0, 4 + lvl('vip'));
      const list = sexes.map((sex, i) => {
        const hi = cap - (i < 2 || i >= 4 ? 0 : 1.2), lo = Math.max(2, hi - 1.6);
        return { id: `s${S.day}-${i}`, g: Genes.genesInBand(lo, hi, 0.02, sex, looks()), name: name(sex) };
      });
      S.club = { day: S.day, league: S.league, list };
      save();
    }
    return S.club.list;
  }
  const PICKUP_WIN = ['Rizz confirmed.', 'Unspoken rizz.', 'Mogged into a yes.', 'The halo effect is real.'];
  const PICKUP_FAIL = ['Got curved.', 'Left on read.', 'Friendzoned on sight.', 'Mogged by the bouncer.'];
  const wingOk = (m) => m && !m.gig && !m.laid && !m.fought;
  function renderClub() {
    const list = clubList();
    const wings = S.nest.filter(wingOk).sort((a, b) => score(b) - score(a));
    if (clubWing && !wings.some((m) => m.id === clubWing)) clubWing = null;
    if (!clubWing && wings.length) clubWing = wings[0].id;
    const w = clubWing && byId(clubWing), ws = w ? score(w) : 0, wsex = w ? sexOf(w) : null;
    if (clubPick && !list.some((t) => t.id === clubPick)) clubPick = null;
    if (clubBet > S.aura) clubBet = 0;
    const cards = list.map((t) => {
      const tp = phen(t.g), ts = mogScore(tp, looks()), ok = w && tp.sex !== wsex;
      const ch = ok ? clubChance(ws, ts) : 0;
      return `<button class="mini stranger${clubPick === t.id ? ' on' : ''}" data-act="cpick" data-s="${t.id}"${ok ? '' : ' disabled'}>${Draw.mogglet(tp)}<span>${mark(tp.sex)} ${t.name}</span><span>${tierBadge(ts, tp.sex)} ${fmt(ts)}</span><span class="${ok ? 'gold' : ''}">${ok ? `${Math.round(ch * 100)}%` : '—'}</span></button>`;
    }).join('') || '<p class="hint">The club is empty. Come back tomorrow.</p>';
    // Bets pay by the odds of the stranger picked, so a sure thing pays little and a longshot pays big.
    const pt = clubPick && list.find((t) => t.id === clubPick), pch = pt && w ? clubChance(ws, mogScore(phen(pt.g), looks())) : null;
    const bets = BETS.map((b) => `<button class="gear${clubBet === b ? ' on' : ''}" data-act="bet" data-bet="${b}"${S.aura < b ? ' disabled' : ''}><b>${b ? `${b} aura` : 'No bet'}</b><small>${b ? (pch != null ? `win +${betPay(b, pch)}, lose -${b}` : `lose -${b}, pays by the odds`) : 'just vibes'}</small></button>`).join('');
    const why = !w ? 'No one is free today' : room() <= 0 ? 'Nest full: release someone first' : !clubPick ? 'Pick someone to approach' : '';
    app.innerHTML = sexify`<h1>The club</h1><p class="hint">Send a mogglet out and pick who they shoot their shot with. It's all on them: the more they mog the stranger, the better their odds, and the rest is RNG. Bet aura on them if you believe. Strangers top out at your league's level. A pick-up is fresh blood, never related to your nest.</p>
      <h2>Going out <small>${wings.length} free today</small></h2>
      <div class="strip">${wings.map((m) => `<button class="mini${m.id === clubWing ? ' on' : ''}" data-act="cwing" data-id="${m.id}">${Draw.mogglet(ph(m))}<span>${mark(sexOf(m))} ${m.name}</span><span>${fmt(score(m))}</span></button>`).join('') || '<p class="hint">Everyone is busy. End the day.</p>'}</div>
      <h2>Tonight <small>odds for ${w ? w.name : 'your wingman'}</small></h2>
      <div class="strip">${cards}</div>
      <h2>Bet <small>you have ${S.aura} aura</small></h2>
      <div class="gears">${bets}</div>`;
    bar.innerHTML = sexify`<div class="inner"><div class="row"><button class="ghost endmini" data-act="end">End day</button><button class="go big" data-act="approach"${why ? ' disabled' : ''}>${why || `Send ${w ? w.name : 'them'} in`}</button></div>${tabs()}</div>`;
  }
  // The pick-up is pure RNG and it's the mogglet's shot, not yours: the dice are rolled (seeded) the moment it walks over
  // and saved right away, so closing the sheet can't reroll. The rizz meter just plays it out: the green zone is exactly
  // the odds, and the needle lands where the roll fell.
  let rizz = null;
  function approach() {
    const w = byId(clubWing), t = S.club && S.club.list.find((x) => x.id === clubPick);
    if (!w || !t || !wingOk(w) || room() <= 0) return;
    const tp = phen(t.g), ts = mogScore(tp, looks()), ch = clubChance(score(w), ts);
    const left = r() * (1 - ch), pos = r();
    const hit = pos >= left && pos < left + ch;
    const bet = clubBet; clubBet = 0;
    // Settle it now.
    w.gig = 'pickup'; S.record.shots = (S.record.shots || 0) + 1;
    S.club.list = S.club.list.filter((x) => x.id !== t.id); clubPick = null;
    let msg;
    if (hit) {
      const nm = addMog(t.g, null); nm.name = t.name; nm.from = w.id;
      const won = betPay(bet, ch); S.aura += won; S.record.pickups = (S.record.pickups || 0) + 1;
      const up = farm(w, FARM.pickup);
      msg = `${pick(PICKUP_WIN)} ${t.name} moved into the nest.${bet ? ` +${won} aura.` : ''} ${up}`;
    } else {
      S.aura -= bet;
      msg = `${pick(PICKUP_FAIL)} ${w.name} goes home alone.${bet ? ` -${bet} aura.` : ''}`;
    }
    save();
    rizz = { done: false };
    openSheet(`<h2 class="c">${w.name} walks over to ${t.name}</h2>
      <section class="arena"><div class="side">${Draw.mogglet(ph(w))}<p><b>${w.name}</b></p></div><div class="vs">♥</div><div class="side">${Draw.mogglet(tp)}<p><b>${t.name}</b></p></div></section>
      <div class="rizz"><i class="zone" style="left:${(left * 100).toFixed(1)}%;width:${(ch * 100).toFixed(1)}%"></i><i class="needle"></i></div>
      <p class="c hint">${w.name} is shooting their shot. ${Math.round(ch * 100)}% odds.${bet ? ` You bet ${bet} aura on them.` : ''}</p>
      <p class="row"><button class="go" data-act="close" disabled>...</button></p>`);
    const needle = sheet.querySelector('.needle'), t0 = performance.now(), dur = 2200;
    // A few sweeps that slow down and settle on the roll.
    const tick = () => {
      if (!rizz) return;
      const k = Math.min(1, (performance.now() - t0) / dur), ease = 1 - Math.pow(1 - k, 3);
      const sweep = Math.abs(Math.sin(ease * Math.PI * 3.5)) * (1 - ease);
      needle.style.left = `${((pos * ease + sweep * (1 - ease) * (1 - pos)) * 100).toFixed(2)}%`;
      if (k < 1) return requestAnimationFrame(tick);
      needle.style.left = `${(pos * 100).toFixed(2)}%`;
      rizz.done = true;
      sheet.querySelector('.rizz').classList.add(hit ? 'hit' : 'miss');
      sheet.querySelector('.c.hint').textContent = msg;
      const btn = sheet.querySelector('[data-act=close]');
      btn.disabled = false; btn.textContent = hit ? 'Welcome to the nest' : 'Cope';
      if (hit) Sfx.fanfare(0); else Sfx.sad(0);
      render();
    };
    requestAnimationFrame(tick);
  }
  function doGig(m, id) {
    const g = GIGS_BY[id];
    if (g.kind === 'pickup') { clubWing = m.id; tab = 'club'; closeSheet(); render(); window.scrollTo(0, 0); return; }
    const why = gigProblem(m, g);
    if (why) return toast(`${m.name}: ${why}.`);
    track('gig', { gig: id });
    m.gig = id; S.record.gigN = (S.record.gigN || 0) + 1;
    if (g.kind === 'up') {
      S.aura -= gigCost(g);
      m.up = m.up || {};
      const botched = r() < g.botch;
      m.up[g.look] = (m.up[g.look] || 0) + (botched ? -1 : 1);
      if (g.burn) m.bulk = (m.bulk || 0) - g.burn;
      const nm = catName(LOOK[g.look], sexOf(m));
      if (botched) { S.record.botch = true; Sfx.sad(0); toast(`${g.name} went wrong. ${m.name} lost a point of ${nm}. It's over (for that look).`); }
      else { Sfx.sparkle(0); toast(`${m.name}: +1 ${nm}. ${id === 'smash' ? 'Bones: smashed.' : id === 'gym' ? 'Clavs: pumped.' : 'Ascending.'}`); }
    } else if (g.kind === 'farm') {
      const up = farm(m, g.farm);
      Sfx.sparkle(0); toast(`${m.name} posted a mog montage. +${g.farm} toward Glow Lv. ${up}`);
    } else {
      const pay = (id === 'buxx' ? buxxPay(score(m)) : g.pay) * (ev('payday') ? 2 : 1);
      S.aura += pay; S.record.gigs = (S.record.gigs || 0) + pay;
      Sfx.coin();
      toast(id === 'buxx' ? `${m.name} collected ${pay} aura in betabuxx. The simps thank you.` : `${m.name} did a wagecage shift. +${pay} aura. Grim.`);
    }
    save(); render(); showMog(m);
  }

  // One mog-off: six rounds, the judges' focus counts double. Gear adds a raw point; fraud zeroes that round.
  function mogOff(m) {
    if (S.bossNext) return toast(`${BOSSES[S.league].name} steps up tomorrow. End the day when you're ready.`);
    if (m.gig) return toast(`${m.name} is busy: ${busyWith(m)}.`);
    if (!eligible(m)) return toast(`${fmtOf().name} today: ${fmtOf().short.toLowerCase()}.`);
    const L = LEAGUES[S.league];
    const mine = ph(m), theirs = phen(S.rival.g);
    const bonus = {}, caught = {};
    for (const id of equipped) {
      if (!S.gear[id] || rule() === 'mew') continue;
      S.gear[id] -= 1;
      const g = GEAR_BY[id];
      bonus[g.cat] = 1;
      if (r() < g.fraud) caught[g.cat] = id;
    }
    const B = bossNow();
    const { rounds, me, them, win, tieBreak } = Rules.judge(mine, theirs, S.focus, bonus, caught, looks(), focusW(), rule());
    m.fought = true; S.rival.seen = true; // you've seen their looks now: the pre-fight table keeps them
    const result = { m, rival: S.rival, rounds, me, them, win, tieBreak, league: S.league, prize: win ? L.prize * (B ? BOSS_PRIZE : 1) : B ? 0 : LOSS_AURA, promoted: false, champion: false, boss: B, bossUp: null };
    S.aura += result.prize;
    result.farmUp = farm(m, win ? FARM.win : FARM.loss);
    if (win) {
      m.wins += 1; S.record.w += 1;
      if (!B) S.wins += 1;
      if (!B && S.wins >= L.need && !L.boss && BOSSES[S.league]) {
        // The league's wins are in: its boss steps up tomorrow, so a league is never done in one afternoon.
        S.bossNext = true; result.bossUp = BOSSES[S.league];
      } else if (S.wins >= L.need || B) {
        if (B) { S.boss = false; S.record.bosses = [...new Set([...(S.record.bosses || []), S.league])]; }
        if (L.boss) { S.won = true; S.champId = m.id; result.champion = true; saveBest(); }
        else {
          S.league += 1; S.wins = 0; result.promoted = true;
          result.unlocked = Genes.UNLOCKS[S.league].map((id) => LOOK[id]);
          if (result.unlocked.length) S.news = [`Promoted: the judges now score ${result.unlocked.map((c) => c.mw.name).join(' and ')} too, so every PSL was re-scored.`];
          if (LEAGUES[S.league].boss) S.format = 'open';
          if (!looks().includes(S.focus)) S.focus = pick(looks());
        }
      }
      if (!S.won && !S.bossNext) newRival();
    } else { S.record.l += 1; if (L.boss) S.gigaLoss = (S.gigaLoss || 0) + 1; }
    track('mog_off', { league: result.league, win, me, them, format: S.format, promoted: result.promoted, champion: result.champion, gear: Object.keys(bonus).length, fraud: Object.keys(caught).length });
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
  const tierBadge = (s, sex, tap) => { const t = tierOf(s); return `<span class="tier"${tap ? ` data-act="tiers" data-sx="${sex}"` : ''} style="--t:${t.color}">${tierName(t, sex)}</span>`; };
  // Spelled-out tier names, for the ladder you get by tapping a badge.
  const TIER_LONG = { m: { ltn: 'low tier normie', mtn: 'mid tier normie', htn: 'high tier normie' }, f: { chud: 'below a 5', ltn: 'low tier Becky', mtn: 'mid tier Becky', htn: 'high tier Becky' } };
  const tierLadder = (sex) => TIERS.map((t) => `${tierName(t, sex)}${TIER_LONG[sex][t.id] ? ` (${TIER_LONG[sex][t.id]})` : ''} ${fmt(t.min)}+`).join(', ');
  const mark = (sex) => `<i class="sx ${sex}">${SEX_MARK[sex]}</i>`;

  function renderHud() {
    // Aura changes get a little bump and a floating +N / -N, so you see where your aura went.
    const shown = S.aura - hudHold;
    const d = renderHud.last == null ? 0 : shown - renderHud.last;
    renderHud.last = shown;
    hud.innerHTML = `<span>Day <b>${S.day}</b></span><span class="au${d ? (d > 0 ? ' bump up' : ' bump dn') : ''}">Aura <b>${shown}</b>${d ? `<i class="dlt">${d > 0 ? '+' : ''}${d}</i>` : ''}</span>`;
  }
  function render() {
    renderInner();
    coach();
    // Keep the last row of the page clear of the action bar, however tall the bar gets on a small phone.
    const main = app.closest('main'); if (main) main.style.paddingBottom = `calc(${bar.offsetHeight + 14}px + env(safe-area-inset-bottom, 0px))`;
  }
  function renderInner() {
    renderHud();
    // A new tab slides in; re-renders of the same tab stay put.
    if (S.tabsSeen && !S.tabsSeen.includes(tab)) S.tabsSeen.push(tab);
    if (render.tab !== tab) { render.tab = tab; app.classList.remove('enter'); void app.offsetWidth; app.classList.add('enter'); }
    if (S.won) return renderWon();
    if (tab === 'mog') return renderMog();
    if (tab === 'club') return renderClub();
    if (tab === 'nest') renderNest(); else renderShop();
    renderBar();
  }
  function leagueCard() {
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp, looks());
    const pips = Array.from({ length: L.need }, (_, i) => `<i class="${i < S.wins ? 'on' : ''}"></i>`).join('') + (BOSSES[S.league] && !L.boss ? '<i class="crown" title="Boss"></i>' : '');
    return `<button class="league" data-act="tab" data-tab="mog"><div class="rv">${Draw.mogglet(rp, { crown: !!bossNow() })}</div><div><small>${S.asc ? `<b class="gold">Asc ${S.asc}</b> · ` : ''}${L.name} · ${bossNow() ? '<b class="bossk">BOSS</b>' : `<b class="fm ${S.format}">${fmtOf().name}</b>`}</small><h3>${mark(rp.sex)} ${S.rival.name}</h3><p>${tierBadge(rs, rp.sex)} <b>${fmt(rs)}</b> PSL <span class="pips">${pips}</span>${bossNow() ? '' : ` <small class="togo">${S.bossNext ? `${BOSSES[S.league].name} steps up tomorrow` : `${L.need - S.wins} win${L.need - S.wins > 1 ? 's' : ''} to ${L.boss ? 'ascend' : BOSSES[S.league] ? 'the boss' : 'move up'}`}</small>`}</p><p class="focus">${judgeLine(rp.sex)}</p>${evOf() ? `<p class="evt">★ ${evOf().name}: ${evOf().text}</p>` : ''}</div></button>`;
  }
  function mogCard(m) {
    const s = score(m), p = ph(m);
    const chips = [m.laid ? '<em>laid</em>' : '', m.sired ? `<em>${m.sired > 1 ? `${m.sired} ♀` : 'sired'}</em>` : '', m.fought ? '<em>mogged</em>' : '', m.gig ? `<em>${({ up: 'maxxing', pickup: 'out' })[GIGS_BY[m.gig].kind] || 'working'}</em>` : '', p.aura ? '<em class="gold">halo</em>' : '', farmLevel(m.farm || 0) ? `<em class="gold">✦${farmLevel(m.farm)}</em>` : '', m.wins ? `<em>${m.wins}W</em>` : ''].join('');
    const on = sel.includes(m.id);
    // With one mogglet picked, close family is marked so you can see who it can't pair with.
    const kin = sel.length === 1 && !on && byId(sel[0]) && related(byId(sel[0]), m);
    return `<div class="card${on ? ' on' : ''}${kin ? ' kin' : ''}${m.gig ? ' tired' : ''}"><button class="pick" data-act="sel" data-id="${m.id}" aria-pressed="${on}">${Draw.mogglet(p, { title: m.name })}<span class="nm">${mark(p.sex)} ${m.name}</span><span class="sc">${tierBadge(s, p.sex)} <b>${fmt(s)}</b></span><span class="chips">${chips}</span></button><button class="info" data-act="info" data-id="${m.id}" aria-label="About ${m.name}">i</button></div>`;
  }
  function renderNest() {
    const eggs = S.eggs.map((e) => `<div class="eggc">${Draw.egg(e.colors[0], e.colors[1], 0)}</div>`).join('');
    const order = S.nest.slice().sort((a, b) => (sexOf(a) === sexOf(b) ? score(b) - score(a) : sexOf(a) === 'm' ? -1 : 1));
    const tp = tipNow();
    const news = S.news && S.news.length ? `<div class="news"><button class="x" data-act="newsx" aria-label="Dismiss">×</button><b>Overnight</b><ul>${S.news.map((t) => `<li>${escHtml(t)}</li>`).join('')}</ul></div>` : '';
    app.innerHTML = sexify`${leagueCard()}${news}${tipHtml(tp)}
      ${S.eggs.length ? `<h2>Eggs <small>hatch when you end the day</small></h2><div class="eggs">${eggs}</div>` : ''}
      <h2>Nest <small>${S.nest.length + S.eggs.length}/${S.cap} · tap a ♂ and a ♀ to pair</small></h2>
      <div class="grid">${order.map((m) => mogCard(m)).join('')}</div>`;
  }
  function oddsLine(a, b) {
    if (!(a.swab && b.swab)) return (S.day >= 3 || S.nest.some((m) => m.swab) ? '<span class="odds">Want the odds? A gene swab (3 aura, on each mogglet\'s i card) shows them.</span>' : '<span class="odds">Kids mix both parents\' looks.</span>');
    const mom = sexOf(a) === 'f' ? a : b, dad = mom === a ? b : a;
    const top = Math.max(score(a), score(b));
    const nextT = TIERS.find((t) => t.min > top) || TIERS[TIERS.length - 1];
    const pBetter = Genes.eggOdds(mom.g, dad.g, Math.round((top + 0.1) * 10) / 10, looks(), 1 + lvl('incub'));
    const pNext = Genes.eggOdds(mom.g, dad.g, nextT.min, looks(), 1 + lvl('incub'));
    return `<span class="odds">Per egg: <b>${Math.round(pBetter * 100)}%</b> chance a kid beats both parents · <b>${Math.round(pNext * 100)}%</b> a tier up</span>`;
  }
  // New players start with two tabs; the Shop opens after the first mog-off and the Club on day 3, one idea at a time.
  // Players who've been here before (ascended, or done the club once) get every tab straight away.
  const tabOpen = (id) => id === 'nest' || id === 'mog' || S.asc > 0 || tipsSeen.includes('club') || (id === 'shop' && (S.record.w + S.record.l > 0 || S.day > 1)) || (id === 'club' && (S.day >= 3 || (S.record.shots || 0) > 0));
  function tabs() {
    const all = [['nest', 'Nest'], ['mog', 'Mog-off'], ['club', 'Club'], ['shop', 'Shop']].filter(([id]) => tabOpen(id));
    S.tabsSeen = S.tabsSeen || ['nest', 'mog'];
    const html = `<nav class="tabs" style="grid-template-columns:repeat(${all.length},1fr)">${all.map(([id, t]) => `<button data-act="tab" data-tab="${id}" class="${tab === id ? 'on' : ''}${S.tabsSeen.includes(id) ? '' : ' fresh'}">${t}</button>`).join('')}</nav>`;
    return html;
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
      const breedStep = S.record.eggs === 0 && S.day === 1; // step 1 is breeding: pick a second mogglet, don't fight yet
      h = `${breedStep ? '<div class="ctx"><span class="odds">Now tap one of the other sex to pair.</span></div>' : ''}<div class="row"><button class="ghost" data-act="clear">Cancel</button><button class="ghost" data-act="info" data-id="${m.id}">${S.day > 1 ? 'Gigs' : 'Info'}</button><button class="go" data-act="fight" data-id="${m.id}"${m.fought || m.gig || !eligible(m) ? ' disabled' : ''}${breedStep ? ' hidden' : ''}>${label}</button></div>`;
    } else {
      h = `<div class="row"><button class="go end" data-act="end">End day${S.eggs.length ? ` · hatch ${S.eggs.length}` : ''}</button></div>`;
    }
    bar.innerHTML = sexify`<div class="inner">${h}${tabs()}</div>`;
  }

  function renderMog() {
    if (S.bossNext) {
      // The boss steps up tomorrow: nothing to fight today, so show only what's coming.
      const B = BOSSES[S.league], ladder0 = LEAGUES.map((x, i) => (i > S.league + 1 ? '' : `<li class="${i < S.league ? 'done' : i === S.league ? 'now' : ''}">${x.name.replace(' League', '')}</li>`)).join('');
      app.innerHTML = sexify`<ol class="ladder">${ladder0}</ol><div class="bossbar"><b>Tomorrow: ${B.name}</b>, ${B.title}. <span>${B.ruleName}: ${B.ruleText}</span></div>
        <p class="hint c">You've won enough here. The boss steps up tomorrow. Today: breed for the rule, send the rest on gigs, then end the day.</p>`;
      bar.innerHTML = sexify`<div class="inner"><div class="row"><button class="go big" data-act="end">End day</button></div>${tabs()}</div>`;
      return;
    }
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp, looks());
    // On a boss day, rank contestants by how well they fit the boss's rule, not by PSL.
    const fitRule = rule() && rule() !== 'hidden' ? rule() : null;
    const fit = (m) => Rules.ruleFit(ph(m), fitRule, looks());
    const ready = S.nest.filter((m) => !m.fought && !m.gig && eligible(m)).sort((a, b) => (fitRule ? fit(b) - fit(a) : score(b) - score(a)));
    if (pickedFighter && !ready.some((m) => m.id === pickedFighter)) pickedFighter = null;
    if (!pickedFighter && ready.length) pickedFighter = (firstFight() && ready.find((m) => wouldWin(m))) ? ready.find((m) => wouldWin(m)).id : ready[0].id;
    const f = !S.bossNext && pickedFighter && byId(pickedFighter);
    const fs = f ? sexOf(f) : rp.sex;
    const ladder = LEAGUES.map((x, i) => (i > S.league + 1 && !S.won ? '' : `<li class="${i < S.league ? 'done' : i === S.league ? 'now' : ''}">${x.name.replace(' League', '')}</li>`)).join('') + (S.league + 2 < LEAGUES.length && !S.won ? '<li>…</li>' : '');
    const noGear = rule() === 'mew';
    const gear = GEAR.filter((g) => known(g.cat)).map((g) => `<button class="gear${equipped.has(g.id) && !noGear ? ' on' : ''}" data-act="equip" data-id="${g.id}"${S.gear[g.id] && !noGear ? '' : ' disabled'} aria-pressed="${equipped.has(g.id)}"><b>${g.name}</b><small>+1 ${catName(CAT[g.cat], fs)} · ${S.gear[g.id]}</small></button>`).join('');
    const gb = {}; for (const id of equipped) if (S.gear[id] && !noGear) gb[GEAR_BY[id].cat] = 1;
    const wts = f ? weightsFor(f, gb) : {};
    const vs = f ? cats().map((c) => `<tr class="${wts[c.id] > 1 ? 'fx' : ''}"><th>${catName(c, fs)}${wts[c.id] > 1 ? ` ×${wts[c.id]}` : ''}</th><td>${fmt(Genes.catScore(ph(f), c.id, gb))}${gb[c.id] ? '<small class="gd">gear</small>' : ''}</td><td class="vsb">vs</td><td>${lvl('scout') || S.rival.seen ? fmt(Genes.catScore(rp, c.id)) : '?'}</td></tr>`).join('') : '';
    const empty = S.bossNext ? `${BOSSES[S.league].name} steps up tomorrow. Breed, gig, then end the day.` : S.nest.some((m) => !m.fought && !m.gig) ? `No one free today fits the ${fmtOf().name}. End the day for a new bracket.` : 'Everyone has mogged today. End the day to rest.';
    const left = L.need - S.wins;
    const st = tipNow();
    app.innerHTML = sexify`<ol class="ladder">${ladder}</ol>${st && st.step ? tipHtml(st) : ''}
      ${bossNow() ? `<div class="bossbar"><b>Boss: ${bossNow().name}</b>, ${bossNow().title}. <span>${bossNow().ruleName}: ${bossNow().ruleText}</span> Beat ${bossNow().sex === 'f' ? 'her' : 'him'} to move up. Anyone can step up.</div>` : `<p class="bracket ${S.format}"><b>${fmtOf().name}</b> · ${fmtOf().short} · judges want <b>${catName(CAT[S.focus], fs)}</b> ×${focusW()} · ${left ? `${left} win${left > 1 ? 's' : ''} to ${L.boss ? 'ascend' : BOSSES[S.league] ? 'face the boss' : 'move up'}` : ''}${L.boss && gigaTire() ? ` · <b class="gold">it's getting tired of you: -${fmt(gigaTire())}</b>` : ''}</p>`}
      <section class="arena">
        <div class="side">${f ? Draw.mogglet(ph(f), { gear: gearLook(), title: f.name }) : `<div class="empty">${empty}</div>`}<p>${f ? `<b>${mark(fs)} ${f.name}</b><br>${tierBadge(score(f), fs)} ${fmt(score(f))}` : ''}</p></div>
        <div class="vs">VS</div>
        <div class="side">${Draw.mogglet(rp, { title: S.rival.name, crown: !!bossNow() })}<p><b>${mark(rp.sex)} ${S.rival.name}</b><br>${tierBadge(rs, rp.sex)} ${fmt(rs)}</p></div>
      </section>
      ${f ? `<table class="pre"><tr class="hd"><th>Look</th><td>${f.name}</td><td></td><td>${lvl('scout') ? 'Rival' : S.rival.seen ? 'Rival (seen last fight)' : 'Rival (revealed in the fight)'}</td></tr>${vs}</table>` : ''}
      <h2>Contestant <small>${ready.length} eligible${fitRule ? ', best fit first' : ''}</small></h2>
      <div class="strip">${ready.map((m) => `<button class="mini${m.id === pickedFighter ? ' on' : ''}" data-act="pickf" data-id="${m.id}">${Draw.mogglet(ph(m))}<span>${mark(sexOf(m))} ${m.name}</span><span>${fitRule ? `fit <b>${fmt(fit(m))}</b>` : fmt(score(m))}</span></button>`).join('') || '<p class="hint">No one eligible.</p>'}</div>${fitRule ? `<p class="hint">Fit is the score under ${bossNow().name}'s rule. It can beat a higher PSL.</p>` : ''}
      <h2>Gear <small>${noGear ? 'banned by the boss' : 'one use each'}</small></h2>
      <div class="gears">${gear}</div>`;
    bar.innerHTML = sexify`<div class="inner"><div class="row"><button class="ghost endmini" data-act="end">End day</button><button class="go big" data-act="fight" data-id="${f ? f.id : ''}"${f ? '' : ' disabled'}>MOG OFF</button></div>${tabs()}</div>`;
  }
  function gearLook() { const o = {}; for (const id of equipped) o[id] = 1; return o; }

  function renderShop() {
    const care = CARE.filter((c) => known(c.look)).map((c) => `<div class="item"><div><h3>${c.name} <small>own ${S.care[c.id]}</small></h3><p>${c.text} Use it from a mogglet's card.</p></div><button class="go" data-act="buy" data-id="${c.id}"${S.aura < c.cost ? ' disabled' : ''}>${c.cost}</button></div>`).join('');
    const items = GEAR.filter((g) => known(g.cat)).map((g) => `<div class="item"><div><h3>${g.name} <small>own ${S.gear[g.id]}</small></h3><p>${g.text}</p></div><button class="go" data-act="buy" data-id="${g.id}"${S.aura < g.cost ? ' disabled' : ''}>${g.cost}</button></div>`).join('');
    const nextLocked = UPGRADES.find((u) => !upOpen(u));
    const ups = UPGRADES.filter((u) => upOpen(u) || u === nextLocked).map((u) => {
      const l = lvl(u.id), cost = u.costs[l], open = upOpen(u);
      const tag = u.costs.length > 1 ? `<small>level ${l}/${u.costs.length}</small>` : l ? '<small>owned</small>' : '';
      const btn = !open ? `<span class="lock">${LEAGUES[u.unlock].name.replace(' League', '')}</span>` : cost == null ? '<span class="lock done">Maxed</span>' : `<button class="go" data-act="upgrade" data-id="${u.id}"${S.aura < cost ? ' disabled' : ''}>${cost}</button>`;
      return `<div class="item upg${open ? '' : ' locked'}"><div><h3>${u.name} ${tag}</h3><p>${open ? u.text : `Unlocks in the ${LEAGUES[u.unlock].name}.`}</p></div>${btn}</div>`;
    }).join('');
    const hypeOpen = S.league >= HYPE.unlock || S.won;
    const hype = `<div class="item upg${hypeOpen ? '' : ' locked'}"><div><h3>Hype team <small>${S.hype ? `hired ${S.hype}×` : 'repeatable'}</small></h3><p>${hypeOpen ? `Everyone in the nest gets +${HYPE.farm} toward Glow Lv. Costs ${HYPE.step} more each time.` : `Unlocks in the ${LEAGUES[HYPE.unlock].name}.`}</p></div>${hypeOpen ? `<button class="go" data-act="hype"${S.aura < hypeCost() ? ' disabled' : ''}>${hypeCost()}</button>` : `<span class="lock">${LEAGUES[HYPE.unlock].name.replace(' League', '')}</span>`}</div>`;
    const nest = S.cap < NEST.max ? `<div class="item"><div><h3>Bigger nest</h3><p>Room for ${NEST.step} more mogglets or eggs (now ${S.cap}).</p></div><button class="go" data-act="buy" data-id="nest"${S.aura < NEST.cost ? ' disabled' : ''}>${NEST.cost}</button></div>` : '';
    app.innerHTML = sexify`<h1>Looksmax shop</h1><p class="hint">Prices in aura. Wins pay the league prize, a loss pays ${LOSS_AURA} for showing up. Gene swabs (${swabCost()}) are on each mogglet's info card.</p><h2>Upgrades <small>permanent for this run</small></h2><div class="shop">${ups}${hype}</div><h2>Gear and care <small>one use each</small></h2><div class="shop">${items}${care}${nest}</div>
      <p class="row"><button class="ghost" data-act="dex">Mogdex · ${dexCount()}/${DEX.length}${dex._new ? ' · new!' : ''}</button></p>
      <p class="fine">Record: ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs. <button class="linkish" data-act="restart" data-confirm="Tap again to wipe this run">Start a new run</button></p>`;
  }

  function renderWon() {
    const champ = byId(S.champId) || S.nest.slice().sort((a, b) => score(b) - score(a))[0];
    let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch (e) { /* ignore */ }
    app.innerHTML = sexify`<section class="won"><h1>You mogged the Gigamog${S.asc ? ` (Ascension ${S.asc})` : ''}.</h1>${champ ? Draw.mogglet(ph(champ), { mood: 'win', title: champ.name }) : ''}<p>Ascended on day <b>${S.day}</b>${best ? ` (best: day ${best})` : ''}. ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs laid. We're so back.</p><p class="row"><button class="ghost" data-act="share">Share</button><button class="ghost" data-act="restart" data-confirm="Tap again: start over">New run</button></p>
      <h2>Ascend <small>start over, harder</small></h2><p class="hint">Take one champion into a fresh run. It keeps its name, aura farming and gig upgrades. Every rival gets tougher (Ascension ${(S.asc || 0) + 1}).</p>
      <div class="strip">${S.nest.slice().sort((a, b) => score(b) - score(a)).slice(0, 6).map((m) => `<button class="mini" data-act="ascend" data-id="${m.id}">${Draw.mogglet(ph(m))}<span>${mark(sexOf(m))} ${m.name}</span><span>${fmt(score(m))} ✦${farmLevel(m.farm || 0)}</span></button>`).join('')}</div></section>`;
    bar.innerHTML = '';
    if (renderWon.top !== S.seed) { renderWon.top = S.seed; window.scrollTo(0, 0); } // open at the title, once
  }

  // ------------------------------------------------------------------ sheets
  function openSheet(html) { sheet.innerHTML = sexify(`<div class="panel">${html}</div>`); sheet.hidden = false; $('#toast').classList.add('top'); }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; $('#toast').classList.remove('top'); }

  function showMog(m) {
    const p = ph(m), s = score(m), sx = p.sex;
    const bars = cats().map((c) => { const v = Genes.catScore(p, c.id), o = optOf(c, sx); return `<div class="stat"><span>${catName(c, sx)}</span><div class="meter"><i style="width:${v * 10}%"></i></div><b>${fmt(v)}${o != null && p[c.id] === o ? ' <i class="opt">★</i>' : ''}</b><small>${(() => { const w = Genes.catSpot(c, p[c.id], sx); return (w ? catWord(c, sx, w) : '') + (c.id === 'hair' && v === 0 ? ' · the common cut, scores 0. Rarer cuts (curtains, mullet) score more.' : ''); })()}</small></div>`; }).join('');
    const hidden = ALL.length - looks().length;
    const careBtns = CARE.filter((c) => known(c.look)).map((c) => `<button class="ghost" data-act="care" data-care="${c.id}" data-id="${m.id}"${S.care[c.id] ? '' : ' disabled'}>${c.name} · ${S.care[c.id]}</button>`).join('');
    const status = [m.glow >= S.day ? `glass skin for ${m.glow - S.day + 1} more day${m.glow > S.day ? 's' : ''}` : '', known('weight') && (m.bulk || 0) < 0 ? 'in a cut' : ''].filter(Boolean).join(' · ');
    const genes = m.swab ? `<div class="genes">${Genes.GENES.filter((g) => !g.sex && (!g.look || known(g.look))).map((g) => `<span title="${g.domW} / ${g.recW}"><small>${g.name}</small>${m.g[g.k].join('')}</span>`).join('')}</div><details class="genekey"><summary>What do the letters mean?</summary><p class="hint">Every mogglet carries two copies of each gene, one from each parent. A capital letter is strong and shows whenever it's there; a small letter is hidden and only shows as a pair (jj). ${[...new Map(Genes.GENES.filter((g) => !g.sex && (!g.look || known(g.look))).map((g) => [g.name, g.domW ? `<b>${g.name}</b> ${g.dom} ${g.domW}, ${g.rec} ${g.recW}` : `<b>${g.name}</b> each ${g.dom} adds to the look`])).values()].join(' · ')}</p></details>` : `<p class="row"><button class="ghost" data-act="swab" data-id="${m.id}"${S.aura < swabCost() ? ' disabled' : ''}>Gene swab · ${swabCost() ? `${swabCost()} aura` : 'free today'}</button></p>`;
    const ups = Object.entries(m.up || {}).filter(([, v]) => v).map(([id, v]) => `${v > 0 ? '+' : ''}${v} ${catName(LOOK[id], sx)}`).join(', ');
    const gigs = GIGS.filter((g) => g.kind !== 'up' || known(g.look)).map((g) => {
      // A full nest still lets you look at the stranger; the pick-up sheet says why you can't shoot.
      const why = g.kind === 'pickup' && room() <= 0 && !m.gig && !m.laid && !m.fought ? '' : gigProblem(m, g);
      const tag = g.kind === 'pickup' ? 'opens the club' : g.kind === 'farm' ? `+${g.farm} aura farmed` : g.kind === 'up' ? (gigCost(g) ? `${gigCost(g)} aura` : 'free') : `+${(g.id === 'buxx' ? buxxPay(s) : g.pay) * (ev('payday') ? 2 : 1)} aura`;
      return `<button class="gig ${g.kind}" data-act="gig" data-gig="${g.id}" data-id="${m.id}"${why ? ` disabled title="${why}"` : ''}><b>${g.name}</b><small>${tag}${why && !m.gig && !m.laid && !m.fought ? ` · ${why}` : ''}</small><span>${g.text}</span></button>`;
    }).join('');
    const gigHead = m.gig ? `Busy today: ${busyWith(m)}` : m.laid || m.fought ? 'Already busy today' : 'Send on a gig (it takes the whole day)';
    const parents = m.from ? `a pick-up by ${(anyMog(m.from) || { name: 'a legend' }).name}` : m.parents ? m.parents.map((id) => (anyMog(id) || { name: 'someone who touched grass' }).name).join(' and ') : 'a founder';
    const lv = farmLevel(m.farm || 0), nextAt = FARM_LEVELS[lv];
    const farmLine = `<p class="hint farm"><b class="gold">✦ Glow Lv ${lv}</b>${lv ? ` · +${lv}% to every look` : ''} · ${nextAt ? `${m.farm || 0}/${nextAt} farmed to Lv ${lv + 1}` : 'max level'}. ${lv || m.farm ? '' : ' Wins and the aura farming gig raise it. Not inherited.'}</p>`;
    const renameRow = m.wins >= 1 ? `<p class="row rn"><input id="rn" maxlength="16" value="${m.name}" aria-label="New name"><button class="ghost" data-act="rename" data-id="${m.id}">Rename</button></p>` : `<p class="hint">Win a mog-off to unlock renaming.</p>`;
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><div class="mhead"><div class="hero">${Draw.mogglet(p, { title: m.name })}</div><div><h2>${mark(sx)} ${m.name}</h2><p>${tierBadge(s, sx, true)} <b class="bigs">${fmt(s)}</b> PSL</p><p class="quip">${TIER_LINE[sx][tierOf(s).id]}</p></div></div>
      ${farmLine}${bars}${hidden ? `<p class="hint">${hidden} more looks are hidden. Climb leagues to discover them.</p>` : ''}${careBtns ? `<p class="row care">${careBtns}</p>` : ''}${status ? `<p class="hint gold">${status}</p>` : ''}${S.day > 1 ? `<h3 class="gh">Gigs <small>${gigHead}</small></h3><div class="gigs">${gigs}</div>` : '<p class="hint">Gigs (the gym, bonesmashing, jobs) open tomorrow. Today: breed and mog off.</p>'}${ups ? `<p class="hint gold">Changes: ${ups} (not passed to eggs)</p>` : ''}<p class="hint">${Genes.COLORS[p.color].label} · ${p.hairName}${p.aura ? ' · halo effect' : ''} · gen ${m.gen} · from ${parents}</p>${genes}
      ${renameRow}<p class="row"><button class="ghost" data-act="tree" data-id="${m.id}">Family tree</button><button class="ghost danger" data-act="release" data-id="${m.id}" data-confirm="Tap again: gone forever">Send to touch grass</button></p>`);
  }

  // Family tree: grandparents, parents, the mogglet, and its kids. Anyone still in the nest can be tapped.
  function showTree(m) {
    const node = (x, cls) => {
      if (!x) return `<div class="tn ghost${cls ? ' ' + cls : ''}"><div class="q">?</div><span>unknown</span></div>`;
      const live = byId(x.id), p = live ? ph(live) : phen(x.g), s = live ? score(live) : mogScore(p, looks());
      const inner = `${Draw.mogglet(p)}<span>${mark(p.sex)} ${x.name}</span><span>${fmt(s)}${live ? '' : ' · gone'}</span>`;
      return live && live.id !== m.id ? `<button class="tn${cls ? ' ' + cls : ''}" data-act="info" data-id="${x.id}">${inner}</button>` : `<div class="tn${live ? '' : ' gone'}${cls ? ' ' + cls : ''}">${inner}</div>`;
    };
    const pa = m.parents ? m.parents.map(anyMog) : [];
    const founder = !m.parents;
    const gp = pa.length ? pa.flatMap((x) => (x && x.parents ? x.parents.map(anyMog) : [null, null])) : [];
    const everyone = S.nest.concat(Object.values(S.past || {}));
    const kids = everyone.filter((x) => x.parents && x.parents.includes(m.id)).sort((a, b) => a.id - b.id);
    const how = m.from ? `Picked up at the club by ${(anyMog(m.from) || { name: 'a legend' }).name}.` : founder ? 'A founder: no parents on record.' : '';
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><h2>${m.name}'s family tree</h2>
      <div class="tree">
        ${gp.some(Boolean) ? `<div class="tr"><small>Grandparents</small><div class="tg">${gp.map((x) => node(x, 'sm')).join('')}</div></div>` : ''}
        ${pa.length ? `<div class="tr"><small>Parents</small><div class="tg">${pa.map((x) => node(x)).join('')}</div></div>` : ''}
        <div class="tr me"><div class="tg">${node(m, 'me')}</div>${how ? `<p class="hint c">${how}</p>` : ''}</div>
        <div class="tr"><small>Kids · ${kids.length}</small><div class="tg kids">${kids.map((x) => node(x, 'sm')).join('') || '<p class="hint">No eggs yet.</p>'}</div></div>
      </div>
      <p class="row"><button class="ghost" data-act="info" data-id="${m.id}">Back</button></p>`);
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
    hatchNext = () => { i += 1; if (i < born.length) step(); else { closeSheet(); if (bossNow() && S.bossSeen !== S.league) showBoss(); else toast(dayLine()); } };
    step();
  }
  let hatchNext = () => {};

  // A boss's entrance: name, title, rule and one line of trash talk. Shown once per boss.
  function showBoss() {
    const B = bossNow(); if (!B) return;
    S.bossSeen = S.league; save();
    const rp = phen(S.rival.g), rs = mogScore(rp, looks());
    openSheet(`<div class="bossin"><p class="kick">${LEAGUES[S.league].name} boss</p><div class="hero">${Draw.mogglet(rp, { mood: 'smug', title: B.name, crown: true })}</div><h2>${mark(B.sex)} ${B.name}</h2><p class="ttl">${B.title}</p><p>${tierBadge(rs, B.sex)} <b>${fmt(rs)}</b> PSL</p><p class="quote">“${B.quote}”</p><div class="rule"><b>${B.ruleName}</b><span>${B.ruleText}</span></div><p class="hint c">Boss days are open, so anyone can step up. Beat ${B.sex === 'f' ? 'her' : 'him'} to move up, for ${BOSS_PRIZE}× the prize.</p><p class="row"><button class="go" data-act="close">Bring it</button></p></div>`);
    Sfx.boom(0);
  }
  let lastFight = null, hudHold = 0, tapLock = null;
  function showFight(res) {
    const mp = ph(res.m), rp = phen(res.rival.g), sx = mp.sex;
    lastFight = res.win ? { mp, rp, res, score: score(res.m), league: LEAGUES[res.league].name } : null;
    const cross = mp.sex !== rp.sex;
    const rows = res.rounds.map((x, i) => {
      const vd = x.caught ? `FRAUD: ${GEAR_BY[x.caught].name.toLowerCase()}` : x.res === 'win' ? x.cat.mog : x.res === 'lose' ? `got ${x.cat.mog.toLowerCase()}` : 'tie';
      // Equal after rounding but not a tie: show the hundredths so the call doesn't look wrong.
      const f2 = !x.caught && x.res !== 'tie' && fmt(x.a) === fmt(x.b) ? (n) => n.toFixed(2) : fmt;
      return `<div class="rnd" style="--d:${0.4 + i * 0.5}s"><span class="cn">${catName(x.cat, sx)}${x.w > 1 ? ` <i>×${x.w}</i>` : ''}</span><span class="a ${x.res === 'win' ? 'w' : ''}">${x.caught ? '0' : f2(x.a)}${x.hard && x.res === 'win' && !x.caught ? '<i class="hard">+1</i>' : ''}</span><span class="vd ${x.res}">${vd}</span><span class="b ${x.res === 'lose' ? 'w' : ''}">${x.hard && x.res === 'lose' ? '<i class="hard">+1</i>' : ''}${f2(x.b)}</span></div>`;
    }).join('');
    const end = 0.4 + res.rounds.length * 0.5 + 0.2;
    const verdict = res.champion ? 'ASCENDED' : res.win ? "WE'RE SO BACK" : "IT'S OVER";
    const sub = res.win ? `${res.m.name} mogged ${res.rival.name} ${res.me}-${res.them}${cross ? ' in an ambiguous mog-off' : ''}.` : `${res.m.name} got mogged by ${res.rival.name}, ${res.me}-${res.them}. Cope.`;
    const bossLine = res.bossUp ? `<p class="c gold">The boss heard about this. ${res.bossUp.name} wants a word tomorrow. End the day when you're ready.</p>` : res.boss && res.win ? `<p class="c gold">Boss down: ${res.boss.name} got mogged.</p>` : res.boss ? `<p class="c">${res.boss.name} is still standing. Try again with someone else, or tomorrow.</p>` : '';
    const extra = bossLine + (res.promoted ? `<p class="c up">Promoted to ${/^the /i.test(LEAGUES[S.league].name) ? '' : 'the '}${LEAGUES[S.league].name}!</p>${res.unlocked && res.unlocked.length ? `<p class="c gold">New looks discovered: ${res.unlocked.map((c) => catName(c, sx)).join(', ')}. The judges see more now, so everyone's PSL is re-scored on them.</p>` : ''}` : '');
    openSheet(`<div class="fight ${res.win ? 'won' : 'lost'}" style="--end:${end}s"><div class="duel"><div class="me">${Draw.mogglet(mp, { title: res.m.name })}<div class="after">${Draw.mogglet(mp, { mood: res.win ? 'win' : 'mogged', crown: !!res.boss && res.win })}</div><b>${mark(mp.sex)} ${res.m.name}</b></div><div class="them">${Draw.mogglet(rp, { title: res.rival.name, crown: !!res.boss })}<div class="after">${Draw.mogglet(rp, { mood: res.win ? 'mogged' : 'win', crown: !!res.boss && !res.win })}</div><b>${mark(rp.sex)} ${res.rival.name}</b></div></div>
      <div class="rounds">${rows}</div><div class="verdict"><h2>${verdict}</h2><p>${sub} +${res.prize} aura.</p><p class="fine c">${S.record.w + S.record.l <= 3 || res.me === res.them ? `Each look you win scores its weight (a ×2 look scores 2), plus 1 (the gold +1) for winning it by ${HARD_MOG.gap} or more.` : ''}${res.me === res.them ? ({ total: ' Tied on points: the higher total look score wins, and that was you.', rtotal: ' Tied on points: the higher total look score wins, and that was the rival.', halo: ' Dead even: a tie goes to the halo.', defend: ' Dead even: a tie goes to the rival, who defends the spot.' })[res.tieBreak] || '' : ''}</p>${res.farmUp ? `<p class="c gold">${res.farmUp}</p>` : ''}${res.m.wins === 1 && res.win ? `<p class="c">First win! ${res.m.name} can be renamed now (tap i).</p>` : ''}${extra}<p class="row">${res.win ? '<button class="ghost" data-act="sharefight">Share</button>' : ''}<button class="go" data-act="close">${res.champion ? 'Take the crown' : 'Back'}</button></p></div></div>`);
    res.rounds.forEach((x, i) => Sfx.hit(x.caught ? 'lose' : x.res, 0.4 + i * 0.5));
    if (res.win) Sfx.fanfare(end); else { Sfx.boom(end); Sfx.sad(end + 0.3); }
    res.rounds.forEach((x, i) => setTimeout(() => Native.impact(x.res === 'win' ? 'MEDIUM' : 'LIGHT'), (0.4 + i * 0.5) * 1000));
    setTimeout(() => Native.notify(res.win ? 'SUCCESS' : 'ERROR'), end * 1000);
    // Hold back the prize in the header until the verdict lands, so it doesn't spoil the result.
    hudHold = res.prize; tab = 'mog'; render();
    setTimeout(() => { if (hudHold) { hudHold = 0; renderHud(); } }, end * 1000);
    sheet.querySelector('.fight').addEventListener('click', (e) => { if (!e.target.closest('button')) sheet.querySelector('.fight').classList.add('skip'); });
  }

  // Share a picture of the moment. Where there's no share sheet (a desktop browser), show the picture to save instead.
  async function shareCard(btn, opts, text) {
    if (btn.disabled) return;
    btn.disabled = true;
    const image = await window.MG.Share.card(opts).catch(() => null);
    const res = await window.MG.Share.share({ title: 'Mogglets', text, image });
    btn.disabled = false;
    if (res.unavailable && image) {
      const back = sheet.innerHTML;
      sheet.innerHTML = sexify(`<div class="panel"><img class="card" src="${image}" alt="${escHtml(opts.headline)}"><p class="c sm">Long-press or right-click the picture to save it.</p><p class="row"><button class="go" data-act="cardback">Back</button></p></div>`);
      sheet.hidden = false;
      sheet.querySelector('[data-act="cardback"]').onclick = (e) => { e.stopPropagation(); if (back) { sheet.innerHTML = back; const f = sheet.querySelector('.fight'); if (f) f.classList.add('skip'); } else closeSheet(); };
    }
  }

  // Neutral age screen, asked once in the iPhone app (or with ?age in a browser). Only "under 13 or not" is kept,
  // for ads later on: no year is suggested, and nothing says what the answer changes.
  const AGE_KEY = 'mg-age';
  const ageAnswer = () => { try { return localStorage.getItem(AGE_KEY); } catch (e) { return null; } };
  window.MG.Age = { isChild: () => (ageAnswer() ? ageAnswer() === 'child' : null) };
  // First launch: what the game is and the three-step loop, in one card.
  function showWelcome() {
    needWelcome = false;
    const best = S.nest.slice().sort((a, b) => score(b) - score(a))[0], p = ph(best);
    openSheet(`<div class="welcome"><h2>Welcome to Mogglets</h2><div class="hero">${Draw.mogglet(p, { mood: 'win' })}</div>
      <p>Mogglets are made-up little people who take looksmaxxing way too seriously. You run their nest.</p>
      <ol class="loop"><li><b>Breed</b><span>Pair a ♂ and a ♀. Kids mix their parents' looks.</span></li><li><b>Mog off</b><span>Face a rival look by look. Most points wins.</span></li><li><b>Climb</b><span>Beat each league's boss, then the Gigamog.</span></li></ol>
      <p class="hint c">The number on each mogglet is its PSL, a looks score out of 10. The badge is its tier, from ${tierName(TIERS[0], p.sex)} up to ${tierName(TIERS[TIERS.length - 1], p.sex)}.</p>
      <p class="row"><button class="go" data-act="close">Show me</button></p></div>`);
  }
  function askAge() {
    const y = new Date().getFullYear();
    const years = Array.from({ length: 101 }, (_, k) => `<option value="${y - k}">${y - k}</option>`).join('');
    openSheet(`<div class="age"><h2>What year were you born?</h2><p class="c sm">We ask everyone once.</p><select id="ageYear" aria-label="Birth year"><option value="">Year</option>${years}</select><p class="row"><button class="go" data-act="agego" disabled>Continue</button></p></div>`);
    $('#ageYear').onchange = (e) => { sheet.querySelector('[data-act="agego"]').disabled = !e.target.value; };
  }

  function toast(t) {
    const el = $('#toast');
    // Above the action bar normally; at the top while a sheet covers the bottom of the screen.
    el.innerHTML = sexify(escHtml(t)); el.classList.toggle('top', !sheet.hidden); el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2600);
  }

  // ------------------------------------------------------------------ input
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act, id = +b.dataset.id;
    // A quick second tap lands on whatever button replaced the first one (End day under Lay eggs, and so on).
    // So a second tap in the same spot within 400ms is ignored.
    const now = performance.now(), near = tapLock && Math.abs(e.clientX - tapLock.x) < 40 && Math.abs(e.clientY - tapLock.y) < 40;
    if (tapLock && near && now - tapLock.t < 400 && b !== tapLock.b) return;
    tapLock = { t: now, x: e.clientX, y: e.clientY, b };
    // Buttons that can't be undone ask for a second tap.
    if (b.dataset.confirm && !b.dataset.armed) {
      b.dataset.armed = '1'; b.dataset.was = b.textContent; b.textContent = b.dataset.confirm; b.classList.add('armed');
      setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = b.dataset.was; b.classList.remove('armed'); } }, 3000);
      return;
    }
    Sfx.tap(); Native.impact('LIGHT');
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
      case 'close': rizz = null; hudHold = 0; closeSheet(); render(); if (bossNow() && S.bossSeen !== S.league) showBoss(); break;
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
      case 'upgrade': buyUpgrade(b.dataset.id); break;
      case 'hype': buyHype(); break;
      case 'swab': swab(byId(id)); break;
      case 'care': useCare(byId(id), b.dataset.care); break;
      case 'gig': doGig(byId(id), b.dataset.gig); break;
      case 'rename': rename(byId(id)); break;
      case 'tipx': tipsSeen.push(b.dataset.tip); saveJSON(TIPS, tipsSeen); render(); break;
      case 'dex': showDex(); break;
      case 'ascend': {
        const m = byId(id); if (!m) break;
        const carry = { asc: (S.asc || 0) + 1, m: JSON.parse(JSON.stringify(m, (k, v) => (k === '_base' ? undefined : v))) };
        closeSheet(); sel = []; tab = 'nest'; newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0, carry); renderHud.last = null; render(); window.scrollTo(0, 0);
        toast(`Ascension ${S.asc}: ${m.name} is back in the Basement. Everyone else got harder.`);
        break;
      }
      case 'tree': showTree(byId(id)); break;
      case 'cwing': clubWing = id; render(); break;
      case 'cpick': clubPick = b.dataset.s; render(); break;
      case 'bet': clubBet = +b.dataset.bet; render(); break;
      case 'approach': approach(); break;
      case 'release': release(byId(id)); break;
      case 'hatchnext': hatchNext(); break;
      case 'restart': closeSheet(); sel = []; tab = 'nest'; newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); renderHud.last = null; render(); window.scrollTo(0, 0); break;
      case 'share': {
        const champ = byId(S.champId) || S.nest.slice().sort((x, y) => score(y) - score(x))[0];
        const p = champ && ph(champ), s = champ ? score(champ) : 0;
        shareCard(b, {
          hero: champ ? Draw.mogglet(p, { mood: 'win' }) : '',
          kicker: S.asc ? `Ascension ${S.asc}` : 'Gigamog mogged',
          kickerColor: '#ffd04a',
          headline: `${champ ? champ.name : 'We'} mogged the Gigamog`,
          sub: `Day ${S.day} · ${S.record.w}W ${S.record.l}L${champ ? ` · ${tierName(tierOf(s), p.sex)} ${fmt(s)} PSL` : ''}`,
        }, `I mogged the Gigamog on day ${S.day} in Mogglets. ${S.record.w}W ${S.record.l}L. It's over for everyone else.`);
        break;
      }
      case 'sharefight': {
        const f = lastFight; if (!f) break;
        const t = tierOf(f.score);
        shareCard(b, {
          hero: Draw.mogglet(f.mp, { mood: 'win', crown: !!f.res.boss }), rival: Draw.mogglet(f.rp, { mood: 'mogged' }), stamp: 'MOGGED',
          kicker: `${tierName(t, f.mp.sex)} · ${fmt(f.score)} PSL`, kickerColor: t.color,
          headline: `${f.res.m.name} mogged ${f.res.rival.name} ${f.res.me}-${f.res.them}`,
          sub: f.res.champion ? 'Mogged the Gigamog. Ascended.' : f.res.boss ? `Took the crown from the ${f.league} boss` : f.league,
        }, `${f.res.m.name} mogged ${f.res.rival.name} ${f.res.me}-${f.res.them} in Mogglets. It's over for them.`);
        break;
      }
      case 'agego': {
        const y = +$('#ageYear').value; if (!y) break;
        try { localStorage.setItem(AGE_KEY, y >= new Date().getFullYear() - 13 ? 'child' : 'ok'); } catch (err) { /* private mode */ }
        Native.backup(); closeSheet(); render();
        if (needWelcome) showWelcome();
        break;
      }
      case 'tiers': toast(`Tiers by PSL, a looks score out of 10: ${tierLadder(b.dataset.sx === 'f' ? 'f' : 'm')}.`); break;
      case 'newsx': S.news = []; save(); render(); break;
      case 'howclose': $('#how').hidden = true; break;
      case 'how': { const h = $('#how'); if (!h.dataset.sx) { h.innerHTML = sexify(h.innerHTML); h.dataset.sx = 1; } h.hidden = !h.hidden; if (!h.hidden) window.scrollTo(0, 0); break; }
      case 'snd': { Sfx.setOn(!Sfx.isOn()); b.setAttribute('aria-pressed', String(Sfx.isOn())); b.classList.toggle('off', !Sfx.isOn()); break; }
      default: break;
    }
  });
  // Keyboard: Escape closes a sheet (not the age screen or a hatch), Enter in the rename box renames.
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !sheet.hidden && !sheet.querySelector('.hatch, .age') && !(rizz && !rizz.done)) { const x = sheet.querySelector('[data-act=close]'); if (x) x.click(); else { closeSheet(); render(); } }
    if (e.key === 'Enter' && e.target.id === 'rn') { const btn = sheet.querySelector('[data-act=rename]'); if (btn) btn.click(); }
  });
  sheet.addEventListener('click', (e) => { if (e.target === sheet && !sheet.querySelector('.hatch, .age') && !(rizz && !rizz.done)) { closeSheet(); render(); } });

  // ------------------------------------------------------------------ start
  const params = new URLSearchParams(location.search);
  const seedParam = params.get('seed');
  track('app_open', { firstBoot: !localStorage.getItem(SAVE) });
  const fresh = seedParam || !load();
  if (fresh) newRun(seedParam ? +seedParam >>> 0 : (Date.now() ^ (Math.random() * 1e9)) >>> 0);
  let needWelcome = fresh && !seedParam && !tipsSeen.length; // seed links are for testing
  const sb = document.querySelector('[data-act="snd"]');
  sb.setAttribute('aria-pressed', String(Sfx.isOn())); sb.classList.toggle('off', !Sfx.isOn());
  try { render(); } catch (e) {
    // A save we can't draw shouldn't brick the game: start a fresh run instead.
    newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); render();
  }
  if (!ageAnswer() && (Native.native || params.has('age'))) askAge();
  else if (needWelcome) showWelcome();
  else if (bossNow() && S.bossSeen !== S.league) showBoss(); // reloaded before the boss intro was seen
  // Hooks for tests.
  window.MG.Game = { get state() { return S; }, score, ph, doGig, related, room, eligible };
})();
