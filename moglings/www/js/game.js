// Moglings: breed big-headed moglings, hatch eggs, and mog off against league rivals.
// State lives in one object saved to localStorage (mg-run). All randomness comes from the run's seeded generator.
(function () {
  'use strict';
  const { Genes, Draw, Rng, Sfx } = window.MG;
  const { CATS, CAT, TIERS, tierOf, phen, mogScore } = Genes;
  const $ = (s) => document.querySelector(s);
  const app = $('#app'), bar = $('#bar'), sheet = $('#sheet'), hud = $('#hud');
  const SAVE = 'mg-run', BEST = 'mg-best';

  const { LEAGUES, GEAR, GEAR_BY, NEST, SWAB_COST, START_AURA, LOSS_AURA } = window.MG.Rules;
  const TIER_LINE = {
    chud: "It's over.",
    ltn: 'Low tier normie. Has potential (has none).',
    mtn: 'Mid tier normie. Extremely mid.',
    htn: 'High tier normie. Gym membership energy.',
    chadlite: 'Chadlite. The jaw is jawing.',
    chad: 'Chad. Mogs on sight.',
    gigamog: 'GIGAMOG. Ascended.',
  };
  const SYL_A = ['Chad', 'Brad', 'Jaw', 'Clav', 'Mew', 'Gorp', 'Blor', 'Zyg', 'Thad', 'Bort', 'Flob', 'Mog', 'Grim', 'Squee', 'Trev', 'Glim', 'Snorb', 'Kev', 'Drip', 'Lorp'];
  const SYL_B = ['ley', 'bo', 'ton', 'ward', 'ius', 'lyn', 'bert', 'o', 'ster', 'ix', 'worth', 'ington', 'zo', 'den', 'mus', 'ly'];
  const RIVAL_TITLES = ['the Clavicled', 'Who Mews', 'of the Basement', 'the Tall-ish', 'Hunter-Eyed', 'Jawson', 'the Frame', 'Three Swoops'];

  // ------------------------------------------------------------------ state
  let S = null, rng = null;
  let sel = [];
  let tab = 'nest';
  let pickedFighter = null;
  const equipped = new Set();

  const r = () => rng.next();
  const pick = (a) => a[Math.floor(r() * a.length)];
  const save = () => { S.rng = rng.state(); try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) { /* private mode */ } };
  const byId = (id) => S.nest.find((m) => m.id === id);
  const ph = (m) => m._ph || (m._ph = phen(m.g));
  const score = (m) => mogScore(ph(m));
  const name = () => pick(SYL_A) + pick(SYL_B);

  function newRun(seed) {
    S = { v: 1, seed, day: 1, aura: START_AURA, league: 0, wins: 0, nest: [], eggs: [], cap: NEST.start, gear: { mew: 0, pads: 0, shades: 0, lifts: 0 }, nextId: 1, focus: null, rival: null, won: false, record: { w: 0, l: 0, eggs: 0 } };
    rng = Rng.create(seed);
    Genes.setRng(r);
    // Four starters: a couple of LTNs and a couple of MTNs, never all the same.
    [[2.6, 3.6], [3.0, 4.0], [3.6, 4.6], [3.9, 4.9]].forEach(([lo, hi]) => addMog(Genes.genesInBand(lo, hi, 0), null));
    S.focus = pick(CATS).id;
    newRival();
    save();
  }
  function addMog(g, parents) {
    const m = { id: S.nextId++, name: name(), g, parents: parents || null, gen: parents ? Math.max(...parents.map((p) => (byId(p) || { gen: 0 }).gen)) + 1 : 0, laid: false, fought: false, swab: false, wins: 0 };
    S.nest.push(m);
    return m;
  }
  function newRival() {
    const L = LEAGUES[S.league];
    const g = Genes.genesInBand(L.band[0], L.band[1], L.boss ? 1 : 0.05);
    S.rival = { name: L.boss ? 'THE GIGAMOG' : `${name()} ${pick(RIVAL_TITLES)}`, g };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE));
      if (raw && raw.v === 1 && Array.isArray(raw.nest)) {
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

  // ------------------------------------------------------------------ actions
  function layEggs() {
    const [a, b] = sel.map(byId);
    if (!a || !b) return;
    if (a.laid || b.laid) return toast('One of them already laid today.');
    if (related(a, b)) return toast('Too related. Even moglings have standards.');
    const space = room();
    if (space <= 0) return toast('Nest is full. Send someone to the wild first.');
    const n = Math.min(space, 2 + (r() < 0.35 ? 1 : 0));
    for (let i = 0; i < n; i++) {
      const { g, mutation } = Genes.inherit(a.g, b.g);
      S.eggs.push({ g, parents: [a.id, b.id], colors: [ph(a).color, ph(b).color], mutation });
    }
    a.laid = b.laid = true;
    S.record.eggs += n;
    sel = [];
    Sfx.lay(n);
    toast(`${a.name} and ${b.name} laid ${n} egg${n > 1 ? 's' : ''}. They hatch tonight.`);
    save(); render();
  }

  function endDay() {
    const eggs = S.eggs;
    S.eggs = [];
    const born = eggs.map((e) => Object.assign(addMog(e.g, e.parents), { mutation: e.mutation, colors: e.colors }));
    S.nest.forEach((m) => { m.laid = false; m.fought = false; });
    S.day += 1;
    S.focus = pick(CATS).id;
    sel = []; pickedFighter = null; equipped.clear();
    save(); render();
    if (born.length) showHatch(born);
    else toast(`Day ${S.day}. The judges are into ${CAT[S.focus].name.toLowerCase()} today.`);
  }

  function release(m) {
    S.nest = S.nest.filter((x) => x.id !== m.id);
    sel = sel.filter((id) => id !== m.id);
    if (pickedFighter === m.id) pickedFighter = null;
    closeSheet();
    toast(`${m.name} wandered off into the wild. Live free, king.`);
    save(); render();
  }

  function swab(m) {
    if (S.aura < SWAB_COST) return toast(`A swab costs ${SWAB_COST} aura.`);
    S.aura -= SWAB_COST; m.swab = true;
    Sfx.scan();
    save(); render(); showMog(m);
  }

  function buy(id) {
    if (id === 'nest') {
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

  // One mog-off: five rounds, the judges' focus counts double. Gear adds a raw point; fraud zeroes that round.
  function mogOff(m) {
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
    const { rounds, me, them, win } = window.MG.Rules.judge(mine, theirs, S.focus, bonus, caught);
    m.fought = true;
    const result = { m, rival: S.rival, rounds, me, them, win, league: S.league, prize: win ? L.prize : LOSS_AURA, promoted: false, champion: false };
    S.aura += result.prize;
    if (win) {
      m.wins += 1; S.record.w += 1; S.wins += 1;
      if (S.wins >= L.need) {
        if (L.boss) { S.won = true; result.champion = true; saveBest(); }
        else { S.league += 1; S.wins = 0; result.promoted = true; }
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
  const tierBadge = (s) => { const t = tierOf(s); return `<span class="tier" style="--t:${t.color}">${t.name}</span>`; };

  function renderHud() {
    hud.innerHTML = `<span>Day <b>${S.day}</b></span><span class="au">Aura <b>${S.aura}</b></span>`;
  }
  function render() {
    renderHud();
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
    if (S.won) return renderWon();
    if (tab === 'mog') return renderMog();
    if (tab === 'nest') renderNest(); else renderShop();
    renderBar();
  }
  function leagueCard() {
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp);
    const pips = Array.from({ length: L.need }, (_, i) => `<i class="${i < S.wins ? 'on' : ''}"></i>`).join('');
    return `<button class="league" data-act="tab" data-tab="mog"><div class="rv">${Draw.mogling(rp, { mood: 'smug' })}</div><div><small>${L.name} · rival</small><h3>${S.rival.name}</h3><p>${tierBadge(rs)} <b>${fmt(rs)}</b> <span class="pips">${pips}</span></p><p class="focus">Judges' focus today: <b>${CAT[S.focus].name}</b> (counts double)</p></div></button>`;
  }
  function mogCard(m, opts) {
    const s = score(m), p = ph(m);
    const chips = [m.laid ? '<em>laid</em>' : '', m.fought ? '<em>mogged today</em>' : '', p.aura ? '<em class="gold">aura</em>' : '', m.wins ? `<em>${m.wins}W</em>` : ''].join('');
    const on = sel.includes(m.id) || (opts && opts.on);
    return `<div class="card${on ? ' on' : ''}${m.fought ? ' tired' : ''}"><button class="pick" data-act="${(opts && opts.act) || 'sel'}" data-id="${m.id}" aria-pressed="${on}">${Draw.mogling(p, { title: m.name })}<span class="nm">${m.name}</span><span class="sc">${tierBadge(s)} <b>${fmt(s)}</b></span><span class="chips">${chips}</span></button><button class="info" data-act="info" data-id="${m.id}" aria-label="About ${m.name}">i</button></div>`;
  }
  function renderNest() {
    const eggs = S.eggs.map((e) => `<div class="eggc">${Draw.egg(e.colors[0], e.colors[1], 0)}</div>`).join('');
    app.innerHTML = `${leagueCard()}
      ${S.eggs.length ? `<h2>Eggs <small>hatch when you end the day</small></h2><div class="eggs">${eggs}</div>` : ''}
      <h2>Nest <small>${S.nest.length + S.eggs.length}/${S.cap}</small></h2>
      <p class="hint">${sel.length ? (sel.length === 1 ? 'Pick one more to lay eggs, or send this one to a mog-off.' : '') : 'Tap two moglings to lay eggs.'}</p>
      <div class="grid">${S.nest.map((m) => mogCard(m)).join('')}</div>`;
  }
  function oddsLine(a, b) {
    if (!(a.swab && b.swab)) return `<span class="odds">Swab both parents to see egg odds.</span>`;
    const top = Math.max(score(a), score(b));
    const nextT = TIERS.find((t) => t.min > top) || TIERS[TIERS.length - 1];
    const pBetter = Genes.eggOdds(a.g, b.g, Math.round((top + 0.1) * 10) / 10);
    const pNext = Genes.eggOdds(a.g, b.g, nextT.min);
    return `<span class="odds">Each egg: <b>${Math.round(pBetter * 100)}%</b> beats ${fmt(top)} · <b>${Math.round(pNext * 100)}%</b> ${nextT.name}+</span>`;
  }
  function renderBar() {
    let h = '';
    if (tab === 'nest' && sel.length === 2) {
      const [a, b] = sel.map(byId);
      const why = a.laid || b.laid ? 'already laid today' : related(a, b) ? 'too related' : room() <= 0 ? 'nest is full (tap i on someone to send them to the wild)' : '';
      h = `<div class="ctx">${why ? `<span class="odds warn">Can't pair: ${why}.</span>` : oddsLine(a, b)}</div><div class="row"><button class="ghost" data-act="clear">Cancel</button><button class="go" data-act="lay"${why ? ' disabled' : ''}>Lay eggs</button></div>`;
    } else if (tab === 'nest' && sel.length === 1) {
      const m = byId(sel[0]);
      h = `<div class="row"><button class="ghost" data-act="clear">Cancel</button><button class="go" data-act="fight" data-id="${m.id}"${m.fought ? ' disabled' : ''}>${m.fought ? 'Already mogged today' : 'Send to mog-off'}</button></div>`;
    } else {
      h = `<div class="row"><button class="go end" data-act="end">End day${S.eggs.length ? ` · hatch ${S.eggs.length}` : ''}</button></div>`;
    }
    bar.innerHTML = `<div class="inner">${h}<nav class="tabs"><button data-act="tab" data-tab="nest">Nest</button><button data-act="tab" data-tab="mog">Mog-off</button><button data-act="tab" data-tab="shop">Shop</button></nav></div>`;
    document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  }

  function renderMog() {
    const L = LEAGUES[S.league], rp = phen(S.rival.g), rs = mogScore(rp);
    const ready = S.nest.filter((m) => !m.fought).sort((a, b) => score(b) - score(a));
    if (pickedFighter && !ready.some((m) => m.id === pickedFighter)) pickedFighter = null;
    if (!pickedFighter && ready.length) pickedFighter = ready[0].id;
    const f = pickedFighter && byId(pickedFighter);
    const ladder = LEAGUES.map((x, i) => `<li class="${i < S.league ? 'done' : i === S.league ? 'now' : ''}">${x.name}</li>`).join('');
    const gear = GEAR.map((g) => `<button class="gear${equipped.has(g.id) ? ' on' : ''}" data-act="equip" data-id="${g.id}"${S.gear[g.id] ? '' : ' disabled'} aria-pressed="${equipped.has(g.id)}"><b>${g.name}</b><small>+1 ${CAT[g.cat].name} · own ${S.gear[g.id]}</small></button>`).join('');
    const vs = f ? CATS.map((c) => `<tr class="${c.id === S.focus ? 'fx' : ''}"><th>${c.name}${c.id === S.focus ? ' ×2' : ''}</th><td>${fmt(Genes.catScore(ph(f), c.id))}</td><td class="vsb">vs</td><td>?</td></tr>`).join('') : '';
    app.innerHTML = `<ol class="ladder">${ladder}</ol>
      <section class="arena">
        <div class="side">${f ? Draw.mogling(ph(f), { gear: gearLook(), title: f.name }) : '<div class="empty">Everyone has mogged today. End the day to rest.</div>'}<p>${f ? `<b>${f.name}</b><br>${tierBadge(score(f))} ${fmt(score(f))}` : ''}</p></div>
        <div class="vs">VS</div>
        <div class="side">${Draw.mogling(rp, { title: S.rival.name })}<p><b>${S.rival.name}</b><br>${tierBadge(rs)} ${fmt(rs)}</p></div>
      </section>
      <p class="focus c">${L.name}: win ${L.need - S.wins} more to ${L.boss ? 'become the Gigamog' : 'move up'}. Judges' focus: <b>${CAT[S.focus].name}</b> counts double.</p>
      ${f ? `<table class="pre">${vs}</table>` : ''}
      <h2>Contestant <small>${ready.length} rested</small></h2>
      <div class="strip">${ready.map((m) => `<button class="mini${m.id === pickedFighter ? ' on' : ''}" data-act="pickf" data-id="${m.id}">${Draw.mogling(ph(m))}<span>${m.name}</span><span>${fmt(score(m))}</span></button>`).join('') || '<p class="hint">No one is rested.</p>'}</div>
      <h2>Gear <small>used up after one mog-off</small></h2>
      <div class="gears">${gear}</div>`;
    renderBarMog(f);
  }
  function gearLook() { const o = {}; for (const id of equipped) o[id] = 1; return o; }
  function renderBarMog(f) {
    bar.innerHTML = `<div class="inner"><div class="row"><button class="go big" data-act="fight" data-id="${f ? f.id : ''}"${f ? '' : ' disabled'}>MOG OFF</button></div><nav class="tabs"><button data-act="tab" data-tab="nest">Nest</button><button data-act="tab" data-tab="mog" class="on">Mog-off</button><button data-act="tab" data-tab="shop">Shop</button></nav></div>`;
  }

  function renderShop() {
    const items = GEAR.map((g) => `<div class="item"><div><h3>${g.name}</h3><p>${g.text}</p><small>You own ${S.gear[g.id]}</small></div><button class="go" data-act="buy" data-id="${g.id}"${S.aura < g.cost ? ' disabled' : ''}>${g.cost} aura</button></div>`).join('');
    const nest = S.cap < NEST.max ? `<div class="item"><div><h3>Bigger nest</h3><p>Room for ${NEST.step} more moglings or eggs (now ${S.cap}).</p></div><button class="go" data-act="buy" data-id="nest"${S.aura < NEST.cost ? ' disabled' : ''}>${NEST.cost} aura</button></div>` : '';
    app.innerHTML = `<h1>Looksmax shop</h1><p class="hint">Aura comes from mog-offs: the league prize for a win, ${LOSS_AURA} for showing up.</p><div class="shop">${items}${nest}</div>
      <p class="hint">Gene swabs (${SWAB_COST} aura) are on each mogling's info card.</p>
      <p class="fine">Record: ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs. <button class="linkish" data-act="restart">Start a new run</button></p>`;
  }

  function renderWon() {
    const champ = S.nest.slice().sort((a, b) => score(b) - score(a))[0];
    let best = 0; try { best = +localStorage.getItem(BEST) || 0; } catch (e) { /* ignore */ }
    app.innerHTML = `<section class="won"><h1>You are the Gigamog now.</h1>${champ ? Draw.mogling(ph(champ), { mood: 'win', title: champ.name }) : ''}<p>Beat the Gigamog on day <b>${S.day}</b>${best ? ` (best: day ${best})` : ''}. ${S.record.w} wins, ${S.record.l} losses, ${S.record.eggs} eggs laid.</p><p class="row"><button class="ghost" data-act="share">Copy brag</button><button class="go" data-act="restart">New run</button></p></section>`;
    bar.innerHTML = '';
  }

  // ------------------------------------------------------------------ sheets
  function openSheet(html) { sheet.innerHTML = `<div class="panel">${html}</div>`; sheet.hidden = false; }
  function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

  function showMog(m) {
    const p = ph(m), s = score(m);
    const bars = CATS.map((c) => { const v = Genes.catScore(p, c.id); return `<div class="stat"><span>${c.name}</span><div class="meter"><i style="width:${v * 10}%"></i></div><b>${p[c.id]}/${c.max}</b><small>${v >= 7.5 ? c.high : v <= 2.5 ? c.low : ''}</small></div>`; }).join('');
    const genes = m.swab ? `<div class="genes">${Genes.GENES.map((g) => `<span title="${g.domW} / ${g.recW}"><small>${g.name}</small>${m.g[g.k].join('')}</span>`).join('')}</div>` : `<p class="hint">Genes hidden. A swab shows them and unlocks egg odds.</p><button class="ghost" data-act="swab" data-id="${m.id}"${S.aura < SWAB_COST ? ' disabled' : ''}>Gene swab · ${SWAB_COST} aura</button>`;
    const parents = m.parents ? m.parents.map((id) => (byId(id) || { name: 'someone in the wild' }).name).join(' and ') : 'a founder';
    openSheet(`<button class="x" data-act="close" aria-label="Close">×</button><div class="hero">${Draw.mogling(p, { title: m.name })}</div>
      <h2 class="c">${m.name}</h2><p class="c">${tierBadge(s)} <b class="bigs">${fmt(s)}</b></p><p class="c quip">${TIER_LINE[tierOf(s).id]}</p>
      ${bars}<p class="hint">${Genes.COLORS[p.color].label} · ${p.hairName} hair${p.aura ? ' · aura' : ''} · generation ${m.gen} · from ${parents}</p>${genes}
      <p class="row"><button class="ghost danger" data-act="release" data-id="${m.id}">Send to the wild</button></p>`);
  }

  function showHatch(born) {
    let i = 0;
    const step = () => {
      const m = born[i], p = ph(m), s = score(m), t = tierOf(s);
      const pa = m.parents.map((id) => byId(id)).filter(Boolean);
      const beat = pa.length && s > Math.max(...pa.map(score));
      openSheet(`<p class="c sm">Egg ${i + 1} of ${born.length}</p><div class="hatch"><div class="shell">${Draw.egg(m.colors[0], m.colors[1], 2)}</div><div class="baby">${Draw.mogling(p, { mood: s >= 6.8 ? 'win' : 'smug', title: m.name })}</div><div class="stamp" style="--t:${t.color}">${t.name}</div></div>
        <h2 class="c">${m.name}</h2><p class="c"><b class="bigs">${fmt(s)}</b>${beat ? ' <span class="up">mogs both parents</span>' : ''}</p><p class="c quip">${TIER_LINE[t.id]}</p>${m.mutation ? `<p class="c gold">${m.mutation}!</p>` : ''}
        <p class="row"><button class="go" data-act="hatchnext">${i + 1 < born.length ? 'Next egg' : 'Nice'}</button></p>`);
      Sfx.crack(0); Sfx.crack(0.25);
      if (t.min >= 6.8 || p.aura) Sfx.sparkle(0.6); else Sfx.pick();
    };
    hatchNext = () => { i += 1; if (i < born.length) step(); else { closeSheet(); toast(`Day ${S.day}. The judges are into ${CAT[S.focus].name.toLowerCase()} today.`); } };
    step();
  }
  let hatchNext = () => {};

  function showFight(res) {
    const mp = ph(res.m), rp = phen(res.rival.g);
    const rows = res.rounds.map((x, i) => `<div class="rnd" style="--d:${0.5 + i * 0.6}s"><span class="cn">${x.cat.name}${x.w > 1 ? ' <i>×2</i>' : ''}</span><span class="a ${x.res === 'win' ? 'w' : ''}">${x.caught ? '0' : fmt(x.a)}</span><span class="vd ${x.res}">${x.caught ? `FRAUD: ${GEAR_BY[x.caught].name.toLowerCase()}` : x.res === 'win' ? 'MOGGED' : x.res === 'lose' ? 'got mogged' : 'tie'}</span><span class="b ${x.res === 'lose' ? 'w' : ''}">${fmt(x.b)}</span></div>`).join('');
    const end = 0.5 + res.rounds.length * 0.6 + 0.2;
    const verdict = res.champion ? 'YOU ARE THE GIGAMOG' : res.win ? "WE'RE SO BACK" : "IT'S OVER";
    const sub = res.win ? `Mogged ${res.rival.name} ${res.me} to ${res.them}.` : `Frame mogged by ${res.rival.name}, ${res.me} to ${res.them}.`;
    const extra = res.promoted ? `<p class="c up">Promoted to the ${LEAGUES[S.league].name}!</p>` : '';
    openSheet(`<div class="fight ${res.win ? 'won' : 'lost'}" style="--end:${end}s"><div class="duel"><div class="me">${Draw.mogling(mp, { title: res.m.name })}<div class="after">${Draw.mogling(mp, { mood: res.win ? 'win' : 'mogged' })}</div><b>${res.m.name}</b></div><div class="them">${Draw.mogling(rp, { title: res.rival.name })}<div class="after">${Draw.mogling(rp, { mood: res.win ? 'mogged' : 'win' })}</div><b>${res.rival.name}</b></div></div>
      <div class="rounds">${rows}</div><div class="verdict"><h2>${verdict}</h2><p>${sub} +${res.prize} aura.</p>${extra}<p class="row"><button class="go" data-act="close">${res.champion ? 'Take the crown' : 'Back'}</button></p></div></div>`);
    res.rounds.forEach((x, i) => Sfx.hit(x.caught ? 'lose' : x.res, 0.5 + i * 0.6));
    if (res.win) Sfx.fanfare(end); else { Sfx.boom(end); Sfx.sad(end + 0.3); }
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
      case 'sel': {
        const m = byId(id);
        if (sel.includes(id)) sel = sel.filter((x) => x !== id);
        else { sel.push(id); if (sel.length > 2) sel.shift(); }
        if (m) Sfx.pick();
        render(); break;
      }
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
      case 'release': release(byId(id)); break;
      case 'hatchnext': hatchNext(); break;
      case 'restart': closeSheet(); sel = []; tab = 'nest'; newRun((Date.now() ^ (Math.random() * 1e9)) >>> 0); render(); break;
      case 'share': {
        const text = `I bred a Gigamog in ${S.day} days in Moglings. ${S.record.w}W ${S.record.l}L. It's so over for everyone else.`;
        (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Copied.'), () => toast(text));
        break;
      }
      case 'how': { const h = $('#how'); h.hidden = !h.hidden; if (!h.hidden) window.scrollTo(0, 0); break; }
      case 'snd': { Sfx.setOn(!Sfx.isOn()); b.setAttribute('aria-pressed', String(Sfx.isOn())); b.classList.toggle('off', !Sfx.isOn()); break; }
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
  // Hooks for the balance bot and tests.
  window.MG.Game = { get state() { return S; }, LEAGUES, GEAR, score, ph, related, room };
})();
