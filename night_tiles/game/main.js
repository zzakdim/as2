/* Night Tiles: taps, saving, the counting show and the lesson. The rules live in run.js; this file only calls them. */
(function () {
'use strict';
const D = window.Data, R = window.Rules, Run = window.Run, U = window.UI, X = window.Screens, Sound = window.Sound, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const { tile, flat, charm, btn, plural, big, short, fan } = U, Q = new URLSearchParams(location.search);

/* ---------- saving ---------- */
const KEY = 'nighttiles.v2', blank = () => ({ v: 2, run: null, day: null, cur: 'run', dev: false, set: { fast: false }, meta: { runs: 0, wins: 0, beaten: 0, far: 0, lamp: 0, found: {}, pats: {}, lords: {}, open: [], daily: {}, best: 0, lesson: false } });
let sv = blank(); try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 2) { sv = { ...blank(), ...o, set: { ...blank().set, ...o.set }, meta: { ...blank().meta, ...o.meta } }; for (const k of ['run', 'day']) if (sv[k]) Run.wake(sv[k]); } } catch { /* a fresh start */ }
if (Q.has('dev')) sv.dev = true;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch { /* private mode */ } };

/* ---------- state ---------- */
let s = null, screen = 'title', busy = false, skip = false, sheet = null, lidTaps = 0, tab = 'charms', step = 0, news = [];
const u = { sel: [], mode: null, box: 'garden', lamp: 0, rule: null };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || Q.has('quick'), wait = ms => new Promise(r => setTimeout(r, skip ? 0 : still ? Math.min(ms, 12) : sv.set.fast ? ms * 0.5 : ms));
const day = () => { const d = new Date(), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; let h = 2166136261; for (const c of 'night' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h >>>= 0; const boxes = Object.keys(D.CASES), rules = [null, null, ...Object.keys(D.HOUSERULES)]; return { key, seed: h & 0x7fffffff, box: boxes[h % boxes.length], rule: rules[(h >>> 8) % rules.length] }; };

/* What the player has opened up so far */
const GATES = {
  box: { garden: [() => true, ''], harbor: [m => m.beaten >= 1, 'Beat a landlord to open it.'], short: [m => m.far >= 3, 'Reach round 3 to open it.'], trade: [m => m.far >= 4, 'Reach round 4 to open it.'], teller: [m => Object.keys(m.pats).length >= 6, 'Pay with 6 different patterns to open it.'], full: [m => m.wins >= 1, 'Win a run to open it.'] }
};
const open = { box: b => sv.dev || GATES.box[b][0](sv.meta), how: b => GATES.box[b][1], get lamp() { return sv.dev ? 3 : sv.meta.lamp; }, get rules() { return sv.dev || sv.meta.beaten > 0; } };
function checkNews() {
  const m = sv.meta, l = []; for (const b in GATES.box) if (GATES.box[b][0](m)) l.push(['box:' + b, D.CASES[b].name]); if (m.beaten) l.push(['rules', 'House rules']); for (let i = 1; i <= m.lamp; i++) l.push(['lamp:' + i, D.LANTERNS[i].name]); if (m.runs) l.push(['daily', 'Tonight’s table: the same tiles for everyone, new every day']);
  for (const [k, n] of l) if (!m.open.includes(k)) { m.open.push(k); if (k !== 'box:garden') news.push(n); }
}

/* ---------- drawing ---------- */
const stage = $('#stage'), scr = $('#scr'), fx = $('#fx'); let Z = 1;
function fit() { const w = innerWidth, h = innerHeight; Z = Math.min(w / 390, h / 700); const H = Math.min(860, h / Z); stage.style.setProperty('--h', H + 'px'); stage.style.setProperty('--k', Math.max(0, Math.min(1, (H - 700) / 144)).toFixed(3)); stage.style.setProperty('--lw', Math.min(340, (H - 330) / 1.0941) + 'px'); stage.style.transform = `translate(${(w - 390 * Z) / 2}px,${Math.max(0, (h - H * Z) / 2)}px) scale(${Z})`; }
addEventListener('resize', fit); fit();
const box = el => { const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { x: (a.left - b.left) / Z, y: (a.top - b.top) / Z, w: a.width / Z, h: a.height / Z }; };

function tips(v, w) {
  if (!s.gentle || s.r || s.t > 1) return ''; const n = s.n, need = n.rent - n.paid; if (n.ready) return n.landed ? 'It landed! Pay the hand for double.' : 'Every draw costs a cup of tea. A guest’s throw can finish the hand too.';
  if (v.full) return 'A full hand! Four sets and a pair. Pay it.'; if (v.total >= need) return 'This hand covers the rent. Pay it, or keep building for later.';
  if (n.offers.some((o, i) => !o.gone && Run.options(s, i, v).some(q => q.better))) return 'A guest threw a tile that finishes a set. Tap it to grab it.';
  if (w) return 'One tile from a full hand. “Ready!” draws until it lands and pays double, but a miss loses the hand.'; if (!n.cups) return 'No tea left. Pay what you have. Every hand adds up toward the rent.';
  if (!n.tossed) return 'Yellow bars mark finished sets. Tap up to 5 tiles that don’t help, then Throw for new ones.'; return n.first ? 'Keep numbers that sit next to each other, like 4 and 5. Each throw costs a cup of tea.' : 'Your last hand still counts. This one adds to it.';
}
let V = null, W = null;
function render() {
  const keep = $('#scroll') && $('#scroll').scrollTop, was = scr.dataset.at; let h = '', at = screen;
  if (screen === 'run') {
    if (s.over || s.done) { at = 'over'; h = X.over(s, news, sv.cur === 'day'); }
    else if (s.phase === 'play') { V = Run.view(s); W = u.mode || s.n.ready ? null : Run.waits(s, V); h = X.play(s, V, u, W, tips(V, W)); at = 'play'; }
    else { at = s.phase; h = s.phase === 'pick' ? X.pick(s, u) : X[s.phase](s); }
    for (const c of s.charms) sv.meta.found[c.id] = 1; Sound.tense(s.phase === 'play' && Object.keys(s.n.dem).length > 0);
  } else if (screen === 'title') h = X.title(sv, day()); else if (screen === 'setup') h = X.setup(sv, u, open); else if (screen === 'cabinet') { h = X.cabinet(sv, tab); at = 'cabinet' + tab; } else if (screen === 'lesson') h = lesson();
  if (at !== was && at !== 'play') $('#say').classList.remove('on'); scr.innerHTML = h; scr.dataset.at = at; if (keep && at === was) $('#scroll').scrollTop = keep;
  if (at !== was && !still) { const el = scr.firstElementChild; el && el.animate([{ transform: 'translateX(46px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'steps(5)' }); }
}
const go = to => { screen = to; closeSheet(); render(); };

/* ---------- motion: things move like cut paper ---------- */
const spots = () => { const m = {}; for (const el of $$('.rack [data-tile]')) m[el.dataset.tile] = box(el); return m; };
/* tiles slide from where they were; new ones drop in from above */
function slide(old, fresh) {
  if (still) return; let i = 0; for (const el of $$('.rack [data-tile]')) { const a = old[el.dataset.tile], b = box(el), up = el.classList.contains('sel') ? ' translateY(-13px)' : ''; if (a && !(fresh && fresh.includes(+el.dataset.tile))) { if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1) el.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` + up }, { transform: 'none' + '' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' }); } else el.animate([{ transform: `translate(${130 - b.x * 0.2}px,-190px) rotate(9deg)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: 30 * i++, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); }
  $$('.thr').forEach((el, j) => fresh && el.animate([{ transform: 'translateY(-40px) rotate(-12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190, delay: 160 + j * 90, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
}
const kick = (el, k = 1) => el && !still && el.animate([{ transform: 'none' }, { transform: `translateY(${-9 * k}px) rotate(${-5 * k}deg) scale(${1 + 0.1 * k})` }, { transform: `rotate(${4 * k}deg)` }, { transform: 'none' }], { duration: 260 });
function pop(x, y, text, cls) { const e = document.createElement('span'); e.className = 'pop ' + (cls || ''); e.innerHTML = text; e.style.top = Math.max(20, y) + 'px'; fx.append(e); const half = e.offsetWidth / 2 + 4; e.style.left = Math.max(half, Math.min(390 - half, x)) + 'px'; const a = e.animate([{ transform: 'translate(-50%,-20%) scale(.6) rotate(-6deg)', opacity: 0 }, { transform: 'translate(-50%,-60%) scale(1.12) rotate(-3deg)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-60%) rotate(-2deg)', opacity: 1, offset: 0.75 }, { transform: 'translate(-50%,-110%)', opacity: 0 }], { duration: still ? 60 : sv.set.fast ? 520 : 800 }); a.onfinish = () => e.remove(); return e; }
/* a match strikes at the corner of a box */
function strike(el) { if (still || !el) return; const b = box(el), e = document.createElement('span'); e.style.cssText = `position:absolute;left:${b.x + b.w - 20}px;top:${b.y - 16}px;width:28px;height:36px`; e.innerHTML = U.FLAME.replace('class="flame"', ''); fx.append(e); e.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5) rotate(8deg)' }, { transform: 'scale(1.1) rotate(-6deg)' }, { transform: 'scale(.1)' }], { duration: 420, easing: 'steps(6)' }).onfinish = () => e.remove(); }
let sayT = 0; function say(t) { const e = $('#say'); e.innerHTML = t; e.classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => e.classList.remove('on'), 1900); }
const no = t => { Sound.play('no'); say(t); };

/* ---------- sheets ---------- */
function openSheet(html, foot) { sheet = true; const e = $('#sheet'); e.innerHTML = `<button class="x" data-do="close" aria-label="Close">✕</button><div class="body">${html}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`; e.hidden = $('#veil').hidden = false; if (!still) e.animate([{ transform: 'translateY(60px)' }, { transform: 'none' }], { duration: 130, easing: 'steps(4)' }); }
function closeSheet() { sheet = null; $('#sheet').hidden = $('#veil').hidden = true; }

/* ---------- playing ---------- */
const act = fn => async (...a) => { if (busy) return; busy = true; skip = false; try { await fn(...a); } finally { busy = false; skip = false; save(); } };
const clearSel = () => { u.sel = []; u.mode = null; };
const throwTiles = act(async () => {
  if (!u.sel.length) return no('Tap the tiles you don’t need first.'); if (u.sel.length > Run.limit(s)) return no(`You can throw ${Run.limit(s)} tiles at a time.`); if (!Run.canThrow(s, u.sel)) return no('No tea left. Pay with this hand.');
  Sound.play('throw', u.sel.length); if (!still) { $$('.rack .sel').forEach((el, i) => el.animate([{ transform: 'translateY(-13px)' }, { transform: `translate(${60 - i * 14}px,-150px) rotate(${20 + i * 9}deg)`, opacity: 0 }], { duration: 170, delay: i * 22, fill: 'forwards', easing: 'ease-in' })); await wait(150 + u.sel.length * 22); }
  const old = spots(), c = s.coins, got = Run.toss(s, u.sel); clearSel(); render(); slide(old, got); Sound.play('deal', got.length); if (s.coins > c) coinPop(s.coins - c); s.n.offers.forEach((o, i) => o && !o.gone && setTimeout(() => Sound.play('guest', i), 200 + i * 90)); await wait(200);
});
const coinPop = n => { const e = $('#coins'); if (e) { const b = box(e); pop(b.x + 10, b.y + 34, `+${plural(n, 'coin')}`, 'c'); Sound.play('coin'); } };
const doGrab = act(async (i, q) => {
  closeSheet(); const el = $(`.thr[data-i="${i}"] .t`), old = spots(), o = s.n.offers[i], c = s.coins, cups = s.n.cups; if (el) { old[o.id] = box(el); old[o.id + 0.5] = box(el); }
  if (!Run.grab(s, i, q)) return; Sound.play(q.type === 'four' ? 'four' : 'grab'); clearSel(); render(); slide(old); if (s.coins > c) coinPop(s.coins - c); if (s.n.cups > cups) say(`${plural(s.n.cups - cups, 'cup')} of tea poured`); await wait(220);
});
function offer(i) {
  const o = s.n.offers[i]; if (!o || o.gone) return guest(i); if (s.n.dem.hush) return no(s.rule === 'silent' ? 'No grabbing in a silent house.' : 'Mister Hush allows no grabbing.'); const l = Run.options(s, i, V);
  if (!l.length) { const run = i > 0 && R.grabs(s.n, { id: -1, k: o.k, fin: '' }, o.n, Run.ctx(s), true).length; return no(run ? 'Runs can only be grabbed from the guest on your left.' : 'You need two tiles that go with it.'); }
  if (l.length === 1 || l[0].view.full) return doGrab(i, l[0]); const name = { run: 'A run', three: 'Three of a kind', four: 'Four of a kind', finish: 'Finish the hand' };
  openSheet(`<h2>Grab it for what?</h2>${l.slice(0, 5).map((q, j) => `<button class="pan green card" style="min-height:76px;--tw:36px" data-do="take1" data-i="${i}" data-j="${j}"><span class="trio" style="--tw:36px">${q.as.map(flat).join('')}</span><span class="tx"><b>${name[q.type]}</b>Hand pays ${short(q.view.total)}</span></button>`).join('')}`);
}
/* The counting show: every set, charm and pattern has its turn, then the total lands on the rent. */
const pay = act(async () => {
  const n = s.n, v = V, c = Run.ctx(s), keep = u.sel.length === 1 ? u.sel[0] : undefined; if (s.n.ready && !s.n.landed) return; clearSel(); const hid = n.hid.length; if (hid) { n.hid = []; } render();
  const act = $('.act'); if (act) act.style.visibility = 'hidden'; let p = 0, f = 1, i = 0; const pN = $('#pN'), fN = $('#fN'), ti = $('#ti'), tot = $('#total'), title = ti && ti.textContent, set = () => { pN.textContent = short(p); fN.textContent = fan(f); };
  $('#calc').classList.toggle('s', (short(v.p) + fan(v.f)).length > 7); tot.textContent = '';
  if (v.dead) { say('Only full hands pay here.'); Sound.play('no'); set(); await wait(900); }
  else { set(); await wait(200);
    for (const q of R.explain(v, c)) {
      const els = (q.ids || []).map(id => $(`.rack [data-tile="${id}"]`)).filter(Boolean), ch = q.kind === 'charm' ? $(`.shelf [data-charm="${q.id}"]`) : null; p += q.p || 0; f = q.x ? f * q.x : f + (q.f || 0); set(); const pace = Math.max(110, 330 - i * 12);
      els.forEach(el => kick(el, 0.8)); let label = q.void ? 'Pays nothing' : q.x ? '×' + fan(q.x) + ' fan' : U.effect(q); if (q.coins) label += (label ? ', ' : '') + `+${plural(q.coins, 'coin')}`; const cls = q.x ? 'x' : q.f && !q.p ? 'f' : q.coins && !q.p && !q.f ? 'c' : '';
      if (ch) { kick(ch, 1.6); strike(ch); const b = box(ch); if (label) pop(b.x + b.w / 2, b.y + 6, label, cls); Sound.play(q.x ? 'mult' : 'charm', i); }
      else if (els.length) { const b = box(els[Math.floor(els.length / 2)]); if (label) pop(b.x + b.w / 2, b.y - 6, label, cls); Sound.play(q.void ? 'no' : 'step', i); }
      else { const b = box($('.score')), nm = q.kind === 'full' ? 'Full hand' : q.kind === 'pat' ? Run.patName(q.id.slice(4)) : q.kind === 'ready' ? 'Ready!' : q.kind === 'china' ? 'Porcelain' : q.kind === 'charm' && D.CHARMS[q.id] ? D.CHARMS[q.id].name : ''; if (nm) ti.textContent = nm; if (label) pop(b.x + 90, b.y - 6, (nm && q.kind !== 'charm' ? nm + ' ' : '') + label, cls); Sound.play(q.x ? 'mult' : 'charm', i); }
      i++; await wait(pace);
    }
    ti.textContent = title; tot.textContent = short(v.total); if (!still) tot.animate([{ transform: 'scale(2.1) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 190, easing: 'cubic-bezier(.2,2,.5,1)' }); Sound.play('slam'); strike($('.score .r')); await wait(520); }
  const m = $('.match'), now = n.paid + v.total; $('#paid').textContent = short(now); if (m) m.style.setProperty('--at', Math.max(4, Math.min(100, now / n.rent * 100)) + '%'); if (v.total && !v.dead) Sound.play('match'); await wait(v.total ? 820 : 200);
  const coins = s.coins, rent = n.rent; Run.pay(s, keep); if (v.full) for (const q of v.pats) sv.meta.pats[q] = (sv.meta.pats[q] || 0) + 1; sv.meta.best = Math.max(sv.meta.best, v.total); if (v.coins) coinPop(v.coins); settle(coins); if (s.phase === 'play' && s.n.rent > rent) say('The rent grows to ' + big(s.n.rent) + '.');
});
/* after a hand is over: a new deal, the bill, or the end */
function settle() {
  render(); if (s.phase === 'play') { Sound.play('deal', 14); slide({}, []); return; }
  if (s.phase === 'bill') { const n = s.n, m = sv.meta; m.far = Math.max(m.far, s.r + 1); if (Run.boss(s)) { m.beaten++; for (const d of Object.keys(n.dem)) if (D.LANDLORDS[d]) m.lords[d] = 1; if (Run.last(s)) m.lords.owner = 1; m.far = Math.max(m.far, s.r + 2); } checkNews(); dailyNote(); Sound.play('stamp'); Sound.play(Run.boss(s) ? 'win' : 'coin'); if (!still) { $('.stamp').animate([{ transform: 'rotate(-20deg) scale(3)', opacity: 0 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], { duration: 210, easing: 'ease-in' }); $$('.bl').forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: 260 + Math.floor(i / 2) * 160, fill: 'backwards' })); } }
  if (s.over) { sv.meta.runs++; checkNews(); dailyNote(); Sound.play('lose'); render(); }
}
function dailyNote() { if (sv.cur !== 'day' || !s.daily) return; const m = sv.meta.daily, d = m[s.daily]; if (d && d.end) return; m[s.daily] = { tables: s.stats.tables, best: s.stats.best, name: s.stats.bestName, end: s.over }; const k = Object.keys(m).sort(); while (k.length > 40) delete m[k.shift()]; }
const ready = act(async () => { if (!W) return; const old = spots(), t = W.id; Sound.play('gong'); if (!still) { const el = $(`.rack [data-tile="${t}"]`); if (el) { el.animate([{ transform: 'none' }, { transform: 'translate(40px,-150px) rotate(24deg)', opacity: 0 }], { duration: 200, fill: 'forwards' }); await wait(190); } } Run.callReady(s, W); clearSel(); render(); slide(old); const b = box($('.score')); pop(195, b.y - 40, 'READY!', 'x'); await wait(300); });
const drawOne = act(async () => {
  const o = Run.readyDraw(s); if (!o) return; if (o.tile && o.landed !== 'draw') { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:158px;top:44%;--tw:74px'; e.innerHTML = tile(o.tile, { flat: true }); fx.append(e); Sound.play('deal', 1); if (!still) e.animate([{ transform: 'translateY(-90px) rotate(14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160 }); await wait(420); e.remove(); }
  if (o.landed !== null) { render(); const g = o.landed === 'draw' ? null : D.GUESTS[Run.seats(s)[o.landed]].name; say(g ? `${g} threw it!` : 'You drew it!'); Sound.play('win'); $$('.rack [data-tile]').forEach((el, i) => setTimeout(() => kick(el), i * 24)); await wait(500); return; }
  if (o.lost) { Sound.play('lose'); say(o.back ? 'It never came. The Paper Umbrella gives the hand back.' : 'It never came. That hand is lost.'); await wait(900); settle(); return; }
  render(); $$('.thr').forEach((el, j) => !still && el.animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 130, delay: j * 50, fill: 'backwards' })); s.n.offers.forEach((q, j) => Sound.play('guest', j)); await wait(120);
});

/* ---------- what things say when tapped ---------- */
const polish = c => (c.fin ? `<p class="grn"><b>${D.POLISH[c.fin].name}.</b> ${D.POLISH[c.fin].text}</p>` : '');
const now = c => { const m = { moon: () => `Right now: ×${s.moon.toFixed(1)}.`, owl: () => `Right now: ${s.owl * 4} fan.`, photo: () => `Right now: ${s.photo * 2} fan.`, stamps: () => `Right now: ${Object.keys(s.paid).length * 3} fan.` }[c.id]; return m && s ? `<p class="red">${m()}</p>` : ''; };
const charmCard = (c, more) => `<div class="row" style="align-items:flex-start;gap:14px">${charm(c, { flat: true, cls: 'xl' })}<div class="sp" style="display:flex;flex-direction:column;gap:7px"><h2>${D.CHARMS[c.id].name}</h2><p>${U.charmText(c.id)}</p>${s ? now(c) : ''}${polish(c)}${more || ''}<p style="opacity:.75">${['', 'Common', 'Fine', 'Rare'][D.CHARMS[c.id].tier]}</p></div></div>`;
function ownCharm(id) {
  const i = s.charms.findIndex(c => c.u === id), c = s.charms[i]; if (!c) return; const can = Run.canSell(s, c), many = s.charms.length > 1 && !(s.n && s.n.ready);
  openSheet(charmCard(c, c.stuck ? '<p>It can never be sold.</p>' : '') + (many ? '<p>Charms work from left to right. Add first, multiply after.</p>' : ''), `${many ? btn('◀', `move" data-u="${id}" data-i="${i - 1}`, 'slim', '', i === 0) + btn('▶', `move" data-u="${id}" data-i="${i + 1}`, 'slim', '', i === s.charms.length - 1) : ''}${c.stuck ? '' : btn('Sell', `sell" data-u="${id}`, 'must slim sp1', can ? plural(Run.sellPrice(s, c), 'coin') : 'Between tables', !can)}`);
}
function guest(i) {
  const g = Run.seats(s)[i], str = s.phase === 'play' && Run.canString(s); if (!g) return;
  openSheet(`<div class="row" style="align-items:flex-start;gap:14px">${U.face(g, 120, i)}<div class="sp"><h2>${D.GUESTS[g].name}</h2><p style="margin-top:7px">${D.GUESTS[g].text}</p><p style="margin-top:7px">${i === 0 ? 'Sits on your left, so you can grab runs from them as well as threes.' : Run.has(s, 'ears') ? 'You can grab runs from anyone.' : 'You can grab threes from them, or the last tile of a full hand.'}</p></div></div>${str ? `<p><b>Pull a string:</b> what should they throw?</p>${pool(g, `string" data-s="${i}`)}` : ''}`);
}
const pool = (g, act) => `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:12px 4px;--tw:44px;padding-bottom:6px">${Run.poolOf(s, g).map(k => `<button data-do="${act}" data-k="${k}" aria-label="${R.name(k)}">${flat(k)}</button>`).join('')}</div>`;
function sleeve() {
  const l = s.sticks; openSheet(`<h2>Your sleeve</h2>${l.length ? '' : '<p>Empty. Fortune sticks change tiles, once each. Find them in stick cups at the market.</p>'}${l.map((k, i) => { const S = D.STICKS[k], can = Run.canUse(s, i); return `<div class="row">${U.stick(k)}<div class="sp" style="line-height:1.22"><b class="big" style="font-size:18px">${S.name}</b><br>${S.text}</div>${btn('Use', `use" data-i="${i}`, 'must slim', '', !can)}</div>`; }).join('')}`);
}
function useStick(i) {
  const id = s.sticks[i], S = D.STICKS[id]; if (!Run.canUse(s, i)) return no(S.play ? 'Use it at a table.' : 'Not right now.');
  if (s.phase === 'play' && S.n) { closeSheet(); u.mode = { i, id, n: S.n, min: S.min || 1 }; u.sel = u.sel.slice(0, S.n); return render(); }
  if (S.seat) return openSheet(`<h2>${S.name}</h2><p>Who should throw?</p>${Run.seats(s).map((g, q) => (g ? `<button class="pan navy card" data-do="nudge" data-i="${i}" data-s="${q}">${U.face(g, 60, q)}<span class="tx"><b>${D.GUESTS[g].name}</b>${D.GUESTS[g].text}</span></button>` : '')).join('')}`);
  if (id === 'friend' && Run.room(s) <= 0) return no('There is no room on the shelf.'); const c = s.coins, lv = { ...s.level }, had = s.charms.length, cups = s.n && s.n.cups; Run.useStick(s, i, []); closeSheet(); render(); Sound.play('charm', 6); save();
  if (id === 'purse') say(`${plural(s.coins - c, 'coin')} more`); if (id === 'pot') say(`${plural(s.n.cups - cups, 'cup')} of tea poured`); if (id === 'bowls') say(Object.keys(s.level).filter(p => s.level[p] > (lv[p] || 0)).map(p => D.PATTERNS[p].name).join(' and ') + ' pay more now'); if (id === 'friend' && s.charms.length > had) say(D.CHARMS[s.charms[s.charms.length - 1].id].name + ' joins your shelf');
}
const useMode = act(async () => { const m = u.mode, old = spots(), ids = u.sel.slice(), f = Run.fours; if (!Run.useStick(s, m.i, ids)) return no(D.STICKS[m.id].fin ? 'That tile already wears a glaze.' : 'That does nothing to one of these tiles.'); void f; clearSel(); Sound.play('charm', 7); render(); slide(old); ids.forEach(id => kick($(`.rack [data-tile="${id}"]`), 1.5)); await wait(200); });
function menu() {
  const sw = (n, k, on) => `<button class="sw" data-do="${k}"><span>${n}</span><i class="${on ? 'on' : ''}">${on ? 'On' : 'Off'}</i></button>`, run = screen === 'run' && s && !s.over;
  openSheet(`<h2>Settings</h2><div>${sw('Sound', 'sound', Sound.on)}${sw('Quick counting', 'fast', sv.set.fast)}</div>${run ? `<p>${D.CASES[s.box].name}, ${D.LANTERNS[s.lamp].name.toLowerCase()}${s.rule ? `, ${D.HOUSERULES[s.rule].name}: ${D.HOUSERULES[s.rule].text}` : '.'}</p>` : ''}${sv.dev ? `<div>${sw('Testing: everything open', 'dev', true)}</div>${run ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${btn('+50 coins', 'devcoins', 'slim')}${btn('Win this table', 'devwin', 'slim')}${btn('Add a charm', 'devcharm', 'slim')}${btn('Next round', 'devround', 'slim')}</div>` : ''}` : ''}`, run ? btn('Save and leave', 'title', 'sp1') + btn('Give up', 'giveup', 'sp1') : '');
}

/* ---------- the lesson: four taps and a table ---------- */
const LESSON = [
  { h: 'A run', t: 'Three numbers in a row, all from one suit. Which tile finishes it?', have: [1, 2], pick: [12, 3, 6], good: 3, yes: 'Yes. 2, 3, 4 of Dots is a run.', no: { 12: 'Right number, wrong suit. That one is Bamboo.', 6: 'That is a 7. The run needs a 4.' } },
  { h: 'Three of a kind', t: 'Three of the same tile. Which one do you need?', have: [31, 31], pick: [32, 5, 31], good: 31, yes: 'Yes. Threes pay more than runs.', no: { 32: 'That is the Green Dragon. You need a red one.', 5: 'You need the same red dragon.' } },
  { h: 'A full hand', t: 'Four sets and a pair, 14 tiles. It pays many times more than an unfinished hand. Finish the pair.', have: [0, 1, 2, 11, 12, 13, 6, 6, 6, 15, 16, 17, 33], pick: [8, 33, 9], good: 33, yes: 'A full hand! That is what you are after.', no: { 8: 'You need a second White Dragon.', 9: 'You need a second White Dragon.' } },
  { h: 'Your tea house', t: 'Throw tiles you don’t need for new ones. Each throw costs a cup of tea. The guests throw too: grab a tile when it finishes a set.<br><br>A hand pays <b>points times fan</b>. Pay the rent before your hands run out, then spend coins on charms that bend the rules.', end: true }
];
let picked = null;
function lesson() {
  const L = LESSON[step], done = picked === L.good; return `<div class="scr lesson"><div class="row on-navy"><span class="sp">${step + 1} of ${LESSON.length}</span><button class="btn slim" data-do="skiplesson"><span>Skip</span></button></div>
  <div class="pan mid" style="padding:8px 6px 12px"><span class="big red" style="font-size:29px">${L.h}</span><p style="font-size:20px;margin-top:8px">${L.t}</p></div>
  ${L.end ? `<div class="row" style="justify-content:center;gap:14px">${charm({ id: 'lantern' }, { flat: true, cls: 'md' })}${charm({ id: 'cat' }, { flat: true, cls: 'md' })}${U.face('pearl', 104)}</div><div class="sp"></div>${btn('Deal me in', 'lessondone', 'go')}` : `<div class="tray" ${L.have.length > 6 ? 'style="--tw:44px"' : ''}>${L.have.map(flat).join('')}${done ? flat(L.good) : '<span class="gap"></span>'}</div><div class="on-navy mid" style="min-height:54px;font-size:20px">${picked === null ? '' : done ? L.yes : L.no[picked]}</div>${done ? btn('Next', 'nextlesson', 'go') : `<div class="tray" style="--tw:78px;gap:18px;padding-bottom:26px">${L.pick.map(k => `<button data-do="answer" data-k="${k}" aria-label="${R.name(k)}">${flat(k)}</button>`).join('')}</div>`}`}</div>`;
}
function endLesson() { const first = !sv.meta.lesson && !sv.meta.runs && !sv.run; sv.meta.lesson = true; save(); if (first) begin({ box: 'garden', gentle: true }); else go('title'); }

/* ---------- starting and stopping ---------- */
function begin(o, seed) { sv.cur = o.daily ? 'day' : 'run'; s = sv[sv.cur] = Run.create(seed || (Math.random() * 2147483647) | 0 || 1, o); news = []; clearSel(); save(); go('run'); Sound.play('ui'); }
function resume(k) { sv.cur = k; s = sv[k]; news = []; clearSel(); go('run'); }
function buy(ok, sound) { if (!ok) return no('Not enough coins.'); closeSheet(); Sound.play(sound || 'buy'); render(); save(); return true; }
const share = () => { const d = s.daily, b = D.CASES[s.box].name, t = `Night Tiles, ${d}\n${b}${s.rule ? ', ' + D.HOUSERULES[s.rule].name : ''}\n${'🔥'.repeat(Math.min(12, Math.floor(s.stats.tables / 2)))}${s.stats.tables % 2 ? '✨' : ''} ${plural(s.stats.tables, 'table')} paid\nBest hand: ${s.stats.bestName || 'none'}, ${big(s.stats.best)}`; const ok = () => say('Copied. Paste it anywhere.'); try { navigator.clipboard.writeText(t).then(ok, () => copyOld(t, ok)); } catch { copyOld(t, ok); } };
function copyOld(t, ok) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); ok(); } catch { say('Could not copy here.'); } a.remove(); }

const DO = {
  close: closeSheet, menu, book: () => openSheet(X.book(screen === 'run' ? s : null)), title: () => { s = null; go('title'); }, lid: () => { if (++lidTaps >= 7) { lidTaps = 0; sv.dev = !sv.dev; save(); render(); say(sv.dev ? 'Testing mode: everything is open.' : 'Testing mode is off.'); } },
  new: () => { if (!sv.meta.runs && !sv.run && !sv.meta.lesson && !sv.dev) { step = 0; picked = null; return go('lesson'); } if (!sv.meta.beaten && !sv.dev && !(sv.run && !sv.run.over)) return begin({ box: 'garden', gentle: true }); go('setup'); },
  resume: () => resume('run'), daily: () => { const d = day(); if (sv.day && !sv.day.over && sv.day.daily === d.key) return resume('day'); const old = sv.meta.daily[d.key]; openSheet(`<h2>Tonight’s table</h2><p>Everyone gets the same tiles, market and landlords today.</p><p>${D.CASES[d.box].name}. ${D.CASES[d.box].text}</p>${d.rule ? `<p><b>${D.HOUSERULES[d.rule].name}.</b> ${D.HOUSERULES[d.rule].text}</p>` : ''}${old ? `<p class="red">Your result: ${plural(old.tables, 'table')} paid. Another go is practice.</p>` : '<p>Your first go is the one that counts.</p>'}`, btn(old ? 'Practice' : 'Play', 'godaily', 'go sp1')); }, godaily: () => { const d = day(); begin({ box: d.box, rule: d.rule, daily: d.key }, d.seed); },
  setbox: e => { u.box = e.i; Sound.play('ui'); render(); }, setlamp: e => { u.lamp = +e.i; Sound.play('ui'); render(); }, setrule: e => { u.rule = e.i || null; Sound.play('ui'); render(); }, begin: () => begin({ box: u.box, lamp: u.lamp, rule: u.rule, gentle: !sv.meta.beaten && u.box === 'garden' && !u.rule && !sv.dev }),
  cabinet: () => { tab = 'charms'; go('cabinet'); }, tab: e => { tab = e.i; Sound.play('ui'); render(); }, look: e => openSheet(charmCard({ id: e.i, fin: '' })),
  lesson: () => { step = 0; picked = null; go('lesson'); }, answer: e => { picked = +e.k; Sound.play(picked === LESSON[step].good ? 'grab' : 'no'); render(); }, nextlesson: () => { step++; picked = null; render(); }, skiplesson: endLesson, lessondone: endLesson,
  enter: act(async () => { const boss = s.door.dem.length; Run.enter(s); clearSel(); render(); Sound.play(boss ? 'boss' : 'deal', 14); slide({}, []); await wait(200); }), early: () => { const f = s.door.favour; openSheet(`<h2>${D.FAVOURS[f].name}</h2><p>${D.FAVOURS[f].text}</p><p>You skip this table, its coins and its market.</p>`, btn('Close early', 'early2', 'must sp1')); }, early2: () => { const f = s.door.favour, c = s.coins; Run.closeEarly(s); closeSheet(); Sound.play('charm', 5); render(); save(); say(D.FAVOURS[f].name + (s.coins > c ? `: ${plural(s.coins - c, 'coin')}` : ' has been')); },
  swapboss: () => { if (Run.swapBoss(s)) { Sound.play('grab'); render(); save(); } }, bossinfo: () => { const l = X.lordOf(s, Object.keys(s.n.dem)); openSheet(`${U.lord(l.id, 340)}<h2>${l.name}</h2><p>${l.text}</p>`); },
  throw: throwTiles, pay, ready, draw: drawOne, offer: e => offer(+e.i), take1: e => doGrab(+e.i, Run.options(s, +e.i, V)[+e.j]), guest: e => guest(+e.i), charm: e => ownCharm(+e.u), sleeve, use: e => useStick(+e.i), unmode: () => { clearSel(); render(); }, usemode: useMode,
  nudge: e => { const g = Run.seats(s)[+e.s]; openSheet(`<h2>${D.GUESTS[g].name}</h2><p>What should they throw?</p>${pool(g, `nudge2" data-i="${e.i}" data-s="${e.s}`)}`); }, nudge2: e => { if (Run.useStick(s, +e.i, [], +e.s, +e.k)) { closeSheet(); Sound.play('guest'); render(); save(); } }, string: e => { if (Run.pullString(s, +e.s, +e.k)) { closeSheet(); Sound.play('guest'); render(); save(); } },
  four: act(async e => { const old = spots(), got = Run.layFour(s, +e.k); if (!got) return; clearSel(); Sound.play('four'); render(); slide(old, got); await wait(200); }),
  move: e => { Run.moveCharm(s, +e.u, +e.i); Sound.play('tap'); render(); save(); ownCharm(+e.u); }, sell: e => { const c = s.charms.find(q => q.u === +e.u), n = c && Run.sellPrice(s, c); if (Run.sell(s, +e.u)) { closeSheet(); Sound.play('coin'); render(); save(); say(`Sold for ${plural(n, 'coin')}`); } },
  market: () => { Run.toMarket(s); Sound.play('ui'); render(); save(); }, won: () => { s.done = true; sv.meta.wins++; sv.meta.runs++; if (s.lamp >= sv.meta.lamp && !s.daily) sv.meta.lamp = Math.min(3, s.lamp + 1); checkNews(); Sound.play('win'); render(); save(); }, endless: () => { s.done = false; news = []; Run.toMarket(s); render(); save(); },
  buycharm: e => { const c = s.market.charms[+e.i], room = Run.fitsShelf(s, c.fin); openSheet(charmCard(c) + (room ? '' : `<p class="red">Your shelf is full. Tap a charm to sell it first.</p><div style="background:var(--navy);padding:8px 6px">${X.shelf(s, { nosleeve: true })}</div>`), btn('Buy', `buycharm2" data-i="${e.i}`, 'go sp1', plural(c.cost, 'coin'), !room || c.cost > s.coins)); }, buycharm2: e => { if (!Run.fitsShelf(s, s.market.charms[+e.i].fin)) return no('Your shelf is full.'); buy(Run.buyCharm(s, +e.i)); },
  buytin: e => { const t = s.market.tins[+e.i], T = D.TINS[t.kind]; openSheet(`<div class="row" style="gap:14px">${U.spr('tinp', 'tins', t.kind)}<h2 class="sp">${t.big ? 'Big ' + T.name.toLowerCase() : T.name}</h2></div><p>${T.text}</p><p>${T.show + (t.big ? 1 : 0)} inside. You keep ${t.big ? 2 : 1}.</p>`, btn('Open it', `buytin2" data-i="${e.i}`, 'go sp1', plural(t.cost, 'coin'), t.cost > s.coins)); }, buytin2: e => buy(Run.buyTin(s, +e.i), 'box'),
  buystick: () => { const k = s.market.stick; openSheet(`<div class="row" style="gap:14px">${U.stick(k.id, 'l')}<div class="sp"><h2>${D.STICKS[k.id].name}</h2><p style="margin-top:7px">${D.STICKS[k.id].text}</p>${s.sticks.length >= Run.sleeve(s) ? '<p class="red">Your sleeve is full.</p>' : ''}</div></div>`, btn('Buy', 'buystick2', 'go sp1', plural(k.cost, 'coin'), k.cost > s.coins || s.sticks.length >= Run.sleeve(s))); }, buystick2: () => (s.sticks.length >= Run.sleeve(s) ? no('Your sleeve is full.') : buy(Run.buyStick(s))),
  buycraft: e => { u.sel = []; buy(Run.buyCraft(s, +e.i), 'box'); }, buyhouse: () => buy(Run.buyUpgrade(s)),
  buyguest: () => { const g = s.market.guest, c = Run.guestCost(s, g.id); if (c > s.coins) return no('Not enough coins.'); openSheet(`<div class="row">${U.face(g.id, 84)}<div class="sp"><h2>${D.GUESTS[g.id].name}</h2><p>${D.GUESTS[g.id].text}</p></div></div><p><b>Who gets up?</b> Runs can only be grabbed from the first seat, on your left.</p><div style="display:flex;gap:8px">${Run.seats(s).map((q, i) => (q ? `<button class="sp1 mid" data-do="seat" data-i="${i}" style="line-height:1.1">${U.face(q, Run.seats(s).length > 3 ? 72 : 96, i)}${D.GUESTS[q].name}</button>` : '')).join('')}</div>`); }, seat: e => { const n = D.GUESTS[s.market.guest.id].name; if (buy(Run.buyGuest(s, +e.i))) say(n + ' sits down'); },
  reroll: () => { if (Run.reroll(s)) { Sound.play('box'); render(); save(); } else no('Not enough coins.'); }, leave: () => { Run.leave(s); Sound.play('ui'); render(); save(); },
  take: e => { const o = s.open, i = +e.i, x = o.items[i]; if (o.kind === 'charm' && !Run.fitsShelf(s, x.fin)) return no('Your shelf is full. Tap a charm below to sell it.'); if (o.kind === 'stick' && s.sticks.length >= Run.sleeve(s)) return D.STICKS[x].play ? no('Your sleeve is full, and this one only works at a table.') : openSheet(`<h2>Your sleeve is full</h2><p>${D.STICKS[x].name}: ${D.STICKS[x].text}</p>`, btn('Use it now', `takeuse" data-i="${i}`, 'go sp1')); u.sel = []; if (Run.take(s, i)) { Sound.play(o.kind === 'midnight' ? 'gong' : 'charm', 5); render(); save(); if (o.kind === 'recipe') say(`${D.PATTERNS[x].name} pays more now`); if (o.kind === 'tile') say('Added to your case'); } }, takeuse: e => { closeSheet(); u.sel = []; Run.takeAndUse(s, +e.i); render(); save(); }, shut: () => { Run.shut(s); render(); save(); },
  dopick: () => { if (Run.doPick(s, u.sel)) { u.sel = []; Sound.play('stamp'); render(); save(); say('Done'); } }, unpick: () => { u.sel = []; Run.doPick(s, []); render(); save(); },
  sound: () => { Sound.toggle(); menu(); }, fast: () => { sv.set.fast = !sv.set.fast; save(); menu(); }, dev: () => { sv.dev = false; save(); closeSheet(); render(); }, giveup: () => openSheet('<h2>Give up this run?</h2><p>It ends here and cannot be continued.</p>', btn('Keep playing', 'close', 'sp1') + btn('Give up', 'giveup2', 'go sp1')), giveup2: () => { sv.meta.runs++; checkNews(); dailyNote(); sv[sv.cur] = null; s = null; save(); go('title'); }, share,
  devcoins: () => { s.coins += 50; closeSheet(); render(); save(); }, devwin: () => { if (s.phase === 'door') Run.enter(s); if (s.phase !== 'play') return no('Not here.'); s.n.ready = null; s.n.rent = 0; s.n.dem = {}; Run.pay(s); closeSheet(); settle(); save(); }, devround: () => { if (s.phase !== 'door') return no('Do this on the street, between tables.'); const keep = s.t; for (let i = 0; i < 40 && !(s.t === 0 && s.phase === 'door' && i > 0); i++) { if (s.phase === 'door') { Run.enter(s); s.n.rent = 0; s.n.dem = {}; Run.pay(s); Run.toMarket(s); while (s.phase === 'open') Run.shut(s); Run.leave(s); } } void keep; closeSheet(); render(); save(); }, devcharm: () => openSheet(`<h2>Add a charm</h2><div class="grid">${Object.keys(D.CHARMS).filter(c => !Run.has(s, c)).map(c => charm({ id: c }, { attr: `data-do="devadd" data-i="${c}"` })).join('')}</div>`), devadd: e => { if (Run.room(s) <= 0) return no('The shelf is full.'); Run.addCharm(s, e.i); closeSheet(); render(); save(); }
};
function tapTile(el) {
  const id = +el.dataset.tile; if (screen !== 'run' || el.dataset.laid) return el.dataset.laid ? no('Grabbed and laid sets stay down.') : 0; const max = s.phase === 'pick' ? s.pick.n : u.mode ? u.mode.n : 99, i = u.sel.indexOf(id); if (s.phase === 'play' && s.n.ready) return;
  if (i >= 0) u.sel.splice(i, 1); else { if (u.sel.length >= max) { if (max > 1) return no(`Only ${max} tiles.`); u.sel = []; } u.sel.push(id); } Sound.play(i >= 0 ? 'untap' : 'tap');
  if (s.phase === 'play') { const old = $('.act'); $$('.rack [data-tile]').forEach(t => t.classList.toggle('sel', u.sel.includes(+t.dataset.tile))); const tmp = document.createElement('div'); tmp.innerHTML = X.acts(s, V, u, W); old.replaceWith(tmp.firstElementChild); } else render();
}
document.addEventListener('click', e => {
  Sound.boot(); if (busy) { skip = true; return; } if (e.target.id === 'veil') return closeSheet(); const t = e.target.closest('[data-tile]'); if (t && !t.closest('[data-do]') && !u.busy) return tapTile(t);
  const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset; if (b.getAttribute('aria-disabled') === 'true') { if (d.do === 'throw') return throwTiles(); return no(/buy|reroll/.test(d.do) ? 'Not enough coins.' : 'Not yet.'); } if (d.do !== 'lid') lidTaps = 0; if (DO[d.do]) DO[d.do](d);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) closeSheet(); else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('seat')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('visibilitychange', () => Sound.hush(document.hidden)); document.addEventListener('gesturestart', e => e.preventDefault());
checkNews(); news = []; render();
window.__nt = { get s() { return s; }, get sv() { return sv; }, get busy() { return busy; }, get screen() { return screen; }, set(x) { s = sv[sv.cur] = x; news = []; clearSel(); go('run'); }, u, render };
})();
