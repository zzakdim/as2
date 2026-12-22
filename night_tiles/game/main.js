/* Night Tiles screens. The rules live in rules.js and run.js; this file shows them and passes taps along. */
(() => {
'use strict';
const R = Rules, $ = q => document.querySelector(q), app = $('#app'), main = $('#main'), sheet = $('#sheet'), fx = $('#fx');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(r => setTimeout(r, calm ? Math.min(ms, 60) : ms));
const fmt = n => (n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e7 ? (n / 1e6).toFixed(1) + 'M' : Math.round(n).toLocaleString('en-US')), mult = x => (Math.round(x * 100) / 100).toString();
const store = { get(k) { try { return JSON.parse(localStorage.getItem('nighttiles.' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('nighttiles.' + k) : localStorage.setItem('nighttiles.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const urls = {}, url = (key, make) => urls[key] || (urls[key] = make().toDataURL());
const img = (key, make, w, h, cls) => `<img class="px ${cls || ''}" src="${url(key, make)}" width="${w}" height="${h}" alt="" draggable="false">`;
const tileImg = (k, fin, w) => img('t' + k + (fin || ''), () => Art.tile(k, fin), w || 48, (w || 48) * 1.5), charmImg = (id, w) => img('c' + id, () => Art.charm(id), w || 56, w || 56), guestImg = (id, w) => img('g' + id, () => Art.guest(id), w || 68, w || 68), workImg = id => img('w' + id, () => Art.work(id), 56, 56), icon = (id, w) => img('i' + id, () => Art.icon(id), w || 30, w || 30, 'ic');
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let s = null, sel = new Set(), busy = false, fresh = new Set(), note = null, noteT = 0, skip = false;
const seatFace = (g, i) => (g === 'regular' ? 'regular' + (i % 3 + 1) : g);
document.querySelectorAll('[data-icon]').forEach(e => { e.outerHTML = icon(e.dataset.icon); });
const save = () => store.set('run', s && !s.over ? s : null);
const seen = store.get('seen') || {}; const learn = k => { if (!seen[k]) { seen[k] = 1; store.set('seen', seen); } };

/* ---------- the bar on top and the charm row ---------- */
function bar(paid) {
  $('#nightN').textContent = s.night; $('#coins').textContent = s.coins; const n = s.n, r = $('#rent');
  if (n) { const p = paid === undefined ? n.paid : paid; r.dataset.mode = p >= n.rent ? 'done' : 'on'; $('#rentF').style.width = Math.min(100, p / n.rent * 100) + '%'; $('#rentT').innerHTML = `<small>Rent</small> <b>${fmt(p)}</b> of <b>${fmt(n.rent)}</b>`; }
  else { r.dataset.mode = 'off'; $('#rentF').style.width = 0; const next = s.doors ? s.doors[0].rent : Run.rentFor(s.night); $('#rentT').innerHTML = `<small>Next rent</small> <b>${fmt(next)}</b>`; }
}
function charms() {
  const nap = s.n && s.n.nap; let h = ''; for (let i = 0; i < Run.SLOTS; i++) { const c = s.charms[i]; h += c ? `<button class="slot t${R.CHARMS[c].tier}${nap === c ? ' nap' : ''}" data-charm="${i}" data-id="${c}" aria-label="${R.CHARMS[c].name}">${charmImg(c)}${c === 'moon' ? `<em>x${mult(s.moon)}</em>` : ''}</button>` : '<span class="slot none"></span>'; }
  $('#charms').innerHTML = h;
}
$('#charms').onclick = e => {
  const b = e.target.closest('[data-charm]'); if (!b || busy) return; Sound.play('ui'); const i = +b.dataset.charm, id = s.charms[i], c = R.CHARMS[id], can = s.phase !== 'play';
  open(`<div class="row">${charmImg(id, 84)}<div><h2>${c.name}</h2><p class="tier">${TIER[c.tier]}</p></div></div><p>${c.text}</p>${id === 'moon' ? `<p>Now at x${mult(s.moon)}.</p>` : ''}${s.n && s.n.nap === id ? '<p>Doctor Doze has put it to sleep for this hand.</p>' : ''}<div class="btns">${can ? `<button class="btn" data-do="sell" data-i="${i}">Sell for ${Run.sellPrice(id)} ${icon('coin', 22)}</button>` : ''}<button class="btn go" data-do="close">Close</button></div>`);
};
const TIER = ['', 'Common charm', 'Fine charm', 'Rare charm'];

/* ---------- sheets ---------- */
function open(html, opts) { fx.innerHTML = ''; sheet.innerHTML = `<div class="card ${opts && opts.cls || ''}">${html}</div>`; sheet.hidden = false; sheet.dataset.lock = opts && opts.lock ? '1' : ''; }
function close() { sheet.hidden = true; sheet.innerHTML = ''; }
sheet.onclick = e => { if (e.target === sheet && !sheet.dataset.lock) { close(); return; } const b = e.target.closest('[data-do]'); if (b && !b.disabled) act(b.dataset.do, b.dataset, b); };
main.onclick = e => { if (busy) { skip = true; return; } const t = e.target.closest('[data-tile]'); if (t) return tapTile(+t.dataset.tile); const o = e.target.closest('[data-offer]'); if (o) return tapOffer(+o.dataset.offer); const b = e.target.closest('[data-do]'); if (b) { if (b.getAttribute('aria-disabled') === 'true') { Sound.play('no'); if (b.dataset.why) say(b.dataset.why); return; } act(b.dataset.do, b.dataset, b); } };
$('#menuB').onclick = () => { if (busy) return; Sound.play('ui'); menu(); };
function menu() {
  open(`<h2>Night Tiles</h2><div class="list"><button class="btn" data-do="book">${icon('book')} What pays</button><button class="btn" data-do="wall">${icon('wall')} Your wall of tiles</button><button class="btn" data-do="how">${icon('hand')} How to play</button><button class="btn" data-do="sound">Sound: ${Sound.on ? 'on' : 'off'}</button><button class="btn" data-do="quit">Leave the table</button></div><p class="dim">Your run is saved. You can carry on later.</p><div class="btns"><button class="btn go" data-do="close">Back to the game</button></div>`);
}
function how() {
  const T = (...k) => `<span class="ex">${k.map(x => tileImg(x, '', 32)).join('')}</span>`;
  open(`<h2>How to play</h2><div class="how"><p>${T(1, 2, 3)} <span><b>A run.</b> Three in a row, same suit.</span></p><p>${T(13, 13, 13)} <b>Three of a kind.</b></p><p>${T(31, 31)} <b>A pair.</b></p><p><b>Four sets and a pair</b> make a full hand, and that pays best by far.</p>
  <p>Tap tiles you don\u2019t need and <b>throw</b> them. You draw new ones, and it costs a cup of tea.</p><p>After every throw, each guest throws a tile too. If it finishes a set with two of yours, tap it to <b>grab</b> it. Runs can only be grabbed from the guest on your left.</p><p><b>Pay</b> whenever you like. A hand is worth its points times its fan. Make the rent before you run out of hands.</p></div><div class="btns"><button class="btn go" data-do="close">Got it</button></div>`, { cls: 'tall' });
}
const SHOW = { quiet: [1, 2, 3], simple: [2, 3, 4, 14, 14, 14], runs: [0, 1, 2, 11, 12, 13], straight: [9, 10, 11, 12, 13, 14, 15, 16, 17], mixed: [3, 4, 5, 31, 31, 31], pairs: [1, 1, 5, 5, 12, 12], threes: [4, 4, 4, 16, 16, 16], dragons: [31, 31, 31, 32, 32, 32, 33, 33], pure: [0, 0, 0, 3, 4, 5, 8, 8], honors: [27, 27, 27, 31, 31, 31], orphans: [0, 8, 9, 17, 27, 28, 31] };
function book() {
  const b = R.BASE, sets = [['Run', b.run, [3, 4, 5]], ['Three of a kind', b.three, [13, 13, 13]], ['Four of a kind', b.four, [31, 31, 31, 31]]], sp = s ? s.special : {};
  open(`<h2>What pays</h2><p>Every tile in a set or your pair pays its number in points. Winds and dragons pay 10. Points are then multiplied by fan. Every hand starts with 1 fan.</p>${sets.map(([n, v, k]) => `<div class="pat"><div><b>${n}</b><small>${v.p} more points</small></div><span class="ex">${k.map(x => tileImg(x, '', 24)).join('')}</span><strong>+${v.f}</strong></div>`).join('')}<div class="pat full"><div><b>Full hand</b><small>Four sets and a pair. ${R.FULL.p} more points</small></div><strong>+${R.FULL.f}</strong></div><h3>A full hand can also be</h3>${Object.entries(R.PATTERNS).map(([id, p]) => `<div class="pat"><div><b>${p.name}</b><small>${p.text}${sp[id] ? ` <i>Paid ${sp[id]}x</i>` : ''}</small></div><span class="ex">${SHOW[id].map(x => tileImg(x, '', 24)).join('')}</span><strong>+${p.f + R.GROW * (sp[id] || 0)}</strong></div>`).join('')}<p>Each time you pay with one of these, it is worth 1 more fan for the rest of the run.</p><div class="btns"><button class="btn go" data-do="close">Close</button></div>`, { cls: 'tall' });
}
function wall() {
  const live = s.n, list = live ? s.n.pile : s.wall, all = [...new Set(s.wall.map(t => t.k))].sort((a, b) => a - b), n = {}; for (const t of list) n[t.k] = (n[t.k] || 0) + 1; const special = s.wall.filter(t => t.fin);
  open(`<h2>${live ? 'Still in the wall' : 'Your wall'}</h2><p>${live ? `${list.length} tiles left to draw tonight. Thrown tiles come back when the wall runs out.` : `${list.length} tiles. The regulars throw these kinds too.`}</p><div class="wall">${all.map(k => `<span class="${n[k] ? '' : 'gone'}">${tileImg(k, '', 32)}<b>${n[k] || 0}</b></span>`).join('')}</div>${special.length ? `<h3>Carved tiles</h3><div class="wall">${special.map(t => `<span>${tileImg(t.k, t.fin, 32)}</span>`).join('')}</div>` : ''}<div class="btns"><button class="btn go" data-do="close">Close</button></div>`, { cls: 'tall' });
}

/* ---------- title ---------- */
function title() {
  s = null; app.dataset.screen = 'title'; close(); Sound.tense(false); const old = store.get('run'), best = store.get('best') || [], c = Art.scene(220, 250);
  main.innerHTML = `<div id="scene">${`<img class="px" src="${url('scene', () => c)}" alt="">`}<h1 aria-label="Night Tiles"><img class="px" src="${url('l1', () => Art.logo('NIGHT', 4))}" alt=""><img class="px" src="${url('l2', () => Art.logo('TILES', 4))}" alt=""></h1></div>
  <div id="start"><p>Build mahjong hands, pay the tea house rent, and stay open as many nights as you can.</p>${old ? `<button class="btn go big" data-do="resume">Carry on, night ${old.night}</button>` : ''}<button class="btn ${old ? '' : 'go big'}" data-do="cases">${old ? 'Start over' : 'Open the tea house'}</button><div class="two"><button class="btn" data-do="how">How to play</button><button class="btn" data-do="sound">Sound: ${Sound.on ? 'on' : 'off'}</button></div>${best.length ? `<p class="best">Best: <b>${best[0].nights} night${best[0].nights === 1 ? '' : 's'} paid</b>, best hand <b>${fmt(best[0].hand)}</b></p>` : ''}</div>`;
}
function cases() {
  const show = { garden: [2, 13, 31, 32], harbor: [15, 20, 27, 30], full: [4, 12, 24, 28, 33] };
  open(`<h2>Pick your case of tiles</h2>${store.get('run') ? '<p>This ends the run you have saved.</p>' : ''}${Object.entries(Run.CASES).map(([id, c]) => `<button class="pick" data-do="begin" data-id="${id}"><span class="ex">${show[id].map(k => tileImg(k, '', 32)).join('')}</span><span><b>${c.name}</b><small>${c.text}</small></span></button>`).join('')}<div class="btns"><button class="btn" data-do="close">Back</button></div>`);
}

/* ---------- which screen ---------- */
function show() {
  app.dataset.screen = s.phase; bar(); charms(); save();
  if (s.phase === 'door') door(); else if (s.phase === 'play') { play(); } else if (s.phase === 'bill') bill(); else if (s.phase === 'over') over(); else if (s.phase === 'gift') gift(); else if (s.phase === 'craft') craftScreen(); else if (s.phase === 'market') market();
}
function door() {
  const boss = Run.boss(s.night), d = s.doors; Sound.tense(boss); if (boss) Sound.play('boss');
  if (boss) { const q = R.DEMANDS[d[0].demand]; main.innerHTML = `<div class="doors boss"><p class="lead">The landlord is here tonight</p><button class="door big" data-do="enter" data-i="0">${guestImg(d[0].demand, 136)}<b>${q.name}</b><span class="demand">${q.text}</span><span class="owe">Rent <b>${fmt(d[0].rent)}</b></span><span class="btn go">Open the doors</span></button><p class="dim">Pay up and you get to pick a rare or fine charm.</p></div>`; return; }
  main.innerHTML = `<div class="doors"><p class="lead">Night ${s.night}. How busy do you want it?</p><button class="door" data-do="enter" data-i="0"><img class="px" src="${url('lan', () => Art.charm('lantern'))}" width="84" height="84" alt=""><span><b>Quiet night</b><span class="owe">Rent <b>${fmt(d[0].rent)}</b></span></span></button><button class="door hot" data-do="enter" data-i="1"><img class="px" src="${url('cra', () => Art.charm('cracker'))}" width="84" height="84" alt=""><span><b>Busy night</b><span class="owe">Rent <b>${fmt(d[1].rent)}</b></span><span class="prize">Prize: ${Run.PRIZES[d[1].prize]}</span></span></button>${s.night % 3 ? `<p class="dim">The landlord comes in ${3 - s.night % 3} night${3 - s.night % 3 === 1 ? '' : 's'}.</p>` : ''}</div>`;
}

/* ---------- playing ---------- */
function play() {
  Sound.tense(!!s.n.demand); sel.clear();
  main.innerHTML = `<div id="guests"></div><div id="table"><div id="laid"></div><div id="pay"><div class="name"><span id="what"></span><span id="pips"></span></div><div class="sum"><b id="pts">0</b><i>x</i><b id="fan">1</b><span id="tot"></span></div></div></div><div id="say" role="status"></div><div id="rack"></div><div id="act"><button class="btn" id="throwB" data-do="throw"></button><button class="btn go" id="payB" data-do="pay"></button></div>`;
  const D = s.n.demand && R.DEMANDS[s.n.demand]; if (D && !s.n.told) { say(`${D.name}: ${D.text}`, 5000); s.n.told = true; }
  fresh = new Set(s.n.rack.map(t => t.id)); Sound.play('deal', 14); draw();
}
function draw() {
  const n = s.n, v = Run.view(s); bar(); charms(); guests(); laid(v); pay(v); rack(v); buttons(v); hint(v); save();
}
function guests() {
  const n = s.n, list = n.offers.length ? n.offers : s.guests.slice(0, 3).concat(Run.has(s, 'stool') ? [s.guests[3] || 'regular'] : []).map((g, seat) => ({ guest: g, seat, empty: true })); const el = $('#guests'); el.className = 'n' + list.length;
  el.innerHTML = list.map((o, i) => { const G = Run.GUESTS[o.guest]; let mark = '', cls = ''; if (!o.empty && !o.gone) { const q = Run.options(s, i); if (q.some(x => x.better)) { cls = 'good'; mark = '<em>Grab</em>'; } } return `<button class="guest ${cls} ${o.gone ? 'gone' : ''}" data-offer="${i}" style="--i:${i}" aria-label="${G.name}${o.empty || o.gone ? '' : ' threw ' + R.name(o.k)}"><span class="who">${guestImg(seatFace(o.guest, o.seat))}${o.seat === 0 ? '<small>Left</small>' : ''}</span>${o.empty || o.gone ? '<span class="spot"></span>' : `<span class="threw ${o.n === 2 ? 'two' : ''} ${fresh.has(o.id) ? 'in' : ''}">${o.n === 2 ? tileImg(o.k) : ''}${tileImg(o.k)}${mark}</span>`}</button>`; }).join('');
}
function laid(v) { const l = s.n.laid, count = l.reduce((a, q) => a + q.tiles.length, 0), w = count > 9 ? 24 : 32; $('#laid').innerHTML = l.map((q, i) => `<span class="set ${q.type}" data-laid="${i}">${q.tiles.map(t => `<span data-in="${t.id}">${tileImg(t.k, t.fin, w)}</span>`).join('')}</span>`).join(''); $('#laid').hidden = !l.length; }
function pay(v) {
  const sets = v.laid.length + v.sets.length, full = v.full; $('#what').textContent = v.dead ? 'Only full hands pay tonight' : Run.title(v); $('#pay').className = full ? 'full' : '';
  $('#pips').innerHTML = v.special ? '' : [0, 1, 2, 3].map(i => `<i class="${i < sets ? 'on' : ''}"></i>`).join('') + `<i class="pair ${v.pair ? 'on' : ''}"></i>`; $('#pts').textContent = fmt(v.p); $('#fan').textContent = fmt(v.f) + (v.x > 1 ? ` x ${mult(v.x)}` : ''); $('#tot').textContent = '= ' + fmt(v.total); $('#pay').dataset.long = $('#fan').textContent.length + $('#pts').textContent.length + $('#tot').textContent.length > 17 ? '1' : '';
}
/* Groups first, then loose tiles in order. A set never breaks across the two rows. */
function rack(v) {
  const el = $('#rack'), W = el.clientWidth, tw = 48, groups = v.sets.map((q, i) => ({ c: 'g' + i, t: q.tiles })); if (v.pair) groups.push({ c: 'gp', t: v.pair.tiles }); if (v.special) groups.push(...v.special.tiles.map(t => ({ c: 'gp', t: [t] })));
  const loose = v.loose.slice().sort((a, b) => a.k - b.k).map(t => ({ c: '', t: [t] })), rows = [[], []], len = r => r.reduce((a, g) => a + g.t.length, 0), total = s.n.rack.length, half = Math.max(Math.ceil(total / 2), 5), max = Math.max(8, half);
  let r = 0; for (const g of groups.concat(loose)) { const cap = g.c ? max : half; if (r === 0 && len(rows[0]) + g.t.length > cap) { const q = g.c && groups.slice(groups.indexOf(g) + 1).find(x => !rows.some(y => y.includes(x)) && len(rows[0]) + x.t.length <= cap); if (q) rows[0].push(q); r = 1; } if (!rows.some(y => y.includes(g))) rows[r].push(g); }
  const pos = {}; rows.forEach((row, y) => { let gaps = 0; row.forEach((g, i) => { if (i && (g.c || row[i - 1].c)) gaps++; }); const c = len(row), gap = 6, step = Math.min(tw + 3, c > 1 ? (W - tw - gaps * gap) / (c - 1) : 0), wide = step * (c - 1) + tw + gaps * gap; let x = (W - wide) / 2; row.forEach((g, i) => { if (i && (g.c || row[i - 1].c)) x += gap; g.t.forEach(t => { pos[t.id] = { x, y: y * (innerHeight <= 650 ? 80 : 88) + 14, c: g.c, z: Math.round(x) }; x += step; }); }); });
  const have = {}; el.querySelectorAll('.tile').forEach(b => { have[b.dataset.tile] = b; }); let late = 0;
  for (const t of s.n.rack) { let b = have[t.id]; const p = pos[t.id], born = !b; if (born) { b = document.createElement('button'); b.dataset.tile = t.id; b.innerHTML = tileImg(t.k, t.fin); b.setAttribute('aria-label', R.name(t.k) + (t.fin ? ', ' + R.FINS[t.fin].name : '')); if (fresh.has(t.id) && !calm) { b.style.transform = `translate(${W - 40}px,-150px)`; b.style.opacity = 0; } el.append(b); void b.offsetWidth; } delete have[t.id];
    b.className = `tile ${p.c}${sel.has(t.id) ? ' up' : ''}${t.guest ? ' guest-tile' : ''}`; b.style.transitionDelay = born && fresh.has(t.id) ? late++ * 35 + 'ms' : '0ms'; b.style.opacity = ''; b.style.zIndex = p.z; b.style.transform = `translate(${p.x}px,${p.y - (sel.has(t.id) ? 14 : 0)}px)`; b.setAttribute('aria-pressed', sel.has(t.id)); }
  for (const k in have) have[k].remove(); fresh.clear();
}
function buttons(v) {
  const n = s.n, k = sel.size, lim = Run.limit(s), dry = !n.cups && !Run.free(s), th = $('#throwB'), pb = $('#payB'), four = Run.fours(s)[0];
  const cups = Array.from({ length: Math.min(12, n.cups) }, () => icon('tea', 22)).join('');
  th.innerHTML = `<b>${dry ? 'No tea left' : k ? `Throw ${k}` : 'Throw'}</b><small>${Run.free(s) ? 'This one is free' : `${icon('tea', 22)} ${n.cups} left`}</small>`; th.setAttribute('aria-disabled', !k || dry || busy); th.dataset.why = dry ? 'No tea left. Pay with what you have.' : `Tap up to ${lim} tiles to throw.`;
  const hits = n.paid + v.total >= n.rent; pb.innerHTML = `<b>${hits ? 'Pay the rent' : 'Pay hand'}</b><small>${icon('hand', 22)} ${n.hands} left</small>`; pb.classList.toggle('hot', hits); pb.setAttribute('aria-disabled', busy);
  let f = $('#fourB'); if (four && !busy) { if (!f) { f = document.createElement('button'); f.id = 'fourB'; f.className = 'btn'; f.dataset.do = 'four'; $('#say').after(f); } f.dataset.k = four[0].k; f.innerHTML = `Lay down four ${R.name(four[0].k)}, draw 1 more`; } else if (f) f.remove();
}
function say(t, ms) { note = t; clearTimeout(noteT); const e = $('#say'); if (e) e.textContent = t; noteT = setTimeout(() => { note = null; if (s && s.phase === 'play' && !busy) hint(Run.view(s)); }, ms || 3200); }
function hint(v) {
  const e = $('#say'); if (!e) return; if (note) { e.textContent = note; return; } const n = s.n, lim = Run.limit(s); let t = '';
  const good = n.offers.findIndex((o, i) => !o.gone && Run.options(s, i).some(q => q.better));
  if (n.paid + v.total >= n.rent) t = 'This hand covers the rent. Pay it!'; else if (good >= 0) t = `${Run.GUESTS[n.offers[good].guest].name} threw a tile you can use. Tap it.`; else if (v.full) t = 'A full hand! Pay it, or throw and hope for better.'; else if (!n.cups && !Run.free(s)) t = 'No tea left. Pay with what you have.';
  else if (Run.held(n) > Run.size(n)) t = 'You grabbed one extra, so your next throw draws one fewer.'; else if (!seen.threw) t = 'Tap the tiles you don\u2019t need, then Throw.'; else if ((seen.threw || 0) < 2 || !seen.full) t = 'Go for four sets and a pair.'; else t = `${fmt(n.rent - n.paid)} to go. Throw up to ${lim}.`;
  e.textContent = t;
}
function tapTile(id) { const b = main.querySelector(`[data-tile="${id}"]`); if (sel.has(id)) { sel.delete(id); Sound.play('untap'); } else if (sel.size >= Run.limit(s)) { Sound.play('no'); say(`${Run.limit(s)} tiles at most in one throw.`); shake(b); return; } else { sel.add(id); Sound.play('tap'); } const v = Run.view(s); rack(v); buttons(v); }
function shake(b) { if (b) b.animate([{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }], { duration: 180 }); }
async function toss() {
  const ids = [...sel]; if (!Run.canThrow(s, ids)) return; busy = true; learn('threw'); note = null; Sound.play('throw', ids.length);
  main.querySelectorAll('#guests .threw').forEach(e => e.classList.add('out'));
  ids.forEach((id, i) => { const b = main.querySelector(`[data-tile="${id}"]`); if (b) { b.style.transitionDelay = i * 40 + 'ms'; b.style.transform += ' translateY(-190px) rotate(' + (i * 37 % 40 - 20) + 'deg)'; b.style.opacity = 0; } });
  const got = Run.toss(s, ids); sel.clear(); fresh = new Set(got); save(); await wait(240 + ids.length * 30); const v = Run.view(s), offers = s.n.offers; ids.forEach(id => { const b = main.querySelector(`[data-tile="${id}"]`); if (b) b.remove(); });
  rack(v); pay(v); bar(); Sound.play('deal', got.length); await wait(160 + got.length * 40); offers.forEach(o => fresh.add(o.id)); guests(); fresh.clear(); offers.forEach((o, i) => setTimeout(() => Sound.play('guest'), i * 90)); await wait(200); busy = false; draw();
  if (v.full) cheer(v);
}
function cheer(v) { learn('full'); const p = $('#pay'); p.animate([{ scale: '1' }, { scale: '1.05' }, { scale: '1' }], { duration: 260 }); Sound.play('win'); }
function tapOffer(i) {
  const o = s.n.offers[i], g = o ? o.guest : s.guests[i] || 'regular', G = Run.GUESTS[g];
  if (!o || o.gone) { Sound.play('ui'); open(`<div class="row">${guestImg(seatFace(g, i), 102)}<div><h2>${G.name}</h2><p>${G.text}</p></div></div><p>${i === 0 ? 'Sits on your left, so you can grab runs from them as well as threes of a kind.' : 'You can grab a tile from them when you hold two the same, or when it finishes your whole hand.'}</p><div class="btns"><button class="btn go" data-do="close">Close</button></div>`); return; }
  const q = Run.options(s, i); if (!q.length) { Sound.play('no'); shake(main.querySelector(`[data-offer="${i}"]`)); say(s.n.demand === 'hush' ? 'Mister Hush: no grabbing tonight.' : `${G.name}: ${G.text} ${i === 0 || Run.ctx(s).on.ears ? 'Nothing here fits yet.' : `You need two ${R.name(o.k)} to grab this.`}`, 3600); return; }
  if (q.length === 1 && q[0].better) return take(i, q[0]);
  const now = Run.view(s); Sound.play('ui'); grabList = q; open(`<h2>Grab the ${R.name(o.k)}?</h2>${q.slice(0, 5).map((x, j) => `<button class="pick" data-do="take" data-i="${i}" data-j="${j}"><span class="ex">${x.type === 'finish' ? tileImg(o.k, '', 32) : x.as.map(k => tileImg(k, '', 32)).join('')}</span><span><b>${x.type === 'finish' ? 'Finish the hand' : { run: 'Run', three: 'Three of a kind', four: 'Four of a kind' }[x.type]}</b><small>Hand would pay ${fmt(x.view.total)}${x.view.total < now.total ? ', less than now' : ''}</small></span></button>`).join('')}<div class="btns"><button class="btn" data-do="close">Leave it</button></div>`);
}
let grabList = [];
async function take(i, q) {
  busy = true; const from = main.querySelector(`[data-offer="${i}"] .threw`), a = from && from.getBoundingClientRect(), got = Run.grab(s, i, q); learn('grab'); save(); Sound.play(q.type === 'four' ? 'four' : 'grab'); if (got.coins) { pop(a, `+${got.coins}`, 'coin'); Sound.play('coin'); } if (got.tea) pop(a, `+${got.tea} tea`, 'tea');
  sel.clear(); note = null; busy = false; draw(); const to = q.type === 'finish' ? $('#rack') : main.querySelector('.set:last-child'); if (to && a && !calm) { const b = to.getBoundingClientRect(); if (q.type !== 'finish') to.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(1.4)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.3,1.2)' }); }
  const v = Run.view(s); if (v.full) cheer(v);
}
function pop(r, text, cls) { if (!r) return; const e = document.createElement('div'), b = app.getBoundingClientRect(); e.className = 'pop ' + (cls || ''); e.textContent = text; e.style.left = Math.max(34, Math.min(b.width - 34, r.left + r.width / 2 - b.left)) + 'px'; e.style.top = r.top - b.top + 'px'; fx.append(e); setTimeout(() => e.remove(), 900); }

/* ---------- counting a hand up ---------- */
async function payHand() {
  const v = Run.view(s), c = Run.ctx(s), steps = R.explain(v, c), before = s.n.paid; busy = true; skip = false; sel.clear(); note = null; const wasCoins = s.coins, el = id => main.querySelector(`[data-tile="${id}"],[data-in="${id}"]`);
  rack(v); $('#say').textContent = v.full ? v.pats.length ? v.pats.map(p => R.PATTERNS[p].name).join(', ') : 'Full hand' : ''; $('#act').classList.add('off'); $('#pay').classList.add('count'); main.querySelectorAll('.guest').forEach(g => g.classList.add('idle')); $('#tot').textContent = '';
  Run.pay(s); const after = { n: s.n, phase: s.phase }; save();
  let p = 0, f = 1, x = 1, i = 0; const P = $('#pts'), F = $('#fan'), hop = (e, big) => e && e.animate([{ scale: '1' }, { scale: big ? '1.35' : '1.2' }, { scale: '1' }], { duration: 220, easing: 'ease-out' }), put = () => { P.textContent = fmt(p); F.textContent = fmt(f) + (x > 1 ? ` x ${mult(x)}` : ''); }; put();
  const pace = () => (skip ? 0 : Math.max(90, 340 - i * 14 - Math.max(0, steps.length - 14) * 8));
  for (const q of steps) {
    const ids = q.ids || []; p += q.p || 0; f += q.f || 0; if (q.x) x *= q.x; put(); i++;
    if (!skip) {
      if (q.kind === 'set' || q.kind === 'fin') { ids.forEach(id => { const e = el(id); if (e) e.animate([{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }], { duration: 240, easing: 'ease-out' }); }); const e = el(ids[Math.floor(ids.length / 2)]); if (e) pop(e.getBoundingClientRect(), q.void ? 'Nothing' : q.kind === 'fin' ? gain(q) : `+${fmt(q.p)}${q.f ? `, +${q.f} fan` : ''}`, q.void ? 'bad' : ''); Sound.play('step', i); }
      else if (q.kind === 'charm') { const b = $(`#charms [data-id="${q.id}"]`); if (b) { b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), 320); hop(b, true); const rr = b.getBoundingClientRect(); pop({ left: rr.left, width: rr.width, top: rr.bottom }, q.x ? `x${mult(q.x)}` : gain(q), q.x ? 'mult' : ''); } Sound.play(q.x ? 'mult' : 'charm', i); }
      else { pop($('#pay').getBoundingClientRect(), q.kind === 'full' ? `Full hand +${q.f} fan` : `${R.PATTERNS[q.id.slice(4)].name} +${q.f} fan`, 'mult'); Sound.play('charm', i); }
      hop(q.p ? P : F); if (q.x || q.f) hop(F, !!q.x); await wait(q.x ? pace() + 160 : q.kind === 'pat' || q.kind === 'full' ? pace() + 170 : pace());
    }
  }
  await wait(skip ? 60 : 260); $('#tot').textContent = '= ' + fmt(v.total); hop($('#tot'), true); Sound.play(v.total ? 'slam' : 'no'); if (v.full && !calm) { app.animate([{ translate: '0 0' }, { translate: '3px -3px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 180 }); }
  if (s.coins > wasCoins && v.coins) { pop($('#purse').getBoundingClientRect(), `+${v.coins}`, 'coin'); Sound.play('coin'); }
  const t0 = performance.now(), dur = calm || skip ? 120 : 620; await new Promise(done => { (function run(t) { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3), now = before + v.total * Math.max(0, e); rentAt(now, after.n.rent); if (k < 1) requestAnimationFrame(run); else done(); })(t0); });
  if (v.full) learn('full'); await wait(skip ? 100 : 420); busy = false; skip = false;
  if (s.phase === 'play') { main.querySelectorAll('.tile').forEach((b, j) => { b.style.transitionDelay = j * 12 + 'ms'; b.style.opacity = 0; }); await wait(200); play(); } else show();
}
const gain = q => [q.p ? `+${fmt(q.p)}` : '', q.f ? `+${q.f} fan` : '', q.coins ? `+${q.coins} coin${q.coins > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
function rentAt(p, rent) { $('#rentF').style.width = Math.min(100, p / rent * 100) + '%'; $('#rent').dataset.mode = p >= rent ? 'done' : 'on'; $('#rentT').innerHTML = `<small>Rent</small> <b>${fmt(p)}</b> of <b>${fmt(rent)}</b>`; }

/* ---------- after the night ---------- */
function bill() {
  const n = s.n, last = s.night === Run.LAST; Sound.play('win'); main.innerHTML = '<div class="hold"></div>'; learn('night');
  open(`${last ? '<h2>The tea house is yours!</h2><p>Twelve nights paid. You can stop here a winner, or stay open and see how far you get. The rent climbs faster from now on.</p>' : `<h2>Rent paid</h2>`}<p class="big2"><b>${fmt(n.paid)}</b> of ${fmt(n.rent)}</p><div class="bill">${n.bill.map(b => `<div><span>${b[0]}</span><b>+${b[1]} ${icon('coin', 22)}</b></div>`).join('')}<div class="sum2"><span>In your purse</span><b>${s.coins} ${icon('coin', 22)}</b></div></div><div class="btns">${last ? '<button class="btn" data-do="retire">Stop here</button>' : ''}<button class="btn go" data-do="market">To the night market</button></div>`, { lock: true });
}
function record() { const l = store.get('best') || [], nights = s.over ? s.night - 1 : s.night; l.push({ nights, hand: s.stats.best, box: s.box }); l.sort((a, b) => b.nights - a.nights || b.hand - a.hand); store.set('best', l.slice(0, 10)); return l.indexOf(l.find(q => q.nights === nights && q.hand === s.stats.best)); }
function over(won) {
  const place = record(), n = s.n, nights = won ? s.night : s.night - 1; store.set('run', null); Sound.play(won ? 'win' : 'lose'); main.innerHTML = '<div class="hold"></div>';
  open(`<h2>${won ? 'A tea house of your own' : 'The doors close'}</h2><p>${won ? 'You paid every night and walked away a winner.' : `You made ${fmt(n.paid)} of ${fmt(n.rent)}.`}</p><p class="big2"><b>${nights}</b> night${nights === 1 ? '' : 's'} paid${place === 0 && nights ? ' <i>Your best yet</i>' : ''}</p><div class="bill"><div><span>Best hand</span><b>${fmt(s.stats.best)}</b></div>${s.stats.bestName ? `<div><span></span><b>${s.stats.bestName}</b></div>` : ''}<div><span>Full hands</span><b>${s.stats.full} of ${s.stats.hands}</b></div><div><span>Tiles grabbed</span><b>${s.stats.grabs}</b></div></div>${s.charms.length ? `<div class="had">${s.charms.map(c => charmImg(c, 56)).join('')}</div>` : ''}<div class="btns"><button class="btn" data-do="title">Home</button><button class="btn go" data-do="cases">Open again</button></div>`, { lock: true });
}
const stall = (pic, name, text, price, attrs, tag) => `<button class="stall" ${attrs}>${pic}<span><b>${name}</b><small>${text}</small></span>${price === null ? '' : `<em>${price}${price === 'Sold' ? '' : ' ' + icon('coin', 22)}</em>`}${tag || ''}</button>`;
function buyable(cost, sold) { return sold ? 'aria-disabled="true" data-sold="1"' : s.coins < cost ? `aria-disabled="true" data-why="That costs ${cost} coins."` : ''; }
function market() {
  const m = s.market; Sound.tense(false); const g = m.guest, G = g && Run.GUESTS[g.id], y = main.scrollTop;
  main.innerHTML = `<div class="market"><h2>Night market</h2>${m.charms.map((c, i) => stall(charmImg(c.id), R.CHARMS[c.id].name, R.CHARMS[c.id].text, c.sold ? 'Sold' : c.cost, `data-do="buy" data-i="${i}" ${buyable(c.cost, c.sold)}`).replace('class="stall"', `class="stall t${R.CHARMS[c.id].tier}"`)).join('')}<button class="btn slim" data-do="reroll" ${buyable(Run.rerollCost(s))}>${icon('dice', 22)} New charms, ${Run.rerollCost(s)} coins</button>${g ? stall(guestImg(g.id, 56), G.name, `${G.text} Takes a seat at your table.`, g.sold ? 'Sold' : g.cost, `data-do="hire" ${buyable(g.cost, g.sold)}`) : ''}${m.crafts.map((c, i) => stall(workImg(c.id), Run.CRAFTS[c.id].name, Run.CRAFTS[c.id].text.replace('{suit}', R.SUITS[c.suit]), c.sold ? 'Sold' : c.cost, `data-do="craft" data-i="${i}" ${buyable(c.cost, c.sold)}`)).join('')}<div class="two"><button class="btn slim" data-do="wall">${icon('wall', 22)} Your wall</button><button class="btn slim" data-do="book">${icon('book', 22)} What pays</button></div></div><div class="foot"><p id="say"></p><button class="btn go big" data-do="leave">Open for night ${s.night}</button></div>`;
  main.scrollTop = y;
}
function gift() {
  const full = s.charms.length >= Run.SLOTS; main.innerHTML = `<div class="market"><h2>${s.gift.rare ? 'The landlord leaves a gift' : 'Your busy night prize'}</h2><p class="lead">${full ? 'You have five charms, the most you can hold. Tap one above to sell it if you want one of these.' : 'Pick one.'}</p>${s.gift.cards.map((id, i) => stall(charmImg(id), R.CHARMS[id].name, R.CHARMS[id].text, null, `data-do="gift" data-i="${i}" ${full ? 'aria-disabled="true" data-why="Sell a charm first. Tap one above."' : ''}`).replace('class="stall"', `class="stall t${R.CHARMS[id].tier}"`)).join('')}</div><div class="foot"><p id="say"></p><button class="btn" data-do="gift" data-i="-1">Take 4 coins instead</button></div>`;
}
function craftScreen() {
  const c = s.craft, C = Run.CRAFTS[c.id]; sel.clear(); const l = c.tiles.map(id => s.wall.find(t => t.id === id)).filter(Boolean);
  main.innerHTML = `<div class="market"><h2>${C.name}</h2><p class="lead">${C.text.replace('{suit}', R.SUITS[c.suit])}</p><div id="bench">${l.map(t => `<button class="bt" data-do="mark" data-id="${t.id}" aria-label="${R.name(t.k)}">${tileImg(t.k, t.fin)}</button>`).join('')}</div></div><div class="foot"><p id="say">These ten came from your wall.</p><button class="btn go big" id="doneB" data-do="carve">Leave them as they are</button></div>`;
}
function seats() {
  const g = s.market.guest; open(`<div class="row">${guestImg(g.id, 102)}<div><h2>${Run.GUESTS[g.id].name}</h2><p>${Run.GUESTS[g.id].text}</p></div></div><p>Whose seat do they take?</p>${s.guests.concat(s.guests.length < 4 && Run.has(s, 'stool') ? ['regular'] : []).map((x, i) => `<button class="pick" data-do="seat" data-i="${i}">${guestImg(seatFace(x, i), 68)}<span><b>${Run.GUESTS[x].name}</b><small>${i === 0 ? 'On your left. You can grab runs from this seat.' : Run.GUESTS[x].text}</small></span></button>`).join('')}<div class="btns"><button class="btn" data-do="close">Not now</button></div>`);
}

/* ---------- every button ---------- */
function act(what, d) {
  Sound.boot(); const i = d.i === undefined ? 0 : +d.i;
  if (busy) { skip = true; return; }
  switch (what) {
    case 'close': Sound.play('ui'); close(); if (s && s.phase === 'over') title(); break;
    case 'book': Sound.play('ui'); book(); break; case 'wall': Sound.play('ui'); wall(); break; case 'how': Sound.play('ui'); how(); break;
    case 'sound': Sound.toggle(); Sound.play('ui'); if (s) menu(); else title(); break;
    case 'quit': case 'title': Sound.play('ui'); title(); break;
    case 'cases': Sound.play('ui'); cases(); break;
    case 'resume': Sound.play('ui'); s = store.get('run'); if (!s) return title(); close(); show(); break;
    case 'begin': close(); s = Run.create((Math.random() * 2 ** 31) | 0, d.id); Sound.play('gong'); show(); if (!seen.how) { learn('how'); how(); } break;
    case 'enter': if (Run.enter(s, i)) { Sound.play('ui'); show(); } break;
    case 'throw': toss(); break; case 'pay': payHand(); break;
    case 'four': { const got = Run.layFour(s, +d.k); if (got) { fresh = new Set(got); sel.clear(); Sound.play('four'); draw(); } break; }
    case 'take': close(); take(i, grabList[+d.j]); break;
    case 'sell': if (Run.sell(s, i)) { Sound.play('coin'); close(); show(); } break;
    case 'market': close(); Run.toMarket(s); Sound.play('ui'); show(); main.scrollTop = 0; break; case 'retire': s.phase = 'over'; over(true); break;
    case 'buy': if (s.charms.length >= Run.SLOTS) { Sound.play('no'); say('Five charms is the most you can hold. Tap one above to sell it.', 4200); break; } if (Run.buyCharm(s, i)) { Sound.play('buy'); show(); hopLast(); } break;
    case 'reroll': if (Run.reroll(s)) { Sound.play('throw', 3); show(); } break;
    case 'hire': Sound.play('ui'); seats(); break; case 'seat': if (Run.buyGuest(s, i)) { Sound.play('buy'); close(); show(); } break;
    case 'craft': if (Run.buyCraft(s, i)) { Sound.play('buy'); show(); } break;
    case 'mark': { const id = +d.id, n = Run.CRAFTS[s.craft.id].n, el = main.querySelector(`.bt[data-id="${id}"]`); if (sel.has(id)) sel.delete(id); else { if (sel.size >= n) { if (n > 1) { Sound.play('no'); shake(el); break; } main.querySelectorAll('.bt.up').forEach(b => b.classList.remove('up')); sel.clear(); } sel.add(id); } el.classList.toggle('up', sel.has(id)); Sound.play('tap'); $('#doneB').textContent = sel.size ? `${{ chisel: 'Remove', mold: 'Copy', paint: 'Paint' }[s.craft.id] || 'Finish'} ${sel.size} tile${sel.size > 1 ? 's' : ''}` : 'Leave them as they are'; break; }
    case 'carve': { const n = sel.size; Run.craft(s, [...sel]); sel.clear(); Sound.play(n ? 'four' : 'ui'); show(); break; }
    case 'gift': if (Run.takeGift(s, i < 0 ? null : i)) { Sound.play(i < 0 ? 'coin' : 'buy'); show(); hopLast(); } break;
    case 'leave': Run.leave(s); Sound.play('gong'); show(); main.scrollTop = 0; break;
  }
}
function hopLast() { const l = document.querySelectorAll('#charms [data-charm]'), b = l[l.length - 1]; if (b) b.animate([{ scale: '1.5' }, { scale: '1' }], { duration: 260, easing: 'ease-out' }); }
document.addEventListener('pointerdown', () => Sound.boot(), { capture: true }); document.addEventListener('visibilitychange', () => Sound.hush(document.hidden));
addEventListener('resize', () => { if (s && s.phase === 'play' && !busy && $('#rack')) rack(Run.view(s)); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden && !sheet.dataset.lock) close(); });
window.__nt = { get s() { return s; }, set(v) { s = v; close(); show(); }, get busy() { return busy; } };
title();
})();
