/* Wrackline screens, buttons and the game loop. */
{
const $ = id => document.getElementById(id), U = Sim.UNITS;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const TIDE_WORD = { swept: 'Swept by tide', holds: 'Holds in tide', swims: 'Swims in tide', flies: 'Flies over tide' };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wrackline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wrackline.' + k, JSON.stringify(v)); } catch {} } };
let beach = null, day = null, days = store.get('days', {}), close = store.get('close', {}), chosen = store.get('keeps', {});
let coast = store.get('coast', {});
let nick = store.get('nick', ''), saved = store.get('run', null), keepT = 0, met = null;
if (!nick) store.set('nick', nick = Run.handle(Math.random)); if (saved && !(saved.s && saved.s.v === 2 && saved.s.run)) saved = null;
// Anonymous play statistics to our own analytics Worker (home-analytics.js, as2/analytics). Only an iPhone build counts as
// real data; the web prototype sends test data, which the dashboard keeps apart.
const Stats = (() => { try { const cap = window.Capacitor; return window.HomeAnalytics ? window.HomeAnalytics.create({ app: 'wrackline', version: '0.1',
  testMode: () => !(cap && cap.isNativePlatform && cap.isNativePlatform()), onResume: () => track('app_open', { resumed: true }),
  context: () => ({ beachesWon: Object.keys(coast).length, keepsakes: Object.keys(chosen).length }) }) : null; } catch (e) { return null; } })();
function track(event, params) { try { if (Stats) Stats.track(event, params || {}); } catch (e) { /* never break the game */ } }
const matchKind = () => (day ? 'daily' : beach === null ? 'quick' : 'beach');
let s, foe, me, rival, mode = 'title', paused = false, speed = 1, acc = 0, lastT = 0, cards = [], bubbleT = 0, seen = store.get('hints', {});

function pic(canvas, scale) { const c = el('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); c.style.width = canvas.width * scale + 'px'; c.setAttribute('aria-hidden', 'true'); return c; }
const spritePic = (type, side) => pic(Art.sprite(type, side || 0, 0), { oldclaw: 1.34, pelican: 1.34, turtle: 1.34, breakwater: 0.9 }[type] || 1.67);

/* ---------- match flow ---------- */
const newSeed = () => (Date.now() ^ (Math.random() * 1e9)) | 0;
const won = () => Sim.COAST.filter(c => coast[c.id]).map(c => c.id), pool = () => Sim.poolFor(won());
const bits = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1);
/* Stars that count toward keepsakes: beach stars, one per Daily Tide won, one per beach lost narrowly and not yet won. */
const points = () => Sim.COAST.reduce((n, c) => n + (coast[c.id] ? bits(coast[c.id]) : close[c.id] ? 1 : 0), 0) + Object.values(days).filter(d => d.m).length;
const perks = () => Sim.SHELVES.flatMap((h, i) => (points() >= h.need && h.pick.some(k => k.id === chosen[i]) ? [chosen[i]] : []));
const unpicked = () => Sim.SHELVES.filter((h, i) => points() >= h.need && !chosen[i]).length;
const dateKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => dateKey(new Date());
const daysAgo = n => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d; };
function streak() { let n = 0, i = days[today()]?.m ? 0 : 1; while (days[dateKey(daysAgo(i))]?.m) { n++; i++; } return n; }
const nextBeach = () => { const i = Sim.COAST.findIndex(c => !coast[c.id]); return i < 0 ? Sim.COAST.length - 1 : i; };
function demo() { s = Sim.create(newSeed(), { rules: { pool: pool() } }); const b = { smart: 1, greed: 0.6, think: 0.6 }; me = Sim.brain(b, null); foe = Sim.brain(b, null); View.reset(); for (let i = 0; i < 900; i++) { Sim.think(s, 0, me); Sim.think(s, 1, foe); Sim.step(s); s.ev.length = 0; } }
function title() { mode = 'title'; View.plain = true; $('title').querySelector('.lead').hidden = Object.keys(coast).length > 0; paused = false; demo(); show('title'); document.body.dataset.mode = 'title'; Sound.mood({ play: false, king: false, level: 1 });   const i = nextBeach(); $('nextN').textContent = Object.keys(coast).length ? 'Continue' : 'Play'; $('nextS').textContent = `Beach ${i + 1}, ${Sim.COAST[i].name}`;
  const d = days[today()], k = unpicked(), n = streak(); $('dayS').textContent = d?.m ? `Won, ${n} in a row` : n ? `Keep ${n} in a row` : 'New today'; $('keepS').textContent = k ? 'Shelf ready' : `${points()} stars`; $('toKeeps').classList.toggle('ready', k > 0);
  const top = store.get('runs', [])[0]; $('runN').textContent = saved ? `Level ${saved.s.run.level} is waiting` : top ? `Best: ${top.levels} ${top.levels === 1 ? 'level' : 'levels'} beaten` : 'New: pick upgrades, climb the levels'; }
function start(r, b, d) {
  beach = b ?? null; day = d ?? null; rival = r; const twist = r.twist && Sim.TWISTS.find(t => t.id === r.twist);
  s = day ? Sim.dailyMatch(day).s : beach === null ? Sim.create(newSeed(), { mult1: r.mult, perks: perks(), rules: Object.assign({}, twist && twist.rules, { pool: pool() }) }) : Sim.beachMatch(beach, newSeed(), pool(), perks()).s; foe = Sim.brain(r, r.picks); me = null; mode = 'play'; View.plain = false; paused = false; acc = 0; View.reset();
  document.body.dataset.mode = 'play'; $('foe').textContent = r.name; buildHand(); $('wallC').textContent = Sim.cost(s, 'breakwater', 0); show(null);
  Sound.mood({ play: true, king: false, level: 0 }); hint('start', 'Tap Nipper to send a crab up the beach.');
  track('match_start', { kind: matchKind(), beach: beach === null ? null : Sim.COAST[beach].id, rival: r.id || 'player', twist: r.twist || null });
  if (beach) say(Sim.COAST[beach].twist, 4.5); if (day) say(`Today: ${Sim.daily(day).twists.join(' and ').toLowerCase()}.`, 4.5); if (twist) say(`${twist.name} on this beach.`, 3.5);
}
function finish() {
  if (s.run) { runOver(); return; }
  mode = 'over'; const won = s.over.winner === 0, st = s.sides[0].stats; let best = false, news = null;
  const info = day && Sim.daily(day), mask = day ? Sim.starsFor(s, info.par) : beach === null ? 0 : Sim.stars(s, beach), here = Sim.COAST[beach], had = unpicked(); let near = false;
  if (day) { const old = days[day] || { m: 0, t: 0, n: 0 }, better = won && (!old.m || bits(mask) > bits(old.m) || (bits(mask) === bits(old.m) && s.t < old.t)); days[day] = better ? { m: mask, t: Math.round(s.t), n: old.n + 1 } : { ...old, n: old.n + 1 }; store.set('days', days); }
  if (here && !won && !coast[here.id] && !close[here.id] && s.sides[1].hp < s.sides[1].max / 2) { near = true; close[here.id] = 1; store.set('close', close); }
  if (here && mask) { if (here.unlock && !coast[here.id]) news = here.unlock; coast[here.id] = (coast[here.id] || 0) | mask; store.set('coast', coast); }
  const quick = beach === null && !day, tally = store.get('quick', { w: 0, l: 0, row: 0, top: 0 }); if (quick) { won ? tally.w++ : tally.l++; tally.row = won ? tally.row + 1 : 0; best = tally.row > tally.top && tally.row > 1; tally.top = Math.max(tally.top, tally.row); store.set('quick', tally); }
  track('match_end', { kind: matchKind(), beach: here ? here.id : null, won, stars: bits(mask), secs: Math.round(s.t), castle: Math.round(s.sides[0].hp / s.sides[0].max * 100), _value: Math.round(s.t) });
  Sound.play(won ? 'win' : 'lose'); Sound.mood({ play: false, king: false });
  setTimeout(() => { if (mode !== 'over') return;
    $('ovT').textContent = won ? 'The beach is yours' : 'Your castle washed away';
    $('ovP').textContent = won ? `${rival.name} is heading back out to sea.${best ? ` That is ${tally.row} wins in a row, your best yet.` : ''}` : `${rival.name} holds the sand this time. ${near ? 'It was close, so you earned a star toward your keepsakes.' : advice()}`;
    if (unpicked() > had) $('ovP').textContent += ' A new keepsake shelf is open.';
    $('ovShare').hidden = !day || !won; if (day && won) { $('shareT').textContent = shareText(info, mask); $('shareB').textContent = 'Copy result'; }
    $('ovS').replaceChildren(...[['Time', clockText(s.t)], ['Creatures sent', st.sent], ['Shells found', st.loot], ['Swept home', st.swept]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    $('ovStars').replaceChildren(...(beach === null && !day ? [] : starRow(mask, 4)));
    $('ovU').replaceChildren(...(news ? [creature(news, 'New creature')] : []));
    const last = beach === Sim.COAST.length - 1; if (won && last) { $('ovT').textContent = 'The whole coast is yours'; }
    $('ovNext').hidden = !quick && (beach === null || !won || last); $('ovNext').textContent = quick ? 'Next player' : 'Next beach'; $('again').textContent = quick ? 'Rematch' : 'Play again'; $('home').textContent = day || quick ? 'Back' : 'Coast map';
    show('over'); }, 1900);
}
const clockText = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const shareText = (d, m) => { const p = s.sides[0], [y, mo, da] = d.key.split('-').map(Number);
  return `Wrackline Daily Tide, ${new Date(y, mo - 1, da).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}\n${d.name}: ${d.twists.join(' + ')}\n${[1, 2, 4].map(b => (m & b ? '★' : '☆')).join('')} won in ${clockText(s.t)}, ${Math.round(p.hp / p.max * 100)}% castle left`; };
function openDaily() {
  const key = today(), d = Sim.daily(key), b = days[key]; $('dyT').textContent = d.name; $('dyD').textContent = 'Everyone gets this same beach today. All creatures are in, keepsakes stay home.';
  $('dyF').replaceChildren(pic(Art.sprite(FACE[d.foe.id], 1, 0, true), 1.67), el('span', '', `${d.foe.name} holds it.`)); $('dyW').replaceChildren(...d.twists.map(t => el('li', '', t)));
  $('dyB').textContent = b?.m ? `Your best: ${clockText(b.t)}, ${bits(b.m)} ${bits(b.m) === 1 ? 'star' : 'stars'}` : b ? `Tries so far: ${b.n}` : `Win within ${clockText(d.par)} for the third star.`;
  $('week').replaceChildren(...[6, 5, 4, 3, 2, 1, 0].map(n => { const q = daysAgo(n), w = days[dateKey(q)], e = el('div', n ? '' : 'now'); e.append(pic(Art.bit(w?.m ? 'star' : 'nostar'), 2), el('span', '', q.toLocaleDateString('en-US', { weekday: 'short' }))); return e; }));
  $('dyGo').textContent = b ? 'Play again' : 'Start'; $('dyGo').onclick = () => { Sound.boot(); Sound.play('tap'); start(d.foe, null, key); }; show('daily');
}
function openKeeps() {
  const n = points(); $('keepT').textContent = `${n} stars`;
  $('shelves').replaceChildren(el('p', '', 'Stars open shelves. Keep one thing from each, and swap whenever you like. Daily wins and close losses count too.'), ...Sim.SHELVES.map((h, i) => { const open = n >= h.need, e = el('div', 'shelf' + (open ? '' : ' shut')); e.append(el('b', '', open ? (chosen[i] ? 'Shelf ' + (i + 1) : `Shelf ${i + 1}: pick one`) : `Opens at ${h.need} stars`));
    e.append(...h.pick.map(k => { const on = open && chosen[i] === k.id, b = el('button', 'keep' + (on ? ' on' : '')); b.append(pic(Art.icon(k.id), 2.34), el('b', '', k.name), el('span', '', k.text)); b.disabled = !open; b.setAttribute('aria-pressed', on);
      b.onclick = () => { Sound.boot(); Sound.play('grow'); chosen[i] = k.id; store.set('keeps', chosen); const y = $('shelves').scrollTop; openKeeps(); $('shelves').scrollTop = y; }; return b; })); return e; })); show('keeps');
}
const SCREENS = ['runS', 'take', 'vs', 'title', 'keeps', 'daily', 'quick', 'coast', 'book', 'brief', 'over', 'grow', 'pause'];
const starRow = (mask, scale) => [1, 2, 4].map(b => pic(Art.bit(mask & b ? 'star' : 'nostar'), scale));
function creature(type, tag, locked) {
  const d = U[type], e = el('div', 'entry' + (locked ? ' locked' : '')), art = el('div', 'art'), t = el('div'); art.append(pic(Art.sprite(type, 0, 0), ['oldclaw', 'pelican', 'turtle'].includes(type) ? 1.67 : 2));
  t.append(el('b', '', d.name), el('span', '', locked || d.blurb)); if (!locked) t.append(el('small', d.tide, TIDE_WORD[d.tide])); e.append(art, t, el('span', 'cost', tag || d.cost)); return e;
}
function openBook() {
  const have = pool(), all = [...Sim.START, ...Sim.GROW.flatMap(g => g.pick), 'breakwater'];
  $('list').replaceChildren(...all.map(k => { const c = Sim.COAST.find(x => x.unlock === k); return creature(k, '', c && !have.includes(k) ? `Win ${c.name} to unlock.` : ''); })); show('book');
}
function openCoast() {
  show('coast'); const at = View.map($('map'), $('mapS').clientWidth, Sim.COAST), open = nextBeach(); let n = 0;
  $('nodes').replaceChildren(...Sim.COAST.map((c, i) => { const m = coast[c.id] || 0; n += (m & 1) + (m >> 1 & 1) + (m >> 2 & 1);
    const b = el('button', 'node' + (c.boss ? ' boss' : '') + (m ? ' done' : i === open ? ' now' : '')), row = el('span', 'stars'); b.append(el('b', '', i + 1)); if (m) { row.append(...starRow(m, 1.34)); b.append(row); } b.append(el('small', '', c.name));
    b.style.left = at[i].x + 'px'; b.style.top = at[i].y + 'px'; b.disabled = i > open && !m; b.setAttribute('aria-label', `Beach ${i + 1}, ${c.name}${b.disabled ? ', locked' : ''}`); b.onclick = () => { Sound.boot(); Sound.play('tap'); openBrief(i); }; return b; }));
  $('total').textContent = `${n} of ${Sim.COAST.length * 3} stars`; $('mapS').scrollTop = at[open].y - $('mapS').clientHeight * 0.6;
}
function openBrief(i) {
  const c = Sim.COAST[i], r = Sim.RIVALS.find(q => q.id === c.foe), m = coast[c.id] || 0; $('brT').textContent = c.name; $('brP').textContent = c.twist;
  $('brF').replaceChildren(pic(Art.sprite(c.boss ? 'b' + c.boss : FACE[r.id], 1, 0, true), 1.67), el('span', '', c.boss ? `Boss: ${r.name}. Watch for the ${Sim.BOSS[c.boss].name}.` : `${r.name} holds this beach.`));
  $('brS').replaceChildren(...['Win the match', 'Keep at least half your castle', `Win within ${clockText(c.par)}`].map((t, k) => { const l = el('li'); l.append(pic(Art.bit(m >> k & 1 ? 'star' : 'nostar'), 2), el('span', '', t)); return l; }));
  $('brU').textContent = c.unlock && !m ? `Win here to unlock ${U[c.unlock].name}.` : ''; $('brU').hidden = !$('brU').textContent;
  $('brGo').onclick = () => { Sound.boot(); Sound.play('tap'); start(r, i); }; show('brief');
}
const FACE = { mudge: 'limpet', brack: 'oldclaw', gale: 'pelican' };
function show(id) { for (const p of SCREENS) $(p).hidden = p !== id; if (id) { $(id).tabIndex = -1; $(id).focus({ preventScroll: true }); } }
function pause(v) { if (mode !== 'play') return; if (['grow', 'take', 'vs'].some(id => !$(id).hidden)) return; if (v) { $('pzT').classList.toggle('one', !!s.run); $('restart').hidden = !!s.run; $('quit').textContent = s.run ? 'Save and leave' : 'Leave match'; $('build').replaceChildren(...(s.run ? charmRows(s.run.mods[0]) : [])); } paused = v; show(v ? 'pause' : null); }

/* ---------- quick match: a new made-up player every time ---------- */
const DIZZY = ['Easygoing', 'Steady', 'Sharp'], facePic = (type, scale) => pic(Art.sprite(type, 1, 0, true), scale || (Art.SIZE[type][0] > 45 ? 1.34 : 2));
function foeCard(box, face, name, tag, line) { const art = el('div', 'art'), t = el('div'), h = el('b', '', name); art.append(facePic(face)); h.append(el('small', '', tag)); t.append(h, el('span', '', line)); box.replaceChildren(art, t); }
function meet() { const r = Run.player(Math.random, met && met.name); r.twist = Math.random() < 0.4 ? Sim.TWISTS[Math.floor(Math.random() * Sim.TWISTS.length)].id : null; met = r; }
function openQuick(fresh) {
  if (fresh || !met) meet(); const q = store.get('quick', { w: 0, l: 0, row: 0, top: 0 }), t = Sim.TWISTS.find(k => k.id === met.twist);
  foeCard($('qFoe'), met.face, met.name, 'Bot', `${DIZZY[met.level < 0.35 ? 0 : met.level < 0.68 ? 1 : 2]} player. ${met.style}.`); $('qT').textContent = t ? `On this beach: ${t.name.toLowerCase()}.` : 'A plain beach with ordinary tides.';
  $('qR').textContent = q.w + q.l ? `You have ${q.w} ${q.w === 1 ? 'win' : 'wins'} and ${q.l} ${q.l === 1 ? 'loss' : 'losses'}.${q.row > 1 ? ` ${q.row} in a row!` : ''}` : 'Every opponent plays a little differently.'; show('quick');
}

/* ---------- the Tide Run ---------- */
const Q = Sim.run, levelsWord = n => `${n} ${n === 1 ? 'level' : 'levels'}`;
/* One thing to try next time, taken from what went wrong in this match. */
function advice() {
  const st = s.sides[0].stats, hand = s.sides[0].hand, foes = s.units.filter(u => u.side && u.type !== 'breakwater'), small = foes.filter(u => U[u.type].cost < 60).length;
  if (!st.thrown) return 'Tap the beach to throw your bucket. It soaks a whole crowd.';
  if (st.swept > 9 && st.swept > st.sent * 0.5) return `The tide dragged your creatures home ${st.swept} times. A Breakwater in front of a crowd stops that.`;
  if (!s.run && !s.sides[0].tier) return 'Grow your castle early: it gets tougher and brings a new creature.';
  if (small > 4 && !hand.includes('urchin')) return 'Crowds of small creatures fall fast to an Urchin or a well-aimed bucket.';
  if (foes.some(u => U[u.type].range > 20) && !hand.some(k => ['runner', 'pelican', 'eel'].includes(k))) return 'Shooters at the back fall to fast creatures such as the Sanderling.';
  if (st.thrown < s.t / 25) return 'Your bucket was ready far more often than you threw it.';
  if (hand.every(k => U[k].cost < 60)) return 'A heavy creature in front keeps the small ones alive.';
  return s.run ? 'Raising one creature to rank 3 can beat having five weak ones.' : 'Send creatures in groups just after the tide goes out.';
}
function keepRun() { if (s && s.run && mode === 'play' && !(s.over && s.over.winner === 1)) { saved = JSON.parse(JSON.stringify({ s, foe })); saved.s.ev = []; store.set('run', saved); } }
function dropRun() { saved = null; store.set('run', null); }
function startRun(old) {
  beach = day = null; me = null; mode = 'play'; View.plain = false; acc = 0; if (old) { s = JSON.parse(JSON.stringify(old.s)); foe = old.foe; for (const p of s.sides) p.bucket = p.bucket || 0; s.run.rivals = s.run.rivals || [s.run.foe]; s.run.path = s.run.path || 0; if (s.over) Q.advance(s); } else { s = Q.create(newSeed()); foe = null; }
  track('run_start', { resumed: !!old, level: s.run.level });
  document.body.dataset.mode = 'play'; View.reset(); runScene(); keepRun(); if (s.run.phase === 'fight') { paused = false; pause(true); }
}
/* Shows whichever part of the run is next: a pick, the opponent, or the beach. */
function runScene() {
  const r = s.run; rival = { id: 'run', name: r.foe.name }; $('foe').textContent = rival.name; buildHand(); $('wallC').textContent = Sim.cost(s, 'breakwater', 0);
  if (!foe) foe = Sim.brain(r.foe); paused = r.phase !== 'fight'; Sound.mood({ play: true, king: false, level: Math.min(3, Math.floor(r.level / 3)) });
  if (r.phase === 'pick') openTake(); else if (r.phase === 'vs') openVs(); else show(null);
}
const charmPic = k => { const [kind, id] = Run.CHARMS[k].pic.split(':'); return kind === 'unit' ? pic(Art.sprite(id, 0, 0), Art.SIZE[id][0] > 38 ? 1 : 1.34) : kind === 'icon' ? pic(Art.icon(id), 2) : pic(Art.bit(id), 2.67); };
const charmRows = mods => { const l = Object.keys(mods).sort((a, b) => Run.CHARMS[b].tier - Run.CHARMS[a].tier); return l.map(k => { const c = Run.CHARMS[k], e = el('div', 't' + c.tier), t = el('div'), box = el('div', 'art'); box.append(charmPic(k)); t.append(el('b', '', c.name + (mods[k] > 1 ? ` x${mods[k]}` : '')), el('span', '', c.text)); e.append(box, t); return e; }); };
const pips = n => { const e = el('span', 'pips'); for (let i = 0; i < n; i++) e.append(el('i')); e.setAttribute('aria-label', `rank ${n}`); return e; };
function openTake() {
  const r = s.run, o = r.offer, unit = o.kind === 'unit', mid = r.chest === 'open'; $('tkT').textContent = unit ? (r.level === 1 ? 'Pick your first partner' : 'Pick a creature') : `Pick a ${Run.TIERS[o.tier].toLowerCase()}`;
  $('tkP').textContent = mid ? 'The fight waits while you choose.' : r.level === 1 ? 'Nipper is coming too.' : `${levelsWord(r.level - 1)} beaten. ${r.foe.boss ? `Next up: ${r.foe.name}, a boss.` : 'Two opponents are waiting.'}`;
  $('tkC').replaceChildren(...o.cards.map((k, i) => { const b = el('button', 'pick t' + (unit ? 0 : Run.CHARMS[k].tier)), box = el('div', 'art');
    if (unit) { const d = U[k], rank = r.hand.includes(k) ? r.ranks[0][k] : 0; box.append(pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 1.67 : 2)); b.append(box, el('b', '', d.name), el('span', '', rank ? 'Raise its rank: 40% more health and 30% more damage.' : d.blurb), rank ? el('small', 'up', `Rank ${rank} to ${rank + 1}`) : el('small', d.tide, TIDE_WORD[d.tide]), el('span', 'cost', Sim.cost(s, k, 0))); }
    else { const c = Run.CHARMS[k], n = Q.has(s, 0, k); box.append(charmPic(k)); b.append(box, el('b', '', c.name), el('span', '', c.text), el('small', 'tier', n ? `You have ${n}` : Run.TIERS[c.tier])); }
    b.onclick = () => { Sound.boot(); Sound.play('grow'); Q.choose(s, i); s.ev.length = 0; keepRun(); runScene(); }; return b; }));
  $('tkR').textContent = r.rerolls ? `Show me others (${r.rerolls} left)` : 'No swaps left'; $('tkR').disabled = !r.rerolls; $('tkR').onclick = () => { if (Q.reroll(s)) { Sound.play('tap'); keepRun(); openTake(); } }; show('take');
}
function openVs() {
  const f = s.run.foe, t = Sim.TWISTS.find(k => k.id === f.twist), p = s.sides[0], n = Object.keys(f.mods).length; $('vsT').textContent = `Level ${s.run.level}`;
  $('vsP').hidden = s.run.rivals.length < 2; $('vsP').replaceChildren(...(s.run.rivals.length < 2 ? [] : s.run.rivals.map((r, i) => { const on = i === s.run.path, b = el('button', 'btn path' + (on ? ' on' : '')); b.append(el('b', '', i ? 'Tougher' : 'Ordinary'), el('span', '', i ? `Win ${Q.PRIZES[r.prize]}` : 'No prize')); b.setAttribute('aria-pressed', on); b.onclick = () => { if (on) return; Sound.play('tap'); Q.path(s, i); foe = null; runScene(); keepRun(); }; return b; })));
  foeCard($('vsF'), f.face, f.name, f.boss ? 'Boss' : 'Bot', f.boss ? `Watch for the ${Sim.BOSS[f.boss].name}. ${f.style}.` : f.style);
  $('vsH').replaceChildren(...f.hand.map(k => { const e = el('div'); e.append(pic(Art.sprite(k, 1, 0, true), Art.SIZE[k][0] > 38 ? 1 : 1.34), pips(f.ranks[k])); e.title = U[k].name; return e; }));
  $('vsC').replaceChildren(...charmRows(f.mods)); $('vsC').classList.toggle('short', n > 3); $('vsC').hidden = !n; $('vsW').textContent = t ? `On this beach: ${t.name.toLowerCase()}.` : f.night ? 'A night fight with ordinary tides.' : ''; $('vsW').hidden = !$('vsW').textContent;
  $('vsY').querySelector('i').style.width = p.hp / p.max * 100 + '%'; $('vsY').querySelector('b').textContent = `${Math.ceil(p.hp)}/${p.max}`; show('vs');
}
function chest() { if (mode !== 'play' || paused) return; if (!Q.canChest(s)) { nope($('growB')); return; } Sound.play('tap'); Q.chest(s); runScene(); keepRun(); }
const runCard = () => ({ name: nick, levels: Q.beaten(s), secs: Math.round(s.run.time + s.t), score: Q.score(s), hand: s.run.hand.slice() });
function record(run) { const l = store.get('runs', []); l.push(run); l.sort((a, b) => b.score - a.score); store.set('runs', l.slice(0, 10)); return l.indexOf(run); }
function runOver() {
  const won = s.over.winner === 0, here = s; mode = 'over'; Sound.play(won ? 'win' : 'lose'); Sound.mood({ play: false, king: false });
  track(won ? 'run_level_won' : 'run_over', { level: s.run.level, _value: s.run.level });
  if (won) { mode = 'play'; keepRun(); mode = 'over'; say(`Level ${s.run.level} is yours!`, 2); setTimeout(() => { if (s !== here || mode !== 'over') return; mode = 'play'; Q.advance(s); foe = null; View.reset(); runScene(); keepRun(); }, 1900); return; }
  dropRun(); const run = runCard(), place = record(run), f = s.run.foe, sent = run.levels ? Board.post(run) : Promise.resolve('no');
  setTimeout(() => { if (s !== here || mode !== 'over') return;
    $('ovT').textContent = `You beat ${levelsWord(run.levels)}`; $('ovP').textContent = `${f.name} washed your castle away on level ${s.run.level}. ${advice()}${place === 0 && run.levels ? ' That is your best run yet.' : ''}`;
    $('ovShare').hidden = true; $('ovStars').replaceChildren(); $('ovS').replaceChildren(...[['Time', clockText(run.secs)], ['Creatures beaten', s.run.kills], ['Charms', Object.values(s.run.mods[0]).reduce((a, b) => a + b, 0)], ['Your best', store.get('runs', [])[0].levels]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    const deck = el('div', 'deck'); deck.append(...s.run.hand.map(k => { const e = el('div'); e.append(pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 1 : 1.34), pips(s.run.ranks[0][k])); return e; })); $('ovU').replaceChildren(deck);
    $('ovNext').hidden = true; $('again').textContent = 'Run again'; $('home').textContent = 'Leaderboard'; show('over');
    sent.then(r => { if (r === 'posted' && s === here) $('ovP').textContent += ' It is on the leaderboard.'; }); }, 1900);
}
function openRun() {
  const l = store.get('runs', []); $('runGo').textContent = saved ? `Continue level ${saved.s.run.level}` : 'Start'; $('runNew').hidden = !saved; $('nickN').textContent = nick; $('runB').textContent = l[0] ? `Best ${l[0].levels}` : ''; drawBoard(); show('runS');
}
function drawBoard() {
  const on = Board.state === 'on', mine = store.get('runs', []).map(r => ({ ...r, me: false })), list = on ? Board.rows : mine; $('brdT').textContent = on ? 'Leaderboard' : 'Your best runs';
  $('brdP').textContent = Board.state === 'loading' ? 'Looking for other players...' : list.length ? (on ? '' : 'Kept on this device.') : on ? 'Nobody is on the board yet. Beat a level to be first.' : 'Beat a level and your run shows up here.'; $('brdP').hidden = !$('brdP').textContent;
  if (!$('chs').firstChild) $('chs').replaceChildren(...charmRows(Object.fromEntries(Object.keys(Run.CHARMS).map(k => [k, 1]))));
  $('brd').replaceChildren(...list.filter(r => r.levels).map((r, i) => { const e = el('li', r.me ? 'me' : ''), h = el('span', 'team'); h.append(...(r.hand || []).map(k => pic(Art.sprite(k, 0, 0), Art.SIZE[k][0] > 38 ? 0.67 : 0.84))); e.append(el('b', '', i + 1), el('span', 'nm', r.name), h, el('b', '', levelsWord(r.levels)), el('small', '', clockText(r.secs))); return e; }));
}
Board.onchange(() => { if (!$('runS').hidden) drawBoard(); }); Board.open();

/* ---------- hand ---------- */
function buildHand() {
  const p = s.sides[0]; cards = [];
  $('hand').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    const type = p.hand[i];
    if (!type) { const b = el('button', 'card empty'); b.append(el('small', '', s.run ? 'Empty' : Sim.GROW[i - 2].name)); b.disabled = true; return b; }
    const b = el('button', 'card'), d = U[type]; b.append(el('em'), spritePic(type), el('b', '', d.name.replace('Old Shell', 'Shell')), el('span', 'cost', Sim.cost(s, type, 0))); if (s.run && s.run.ranks[0][type] > 1) b.append(pips(s.run.ranks[0][type]));
    b.setAttribute('aria-label', `Send ${d.name}, ${Sim.cost(s, type)} shells. ${d.blurb} ${TIDE_WORD[d.tide]}.`); b.onclick = () => order(type, b); cards.push([type, b]); return b;
  }));
}
function nope(b) { Sound.play('no'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
function order(type, b) {
  if (mode !== 'play' || paused) return; const why = Sim.whyNot(s, 0, type);
  if (why) { nope(b); if (why === 'full') say(`The beach is full. ${Sim.CAP} creatures at most.`); if (why === 'empty') say('Send a creature first. The wall goes up in front of it.'); return; }
  Sim.send(s, 0, type); if (s.sides[0].stats.sent === 1) bubbleT = Math.min(bubbleT, 0.4); if (navigator.vibrate) navigator.vibrate(8);
}
/* Tapping the beach throws the bucket there. The button aims at the crowd closest to your castle. */
function toss(x, y) {
  if (mode !== 'play' || paused) return; const why = Sim.noBucket(s, 0, y); if (why) { if (why === 'wait') nope($('pailB')); return; }
  Sim.splash(s, 0, x, y); seen.pail = 1; store.set('hints', seen); if (navigator.vibrate) navigator.vibrate(8);
}
function autoToss() {
  let best = null, most = 0; for (const u of s.units) if (u.side && u.type !== 'breakwater' && Sim.noBucket(s, 0, u.y) !== 'far') { const n = s.units.filter(e => e.side && Math.hypot(e.x - u.x, e.y - u.y) < Sim.BUCKET.r).length + u.y / 200; if (n > most) { most = n; best = u; } }
  if (best) toss(best.x, best.y); else nope($('pailB'));
}
function openGrow() {
  if (s.run) { chest(); return; }
  if (mode !== 'play' || paused) return; if (!Sim.canGrow(s, 0)) { nope($('growB')); return; }
  const g = Sim.GROW[s.sides[0].tier]; paused = true; $('grT').textContent = 'Raise your ' + g.name;
  const opts = Sim.options(s, s.sides[0].tier); $('grC').className = opts.length > 2 ? 'three' : '';
  $('grC').replaceChildren(...opts.map((type, i) => { const d = U[type], b = el('button', 'pick'); const box = el('div', 'art'); box.append(pic(Art.sprite(type, 0, 0), ['oldclaw', 'pelican', 'turtle'].includes(type) ? (opts.length > 2 ? 1.67 : 2) : 2.34));
    b.append(box, el('b', '', d.name), el('span', '', d.blurb), el('small', d.tide, TIDE_WORD[d.tide]), el('span', 'cost', d.cost));
    b.onclick = () => { Sim.grow(s, 0, i); paused = false; show(null); buildHand(); }; return b; }));
  Sound.play('tap'); show('grow');
}

/* ---------- words on the beach ---------- */
function say(text, secs) { const b = $('bubble'); b.textContent = text; b.classList.add('on'); bubbleT = secs || 3.2; }
function hint(id, text) { if (seen[id] || mode !== 'play') return; seen[id] = 1; store.set('hints', seen); say(text, 6); }
function hints() {
  const p = s.sides[0], t = s.tide;
  if (s.t > 6 && p.stats.sent === 0) { if (bubbleT <= 0) say('Tap Nipper to send a crab up the beach.', 4); return; }
  if (bubbleT > 0) return;
  if (!(p.bucket > 0) && s.t > 9 && s.units.some(u => u.side && !Sim.noBucket(s, 0, u.y))) hint('pail', 'Tap the beach to throw your bucket. Aim ahead of a crowd.');
  if (t.phase === 'low' && t.left < 9) hint('tide', s.rules.rip ? 'The arrows show which way the current will drag small creatures.' : 'The dashed lines show how far the next tide will reach.');
  if (t.phase === 'low' && t.left < 5 && Sim.whyNot(s, 0, 'breakwater') === null && t.n > 0) hint('wall', 'A Breakwater shields creatures from the tide.');
  if (t.phase === 'low' && t.n > 0 && s.loot.length > 5) hint('loot', 'Walk over shells to collect them.');
  if (Sim.canGrow(s, 0)) hint('grow', 'Grow your castle to pick a new creature.');
  if (s.run && Q.canChest(s)) hint('chest', 'You can buy one charm in every fight.');
  if (Sim.isKing(s) && t.left < 14) hint('king', 'King tide! It batters both castles.');
}
function react() {
  for (const e of s.ev) {
    if (mode === 'title') continue;
    if (e.k === 'send') Sound.play(e.type === 'breakwater' ? 'wood' : e.side ? 'drop' : 'send');
    else if (e.k === 'throw' || e.k === 'soak') Sound.play(e.k);
    else if (e.k === 'grow') { Sound.play('grow'); if (e.side) say(`${rival.name} grew a ${Sim.GROW[s.sides[1].tier - 1].name}. ${U[e.type].name} joins their side.`, 3.5); Sound.mood({ level: Math.max(s.sides[0].tier, s.sides[1].tier) }); }
    else if (e.k === 'rise') { Sound.play(e.king ? 'king' : 'rise'); if (e.king) Sound.mood({ king: true }); }
    else if (e.k === 'hit') Sound.play(e.type === 'squirt' || e.type === 'jet' ? 'drop' : 'hit');
    else if (e.k === 'pick') { if (!e.side) Sound.play('pick'); }
    else if (['boom', 'wall', 'die', 'swept', 'gull', 'heal', 'crack', 'snatch', 'zap'].includes(e.k)) Sound.play(e.k);
    else if (e.k === 'tell') { Sound.play('tell'); say(`${Sim.BOSS[e.kind].name}!`, 1.8); }
    else if (e.k === 'rally') { Sound.play('grow'); say(e.side ? 'Three defenders rush out!' : 'Three friends rush out to help!', 3); }
    else if (e.k === 'boss') { if (e.kind !== 'brack') Sound.play(e.kind === 'gale' ? 'gust' : 'mud'); }
    else if (e.k === 'mend') { Sound.play('grow'); say('Your Spare Bucket patched the castle.'); }
    else if (e.k === 'over') finish();
  }
}

/* ---------- top and bottom bars ---------- */
const txt = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; };
function hud() {
  if (mode === 'title') return;
  for (const i of [0, 1]) { const p = s.sides[i]; $('hp' + i).style.width = Math.max(0, p.hp / p.max * 100) + '%'; txt('hn' + i, String(Math.ceil(p.hp))); }
  const t = s.tide, king = Sim.isKing(s), T = Sim.TIDE;
  txt('tideN', t.phase === 'low' ? String(Math.ceil(t.left)) : t.phase === 'ebb' ? 'Ebb' : 'High'); txt('tideL', king ? 'King tide' : 'Tide');
  $('tide').classList.toggle('warn', t.phase === 'rise' || t.phase === 'hold' || (t.phase === 'low' && t.left < T.warn)); $('tide').classList.toggle('king', king);
  $('tideF').style.height = (t.phase === 'low' ? Math.max(0, 100 * (1 - t.left / s.rules.low)) : 100) + '%';
  const n = Sim.count(s, 0); $('crowd').hidden = n < Sim.CAP - 4; $('crowd').classList.toggle('full', n >= Sim.CAP); txt('crowd', `${n}/${Sim.CAP}`);
  const p = s.sides[0]; txt('shells', String(Math.floor(p.shells))); txt('rate', '+' + (s.run ? Q.income(s, 0) : Sim.INCOME.base + Sim.INCOME.tier * p.tier).toFixed(1) + '/s');
  const state = (b, type) => { const d = U[type], cd = Math.max(0, p.cds[type] || 0); b.classList.toggle('poor', p.shells < Sim.cost(s, type, 0) || (type === 'breakwater' && Sim.whyNot(s, 0, type) === 'empty')); b.querySelector('em').style.height = Math.min(100, cd / d.cd * 100) + '%'; };
  const pail = Math.max(0, p.bucket || 0) / (Sim.BUCKET.cd * (s.run ? Q.bucket(s, 0).cd : 1)); $('pailB').classList.toggle('ready', !pail); $('pailB').firstChild.style.height = Math.min(100, pail * 100) + '%';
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
    if (mode === 'play') { hints(); if (bubbleT > 0 && (bubbleT -= dt) <= 0) $('bubble').classList.remove('on'); }
  }
  View.draw(s, paused ? 0 : dt); hud(); Sound.surf(paused ? -10 : s.tide.level);
}

/* ---------- wiring ---------- */
$('logo').append(pic(Art.logo('WRACKLINE'), 2)); $('wallB').prepend(spritePic('breakwater')); $('shellI').append(pic(Art.bit('shell0'), 2)); $('tideI').append(pic(Art.icon('wave'), 1.34));
document.querySelectorAll('.cost,#grK').forEach(e => e.classList.add('cost'));
const tapped = f => () => { Sound.boot(); Sound.play('tap'); f(); };
$('qGo').onclick = tapped(() => start(met)); $('qNew').onclick = tapped(() => openQuick(true)); $('toRun').onclick = tapped(openRun); $('runGo').onclick = tapped(() => startRun(saved)); $('nickB').onclick = tapped(() => { nick = Run.handle(Math.random); store.set('nick', nick); $('nickN').textContent = nick; });
$('runNew').onclick = tapped(() => { s = saved.s; const run = runCard(); if (run.levels) { record(run); Board.post(run); } dropRun(); startRun(null); });
$('vsGo').onclick = tapped(() => { Q.ready(s); foe = Sim.brain(s.run.foe); runScene(); keepRun(); say(`Level ${s.run.level}: ${s.run.foe.name}`, 2.5); });
$('pailB').lastChild.append(pic(Art.icon('mend'), 3)); $('pailB').onclick = () => { if (mode === 'play' && !paused) autoToss(); };
$('sea').addEventListener('pointerdown', e => { const q = View.at(e.clientX, e.clientY); toss(q.x, q.y); });
$('growB').onclick = openGrow; $('wallB').onclick = () => order('breakwater', $('wallB'));
$('pauseB').onclick = () => { Sound.play('tap'); pause(true); }; $('resume').onclick = () => pause(false);
$('restart').onclick = () => start(rival, beach, day); $('quit').onclick = $('vsNo').onclick = () => { keepRun(); title(); }; $('again').onclick = () => (s.run ? startRun(null) : start(rival, beach, day));
const leave = to => { title(); to(); }; $('home').onclick = () => leave(s.run ? openRun : day ? openDaily : beach === null ? () => openQuick(true) : openCoast); $('ovNext').onclick = () => { if (beach === null) { leave(() => openQuick(true)); return; } const i = beach + 1; leave(() => { openCoast(); openBrief(i); }); };
$('next').onclick = () => { Sound.boot(); Sound.play('tap'); openBrief(nextBeach()); }; $('toCoast').onclick = openCoast; $('toQuick').onclick = tapped(() => openQuick()); $('toBook').onclick = openBook; $('toDaily').onclick = openDaily; $('toKeeps').onclick = openKeeps;
$('shareB').onclick = () => { const done = t => { $('shareB').textContent = t; }; try { navigator.clipboard.writeText($('shareT').textContent).then(() => done('Copied'), () => done('Hold the text to copy it')); } catch { done('Hold the text to copy it'); } };
$('wallB').querySelector('.cost').id = 'wallC'; $('brNo').onclick = openCoast;
document.querySelectorAll('.home').forEach(b => { b.onclick = () => title(); });
$('later').onclick = () => { paused = false; show(null); };
const speedText = () => { $('speedB').textContent = speed + 'x'; $('speedB').setAttribute('aria-label', 'Game speed ' + speed + ' times'); }; $('speedB').onclick = () => { speed = speed === 1 ? 2 : 1; speedText(); Sound.play('tap'); }; speedText();
const soundText = () => document.querySelectorAll('.snd').forEach(b => { b.textContent = Sound.on ? 'Sound on' : 'Sound off'; });
document.querySelectorAll('.snd').forEach(b => { b.onclick = () => { Sound.boot(); store.set('sound', Sound.toggle()); soundText(); }; }); Sound.toggle(store.get('sound', true)); soundText();
$('help').onclick = () => { seen = {}; store.set('hints', seen); $('help').textContent = 'Tips are back on'; };
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { if (!$('grow').hidden) $('later').click(); else pause(!paused); } else if (mode === 'play' && !paused) { if (cards[+k - 1]) cards[+k - 1][1].click(); if (k === 'g') openGrow(); if (k === 'v') autoToss(); if (k === 'b') $('wallB').click(); } });
document.addEventListener('visibilitychange', () => { Sound.hush(document.hidden); if (document.hidden) { pause(true); keepRun(); } });
document.addEventListener('dblclick', e => e.preventDefault());
new ResizeObserver(() => { View.layout($('sea'), $('stage')); if (!$('coast').hidden) openCoast(); }).observe($('stage')); View.layout($('sea'), $('stage'));

/* A new version of the page must not cost anyone their match. */
function boot(d) {
  track('app_open', { firstBoot: !localStorage.getItem('wrackline.coast') && !localStorage.getItem('wrackline.runs') });
  if (d && d.run && d.run.s) saved = d.run; // the browser can lag behind on what was just stored
  if (d && d.run && saved) { startRun(saved); requestAnimationFrame(tick); return; }
  if (d && d.s && d.s.v === 1) { d.s.v = 2; d.s.rules = Object.assign({}, Sim.RULES); d.s.tide.rip = 0; d.s.gull = null; d.beach = null; } // saved before beaches had rules
  if (d && typeof d.beach === 'number') d.beachId = Sim.COAST.filter(c => !c.boss)[d.beach]?.id; // saved before bosses joined the coast
  const bi = d ? Sim.COAST.findIndex(c => c.id === d.beachId) : -1;
  const who = d && (d.rival && d.rival.name ? d.rival : Sim.RIVALS.find(r => r.id === d.rival)); if (who && d.s && d.s.v === 2) { start(who, bi < 0 ? null : bi, d.day); s = d.s; foe = d.foe; buildHand(); pause(true); } else title();
  requestAnimationFrame(tick);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => (mode === 'play' && s.run ? (keepRun(), { run: saved }) : mode === 'play' && !s.over ? { s, foe, rival: rival.id === 'bot' ? rival : rival.id, beachId: beach === null ? null : Sim.COAST[beach].id, day } : {}));
window.Wrackline = { get s() { return s; }, get mode() { return mode; }, set speed(v) { speed = v; } };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
