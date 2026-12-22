/* Wrackline screens, buttons and the game loop. */
{
const $ = id => document.getElementById(id), U = Sim.UNITS;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const TIDE_WORD = { swept: 'Swept by tide', holds: 'Holds in tide', swims: 'Swims in tide', flies: 'Flies over tide' };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('wrackline.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('wrackline.' + k, JSON.stringify(v)); } catch {} } };
let beach = null, day = null, days = store.get('days', {}), close = store.get('close', {}), chosen = store.get('keeps', {});
let coast = store.get('coast', {});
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
function demo() { s = Sim.create(newSeed(), { rules: { pool: pool() } }); const b = { smart: 1, greed: 0.6, think: 0.6 }; me = Sim.brain(b, null); foe = Sim.brain(b, null); View.reset(); }
function title() { mode = 'title'; paused = false; demo(); show('title'); document.body.dataset.mode = 'title'; Sound.mood({ play: false, king: false, level: 1 }); drawRecords();
  const i = nextBeach(); $('nextN').textContent = Object.keys(coast).length ? 'Continue' : 'Play'; $('nextS').textContent = `Beach ${i + 1}, ${Sim.COAST[i].name}`;
  const d = days[today()], k = unpicked(), n = streak(); $('dayS').textContent = d?.m ? `Won, ${n} in a row` : n ? `Keep ${n} in a row` : 'New today'; $('keepS').textContent = k ? 'Shelf ready' : `${points()} stars`; $('toKeeps').classList.toggle('ready', k > 0); }
function start(r, b, d) {
  beach = b ?? null; day = d ?? null; rival = r;
  s = day ? Sim.dailyMatch(day).s : beach === null ? Sim.create(newSeed(), { mult1: r.mult, perks: perks(), rules: { pool: pool() } }) : Sim.beachMatch(beach, newSeed(), pool(), perks()).s; foe = Sim.brain(r); me = null; mode = 'play'; paused = false; acc = 0; View.reset();
  document.body.dataset.mode = 'play'; $('foe').textContent = r.name; buildHand(); $('wallC').textContent = Sim.cost(s, 'breakwater', 0); show(null);
  Sound.mood({ play: true, king: false, level: 0 }); hint('start', 'Tap Nipper to send a crab up the beach.');
  if (beach) say(Sim.COAST[beach].twist, 4.5); if (day) say(`Today: ${Sim.daily(day).twists.join(' and ').toLowerCase()}.`, 4.5);
}
function finish() {
  mode = 'over'; const won = s.over.winner === 0, st = s.sides[0].stats, rec = store.get('best', {}); let best = false, news = null;
  const info = day && Sim.daily(day), mask = day ? Sim.starsFor(s, info.par) : beach === null ? 0 : Sim.stars(s, beach), here = Sim.COAST[beach], had = unpicked(); let near = false;
  if (day) { const old = days[day] || { m: 0, t: 0, n: 0 }, better = won && (!old.m || bits(mask) > bits(old.m) || (bits(mask) === bits(old.m) && s.t < old.t)); days[day] = better ? { m: mask, t: Math.round(s.t), n: old.n + 1 } : { ...old, n: old.n + 1 }; store.set('days', days); }
  if (here && !won && !coast[here.id] && !close[here.id] && s.sides[1].hp < s.sides[1].max / 2) { near = true; close[here.id] = 1; store.set('close', close); }
  if (here && mask) { if (here.unlock && !coast[here.id]) news = here.unlock; coast[here.id] = (coast[here.id] || 0) | mask; store.set('coast', coast); }
  if (beach === null && !day && won && (!rec[rival.id] || s.t < rec[rival.id])) { best = true; rec[rival.id] = Math.round(s.t); store.set('best', rec); }
  Sound.play(won ? 'win' : 'lose'); Sound.mood({ play: false, king: false });
  setTimeout(() => { if (mode !== 'over') return;
    $('ovT').textContent = won ? 'The beach is yours' : 'Your castle washed away';
    $('ovP').textContent = won ? `${rival.name} is heading back out to sea.${best ? ' That is your fastest win here.' : ''}` : `${rival.name} holds the sand this time. ${near ? 'It was close, so you earned a star toward your keepsakes.' : 'Try saving a Breakwater for the big tides.'}`;
    if (unpicked() > had) $('ovP').textContent += ' A new keepsake shelf is open.';
    $('ovShare').hidden = !day || !won; if (day && won) { $('shareT').textContent = shareText(info, mask); $('shareB').textContent = 'Copy result'; }
    $('ovS').replaceChildren(...[['Time', clockText(s.t)], ['Creatures sent', st.sent], ['Shells found', st.loot], ['Swept home', st.swept]].map(([k, v]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', k)); return d; }));
    $('ovStars').replaceChildren(...(beach === null && !day ? [] : starRow(mask, 4)));
    $('ovU').replaceChildren(...(news ? [creature(news, 'New creature')] : []));
    const last = beach === Sim.COAST.length - 1; if (won && last) { $('ovT').textContent = 'The whole coast is yours'; }
    $('ovNext').hidden = beach === null || !won || last; $('home').textContent = day ? 'Back' : beach === null ? 'Choose a rival' : 'Coast map';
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
const SCREENS = ['title', 'keeps', 'daily', 'quick', 'coast', 'book', 'brief', 'over', 'grow', 'pause'];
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
function pause(v) { if (mode !== 'play') return; if (!$('grow').hidden) return; paused = v; show(v ? 'pause' : null); }
function drawRecords() { const rec = store.get('best', {}); document.querySelectorAll('[data-rival]').forEach(b => { const r = rec[b.dataset.rival]; b.querySelector('i').textContent = r ? 'Best ' + clockText(r) : ''; }); }

/* ---------- hand ---------- */
function buildHand() {
  const p = s.sides[0]; cards = [];
  $('hand').replaceChildren(...Array.from({ length: 5 }, (_, i) => {
    const type = p.hand[i];
    if (!type) { const b = el('button', 'card empty'); b.append(el('small', '', Sim.GROW[i - 2].name)); b.disabled = true; return b; }
    const b = el('button', 'card'), d = U[type]; b.append(el('em'), spritePic(type), el('b', '', d.name), el('span', 'cost', Sim.cost(s, type, 0)));
    b.setAttribute('aria-label', `Send ${d.name}, ${Sim.cost(s, type)} shells. ${d.blurb} ${TIDE_WORD[d.tide]}.`); b.onclick = () => order(type, b); cards.push([type, b]); return b;
  }));
}
function nope(b) { Sound.play('no'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); }
function order(type, b) {
  if (mode !== 'play' || paused) return; const why = Sim.whyNot(s, 0, type);
  if (why) { nope(b); if (why === 'full') say(`The beach is full. ${Sim.CAP} creatures at most.`); if (why === 'empty') say('Send a creature first. The wall goes up in front of it.'); return; }
  Sim.send(s, 0, type); if (navigator.vibrate) navigator.vibrate(8);
}
function openGrow() {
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
  if (t.phase === 'low' && t.left < 9) hint('tide', s.rules.rip ? 'The arrows show which way the current will drag small creatures.' : 'The dashed lines show how far the next tide will reach.');
  if (t.phase === 'low' && t.left < 5 && Sim.whyNot(s, 0, 'breakwater') === null && t.n > 0) hint('wall', 'A Breakwater keeps the creatures behind it safe from the tide.');
  if (t.phase === 'low' && t.n > 0 && s.loot.length > 5) hint('loot', 'Whoever walks over the shells keeps them. Get there first.');
  if (Sim.canGrow(s, 0)) hint('grow', 'You can raise your castle. Pick a new creature to join you.');
  if (Sim.isKing(s) && t.left < 14) hint('king', 'King tide: it batters both castles. The healthier one outlasts it.');
}
function react() {
  for (const e of s.ev) {
    if (mode === 'title') continue;
    if (e.k === 'send') Sound.play(e.type === 'breakwater' ? 'wood' : e.side ? 'drop' : 'send');
    else if (e.k === 'grow') { Sound.play('grow'); if (e.side) say(`${rival.name} grew a ${Sim.GROW[s.sides[1].tier - 1].name}. ${U[e.type].name} joins their side.`, 3.5); Sound.mood({ level: Math.max(s.sides[0].tier, s.sides[1].tier) }); }
    else if (e.k === 'rise') { Sound.play(e.king ? 'king' : 'rise'); if (e.king) Sound.mood({ king: true }); }
    else if (e.k === 'hit') Sound.play(e.type === 'squirt' || e.type === 'jet' ? 'drop' : 'hit');
    else if (e.k === 'pick') { if (!e.side) Sound.play('pick'); }
    else if (['boom', 'wall', 'die', 'swept', 'gull', 'heal', 'crack', 'snatch'].includes(e.k)) Sound.play(e.k);
    else if (e.k === 'tell') { Sound.play('tell'); say(`${Sim.BOSS[e.kind].name}!`, 1.8); }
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
  const p = s.sides[0]; txt('shells', String(Math.floor(p.shells))); txt('rate', '+' + (Sim.INCOME.base + Sim.INCOME.tier * p.tier).toFixed(1) + '/s');
  const state = (b, type) => { const d = U[type], cd = Math.max(0, p.cds[type] || 0); b.classList.toggle('poor', p.shells < Sim.cost(s, type, 0) || (type === 'breakwater' && Sim.whyNot(s, 0, type) === 'empty')); b.querySelector('em').style.height = Math.min(100, cd / d.cd * 100) + '%'; };
  for (const [type, b] of cards) state(b, type); state($('wallB'), 'breakwater');
  const g = Sim.GROW[p.tier], gb = $('growB'); gb.classList.toggle('ready', !!g && p.shells >= Sim.growCost(s, 0));
  txt('grN', g ? g.name : 'Fully grown'); txt('grK', g ? String(Sim.growCost(s, 0)) : ''); $('grK').hidden = !g; $('grF').style.width = g ? Math.min(100, p.shells / Sim.growCost(s, 0) * 100) + '%' : '100%';
}

function tick(now) {
  requestAnimationFrame(tick); const dt = Math.min(0.1, (now - lastT) / 1000 || 0); lastT = now;
  if (!paused) {
    acc += dt * (mode === 'play' ? speed : 1);
    while (acc >= Sim.DT) { acc -= Sim.DT; if (me) Sim.think(s, 0, me); Sim.think(s, 1, foe); Sim.step(s); View.events(s); react(); s.ev.length = 0; }
    if (mode === 'title' && s.over && s.over.age > 3) demo();
    if (mode === 'play') { hints(); if (bubbleT > 0 && (bubbleT -= dt) <= 0) $('bubble').classList.remove('on'); }
  }
  View.draw(s, paused ? 0 : dt); hud(); Sound.surf(paused ? -10 : s.tide.level);
}

/* ---------- wiring ---------- */
$('logo').append(pic(Art.logo('WRACKLINE'), 2)); $('wallB').prepend(spritePic('breakwater')); $('shellI').append(pic(Art.bit('shell0'), 2)); $('tideI').append(pic(Art.icon('wave'), 1.34));
document.querySelectorAll('.cost,#grK').forEach(e => e.classList.add('cost'));
$('rivals').replaceChildren(...Sim.RIVALS.map(r => { const b = el('button', 'rival ' + r.id); b.dataset.rival = r.id; b.append(pic(Art.sprite(FACE[r.id], 1, 0, true), 1.34), el('b', '', r.name), el('span', '', r.mood), el('i')); b.onclick = () => { Sound.boot(); Sound.play('tap'); start(r); }; return b; }));
$('growB').onclick = openGrow; $('wallB').onclick = () => order('breakwater', $('wallB'));
$('pauseB').onclick = () => { Sound.play('tap'); pause(true); }; $('resume').onclick = () => pause(false);
$('restart').onclick = () => start(rival, beach, day); $('quit').onclick = title; $('again').onclick = () => start(rival, beach, day);
const leave = to => { title(); to(); }; $('home').onclick = () => leave(day ? openDaily : beach === null ? () => show('quick') : openCoast); $('ovNext').onclick = () => { const i = beach + 1; leave(() => { openCoast(); openBrief(i); }); };
$('next').onclick = () => { Sound.boot(); Sound.play('tap'); openBrief(nextBeach()); }; $('toCoast').onclick = openCoast; $('toQuick').onclick = () => show('quick'); $('toBook').onclick = openBook; $('toDaily').onclick = openDaily; $('toKeeps').onclick = openKeeps;
$('shareB').onclick = () => { const done = t => { $('shareB').textContent = t; }; try { navigator.clipboard.writeText($('shareT').textContent).then(() => done('Copied'), () => done('Hold the text to copy it')); } catch { done('Hold the text to copy it'); } };
$('wallB').querySelector('.cost').id = 'wallC'; $('brNo').onclick = openCoast;
document.querySelectorAll('.home').forEach(b => { b.onclick = () => title(); });
$('later').onclick = () => { paused = false; show(null); };
const speedText = () => { $('speedB').textContent = speed + 'x'; $('speedB').setAttribute('aria-label', 'Game speed ' + speed + ' times'); }; $('speedB').onclick = () => { speed = speed === 1 ? 2 : 1; speedText(); Sound.play('tap'); }; speedText();
const soundText = () => document.querySelectorAll('.snd').forEach(b => { b.textContent = Sound.on ? 'Sound on' : 'Sound off'; });
document.querySelectorAll('.snd').forEach(b => { b.onclick = () => { Sound.boot(); store.set('sound', Sound.toggle()); soundText(); }; }); Sound.toggle(store.get('sound', true)); soundText();
$('help').onclick = () => { seen = {}; store.set('hints', seen); $('help').textContent = 'Tips are back on'; };
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase();
  if (k === 'escape' || k === 'p') { if (!$('grow').hidden) $('later').click(); else pause(!paused); } else if (mode === 'play' && !paused) { if (cards[+k - 1]) cards[+k - 1][1].click(); if (k === 'g') openGrow(); if (k === 'b') $('wallB').click(); } });
document.addEventListener('visibilitychange', () => { Sound.hush(document.hidden); if (document.hidden) pause(true); });
document.addEventListener('dblclick', e => e.preventDefault());
new ResizeObserver(() => { View.layout($('sea'), $('stage')); if (!$('coast').hidden) openCoast(); }).observe($('stage')); View.layout($('sea'), $('stage'));

/* A new version of the page must not cost anyone their match. */
function boot(d) {
  if (d && d.s && d.s.v === 1) { d.s.v = 2; d.s.rules = Object.assign({}, Sim.RULES); d.s.tide.rip = 0; d.s.gull = null; d.beach = null; } // saved before beaches had rules
  if (d && typeof d.beach === 'number') d.beachId = Sim.COAST.filter(c => !c.boss)[d.beach]?.id; // saved before bosses joined the coast
  const bi = d ? Sim.COAST.findIndex(c => c.id === d.beachId) : -1;
  if (d && d.s && d.s.v === 2 && Sim.RIVALS.some(r => r.id === d.rival)) { start(Sim.RIVALS.find(r => r.id === d.rival), bi < 0 ? null : bi, d.day); s = d.s; foe = d.foe; buildHand(); pause(true); } else title();
  requestAnimationFrame(tick);
}
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => (mode === 'play' && !s.over ? { s, foe, rival: rival.id, beachId: beach === null ? null : Sim.COAST[beach].id, day } : {}));
window.Wrackline = { get s() { return s; }, get mode() { return mode; }, set speed(v) { speed = v; } };
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
