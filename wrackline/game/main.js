/* Age of Crab screens, buttons and the game loop. */
{
const $ = id => document.getElementById(id), U = Sim.UNITS;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const TIDE_WORD = { swept: 'Swept by tide', holds: 'Holds in tide', swims: 'Swims in tide'};
/* Storage keys and the statistics id keep the game's first name, Wrackline, so nobody loses a run over the new one. */
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wrackline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wrackline.' + k, JSON.stringify(v)); } catch {} } };
let days = store.get('days', {}), beach = Sim.beachOf(store.get('beach', '')).id, captain = store.get('captain', 'pip'), power = store.get('power', 'bucket'), open = Math.min(Run.MUTATIONS.length, store.get('mutations', 0)), heat = Math.min(open, store.get('mutation', 0));
if (!Object.hasOwn(Run.CAPTAINS, captain)) captain = 'pip'; if (!Object.hasOwn(Run.POWERS, power)) power = 'bucket';
/* The Fiddler took over from the Pelican, also in runs saved before that. */
const modern = d => JSON.parse(JSON.stringify(d).replace(/"pelican"/g, '"fiddler"'));
const myRuns = () => modern(store.get('runs', []));
let nick = store.get('nick', ''), saved = store.get('run', null), dayRun = store.get('dayrun', null), keepT = 0, met = null;
if (!nick) store.set('nick', nick = Run.handle(Math.random)); if (saved && !(saved.s && saved.s.v === 2 && saved.s.run)) saved = null;
saved = modern(saved); if (dayRun && !(dayRun.s && dayRun.s.run && dayRun.s.run.daily)) dayRun = null;
if (!open && (myRuns().some(r => r.levels >= 4) || (saved && saved.s.run.level > 4))) store.set('mutations', open = 1); // Mudge was beaten before there were mutations
// Anonymous play statistics to our own analytics Worker (home-analytics.js, as2/analytics). Only an iPhone build counts as
// real data; the web prototype sends test data, which the dashboard keeps apart.
const Stats = (() => { try { const cap = window.Capacitor; return window.HomeAnalytics ? window.HomeAnalytics.create({ app: 'wrackline', version: '1.2',
  testMode: () => !(cap && cap.isNativePlatform && cap.isNativePlatform()), onResume: () => track('app_open', { resumed: true }),
  // Where someone was when they left the app (home-analytics.js sends it as app_leave).
  leave: () => ({ screen: SCREENS.find(p => !$(p).hidden) || mode, level: s && s.run ? s.run.level : null, t: s ? Math.round(s.t) : null, sent: s ? s.sides[0].stats.sent : null,
    castle: s ? Math.round(s.sides[0].hp / s.sides[0].max * 100) : null, theirs: s ? Math.round(s.sides[1].hp / s.sides[1].max * 100) : null }),
  context: () => ({ beach }) }) : null; } catch (e) { return null; } })();
function track(event, params) { try { if (Stats) Stats.track(event, params || {}); } catch (e) { /* never break the game */ } }
let s, foe, me, rival, mode = 'title', paused = false, speed = 1, acc = 0, lastT = 0, cards = [], bubbleT = 0, seen = store.get('hints', {}); if (seen.start) seen.send = seen.more = 1; // tips from before the arrow

function pic(canvas, scale) { const c = el('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); c.style.width = canvas.width * scale + 'px'; c.setAttribute('aria-hidden', 'true'); return c; }
const spritePic = (type, side) => pic(Art.sprite(type, side || 0, 0), { oldclaw: 1.34, fiddler: 1.34, turtle: 1.34, mantis: 1.34, breakwater: 0.9 }[type] || 1.67);

/* What a player has met so far. 0: nobody has fought yet, so the menu is one button and the first run is a guided one.
   1: powers and beaches. 2: captains, bottles, mutations and the lists. Anyone who played before this existed has it all. */
function stage() {
  const l = myRuns(), best = Math.max(0, ...l.map(r => r.levels), saved ? saved.s.run.level - 1 : 0), old = store.get('quick', null) || Object.keys(days).length;
  return l.length > 1 || best > 3 || (old && !l.length) ? 2 : l.length || best > 2 || old ? 1 : 0;
}

/* ---------- match flow ---------- */
const newSeed = () => (Date.now() ^ (Math.random() * 1e9)) | 0;
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => dateKey(new Date());
const daysAgo = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d; };
/* A day counts once its try is over, won or lost. Days from when the Daily Tide was one match only have m: won or not. */
const played = key => !!days[key] && (days[key].m > 0 || days[key].c !== undefined);
function streak() { let n = 0, i = played(today()) ? 0 : 1; while (played(dateKey(daysAgo(i)))) { n++; i++; } return n; }
function demo() { s = Sim.create(newSeed(), { rules: Sim.beachOf(beach).rules }); const b = { smart: 1, greed: 0.6, think: 0.6 }; me = Sim.brain(b, null); foe = Sim.brain(b, null); View.reset(); for (let i = 0; i < 900; i++) { Sim.think(s, 0, me); Sim.think(s, 1, foe); Sim.step(s); s.ev.length = 0; } }
function title() {
  settle(); mode = 'title'; View.plain = true; $('title').querySelector('.lead').hidden = !!(myRuns().length || store.get('quick', null) || saved); paused = false; demo(); show('title'); document.body.dataset.mode = 'title'; const first = !stage(); for (const id of ['beaches', 'toQuick', 'toDaily']) $(id).hidden = first; Sound.mood({ play: false, king: false, level: 1 }); drawBeaches();
  const n = streak(), top = myRuns()[0], d = days[today()]; $('dayS').textContent = dayRun && !dayRun.s.run.practice ? `Castle ${dayRun.s.run.level - Q.castles(dayRun.s)} is waiting` : d?.c !== undefined ? `${d.c} of ${Q.DAY.castles} today` : n ? `Keep ${n} in a row` : 'New today';
  $('runN').textContent = saved ? `Level ${saved.s.run.level} is waiting on ${Sim.beachOf(saved.s.run.beach).name}` : top ? `Best: ${levelsWord(top.levels)} beaten` : first ? 'Your first castle is waiting' : 'Beat a castle, get stronger, climb';
}
/* Two beaches to choose from. Tapping one changes the beach behind the menu; runs and quick matches start there. */
function drawBeaches() {
  document.body.dataset.beach = beach;
  $('beaches').replaceChildren(...Sim.BEACHES.map(b => { const on = b.id === beach, e = el('button', 'beach ' + b.id + (on ? ' on' : '')), art = el('div', 'art'); art.append(pic(Art.prop(b.id === 'pail' ? 'pail' : 'lamp'), 1.34), pic(b.id === 'pail' ? Art.sprite('nipper', 0, 0) : Art.sprite('gull', 0, 0), 1.34));
    e.append(art, el('b', '', b.name), el('span', '', b.text)); e.setAttribute('aria-pressed', on); e.onclick = () => { Sound.boot(); Sound.play('tap'); if (on) return; beach = b.id; store.set('beach', beach); demo(); drawBeaches(); $('beaches').querySelector('.on').focus({ preventScroll: true }); }; return e; }));
}
function start(r) {
  rival = r; const twist = r.twist && Sim.TWISTS.find(t => t.id === r.twist);
  s = Sim.create(newSeed(), { mult1: r.mult, rules: Object.assign({}, Sim.beachOf(beach).rules, twist && twist.rules) }); foe = Sim.brain(r, r.picks); me = null; mode = 'play'; View.plain = false; paused = false; acc = 0; View.reset();
  document.body.dataset.mode = 'play'; document.body.dataset.beach = s.rules.night ? 'gull' : 'pail'; $('foe').textContent = r.name; buildHand(); wall(); show(null);
  Sound.mood({ play: true, king: false, level: 0 });
  track('match_start', { kind: 'quick', beach, rival: r.id || 'player', twist: r.twist || null });
  if (twist) say(`${twist.name} on this beach.`, 3.5);
}
/* The Breakwater button: its price, and whether this side can build one at all. Captain Bea trades it away for a run. */
function wall() { const id = Sim.powerOf(s, 0); if ($('pailB').dataset.id !== id) { $('pailB').dataset.id = id; $('pailB').children[1].replaceChildren(pic(Art.icon(POWER_PIC[id]), 3)); $('pailB').lastChild.textContent = Run.POWERS[id].name; $('pailB').setAttribute('aria-label', `Use your power: ${Run.POWERS[id].name}`); } const no = !!s.run && Q.noWall(s, 0), w = Q.shows(s, 'wall'), c = Q.shows(s, 'chest'); $('wallB').hidden = !w; $('growB').hidden = c === false; $('goal').hidden = c; $('goal').classList.toggle('wide', !w); $('wallC').textContent = Sim.cost(s, 'breakwater', 0); $('wallB').classList.toggle('none', no); $('wallB').disabled = no; }
function finish() {
  if (s.run) { runOver(); return; }
  mode = 'over'; const won = s.over.winner === 0, st = s.sides[0].stats; let best = false;
  const tally = store.get('quick', { w: 0, l: 0, row: 0, top: 0 }); won ? tally.w++ : tally.l++; tally.row = won ? tally.row + 1 : 0; best = tally.row > tally.top && tally.row > 1; tally.top = Math.max(tally.top, tally.row); store.set('quick', tally);
  track('match_end', { kind: 'quick', beach, won, secs: Math.round(s.t), castle: Math.round(s.sides[0].hp / s.sides[0].max * 100), _value: Math.round(s.t) });
  Sound.play(won ? 'win' : 'lose'); Sound.mood({ play: false, king: false });
  setTimeout(() => { if (mode !== 'over') return;
    $('ovT').textContent = won ? 'The beach is yours' : 'Your castle washed away';
    $('ovP').textContent = won ? `${rival.name} is heading back out to sea.${best ? ` That is ${tally.row} wins in a row, your best yet.` : ''}` : `${rival.name} holds the sand this time. ${advice()}`;
    $('ovBottle').hidden = true; $('ovShare').hidden = true;
    $('ovS').replaceChildren(...[['Time', clockText(s.t)], ['Creatures sent', st.sent], ['Shells found', st.loot], ['Swept home', st.swept]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    $('ovStars').replaceChildren(); $('ovU').replaceChildren();
    $('ovNext').hidden = false; $('again').classList.remove('main'); $('again').textContent = 'Rematch'; $('home').textContent = 'Back';
    show('over'); }, 1900);
}
const clockText = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
/* ---------- the Daily Tide: four castles, the same for everyone, and one try that counts ---------- */
const castlesWord = n => `${n} of ${Q.DAY.castles} castles`, onApp = () => window.CrabApp && CrabApp.share, STORE = 'https://apps.apple.com/app/id6851340672';
/* A crab for every castle taken, a wave for every one that was not. */
function shareText(key) {
  const e = days[key], r = Q.daily(key).run, [y, mo, da] = key.split('-').map(Number), all = e.c === Q.DAY.castles;
  return `Age of Crab Daily Tide, ${new Date(y, mo - 1, da).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}\n${r.name} with ${Run.CAPTAINS[r.captain].name}\n${'🦀'.repeat(e.c)}${'🌊'.repeat(Q.DAY.castles - e.c)} ${all ? `All ${e.c}` : castlesWord(e.c)} in ${clockText(e.t)}${all ? `, ${e.hp}% castle left` : ''}\n${STORE}`;
}
/* Writes down the try that counts. Practice afterwards only adds to the number of tries. */
function dayDone(d) {
  const r = d.run, old = days[r.daily] || { n: 0 }, c = Q.beaten(d); dayRun = null; store.set('dayrun', null);
  track('daily_end', { practice: !!r.practice, castles: c, captain: r.captain, power: r.power, secs: Math.round(r.time + d.t), _value: c });
  days[r.daily] = r.practice || old.c !== undefined ? { ...old, n: old.n + 1 } : { c, m: Q.swept(d) ? 1 : 0, hp: Math.max(0, Math.round(d.sides[0].hp / d.sides[0].max * 100)), t: Math.round(r.time + d.t), n: old.n + 1 }; store.set('days', days);
}
/* A try left lying from an earlier day is over, with the castles it had. */
function settle() { if (dayRun && dayRun.s.run.daily !== today()) dayDone(dayRun.s); }
function startDay() {
  settle(); const old = dayRun; Sound.boot(); mode = 'play'; me = null; View.plain = false; acc = 0;
  if (old) { s = JSON.parse(JSON.stringify(old.s)); foe = old.foe; Q.adopt(s); if (s.over && !Q.swept(s)) { Q.advance(s); foe = null; } } else { s = Q.daily(today()); foe = null; if (played(today()) && days[today()].c !== undefined) s.run.practice = true; track('daily_start', { practice: !!s.run.practice, captain: s.run.captain, power: s.run.power, beach: s.run.beach }); }
  document.body.dataset.mode = 'play'; View.reset(); document.body.dataset.beach = s.run.beach; if (Q.swept(s)) { dayOver(); return; } runScene(); keepRun(); if (s.run.phase === 'fight') { paused = false; pause(true); }
}
function dayOver(wait) {
  mode = 'over'; paused = !wait; const here = s, r = s.run, c = Q.beaten(s), all = Q.swept(s), f = r.foe; dayDone(s); const e = days[r.daily], n = streak();
  setTimeout(() => { if (s !== here || mode !== 'over') return;
    $('ovT').textContent = all ? 'All four castles!' : `You took ${castlesWord(c)}`;
    $('ovP').textContent = (all ? `${r.name} is yours${r.practice ? '' : ' today'}.` : `${f.name} washed your castle away. ${advice()}`) + (r.practice ? ` This was practice. Your try today: ${castlesWord(e.c)}.` : n > 1 ? ` ${n} days in a row.` : '');
    $('ovStars').replaceChildren(...Array.from({ length: Q.DAY.castles }, (_, i) => pic(Art.bit(i < c ? 'star' : 'nostar'), 4))); $('ovU').replaceChildren(); $('ovBottle').hidden = true;
    $('ovS').replaceChildren(...[['Time', clockText(r.time + s.t)], ['Castle left', Math.max(0, Math.round(s.sides[0].hp / s.sides[0].max * 100)) + '%'], ['Beaten', r.kills], ['Days in a row', n]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    $('ovShare').hidden = !!r.practice; $('shareB').hidden = false; if (!r.practice) { $('shareT').textContent = shareText(r.daily); $('shareB').textContent = onApp() ? 'Share result' : 'Copy result'; }
    $('ovNext').hidden = true; $('again').classList.toggle('main', !!r.practice); $('again').textContent = 'Practice it again'; $('home').textContent = 'Back'; show('over'); }, wait || 0);
}
function openDaily() {
  settle(); const key = today(), d = Q.daily(key), r = d.run, e = days[key], done = e?.c !== undefined, old = dayRun && dayRun.s.run, at = old ? old.level - Q.castles(dayRun.s) - 1 : 0, c = Run.CAPTAINS[r.captain], was = s, t = Sim.TWISTS.find(k => k.id === r.twist);
  $('dyT').textContent = r.name; $('dyD').textContent = done ? 'Your try is in. A new one washes up at midnight.' : 'Four castles, one try. Everyone gets this deck, these opponents and the same offers.';
  s = d; const art = el('div', 'art'), box = el('div'), h = el('b', '', c.name); art.append(pic(Art.captain(r.captain), 1.67)); h.append(el('small', '', Run.POWERS[r.power].name)); box.append(h, el('span', '', c.text)); $('dyF').replaceChildren(art, box);
  $('dyK').replaceChildren(...r.hand.map(k => { const q = el('div'); q.append(facePic(k, Art.SIZE[k][0] > 38 ? 1 : 1.34, 0), pips(r.ranks[0][k])); q.title = U[k].name; return q; }));
  const pair = Q.fusions(r.mods[0]), parts = pair.flatMap(id => Run.FUSIONS[id].parts); $('dyC').replaceChildren(...pair.map(id => fuseRow(id, true)), ...charmRows(Object.fromEntries(Object.keys(r.mods[0]).filter(k => !parts.includes(k)).map(k => [k, 1])), true)); s = was;
  $('dyO').replaceChildren(...r.foes.map((f, i) => { const q = el('div', i < (old ? at : done ? e.c : 0) ? 'down' : ''); q.append(pic(Art.sprite(f.face, 1, 0, true), Art.SIZE[f.face] && Art.SIZE[f.face][0] > 38 ? 1 : 1.34), el('small', '', f.boss ? 'Boss' : f.style)); return q; }));
  $('dyW').textContent = `${Sim.beachOf(r.beach).name}. ${t.name}: ${t.text[0].toLowerCase()}${t.text.slice(1)}`;
  const n = streak(); $('dyB').textContent = done ? `${castlesWord(e.c)} in ${clockText(e.t)}${e.m ? `, ${e.hp}% castle left` : ''}.${n > 1 ? ` ${n} days in a row.` : ''}` : n ? `${n} ${n === 1 ? 'day' : 'days'} in a row. Any result keeps it going.` : ''; $('dyB').hidden = !$('dyB').textContent;
  $('week').replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map(i => { const q = daysAgo(i), w = days[dateKey(q)], x = el('div', i ? '' : 'now'); x.append(w && w.c !== undefined && !w.m ? el('b', '', `${w.c}/${Q.DAY.castles}`) : pic(Art.bit(w?.m ? 'star' : 'nostar'), 2), el('span', '', q.toLocaleDateString('en-US', { weekday: 'short' }))); return x; }));
  $('daily').classList.toggle('done', done); $('dyS').hidden = !done; $('dyS').textContent = onApp() ? 'Share result' : 'Copy result'; $('dyS').onclick = () => { Sound.play('tap'); copyText($('dyX'), $('dyS'), shareText(key)); }; $('dyX').hidden = true;
  $('dyGo').classList.toggle('main', !done); $('dyGo').textContent = old ? `Continue at castle ${at + 1}` : done ? 'Practice it' : 'Start'; $('dyGo').onclick = () => { Sound.play('tap'); startDay(); }; show('daily');
}
const SCREENS = ['runS', 'stall', 'take', 'vs', 'title', 'daily', 'quick', 'book', 'over', 'grow', 'pause'];
function creature(type) {
  const d = U[type], e = el('div', 'entry'), art = el('div', 'art'), t = el('div'); art.append(pic(Art.sprite(type, 0, 0), ['oldclaw', 'fiddler', 'turtle'].includes(type) ? 1.67 : 2));
  t.append(el('b', '', d.name), el('span', '', d.blurb), el('small', d.tide, TIDE_WORD[d.tide])); e.append(art, t, el('span', 'cost', d.cost)); return e;
}
function openBook() { $('list').replaceChildren(...[...Sim.START, ...Sim.GROW.flatMap(g => g.pick), 'breakwater'].map(creature)); show('book'); }
function show(id) {
  step = null; point(null); if (id && id !== 'pause') { bubbleT = 0; $('bubble').classList.remove('on'); } const fresh = !SCREENS.some(p => !$(p).hidden);
  if (fresh && ['take', 'stall', 'vs', 'over'].includes(id)) { const e = $(id); e.classList.add('calm'); setTimeout(() => e.classList.remove('calm'), 650); } // taps meant for the fight must not pick anything
  for (const p of SCREENS) $(p).hidden = p !== id; if (id) { $(id).tabIndex = -1; $(id).focus({ preventScroll: true }); } }
function pause(v) { if (mode !== 'play') return; if (['grow', 'take', 'vs', 'stall'].some(id => !$(id).hidden)) return; if (v) { $('pzT').classList.toggle('one', !!s.run); $('restart').hidden = !!s.run; $('quit').textContent = s.run ? 'Save and leave' : 'Leave match'; $('build').replaceChildren(...(s.run ? charmRows(s.run.mods[0], true) : [])); } paused = v; show(v ? 'pause' : null); }

/* ---------- quick match: a new made-up player every time ---------- */
const DIZZY = ['Easygoing', 'Steady', 'Sharp'], facePic = (type, scale, side = 1) => pic(Art.sprite(type, side, 0, !!side), scale || (Art.SIZE[type][0] > 45 ? 1.34 : 2));
function foeCard(box, face, name, tag, line) { const art = el('div', 'art'), t = el('div'), h = el('b', '', name); art.append(facePic(face)); h.append(el('small', '', tag)); t.append(h, el('span', '', line)); box.replaceChildren(art, t); }
function meet() { const r = Run.player(Math.random, met && met.name); const l = Sim.twistsFor(beach); r.twist = Math.random() < 0.4 ? l[Math.floor(Math.random() * l.length)].id : null; met = r; }
function openQuick(fresh) {
  if (fresh || !met || (met.twist && !Sim.twistsFor(beach).some(t => t.id === met.twist))) meet(); const here = Sim.beachOf(beach), q = store.get('quick', { w: 0, l: 0, row: 0, top: 0 }), t = Sim.TWISTS.find(k => k.id === met.twist);
  foeCard($('qFoe'), met.face, met.name, 'Bot', `${DIZZY[met.level < 0.35 ? 0 : met.level < 0.68 ? 1 : 2]} player. ${met.style}.`); $('qT').textContent = `${here.name}. ${t ? `Today: ${t.name.toLowerCase()}.` : here.text}`;
  $('qR').textContent = q.w + q.l ? `You have ${q.w} ${q.w === 1 ? 'win' : 'wins'} and ${q.l} ${q.l === 1 ? 'loss' : 'losses'}.${q.row > 1 ? ` ${q.row} in a row!` : ''}` : 'Every opponent plays a little differently.'; show('quick');
}

/* ---------- the Tide Run ---------- */
const Q = Sim.run, levelWord = n => (s.run.daily ? `Castle ${n - Q.castles(s)} of ${Q.DAY.castles}` : n > Run.CROWN ? `Level ${n}` : `Level ${n} of ${Run.CROWN}`), levelsWord = n => `${n} ${n === 1 ? 'level' : 'levels'}`;
/* One thing to try next time, taken from what went wrong in this match. */
function advice() {
  const st = s.sides[0].stats, hand = s.sides[0].hand, foes = s.units.filter(u => u.side && u.type !== 'breakwater'), small = foes.filter(u => U[u.type].cost < 60).length;
  const pow = Run.POWERS[Sim.powerOf(s, 0)]; if (!st.thrown) return `You never used your power. ${pow.tap}`;
  if (st.swept > 9 && st.swept > st.sent * 0.5) return `The tide dragged your creatures home ${st.swept} times. A Breakwater in front of a crowd stops that.`;
  if (!s.run && !s.sides[0].tier) return 'Grow your castle early: it gets tougher and brings a new creature.';
  if (small > 4 && !hand.includes('urchin')) return 'Crowds of small creatures fall fast to an Urchin.';
  if (foes.filter(u => U[u.type].shot).length > 2 && !hand.includes('sponge')) return 'A Sponge Crab soaks up shots from Squirts and Fiddlers.';
  if (foes.some(u => U[u.type].range > 20) && !hand.some(k => ['runner', 'eel'].includes(k))) return 'Shooters at the back fall to fast creatures such as the Sanderling.';
  if (st.thrown < s.t / 25) return `Your ${pow.name} was ready far more often than you used it.`;
  if (hand.every(k => U[k].cost < 60)) return 'A heavy creature in front keeps the small ones alive.';
  return s.run ? 'Raising one creature to rank 3 can beat having five weak ones.' : 'Send creatures in groups just after the tide goes out.';
}
function keepRun() { if (s && s.run && mode === 'play' && !(s.over && s.over.winner === 1)) { const k = JSON.parse(JSON.stringify({ s, foe })); k.s.ev = []; if (s.run.daily) store.set('dayrun', dayRun = k); else store.set('run', saved = k); } }
function dropRun() { saved = null; store.set('run', null); }
function startRun(old, guide) {
  me = null; mode = 'play'; View.plain = false; acc = 0; if (old) { s = JSON.parse(JSON.stringify(old.s)); foe = old.foe; Q.adopt(s); if (s.over) Q.advance(s, sea()); } else { s = guide ? Q.create(newSeed(), beach, 'pip', 0, 'bucket', true) : Q.create(newSeed(), beach, captain, heat, power); foe = null; store.set('lesson', false); }
  track('run_start', { resumed: !!old, level: s.run.level, captain: s.run.captain, beach: s.run.beach, mutation: s.run.heat || 0, power: Sim.powerOf(s, 0) });
  document.body.dataset.mode = 'play'; View.reset(); document.body.dataset.beach = s.run.beach; runScene(); keepRun(); if (s.run.phase === 'fight') { paused = false; pause(true); }
}
/* Shows whichever part of the run is next: a pick, the opponent, or the beach. */
function runScene() {
  const r = s.run; rival = { id: 'run', name: r.foe.name }; $('foe').textContent = rival.name.replace('Queen ', ''); buildHand(); wall();
  if (!foe) foe = Sim.brain(r.foe); paused = r.phase !== 'fight'; Sound.mood({ play: true, king: false, level: Math.min(3, Math.floor(r.level / 3)) });
  if (r.phase === 'pick') openTake(); else if (r.phase === 'stall') openStall(); else if (r.phase === 'vs') openVs(); else show(null);
}
const charmPic = k => { const [kind, id] = Run.CHARMS[k].pic.split(':'); return kind === 'unit' ? pic(Art.sprite(id, 0, 0), Art.SIZE[id][0] > 38 ? 1 : 1.34) : kind === 'icon' ? pic(Art.icon(id), 2) : pic(Art.bit(id), 2.67); };
/* Joined pairs come first, then the charms, wildest first. */
const fuseOf = (id, own) => { const c = Run.FUSIONS[id], w = own && s.run && Run.POWERS[Sim.powerOf(s, 0)].joined[id]; return w ? { ...c, name: w[0], text: w[1] } : c; };
const fuseRow = (id, own) => { const c = fuseOf(id, own), e = el('div', 'fuse'), t = el('div'), box = el('div', 'art'); box.append(...c.parts.map(charmPic)); t.append(el('b', '', c.name), el('span', '', own ? c.text : `${c.parts.map(k => Run.CHARMS[k].name).join(' + ')}. ${c.text}`)); e.append(box, t); return e; };
/* What taking this charm would join up with, if anything. */
const joins = k => { for (const id of Object.keys(Run.FUSIONS)) { const f = fuseOf(id, true); if (f.parts.includes(k) && !Q.has(s, 0, k)) { const o = f.parts.find(x => x !== k); if (Q.has(s, 0, o)) return `Joins ${charmName(o, true)}: ${f.name}!`; } } return ''; };
/* The bucket's charms go by other names with another power, and Old Shelly, who has no Nippers, gets a chosen Hermit. */
const renamed = (k, own) => own && s.run && Run.POWERS[Sim.powerOf(s, 0)].charms[k], charmName = (k, own) => (renamed(k, own) || [Run.CHARMS[k].name])[0], charmArt = (k, own) => (renamed(k, own) && Run.CHARMS[k].pic === 'icon:mend' ? pic(Art.icon(POWER_PIC[Sim.powerOf(s, 0)]), 2) : charmPic(k));
const charmText = (k, own) => (renamed(k, own) ? renamed(k, own)[1] : own && k === 'destiny' && s.run && s.run.captain === 'shelly' ? Run.CHARMS[k].text.replace('Nipper', 'Hermit') : Run.CHARMS[k].text);
const charmRows = (mods, own) => { const l = Object.keys(mods).sort((a, b) => Run.CHARMS[b].tier - Run.CHARMS[a].tier); return Q.fusions(mods).map(id => fuseRow(id, true)).concat(l.map(k => { const c = Run.CHARMS[k], e = el('div', 't' + c.tier), t = el('div'), box = el('div', 'art'); box.append(charmArt(k, own)); t.append(el('b', '', charmName(k, own) + (mods[k] > 1 ? ` x${mods[k]}` : '')), el('span', '', charmText(k, own))); e.append(box, t); return e; })); };
const pips = n => { const e = el('span', 'pips'); for (let i = 0; i < n; i++) e.append(el('i')); e.setAttribute('aria-label', `rank ${n}`); return e; };
function openTake() {
  const r = s.run, o = r.offer, unit = o.kind === 'unit', mid = r.chest === 'open'; $('tkT').textContent = unit ? (r.level === 1 ? 'Pick your first partner' : 'Pick a creature') : o.tier > 1 ? `Pick a ${Run.TIERS[o.tier].toLowerCase()}` : 'Pick a charm';
  $('tkP').textContent = mid ? 'The fight waits. Every charm you buy makes the next one dearer.' : unit && r.level === 1 ? `${U[r.hand[0]].name} is coming too.` : unit && r.daily && !Q.beaten(s) ? 'It joins the deck you were dealt today.' : unit && r.daily ? `${castlesWord(Q.beaten(s))} taken. Yours: ${Math.ceil(r.hp)} of ${r.max}.` : unit ? `${levelsWord(r.level - 1)} beaten. ${r.foe.boss ? `Next up: ${r.foe.name}, a boss.` : `Castle: ${Math.ceil(r.hp)} of ${r.max}.`}` : ['', 'It helps you for the whole run.', 'Stronger, and yours for the whole run.', 'The wildest kind, and yours for the whole run.'][o.tier];
  $('tkC').replaceChildren(...o.cards.map((k, i) => { const b = el('button', 'pick t' + (unit ? 0 : Run.CHARMS[k].tier)), box = el('div', 'art');
    if (unit) { const d = U[k], rank = r.hand.includes(k) ? r.ranks[0][k] : 0; box.append(pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 1.67 : 2)); b.append(box, el('b', '', d.name), el('span', '', d.blurb), rank ? el('small', 'up', `Rank ${rank} to ${rank + 1}: ${k === 'nipper' ? 'stronger, dearer' : 'stronger'}`) : el('small', d.tide, TIDE_WORD[d.tide]), el('span', 'cost', Sim.cost(s, k, 0))); }
    else { const c = Run.CHARMS[k], n = Q.has(s, 0, k), j = joins(k); box.append(charmArt(k, true)); b.append(box, el('b', '', charmName(k, true)), el('span', '', charmText(k, true)), j ? el('small', 'join', j) : el('small', 'tier', n ? `You have ${n}` : Run.TIERS[c.tier])); }
    b.onclick = () => { Sound.boot(); Sound.play('grow'); joined(() => Q.choose(s, i)); s.ev.length = 0; if (mid) View.events({ ...s, ev: [{ k: 'chosen' }] }); keepRun(); runScene(); }; return b; }));
  $('tkR').textContent = r.rerolls ? `Swap these (${r.rerolls} left)` : 'No swaps left'; $('tkR').disabled = !r.rerolls; $('tkR').onclick = () => { if (Q.reroll(s)) { Sound.play('tap'); keepRun(); openTake(); } };
  const no = Q.canSkip(s); $('tkB').classList.toggle('one', !no); $('tkS').hidden = !no; $('tkS').replaceChildren('No thanks, +' + Q.PAY.skip + ' ', dollar()); $('tkS').onclick = () => { if (!Q.skip(s)) return; Sound.play('pick'); keepRun(); runScene(); }; show('take');
}
/* Two charms that have just joined up deserve a cheer. */
function joined(f) { const old = Q.fusions(s.run.mods[0]), ok = f(), id = Q.fusions(s.run.mods[0]).find(k => !old.includes(k)); if (id) { const c = fuseOf(id, true); cheer(`${c.name}!`, `${c.parts.map(k => charmName(k, true)).join(' + ')}. ${c.text}`, 'join'); } return ok; }
const dollar = () => pic(Art.bit('dollar'), 1.67), purse = (e, n) => e.replaceChildren(dollar(), String(n));
/* The stall: buy creatures, a charm or a patch-up with sand dollars, or let a card go. */
let letGo = null;
function openStall() {
  const r = s.run, act = f => () => { if (!joined(f)) return; Sound.play('grow'); keepRun(); openStall(); };
  $('stP').replaceChildren('You have ', dollar(), el('b', '', r.cash), ' sand dollars.'); buildHand(); $('stD').classList.toggle('many', r.hand.length > 5);
  $('stC').replaceChildren(...r.stock.map((c, i) => { const unit = c.kind === 'unit', mend = c.kind === 'mend', rank = unit && r.hand.includes(c.id) ? r.ranks[0][c.id] : 0, b = el('button', 'ware' + (c.sold ? ' sold' : '')), box = el('div', 'art'), t = el('div'), d = unit ? U[c.id] : mend ? { name: 'Patch-up', text: 'Mends a third of your castle.' } : { name: charmName(c.id, true), text: charmText(c.id, true) }, join = c.kind === 'charm' && joins(c.id), tag = el('span', 'price');
    box.append(unit ? facePic(c.id, Art.SIZE[c.id][0] > 38 ? 1 : 1.34, 0) : mend ? pic(Art.icon('castle'), 2) : charmArt(c.id, true)); t.append(el('b', '', d.name), el('span', '', c.sold ? 'Sold' : rank ? `Rank ${rank} to ${rank + 1}` : join || (unit ? d.blurb : d.text))); purse(tag, c.price); b.append(box, t, tag); b.disabled = !Q.canBuy(s, i); b.onclick = act(() => Q.buy(s, i)); return b; }));
  if (!r.hand.includes(letGo)) letGo = null;
  $('stH').textContent = r.hand.length < 3 ? 'Your deck. Two cards is the least you can have.' : letGo ? `${U[letGo].name} would leave for good${r.ranks[0][letGo] > 1 ? ', and its ranks too' : ''}.` : r.hand.length > 5 ? `Your deck: ${r.hand.length} cards, 5 showing at a time. Tap one to let it go.` : 'Your deck. Tap a card to let it go.';
  $('stD').replaceChildren(...r.hand.map(k => { const e = el('button', k === letGo ? 'on' : ''); e.append(facePic(k, Art.SIZE[k][0] > 38 ? 1 : 1.34, 0), pips(r.ranks[0][k])); e.setAttribute('aria-label', U[k].name); e.disabled = r.hand.length < 3; e.onclick = () => { Sound.play('tap'); letGo = k === letGo ? null : k; openStall(); }; return e; }));
  $('stCut').replaceChildren('Pay ', dollar(), `${Q.cutCost(s)} to let go`); $('stCut').disabled = !letGo || !Q.canCut(s); $('stCut').onclick = act(() => Q.cut(s, letGo));
  $('stGo').onclick = () => { Sound.play('tap'); letGo = null; Q.leave(s); keepRun(); runScene(); }; show('stall');
}
/* A long list shows only names. Tapping one opens it; the wildest starts open. */
function readable(box) { [...box.children].forEach((e, i) => { e.classList.toggle('open', !i); e.setAttribute('role', 'button'); e.onclick = () => { const on = e.classList.contains('open'); for (const o of box.children) o.classList.remove('open'); e.classList.toggle('open', !on); }; }); }
function openVs() {
  const f = s.run.foe, t = Sim.TWISTS.find(k => k.id === f.twist), p = s.sides[0], n = Object.keys(f.mods).length; $('vsT').textContent = levelWord(s.run.level);
  $('vsP').hidden = s.run.rivals.length < 2; $('vsP').replaceChildren(...(s.run.rivals.length < 2 ? [] : s.run.rivals.map((r, i) => { const on = i === s.run.path, b = el('button', 'btn path' + (on ? ' on' : '')); b.append(el('b', '', r.bottle ? 'In a bottle' : i ? 'Tougher' : 'Ordinary'), el('span', '', i ? `Win ${Q.PRIZES[r.prize]}` : 'No prize')); b.setAttribute('aria-pressed', on); b.onclick = () => { if (on) return; Sound.play('tap'); Q.path(s, i); foe = null; runScene(); keepRun(); }; return b; })));
  foeCard($('vsF'), f.face, f.name, f.boss ? 'Boss' : 'Bot', f.boss ? `Watch for the ${Sim.BOSS[f.boss].name}. ${Q.tipOf(f)}` : f.bottle ? `${f.bottle.own ? 'Your own castle from an earlier run' : f.bottle.friend ? 'Your friend\'s castle' : 'A castle in a bottle'}. It beat ${levelsWord(f.bottle.levels)}. A bot plays it.` : `${f.style}. ${Q.tipOf(f)}`);
  if (f.bottle) $('vsF').firstChild.append(pic(Art.prop('bottle'), 1.67));
  $('vsH').replaceChildren(...f.hand.map(k => { const e = el('div'); e.append(pic(Art.sprite(k, 1, 0, true), Art.SIZE[k][0] > 38 ? 1 : 1.34), pips(f.ranks[k])); e.title = U[k].name; return e; }));
  $('vsC').replaceChildren(...charmRows(f.mods)); readable($('vsC')); $('vsC').classList.toggle('short', n > (s.run.rivals.length > 1 ? 1 : 3)); $('vsC').hidden = !n; $('vsW').textContent = [s.run.guide && s.run.level === 1 ? 'Knock their castle down to win.' : '', t ? `${t.name}: ${t.text[0].toLowerCase()}${t.text.slice(1)}` : '', s.run.heat ? `Mutation ${s.run.heat}.` : ''].filter(Boolean).join(' '); $('vsW').hidden = !$('vsW').textContent; $('vsB').hidden = f.grit < 1.03; $('vsB').textContent = `Their creatures: +${Math.round(f.grit * 100 - 100)}% health and damage.`;
  $('vsY').querySelector('i').style.width = p.hp / p.max * 100 + '%'; $('vsY').querySelector('b').textContent = `${Math.ceil(p.hp)}/${p.max}`; show('vs');
}
function chest() { if (mode !== 'play' || paused) return; if (!Q.canChest(s)) { nope($('growB')); return; } Sound.play('tap'); done('chest'); Q.chest(s); runScene(); keepRun(); }
/* Castles that may wash up: friends' bottles first, then other people's best runs, then your own earlier ones. */
let mail = store.get('mail', []);
function sea() { const own = myRuns().filter(r => r.ranks && r.levels > 2).map(r => ({ ...Run.bottle(r), own: true })), far = (Board.rows || []).filter(r => !r.me && r.bottle).map(r => r.bottle).concat(Board.drift); return [...mail.map(b => ({ ...b, friend: true })), ...far, ...(far.length > 3 ? [] : own)].filter(b => b.hand); }
/* A friend's bottle is used up once it has washed ashore. */
function posted() { const b = s.run.rivals[1] && s.run.rivals[1].bottle; if (!b || !b.friend) return; mail = mail.filter(m => !s.run.met.includes(Run.pack(m))); store.set('mail', mail); }
const bottleText = r => `My castle beat ${levelsWord(r.levels)} in Age of Crab. Open it under Tide Run, Castles in bottles:\n${Run.pack(r)}`;
function drawBottles(note) {
  const best = myRuns().find(r => r.ranks && r.levels); $('botSend').disabled = !best; $('botT').hidden = true; $('botF').hidden = true;
  $('botP').textContent = note || (mail.length ? `${mail.length === 1 ? `${mail[0].name}'s castle is` : `${mail.length} castles are`} drifting your way. Look for the bottle from level 3.` : 'Castles from finished runs wash up as tougher opponents from level 3. Send yours to a friend, or open one of theirs.');
}
function copyText(box, button, text) { if (window.CrabApp && CrabApp.share) { CrabApp.share(text); return; } box.textContent = text; box.hidden = false; const done = t => { button.textContent = t; }; try { navigator.clipboard.writeText(text).then(() => done('Copied'), () => done('Hold the text to copy')); } catch { done('Hold the text to copy'); } }
const runCard = () => ({ beach: s.run.beach, name: nick, levels: Q.beaten(s), secs: Math.round(s.run.time + s.t), score: Q.score(s), captain: s.run.captain, heat: s.run.heat || 0, ranks: { ...s.run.ranks[0] }, mods: { ...s.run.mods[0] }, hand: s.run.hand.slice().sort((a, b) => s.run.ranks[0][b] - s.run.ranks[0][a]) });
function record(run) { const l = myRuns(); l.push(run); l.sort((a, b) => b.score - a.score); store.set('runs', l.slice(0, 10)); return l.indexOf(run); }
/* A crown for every captain that has beaten the queen, with the highest mutation it was done at. Runs from before crowns count too. */
const crowns = store.get('crowns', {}); for (const r of myRuns()) if (r.levels >= Run.CROWN) crownFor(r.captain, r.heat || 0);
function crownFor(id, n) { if (!id || crowns[id] >= n) return false; crowns[id] = n; store.set('crowns', crowns); return true; }
const crownsWord = () => { const n = Object.keys(crowns).length, all = Object.keys(Run.CAPTAINS).length; return n < all ? `${n} of ${all} captains have a crown.` : 'Every captain has a crown!'; };
/* The result screen in the middle of a run: the queen's crown, or another try in a first run. `mid` holds what its buttons do. */
let mid = null;
function halfway(o) {
  mid = o; mode = 'over'; paused = true; $('over').dataset.mid = 1; $('ovT').textContent = o.title; $('ovP').textContent = o.text; $('ovStars').replaceChildren(...(o.pics || [])); $('ovU').replaceChildren(); $('ovShare').hidden = $('ovBottle').hidden = $('again').hidden = true;
  $('ovS').replaceChildren(...(o.facts || []).map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; })); $('ovNext').hidden = false; $('ovNext').textContent = o.go; $('home').textContent = o.stop; show('over');
}
const endHalf = () => { const m = mid; mid = null; delete $('over').dataset.mid; $('again').hidden = false; $('ovNext').textContent = 'Next player'; return m; };
function crown() {
  const r = s.run, c = Run.CAPTAINS[r.captain], first = crownFor(r.captain, r.heat || 0); keepRun(); Sound.play('win'); track('run_crown', { captain: r.captain, mutation: r.heat || 0, _value: Math.round(r.time) });
  halfway({ title: 'You rule the beach!', text: `Queen Octavia is beaten${r.heat ? ` at mutation ${r.heat}` : ''}. ${c ? (first ? `${c.name} wears her crown now. ` : `${c.name} defends the crown. `) : ''}${crownsWord()} How far can this castle go?`, pics: [pic(Art.icon('crown'), 4), ...(c ? [pic(Art.captain(r.captain), 2)] : [])],
    facts: [['Time', clockText(Math.round(r.time))], ['Creatures beaten', r.kills], ['Charms', Object.values(r.mods[0]).reduce((a, b) => a + b, 0)], ['Your best', Math.max(Run.CROWN, myRuns()[0] ? myRuns()[0].levels : 0)]],
    go: 'Keep going', next: () => { mode = 'play'; runScene(); keepRun(); }, stop: 'Finish here', end: () => { const run = runCard(); dropRun(); record(run); Board.post(run); title(); openRun(); } });
}
const NEWS = ['', 'New: pick a power and a beach before your next run.', 'New: captains! Pick one before your next run. Each bends a rule.'];
/* Beating the right boss at the highest mutation opens the next one. */
function unlock() { const r = s.run; if (!r.foe.boss || (r.heat || 0) !== open || !Run.opens(open, r.level)) return ''; open++; store.set('mutations', open); return `Mutation ${open} is open: ${Run.MUTATIONS[open - 1].name}!`; }
function runOver() {
  const won = s.over.winner === 0, here = s, d = s.run.daily; mode = 'over'; Sound.play(won ? 'win' : 'lose'); Sound.mood({ play: false, king: false });
  if (d && (!won || Q.swept(s))) { if (won) cheer(`${s.run.foe.name} is beaten!`, 'That was the last castle.', 'won'); dayOver(1900); return; }
  if (!d) track(won ? 'run_level_won' : 'run_over', { mutation: s.run.heat || 0, level: s.run.level, captain: s.run.captain, cards: s.run.hand.length, _value: s.run.level });
  if (won) { mode = 'play'; keepRun(); mode = 'over'; cheer(s.run.foe.boss ? `${s.run.foe.name} is beaten!` : `${d ? 'Castle' : 'Level'} ${s.run.level - Q.castles(s)} is yours!`, (!d && unlock()) || (Q.saved(s) ? `No charm bought: ${Q.saved(s)} extra sand dollars` : ''), 'won'); setTimeout(() => { if (s !== here || mode !== 'over') return; mode = 'play'; const queen = Q.crowned(s); Q.advance(s, sea()); posted(); foe = null; View.reset(); if (queen) crown(); else runScene(); keepRun(); }, 1900); return; }
  if (Q.canRetry(s)) { setTimeout(() => { if (s === here && mode === 'over') halfway({ title: 'One more try!', text: `${s.run.foe.name} washed your castle away. ${advice()}`, go: 'Fight again', next: () => { mode = 'play'; track('run_retry', { level: s.run.level }); Q.retry(s); foe = null; View.reset(); runScene(); keepRun(); }, stop: 'End the run', end: () => lost(here) }); }, 1900); return; }
  lost(here, 1900);
}
function lost(here, wait) {
  mode = 'over'; const had = stage(); dropRun(); const run = runCard(), place = record(run), news = NEWS[stage() > had ? stage() : 0], f = s.run.foe, sent = run.levels ? Board.post(run) : Promise.resolve('no');
  setTimeout(() => { if (s !== here || mode !== 'over') return;
    $('ovT').textContent = `You beat ${levelsWord(run.levels)}`; $('ovP').textContent = `${f.name} washed your castle away on level ${s.run.level}${s.run.heat ? `, mutation ${s.run.heat}` : ''}. ${advice()}${place === 0 && run.levels ? ' That is your best run yet.' : ''}`;
    $('ovShare').hidden = true; $('ovBottle').hidden = !run.levels || stage() < 2; $('again').classList.add('main'); $('ovBottle').textContent = 'Send it in a bottle'; $('ovBottle').onclick = () => { $('shareB').hidden = true; $('ovShare').hidden = !!(window.CrabApp && CrabApp.share); copyText($('shareT'), $('ovBottle'), bottleText(run)); }; $('ovStars').replaceChildren(); $('ovS').replaceChildren(...[['Time', clockText(run.secs)], ['Creatures beaten', s.run.kills], ['Charms', Object.values(s.run.mods[0]).reduce((a, b) => a + b, 0)], ['Your best', myRuns()[0].levels]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    const deck = el('div', 'deck'); deck.append(...s.run.hand.map(k => { const e = el('div'); e.append(pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 1 : 1.34), pips(s.run.ranks[0][k])); return e; })); $('ovU').replaceChildren(...(news ? [el('p', 'news', news)] : []), deck);
    $('ovNext').hidden = true; $('again').textContent = 'Run again'; $('home').textContent = Board.state === 'on' ? 'Leaderboard' : 'Your best runs'; show('over');
    sent.then(r => { if (r === 'posted' && s === here) $('ovP').textContent += ' It is on the leaderboard.'; }); }, wait || 0);
}
/* With a run waiting, this shows that run. Setting up a new one opens every choice again, and the old run stays until the new one starts. */
let anew = false;
const waiting = () => (anew ? null : saved);
function openRun(setup) {
  anew = setup === true && !!saved; const l = myRuns(), old = waiting(); $('runGo').textContent = old ? `Continue level ${old.s.run.level} on ${Sim.beachOf(old.s.run.beach).name}` : 'Start the run'; $('runNew').hidden = !saved; $('runNew').textContent = anew ? `Keep my run on level ${saved.s.run.level}` : 'Set up a new run'; $('nickN').textContent = nick; drawCaps(); drawPows(); drawMuts(); drawCoast(); const all = stage() > 1; $('runP').hidden = !!(l.length || saved) && !anew; $('runP').textContent = anew ? `Starting a new run ends the one waiting on level ${saved.s.run.level}. Its score is kept.` : `Beat ${Run.CROWN} castles to win the crown. Pick an upgrade after each one. Damage to your castle carries over.`; $('capT').hidden = !all && !old; $('caps').hidden = $('capT').hidden; if (!all) $('muts').hidden = $('mutT').hidden = true; for (const e of document.querySelectorAll('#botH,#bot,.lists')) e.hidden = !all; drawBottles(); $('botSend').textContent = 'Send my best'; $('runB').textContent = l[0] ? `Best ${l[0].levels}` : ''; drawBoard(); show('runS');
}
/* A run keeps the captain it left with, so the choice only shows between runs. */
function drawCaps() {
  const old = waiting(), now = old ? old.s.run.captain : captain, c = now && Run.CAPTAINS[now]; $('caps').replaceChildren(...Object.entries(Run.CAPTAINS).map(([id, q]) => { const b = el('button', 'cap' + (id === now ? ' on' : '')), box = el('div', 'art'); box.append(pic(Art.captain(id), Art.SIZE[q.face][0] > 38 ? 1 : 1.67)); if (id in crowns) { const w = el('span', 'worn'); w.append(pic(Art.icon('crown'), 1), crowns[id] ? String(crowns[id]) : ''); b.append(w); } b.append(box, el('b', '', q.name.replace('Old ', ''))); b.disabled = !!old; b.setAttribute('aria-pressed', id === now);
    b.onclick = () => { Sound.boot(); Sound.play('tap'); captain = id; store.set('captain', id); drawCaps(); }; return b; }));
  $('capT').textContent = c ? `${old ? 'Captain ' : ''}${c.name}${old ? ':' : '.'} ${c.text}${old ? '' : now in crowns ? (crowns[now] ? ` Crowned at mutation ${crowns[now]}.` : ' Crowned.') : ` Beat level ${Run.CROWN} to win this captain a crown.`}` : 'This run set out before captains came along.';
}
const POWER_PIC = { bucket: 'mend', ball: 'ball', whistle: 'whistle', snack: 'snack', moon: 'moon' };
function drawPows() {
  const old = waiting(), now = old ? Sim.powerOf(old.s, 0) : power; $('pows').replaceChildren(...Object.entries(Run.POWERS).map(([id, q]) => { const b = el('button', id === now ? 'on' : ''); b.append(pic(Art.icon(POWER_PIC[id]), 2.67)); b.disabled = !!old; b.setAttribute('aria-pressed', id === now); b.setAttribute('aria-label', q.name);
    b.onclick = () => { Sound.boot(); Sound.play('tap'); power = id; store.set('power', id); drawPows(); }; return b; }));
  $('powT').replaceChildren(el('b', '', Run.POWERS[now].name + '. '), Run.POWERS[now].text);
}
/* How hard the next run is. Each mutation keeps the rules of the ones before it. */
function drawMuts() {
  const old = waiting(), now = old ? old.s.run.heat || 0 : heat, M = Run.MUTATIONS, on = M.slice(0, now); $('muts').hidden = !open;
  $('muts').replaceChildren(...[0, ...M.map((m, i) => i + 1)].map(n => { const b = el('button', n === now ? 'on' : '', n || 'None'); b.disabled = !!old || n > open; b.setAttribute('aria-pressed', n === now); b.setAttribute('aria-label', n ? `Mutation ${n}: ${M[n - 1].name}${n > open ? ', not open yet' : ''}` : 'No mutations'); b.onclick = () => { Sound.boot(); Sound.play('tap'); heat = n; store.set('mutation', n); drawMuts(); }; return b; }));
  const next = open < M.length ? (open ? `Beat the boss on level 8 at mutation ${open} to open mutation ${open + 1}.` : 'Beat Mudge on level 4 to open the first mutation, a harder kind of run.') : '';
  $('mutT').replaceChildren(...on.map(m => { const e = el('span'); e.append(el('b', '', m.name + '. '), m.text); return e; }), ...(!now && open ? [el('span', '', 'Each mutation adds a rule, makes opponents a little stronger and is worth 15% more score.')] : []), ...(next && (!open || now === open) && !old ? [el('span', 'next', next)] : [])); $('mutT').hidden = !$('mutT').firstChild;
}
function drawCoast() {
  $('coast').hidden = !!waiting(); $('coast').replaceChildren(...Sim.BEACHES.map(q => { const b = el('button', 'btn' + (q.id === beach ? ' on' : ''), q.name); b.setAttribute('aria-pressed', q.id === beach);
    b.onclick = () => { Sound.boot(); Sound.play('tap'); if (q.id === beach) return; beach = q.id; store.set('beach', beach); demo(); drawBeaches(); drawCoast(); }; return b; }));
}
function drawBoard() {
  const on = Board.state === 'on', mine = myRuns().map(r => ({ ...r, me: false })), list = on ? Board.rows : mine; $('brdT').textContent = on ? 'Leaderboard' : 'Your best runs';
  $('brdP').textContent = Board.state === 'loading' ? 'Looking for other players...' : list.length ? (on ? '' : 'Kept on this device.') : on ? 'Nobody is on the board yet. Beat a level to be first.' : 'Beat a level and your run shows up here.'; $('brdP').hidden = !$('brdP').textContent;
  if (!$('chs').firstChild) $('fus').replaceChildren(...Object.keys(Run.FUSIONS).map(id => fuseRow(id)));
  if (!$('chs').firstChild) $('chs').replaceChildren(...charmRows(Object.fromEntries(Object.keys(Run.CHARMS).map(k => [k, 1]))).filter(e => !e.classList.contains('fuse')));
  $('brd').replaceChildren(...list.filter(r => r.levels).map((r, i) => { const e = el('li', r.me ? 'me' : ''), h = el('span', 'team'); h.append(...(r.hand || []).slice(0, 5).map(k => pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 0.67 : 0.84))); e.append(el('b', '', i + 1), el('span', 'nm', r.name + (r.heat ? ` M${r.heat}` : '')), h, el('b', '', levelsWord(r.levels)), el('small', '', clockText(r.secs))); return e; }));
}
Board.onchange(() => { if (!$('runS').hidden) drawBoard(); }); Board.open();

/* ---------- hand ---------- */
const SHORT = { runner: 'Runner', turtle: 'Turtle', sponge: 'Sponge', boxer: 'Boxer', mantis: 'Mantis', decor: 'Decor' };
function buildHand() {
  const p = s.sides[0]; cards = []; step = null; point(null);
  const line = p.line || []; $('next').hidden = !line.length; if (line.length) $('next').replaceChildren('Next ', pic(Art.sprite(line[0], 0, 0), Art.SIZE[line[0]][0] > 38 ? 0.67 : 1));
  $('hand').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    const type = p.hand[i];
    if (!type) { const b = el('button', 'card empty'); b.append(el('small', '', s.run ? 'Empty' : Sim.GROW[i - 2].name)); b.disabled = true; return b; }
    const b = el('button', 'card'), d = U[type]; b.append(el('em'), spritePic(type), el('b', '', SHORT[type] || d.name), el('span', 'cost', Sim.cost(s, type, 0))); if (s.run && s.run.ranks[0][type] > 1) b.append(pips(s.run.ranks[0][type]));
    b.setAttribute('aria-label', `Send ${d.name}, ${Sim.cost(s, type)} shells. ${d.blurb} ${TIDE_WORD[d.tide]}.`); b.onclick = () => { if (b.held) { b.held = false; return; } order(type, b); }; hold(b, type); cards.push([type, b]); return b;
  }));
}
/* Holding a card tells what the creature does, without sending it. */
function hold(b, type) {
  let t = 0; const d = U[type], stop = () => clearTimeout(t);
  b.onpointerdown = () => { b.held = false; stop(); t = setTimeout(() => { b.held = true; done('hold'); say(`${d.name}: ${d.blurb} ${TIDE_WORD[d.tide]}.`, 4.5); }, 380); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = e => e.preventDefault();
}
function nope(b) { Sound.play('no'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
function order(type, b) {
  if (mode !== 'play' || paused) return; if (type === 'breakwater' && !Q.shows(s, 'wall')) return; const why = Sim.whyNot(s, 0, type);
  if (why) { nope(b); if (why === 'full') say(`The beach is full. ${Sim.CAP} creatures at most.`); if (why === 'empty') say('Send a creature first. The wall goes up in front of it.'); return; }
  Sim.send(s, 0, type); done(type === 'breakwater' ? 'wall' : type === (cards[0] && cards[0][0]) ? 'send' : 'more'); if (s.sides[0].line && s.sides[0].line.length) buildHand(); if (navigator.vibrate) navigator.vibrate(8);
}
/* Tapping the beach uses the power there, if it is one to aim. The button picks the best spot by itself. */
const NOT_NOW = { empty: 'Send some creatures first. The whistle makes them charge.', tide: 'The tide is already in.' };
function toss(x, y) {
  if (mode !== 'play' || paused) return; const why = Sim.noPower(s, 0, y); if (why) { if (why === 'wait') nope($('pailB')); return; }
  Sim.power(s, 0, x, y); done('use ' + Sim.powerOf(s, 0)); if (navigator.vibrate) navigator.vibrate(8);
}
function autoToss() {
  const p = Sim.aim(s, 0), why = Sim.noPower(s, 0, p ? p.y : Sim.MID); if (p && !why) { toss(p.x, p.y); return; } nope($('pailB'));
  if (why !== 'wait' && why !== 'over') say(NOT_NOW[why] || (s.units.some(u => u.side && u.type !== 'breakwater' && !Sim.hidden(u)) ? 'They are too close to their castle. Wait until they come out.' : 'No enemies on the beach yet.'), 2.5);
}
function openGrow() {
  if (s.run) { chest(); return; }
  if (mode !== 'play' || paused) return; if (!Sim.canGrow(s, 0)) { nope($('growB')); return; }
  const g = Sim.GROW[s.sides[0].tier]; paused = true; $('grT').textContent = 'Raise your ' + g.name;
  const opts = Sim.options(s, s.sides[0].tier); $('grC').className = opts.length > 2 ? 'three' : '';
  $('grC').replaceChildren(...opts.map((type, i) => { const d = U[type], b = el('button', 'pick'); const box = el('div', 'art'); box.append(pic(Art.sprite(type, 0, 0), ['oldclaw', 'fiddler', 'turtle'].includes(type) ? (opts.length > 2 ? 1.67 : 2) : 2.34));
    b.append(box, el('b', '', d.name), el('span', '', d.blurb), el('small', d.tide, TIDE_WORD[d.tide]), el('span', 'cost', d.cost));
    b.onclick = () => { done('grow'); Sim.grow(s, 0, i); paused = false; show(null); buildHand(); }; return b; }));
  Sound.play('tap'); show('grow');
}

/* ---------- words on the beach ---------- */
/* Big moments get a ribbon across the beach: a level begins or is won, a boss, two charms joining. */
let cheerT = 0;
function cheer(title, sub, kind) { const b = $('banner'); clearTimeout(cheerT); b.replaceChildren(el('b', '', title), ...(sub ? [el('span', '', sub)] : [])); b.className = kind || ''; b.hidden = true; void b.offsetWidth; b.hidden = false; cheerT = setTimeout(() => { b.hidden = true; }, sub && sub.length > 40 ? 3000 : 1600); }
/* Plays a one-off CSS animation again. */
function bump(e, cls) { e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
function say(text, secs) { const b = $('bubble'); b.textContent = text; b.classList.add('on'); bubbleT = secs || 3.2; }
function hint(id, text) { if (seen[id] || mode !== 'play') return; seen[id] = 1; store.set('hints', seen); say(text, 6); }
/* Things to do, taught where they are: the arrow points at the button until it is used, or the step has shown three times. */
let step = null, shownAt = {};
function done(id) { if (!seen[id]) { seen[id] = 1; store.set('hints', seen); } if (step && step.id === id) { step = null; point(null); bubbleT = Math.min(bubbleT, 0.3); } }
function point(e) {
  const a = $('arrow'); a.hidden = !e; for (const q of document.querySelectorAll('.aimed')) if (q !== e) q.classList.remove('aimed'); if (!e) return; e.classList.add('aimed'); const r = e.getBoundingClientRect(), box = $('app').getBoundingClientRect();
  a.style.left = r.left - box.left + r.width / 2 + 'px'; a.style.top = r.top - box.top + 'px'; a.classList.toggle('small', e.classList.contains('card'));
}
function coach(id, target, text) {
  if (seen[id] || step || !target || (shownAt[id] && clock - shownAt[id].t < 9)) return false; const n = shownAt[id] ? shownAt[id].n + 1 : 1; shownAt[id] = { t: clock, n };
  step = { id, target }; say(text, 6); if (n > 2) { seen[id] = 1; store.set('hints', seen); } return true;
}
let clock = 0;
const card = i => cards[i] && cards[i][1], can = type => !Sim.whyNot(s, 0, type), nameOf = i => U[cards[i][0]].name;
function hints() {
  const p = s.sides[0], t = s.tide; if (step && bubbleT <= 0) step = null; point(step && step.target); if (step || bubbleT > 0) return;
  if (!p.stats.sent) { if (s.t > 0.8) coach('send', card(0), `Tap ${nameOf(0)} to send ${s.run ? 'it' : 'a crab'} out. Knock down the far castle!`) || (s.t > 14 && say(`Tap ${nameOf(0)} to send it up the beach.`, 4)); return; }
  if (p.line && p.line.length) hint('line', 'You have more than five cards now. The one coming up next shows on the left.'); if (bubbleT > 0) return;
  if (cards[1] && s.t > 4 && can(cards[1][0]) && coach('more', card(1), `Now try ${nameOf(1)}. New shells keep coming in, so keep sending.`)) return;
  const id = Sim.powerOf(s, 0), pow = Run.POWERS[id], spot = s.t > 9 && !Sim.noPower(s, 0, Sim.MID) && Sim.aim(s, 0), crowd = s.run && s.run.guide && s.run.level === 1 ? 0 : 1; if (spot && spot.n > crowd && coach('use ' + id, $('pailB'), pow.tap)) return;
  if (t.phase === 'low' && t.left < 5 && t.n > 0 && Q.shows(s, 'wall') && !(s.run && Q.noWall(s, 0)) && Sim.whyNot(s, 0, 'breakwater') === null && coach('wall', $('wallB'), 'The tide is coming. A Breakwater shelters the creatures behind it.')) return;
  if (s.run && Q.canChest(s) && s.t > 12 && coach('chest', $('growB'), 'You can spend shells on one charm in every fight.')) return;
  if (Sim.canGrow(s, 0) && coach('grow', $('growB'), 'Grow your castle to pick a new creature.')) return;
  if (t.phase === 'low' && t.left < 9) hint('tide', s.rules.rip ? 'The arrows show which way the current will drag small creatures.' : 'High tide soon! Small creatures between the dashed lines get dragged home.');
  else if (seen['use ' + id] && pow.hint && !seen['aim ' + id] && s.t > 18) hint('aim ' + id, pow.hint);
  else if (t.phase === 'low' && t.n > 0 && s.loot.length > 5) hint('loot', 'The tide left shells. Your creatures pick them up as they walk.');
  else if (Sim.isKing(s) && t.left < 14) hint('king', 'King tide! It batters both castles.');
  else if (s.t > 40 && s.run && s.run.level > 1) hint('hold', 'Hold a card to see what that creature does.');
}
function react() {
  for (const e of s.ev) {
    if (mode === 'title') continue;
    if (e.k === 'send') Sound.play(e.type === 'breakwater' ? 'wood' : e.side ? 'drop' : 'send');
    else if (e.k === 'throw' || e.k === 'soak') { Sound.play(e.k); if (e.k === 'soak' && !e.side && e.n > 2) say(`${e.n} soaked!`, 1.4); }
    else if (e.k === 'power') { Sound.play({ ball: 'roll', whistle: 'whistle', snack: 'treat', moon: 'gust' }[e.id]); say({ ball: 'Look out below!', whistle: 'Everybody charge!', snack: 'Ice cream! They stop fighting.', moon: 'You called the tide in!' }[e.id], 1.6); }
    else if (e.k === 'grow') { Sound.play('grow'); if (e.side) say(`${rival.name} grew a ${Sim.GROW[s.sides[1].tier - 1].name}. ${U[e.type].name} joins their side.`, 3.5); Sound.mood({ level: Math.max(s.sides[0].tier, s.sides[1].tier) }); }
    else if (e.k === 'rise') { Sound.play(e.king ? 'king' : 'rise'); if (e.king) Sound.mood({ king: true }); }
    else if (e.k === 'hit') Sound.play(e.type === 'squirt' || e.type === 'jet' ? 'drop' : 'hit');
    else if (e.k === 'pick') { if (!e.side) { Sound.play('pick'); bump($('purse'), 'bump'); } }
    else if (['boom', 'wall', 'die', 'swept', 'gull', 'heal', 'crack', 'snatch', 'zap'].includes(e.k)) Sound.play(e.k);
    else if (e.k === 'chosen1') { Sound.play('grow'); if (!e.side) say('The chosen one! Keep it close to the fight and it grows.', 3); }
    else if (e.k === 'bigger') Sound.play('heal'); else if (e.k === 'house') Sound.play('pick');
    else if (e.k === 'tell') { Sound.play('tell'); say(`${Sim.BOSS[e.kind].name}! ${Sim.BOSS[e.kind].text}`, 2.6); }
    else if (e.k === 'boss-in') { Sound.play('king'); cheer(`${rival.name} joins the fight!`, 'Beat them back and finish the castle.', 'boss'); }
    else if (e.k === 'rally') { Sound.play('grow'); say(e.side ? 'Three defenders rush out!' : 'Three friends rush out to help!', 3); }
    else if (e.k === 'boss') { if (e.kind !== 'brack') Sound.play(e.kind === 'gale' ? 'gust' : 'mud'); }
    else if (e.k === 'over') finish();
  }
}

/* ---------- top and bottom bars ---------- */
let beckon = 0;
const txt = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function hud() {
  if (mode === 'title') return;
  for (const i of [0, 1]) { const p = s.sides[i]; const w = Math.max(0, p.hp / p.max * 100) + '%'; $('hp' + i).style.width = w; $('hp' + i).previousElementSibling.style.width = w; txt('hn' + i, String(Math.ceil(p.hp))); }
  $('stage').classList.toggle('low', mode === 'play' && !s.over && s.sides[0].hp < s.sides[0].max * 0.3);
  const t = s.tide, king = Sim.isKing(s), T = Sim.TIDE;
  txt('tideN', t.phase === 'low' ? String(Math.ceil(t.left)) : t.phase === 'ebb' ? 'Ebb' : 'High'); txt('tideL', king ? 'King tide' : 'Tide');
  $('tide').classList.toggle('warn', t.phase === 'rise' || t.phase === 'hold' || (t.phase === 'low' && t.left < T.warn)); $('tide').classList.toggle('king', king);
  $('tideF').style.height = (t.phase === 'low' ? Math.max(0, 100 * (1 - t.left / s.rules.low)) : 100) + '%';
  const n = Sim.count(s, 0); $('crowd').hidden = n < Sim.CAP - 4; $('crowd').classList.toggle('full', n >= Sim.CAP); txt('crowd', `${n}/${Sim.CAP}`);
  const p = s.sides[0]; txt('shells', String(Math.floor(p.shells))); txt('rate', '+' + (s.run ? Q.income(s, 0) : Sim.INCOME.base + Sim.INCOME.tier * p.tier).toFixed(1) + '/s');
  const state = (b, type) => { const d = U[type], cd = Math.max(0, p.cds[type] || 0), poor = p.shells < Sim.cost(s, type, 0) || (type === 'breakwater' && Sim.whyNot(s, 0, type) === 'empty'), up = !poor && !cd; if (up && b.up === false) bump(b, 'up'); b.up = up; b.classList.toggle('poor', poor); b.querySelector('em').style.height = Math.min(100, cd / d.cd * 100) + '%'; };
  const rest = Sim.rest(s, 0), owe = Math.max(0, p.bucket || 0), spare = Sim.spare(s, 0), pail = Math.max(0, owe - spare) / rest; $('pailB').classList.toggle('ready', !pail); $('pailB').classList.toggle('twice', spare > 0 && !owe); if (!pail && --beckon < 0) { beckon = 12; const a = mode === 'play' && !paused && !Sim.noPower(s, 0, Sim.MID) && Sim.aim(s, 0); $('pailB').classList.toggle('go', !!a && a.n > 1); } $('pailB').firstChild.style.height = Math.min(100, pail * 100) + '%';
  for (const [type, b] of cards) state(b, type); state($('wallB'), 'breakwater');
  const gb = $('growB'); txt('grW', s.run ? 'Once a level' : 'Grow castle');
  if (s.run) { const c = Q.chestCost(s), used = !!s.run.chest; gb.classList.toggle('ready', Q.canChest(s)); txt('grN', used ? 'Charm bought' : 'Buy a charm'); txt('grK', used ? '' : String(c)); $('grK').hidden = used; $('grF').style.width = used ? '100%' : Math.min(100, p.shells / c * 100) + '%'; return; }
  const g = Sim.GROW[p.tier]; gb.classList.toggle('ready', !!g && p.shells >= Sim.growCost(s, 0));
  txt('grN', g ? g.name : 'Fully grown'); txt('grK', g ? String(Sim.growCost(s, 0)) : ''); $('grK').hidden = !g; $('grF').style.width = g ? Math.min(100, p.shells / Sim.growCost(s, 0) * 100) + '%' : '100%';
}

function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
  if (!paused) {
    acc += dt * (mode === 'play' ? speed : 1);
    while (acc >= Sim.DT) { acc -= Sim.DT; if (me) Sim.think(s, 0, me); if (foe) Sim.think(s, 1, foe); Sim.step(s); View.events(s); react(); s.ev.length = 0; }
    if (mode === 'title' && s.over && s.over.age > 3) demo();
    if (mode === 'play' && s.run && (keepT += dt) > 2) { keepT = 0; keepRun(); }
    if (mode === 'play') { clock += dt; hints(); if (bubbleT > 0 && (bubbleT -= dt) <= 0) $('bubble').classList.remove('on'); }
  }
  View.draw(s, paused ? 0 : dt); hud(); Sound.surf(paused ? -10 : s.tide.level);
}

/* ---------- wiring ---------- */
$('logo').append(pic(Art.logo('AGE OF', 3), 2), pic(Art.logo('CRAB', 6), 2), pic(Art.sprite('oldclaw', 0, 0), 2)); $('wallB').prepend(spritePic('breakwater')); $('shellI').append(pic(Art.bit('shell0'), 2)); $('tideI').append(pic(Art.icon('wave'), 1.34));
document.querySelectorAll('.cost,#grK').forEach(e => e.classList.add('cost'));
const tapped = f => () => { Sound.boot(); Sound.play('tap'); f(); };
$('qGo').onclick = tapped(() => start(met)); $('qNew').onclick = tapped(() => openQuick(true)); $('toRun').onclick = tapped(() => { if (stage()) openRun(); else startRun(saved, true); }); $('runGo').onclick = tapped(() => { if (waiting()) { startRun(saved); return; } if (saved) { s = saved.s; const run = runCard(); if (run.levels) { record(run); Board.post(run); } dropRun(); } startRun(null, store.get('lesson', false)); }); $('nickB').onclick = tapped(() => { nick = Run.handle(Math.random); store.set('nick', nick); $('nickN').textContent = nick; });
$('botSend').onclick = tapped(() => copyText($('botT'), $('botSend'), bottleText(myRuns().find(r => r.ranks && r.levels))));
$('botAsk').onclick = tapped(() => { $('botT').hidden = true; $('botF').hidden = !$('botF').hidden; if (!$('botF').hidden) $('botI').focus(); });
$('botF').onsubmit = e => { e.preventDefault(); const b = Run.unpack($('botI').value); if (!b) { Sound.play('no'); $('botP').textContent = 'No bottle in that text. Copy the whole message and try again.'; return; } $('botI').value = ''; const code = Run.pack(b); if (!mail.some(m => Run.pack(m) === code)) mail = [b, ...mail].slice(0, 12); store.set('mail', mail); Sound.play('pick'); drawBottles(); };
$('runNew').onclick = tapped(() => { openRun(!anew); $('runM').scrollTop = $('runS').scrollTop = 0; });
$('vsGo').onclick = tapped(() => { Q.ready(s); foe = Sim.brain(s.run.foe); runScene(); keepRun(); cheer(`${s.run.daily ? 'Castle' : 'Level'} ${s.run.level - Q.castles(s)}`, s.run.foe.boss ? `Boss: ${s.run.foe.name}` : s.run.foe.name, s.run.foe.boss ? 'boss' : ''); });
$('pailB').onclick = () => { if (mode === 'play' && !paused) autoToss(); };
$('sea').addEventListener('pointerdown', e => { if (!Run.POWERS[Sim.powerOf(s, 0)].aim) return; const q = View.at(e.clientX, e.clientY); toss(q.x, q.y); });
$('growB').onclick = openGrow; $('wallB').onclick = () => order('breakwater', $('wallB'));
$('pauseB').onclick = () => { Sound.play('tap'); pause(true); }; $('resume').onclick = () => pause(false);
$('restart').onclick = () => start(rival); $('quit').onclick = $('vsNo').onclick = () => { keepRun(); title(); }; 
const leave = to => { title(); to(); }; $('again').onclick = () => (s.run && s.run.daily ? startDay() : s.run ? leave(openRun) : start(rival)); $('home').onclick = () => (mid ? endHalf().end() : leave(s.run && s.run.daily ? openDaily : s.run ? () => { openRun(); $('brdT').scrollIntoView(); } : () => openQuick(true))); $('ovNext').onclick = () => { if (mid) { endHalf().next(); return; } leave(() => openQuick(true)); };
$('toQuick').onclick = tapped(() => openQuick()); $('toBook').onclick = openBook; $('toDaily').onclick = tapped(openDaily);
$('shareB').onclick = () => { if (window.CrabApp && CrabApp.share) { CrabApp.share($('shareT').textContent); return; } const done = t => { $('shareB').textContent = t; }; try { navigator.clipboard.writeText($('shareT').textContent).then(() => done('Copied'), () => done('Hold the text to copy it')); } catch { done('Hold the text to copy it'); } };
$('wallB').querySelector('.cost').id = 'wallC';
document.querySelectorAll('.home').forEach(b => { b.onclick = () => title(); });
$('later').onclick = () => { paused = false; show(null); };
const speedText = () => { $('speedB').textContent = speed + 'x'; $('speedB').setAttribute('aria-label', 'Game speed ' + speed + ' times'); }; $('speedB').onclick = () => { speed = speed === 1 ? 2 : 1; speedText(); Sound.play('tap'); }; speedText();
const soundText = () => document.querySelectorAll('.snd').forEach(b => { b.textContent = Sound.on ? 'Sound on' : 'Sound off'; });
document.querySelectorAll('.snd').forEach(b => { b.onclick = () => { Sound.boot(); store.set('sound', Sound.toggle()); soundText(); }; }); Sound.toggle(store.get('sound', true)); soundText();
$('help').onclick = () => { seen = {}; shownAt = {}; store.set('hints', seen); store.set('lesson', true); $('help').textContent = 'On for the next run'; };
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { if (!$('grow').hidden) $('later').click(); else pause(!paused); } else if (mode === 'play' && !paused) { if (cards[+k - 1]) cards[+k - 1][1].click(); if (k === 'g') openGrow(); if (k === 'v') autoToss(); if (k === 'b') $('wallB').click(); } });
document.addEventListener('visibilitychange', () => { Sound.hush(document.hidden); if (document.hidden) { pause(true); keepRun(); } });
document.addEventListener('dblclick', e => e.preventDefault());
new ResizeObserver(() => { View.layout($('sea'), $('stage')); }).observe($('stage')); View.layout($('sea'), $('stage'));

/* A new version of the page must not cost anyone their match. */
function boot(d) {
  track('app_open', { firstBoot: !['coast', 'runs', 'run', 'quick'].some(k => localStorage.getItem('wrackline.' + k)) });
  if (d && d.run && d.run.s) saved = modern(d.run); // the browser can lag behind on what was just stored
  if (d && d.day && d.day.s) { dayRun = d.day; startDay(); requestAnimationFrame(tick); return; }
  if (d && d.run && saved) { startRun(saved); requestAnimationFrame(tick); return; }
  const who = d && d.s && d.s.v === 2 && !d.beachId && !d.s.boss && (d.rival && d.rival.name ? d.rival : Sim.RIVALS.find(r => r.id === d.rival)); // a match on the old coast has nowhere to go back to
  if (who && !d.day) { start(who); ({ s, foe } = modern(d)); buildHand(); pause(true); } else title();
  requestAnimationFrame(tick);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => (mode === 'play' && s.run ? (keepRun(), s.run.daily ? { day: dayRun } : { run: saved }) : mode === 'play' && !s.over ? { s, foe, rival: rival.id === 'bot' ? rival : rival.id } : {}));
window.Wrackline = { get s() { return s; }, get mode() { return mode; }, set speed(v) { speed = v; } };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
