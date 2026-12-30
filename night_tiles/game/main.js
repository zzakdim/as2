/* Plum on the Roof: taps, saving, the counting show and the lesson. The rules live in run.js; this file only calls them. */
(function () {
'use strict';
const D = window.Data, R = window.Rules, Run = window.Run, U = window.UI, X = window.Screens, Sound = window.Sound, $ = q => document.querySelector(q), $$ = q => [...document.querySelectorAll(q)];
const { tile, flat, charm, btn, plural, big, short, fan } = U, Q = new URLSearchParams(location.search);

/* Only in the iPhone app (app/app.js): ads, purchases, sharing, haptics, room for the notch. */
const App = window.PlumApp || null, VERSION = '1.0';
/* Anonymous statistics (as2/analytics). Anything outside the app counts as test data. */
const Stats = (() => { try { const cap = window.Capacitor; return window.HomeAnalytics ? window.HomeAnalytics.create({ app: 'plum', version: VERSION, testMode: () => !(cap && cap.isNativePlatform && cap.isNativePlatform()), onResume: () => track('app_open', { resumed: true }) }) : null; } catch { return null; } })();
function track(event, params) { try { if (Stats) Stats.track(event, params || {}); } catch { /* never break the game */ } if (App) App.on(event, params || {}); }

/* ---------- saving ---------- */
const KEY = 'nighttiles.v2', blank = () => ({ v: 2, run: null, day: null, first: null, cur: 'run', dev: false, set: { fast: false, nums: true, help: false }, meta: { runs: 0, wins: 0, beaten: 0, far: 0, lamp: 0, found: {}, pats: {}, lords: {}, open: [], daily: {}, best: 0, wall: [], guide: false, know: 0, heir: null } });
/* A damaged save must never leave a dead button or an empty page: what does not have the right shape is dropped, and so is a run that cannot be drawn. */
const over = (a, b) => { const o = { ...a }; for (const k in b) if (a[k] === null || a[k] === undefined || typeof a[k] === typeof b[k] && b[k] !== null && Array.isArray(a[k]) === Array.isArray(b[k])) o[k] = b[k]; return o; };
const sound = r => { try { Run.wake(r); if (r.over || r.done) X.over(r, [], false); else if (r.phase === 'play') { const v = Run.view(r); X.play(r, v, { sel: [], mode: null }, Run.waits(r, v), '', null, []); } else if (r.phase === 'pick') X.pick(r, { sel: [] }); else X[r.phase](r); return true; } catch { return false; } };
let sv = blank(), lost = false; try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.v === 2) { sv = { ...over(blank(), o), set: over(blank().set, o.set || {}), meta: over(blank().meta, o.meta || {}) }; for (const k of ['run', 'day', 'first']) if (sv[k] && !sound(sv[k])) { sv[k] = null; lost = true; } } } catch { /* a fresh start */ }
sv.meta.wall = sv.meta.wall.filter(w => w && w.t > 0 && typeof w.n === 'string' && Array.isArray(w.g) && w.g.every(l => Array.isArray(l) && l.every(t => Array.isArray(t) && t[0] >= 0 && t[0] < 34)) && Array.isArray(w.c)).map(w => ({ ...w, c: w.c.filter(c => D.CHARMS[c]) }));
if (Q.has('dev')) sv.dev = true;
let warned = false; const save = () => { try { localStorage.setItem(KEY, JSON.stringify(sv)); } catch { if (!warned) { warned = true; setTimeout(() => say('This browser won’t save the game. Leaving the page ends the run.'), 600); } } };

/* ---------- state ---------- */
let s = null, screen = 'title', busy = false, skip = false, sheet = null, lidTaps = 0, tab = 'charms', news = [];
const u = { sel: [], mode: null, box: 'garden', lamp: 0, rule: null };
const still = matchMedia('(prefers-reduced-motion:reduce)').matches || Q.has('quick'), wait = ms => new Promise(r => setTimeout(r, skip ? 0 : still ? Math.min(ms, 12) : sv.set.fast ? ms * 0.5 : ms));
const day = () => { const d = new Date(), key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; let h = 2166136261; for (const c of 'night' + key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h >>>= 0; const boxes = Object.keys(D.CASES), rules = [null, null, ...Object.keys(D.HOUSERULES)]; return { key, seed: h & 0x7fffffff, box: boxes[h % boxes.length], rule: rules[(h >>> 8) % rules.length] }; };

/* What the player has opened up so far */
const GATES = {
  box: { garden: [() => true, ''], harbor: [m => m.beaten >= 1, 'Beat a landlord to open it.'], teller: [m => m.far >= 3, 'Reach round 3 to open it.'], trade: [m => m.far >= 4, 'Reach round 4 to open it.'], short: [m => Object.keys(m.pats).length >= 6, 'Pay with 6 different patterns to open it.'], full: [m => m.wins >= 1, 'Win a run to open it.'] }
};
const open = { box: b => sv.dev || sv.meta.open.includes('box:' + b) || GATES.box[b][0](sv.meta), how: b => GATES.box[b][1], get lamp() { return sv.dev ? 3 : sv.meta.lamp; }, get soft() { return soft(); }, get rules() { return sv.dev || sv.meta.far >= 3 || sv.meta.open.includes('rules'); } };
function checkNews() {
  const m = sv.meta, l = []; for (const b in GATES.box) if (GATES.box[b][0](m)) l.push(['box:' + b, D.CASES[b].name]); if (m.far >= 3) l.push(['rules', 'House rules']); for (let i = 1; i <= m.lamp; i++) l.push(['lamp:' + i, D.LANTERNS[i].name]); if (m.runs) l.push(['daily', 'Tonight’s table: the same tiles for everyone, new every day']);
  for (const [k, n] of l) if (!m.open.includes(k)) { m.open.push(k); if (k !== 'box:garden') news.push(n); }
}

/* The nearest thing to open, when a run ended without opening anything. */
const goal = () => { if (!open.rules && sv.meta.beaten) return 'Next: reach round 3 to open house rules.'; const b = Object.keys(GATES.box).find(q => !open.box(q)); return b ? `Next: ${GATES.box[b][1].replace(/^./, c => c.toLowerCase()).replace('it.', b === 'harbor' || b === 'short' ? `the ${D.CASES[b].name}.` : `the ${D.CASES[b].name}.`)}` : ''; };

/* ---------- drawing ---------- */
const stage = $('#stage'), scr = $('#scr'), fx = $('#fx'); let Z = 1, tall = 844;
function fit() { const [cut, bar] = App ? App.inset() : [0, 0], w = innerWidth, h = innerHeight - cut - bar; Z = Math.min(w / 390, h / 700); const H = tall = Math.min(860, h / Z); stage.classList.toggle('short', H < 745); stage.style.setProperty('--h', H + 'px'); stage.style.setProperty('--k', Math.max(0, Math.min(1, (H - 700) / 144)).toFixed(3)); stage.style.setProperty('--lw', Math.min(340, (H - 330) / 1.0941) + 'px'); const x = (w - 390 * Z) / 2, y = cut + Math.max(0, (h - H * Z) / 2), root = document.documentElement.style; root.setProperty('--z', Z); root.setProperty('--sx', x + 'px'); root.setProperty('--sy', y + 'px'); stage.style.transform = `translate(${x}px,${y}px) scale(${Z})`; }
let sized = 0; addEventListener('resize', () => { fit(); clearTimeout(sized); sized = setTimeout(() => busy ? 0 : render(), 160); }); fit();
const box = el => { const a = el.getBoundingClientRect(), b = stage.getBoundingClientRect(); return { x: (a.left - b.left) / Z, y: (a.top - b.top) / Z, w: a.width / Z, h: a.height / Z }; };

/* Hints: the guided table marks the tiles to swap and lights up what to grab, the next two tables only light up grabs, and then the
   player is on their own. Settings can bring all of it back. */
const marks = () => sv.set.help || !!guide(), glows = () => marks() || s.know < 3;

/* One line of help at the table while things are still new. */
function tips(v, w) {
  if (!(s.know < 5)) return ''; const n = s.n, need = n.rent - n.paid; if (n.ready) return n.landed ? (tall < 745 ? '' : `It landed! The hand pays ×${fan(Run.ctx(s).ready)}.`) : n.ready.saw && n.ready.saw.length ? '' : 'Every draw costs a tea. A guest’s throw can finish the hand too.';
  if (v.total >= need && Run.has(s, 'tips') && n.paid + v.total < n.rent * 2 && n.cups) return `The rent is covered. ${short(n.rent * 2)} in all fills the Tip Jar.`;
  if (v.total >= need) return v.full ? (tall < 745 ? '' : 'A full hand! Pay it.') : 'This hand covers the rent. Pay it.'; if (v.full) return tall < 745 ? '' : `A full hand! Pay it. The next one brings ${Run.refill(s)} more teas.`;
  if (glows() && n.offers.some((o, i) => !o.gone && Run.options(s, i, v).some(q => q.better && q.view.total > v.total))) return s.know < 4 ? 'GRAB joins that tile to your two lit tiles. Only the first guest gives runs.' : 'A guest threw a tile that finishes a set. Tap it to grab it.';
  if (w) return 'One tile from a full hand! Tap “Ready!” to see what it could win or lose.';
  if (!n.cups) return n.hands > 1 ? `No tea left, so pay. It adds up toward the rent, and the next hand brings ${Run.refill(s)} teas.` : 'No tea left, so pay.'; const c = s.charms[0], h = c && Run.helping(s, v)[c.u];
  if (s.know === 1 && h && !n.tossed) return h.why ? `${D.CHARMS[c.id].name} is grey for now. ${h.why[1]}` : `${D.CHARMS[c.id].name} is helping this hand. ${D.CHARMS[c.id].text}`;
  if (s.know === 2 && n.plum && !n.tossed) return 'New: a plum on the roof, by your coins. Lay down or grab four of a kind to get it.';
  if (!glows() && s.know === 3 && n.tossed) return 'Guests’ tiles no longer light up. Tap one that goes with two of yours. Settings can show hints again.';
  if (!n.tossed) return marks() ? 'Swap the tiles marked ✕ to build more sets. Pay when the hand is worth enough.' : s.know === 1 ? 'No more ✕ marks: you choose. Swap what is far from a set, and keep pairs and neighbours like 4 and 5.' : 'Swap tiles that don’t fit to build more sets. Pay when the hand is worth enough.'; if (n.hands === 1) return `Last hand. It has to pay the ${big(need)} that is left.`;
  return `Swap again for a better hand, or pay now for 14 new tiles and ${Run.refill(s)} more teas.`;
}

/* ---------- the guided first table: one idea at a time. at: what stays lit, want: what the player has to do ---------- */
const GUIDE = [
  { at: 'rent', next: 1, t: () => `You run a tea house. Tonight’s rent is ${big(s.n.rent)}. You pay it with tiles, and you have 3 hands to do it.` },
  { at: 'rack', next: 1, t: () => 'Only sets count. 2, 3, 4 of Bamboo is a run. One pair counts too, like the two Red Dragons, but only one. Grey tiles pay nothing.' },
  { at: 'score rack', next: 1, t: v => `The run and the pair make ${v.p} points. <b>Fan</b> multiplies them: 1 to start, and 1 more for the run. ${v.p} times ${v.f} pays ${big(v.total)}.` },
  { at: 'rack act', want: 'toss', t: v => `${big(v.total)} is not enough, so make the hand better. Tap the 3 tiles marked ✕, then <b>Swap</b>. It costs 1 tea.` },
  { at: 'score rack', next: 1, t: v => `You drew a third 9. Three of a kind is a set too, and now the hand pays ${big(v.total)}.` },
  { at: 'seats rack', want: 'grab', t: () => 'After every swap, each guest throws a random tile. This 8 joins the 6 and 7 that light up. Tap it to grab it.' },
  { at: 'rack act score', want: 'toss', t: () => 'Three sets, and one tile extra. You have 1 and 3 of Dots, so a 2 makes the fourth. Swap the 2 marked tiles.' },
  { at: 'rack act score', want: 'pay', t: () => 'The 2 came. Four sets and a pair is a <b>full hand</b>: 40 more points and 3 more fan. Paying uses 1 of your 3 hands.' }
];
const guide = () => (s && s.phase === 'play' && s.guide !== null && s.guide !== undefined ? GUIDE[s.guide] : null);
const guideNo = { toss: 'Tap the marked tiles, then Swap.', grab: 'Tap the 8 the first guest threw.', pay: 'Tap Pay.' };
/* May the player do this now? While the guide runs, only the thing it asks for. */
const may = what => { const g = guide(); if (!g || g.want === what) return true; no(g.want ? guideNo[g.want] : 'Tap Next to go on.'); return false; };
const guided = () => { if (guide()) s.guide++; };
let V = null, W = null;
/* where each screen was scrolled to, so that a tap or a trip into a box and back never jumps to the top; go() starts afresh */
let seenAt = {};
const place = at => (screen === 'run' && s ? at + s.r + '.' + s.t : at);
function render() {
  const was = scr.dataset.at, from = $('#scroll'); if (from) seenAt[scr.dataset.place] = from.scrollTop; let h = '', at = screen;
  stage.classList.toggle('short', tall < 745); if (screen === 'run') {
    if (s.over || s.done) { at = 'over'; h = X.over(s, news, sv.cur === 'day', { heir: sv.meta.heir, goal: goal() }); }
    else if (s.phase === 'play') { V = Run.view(s); u.glow = glows(); W = u.mode || s.n.ready ? null : Run.waits(s, V); const g = guide(); h = X.play(s, V, u, W, g || tall < 745 && Object.keys(s.n.dem).length ? '' : tips(V, W), g && { at: g.at + (g.want ? ' ' + g.want : ''), next: g.next, t: g.t(V) }, u.mode || !marks() || g && g.want !== 'toss' ? [] : Run.advice(s, V)); at = 'play'; }
    else { at = s.phase; h = s.phase === 'pick' ? X.pick(s, u) : X[s.phase](s, sv.meta.found); }
    for (const c of s.charms) sv.meta.found[c.id] = 1;
  } else if (screen === 'title') h = X.title(sv, day()); else if (screen === 'setup') h = X.setup(sv, u, open); else if (screen === 'cabinet') { h = X.cabinet(sv, tab); at = 'cabinet' + tab; } else if (screen === 'lesson') h = lesson();
  Sound.track(screen !== 'run' || at === 'over' ? 'table' : s.phase === 'play' && Object.keys(s.n.dem).length ? 'landlord' : ['market', 'open', 'pick'].includes(s.phase) ? 'market' : s.t % 2 ? 'late' : 'table');
  stage.classList.toggle('nonum', !sv.set.nums); if (at !== was && at !== 'play') $('#say').classList.remove('on'); scr.innerHTML = h; scr.dataset.at = at; scr.dataset.place = place(at); if ($('#scroll')) $('#scroll').scrollTop = at === was || at === 'market' || screen === 'cabinet' ? seenAt[place(at)] || 0 : 0;
  roomy(at); if (at !== was) turned = true;
  if (at !== was && !still) { const el = scr.firstElementChild; el && el.animate([{ transform: 'translateX(46px)', opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'steps(5)' }); }
}
/* What the screen has to hold differs from hand to hand: tighten the table when it runs over, and give the title picture what the buttons leave. */
function roomy(at) {
  if (at === 'title') { const b = $('.title .btns'); $('.lid').style.setProperty('--lw', Math.max(120, Math.min(340, (tall - b.offsetHeight - 52) / 1.0941)) + 'px'); }
  if (at === 'over') for (const q of ['.dead', '.bestline', '.goal', '.shelf', '.news', '.tip']) { const l = scr.firstElementChild, e = l.querySelector(q), first = [...l.children].find(k => !k.hidden); if (e && first.getBoundingClientRect().top < stage.getBoundingClientRect().top + 6 * Z) e.hidden = true; }
  if (at !== 'play') return; const m = $('.mid2'), r = $('.rack'), full = () => { const a = m.getBoundingClientRect(), b = r.getBoundingClientRect(); return b.bottom > a.bottom + 2 * Z || m.firstElementChild.getBoundingClientRect().top < a.top - 3 * Z; };
  if (full()) { stage.classList.add('short'); if (full()) scr.firstElementChild.style.setProperty('--k', 0); }
}
const go = to => { if ($('#scroll')) $('#scroll').id = ''; seenAt = {}; screen = to; closeSheet(); render(); };

/* ---------- motion: things move like cut paper ---------- */
const spots = () => { const m = {}; for (const el of $$('.rack [data-tile]')) m[el.dataset.tile] = box(el); return m; };
/* tiles slide from where they were; new ones drop in from above */
function slide(old, fresh) {
  if (still) return; let i = 0; for (const el of $$('.rack [data-tile]')) { const a = old[el.dataset.tile], b = box(el), up = el.classList.contains('sel') ? ' translateY(-9px)' : ''; if (a && !(fresh && fresh.includes(+el.dataset.tile))) { if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1) el.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` + up }, { transform: 'none' + '' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.3,1)' }); } else el.animate([{ transform: `translate(${130 - b.x * 0.2}px,-190px) rotate(9deg)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: 30 * i++, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); }
  $$('.thr').forEach((el, j) => fresh && el.animate([{ transform: 'translateY(-40px) rotate(-12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 190, delay: 160 + j * 90, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' }));
}
const kick = (el, k = 1) => el && !still && el.animate([{ transform: 'none' }, { transform: `translateY(${-9 * k}px) rotate(${-5 * k}deg) scale(${1 + 0.1 * k})` }, { transform: `rotate(${4 * k}deg)` }, { transform: 'none' }], { duration: 260 });
function pop(x, y, text, cls) { const e = document.createElement('span'); e.className = 'pop ' + (cls || ''); e.innerHTML = text; e.style.top = Math.max(20, y) + 'px'; fx.append(e); const half = e.offsetWidth / 2 + 4; e.style.left = Math.max(half, Math.min(390 - half, x)) + 'px'; const a = e.animate([{ transform: 'translate(-50%,-20%) scale(.6) rotate(-6deg)', opacity: 0 }, { transform: 'translate(-50%,-60%) scale(1.12) rotate(-3deg)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-60%) rotate(-2deg)', opacity: 1, offset: 0.75 }, { transform: 'translate(-50%,-110%)', opacity: 0 }], { duration: still ? 60 : sv.set.fast ? 520 : 800 }); a.onfinish = () => e.remove(); return e; }
/* a match strikes at the corner of a box */
function strike(el) { if (still || !el) return; const b = box(el), e = document.createElement('span'); e.style.cssText = `position:absolute;left:${b.x + b.w - 20}px;top:${b.y - 16}px;width:28px;height:36px`; e.innerHTML = U.FLAME.replace('class="flame"', ''); fx.append(e); e.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.5) rotate(8deg)' }, { transform: 'scale(1.1) rotate(-6deg)' }, { transform: 'scale(.1)' }], { duration: 420, easing: 'steps(6)' }).onfinish = () => e.remove(); }
/* A message goes after two seconds, or with the next tap, so it never lies over the screen that comes next. */
let sayT = 0, saidAt = 0; const hush = () => { clearTimeout(sayT); $('#say').classList.remove('on'); }; function say(t) { const e = $('#say'); e.innerHTML = t; e.classList.add('on'); clearTimeout(sayT); saidAt = performance.now(); sayT = setTimeout(hush, 1900); }
const no = t => { Sound.play('no'); say(t); };

/* ---------- what just changed: sets click together, charms wake up, numbers climb ---------- */
const tween = (el, a, b, ms, show) => { if (!el || a === b || still) return; const t0 = performance.now(), key = el.tw = {}; const f = t => { if (el.tw !== key || !el.isConnected) return; const q = Math.max(0, Math.min(1, (t - t0) / ms)), e = 1 - Math.pow(1 - q, 3); el.textContent = show(a + (b - a) * e); if (q < 1) requestAnimationFrame(f); else el.textContent = show(b); }; el.textContent = show(a); requestAnimationFrame(f); };
const groups = v => v.laid.concat(v.sets, v.pair ? [v.pair] : []).map(q => q.tiles.map(t => t.id).sort().join());
const lit = v => { const h = s.n.hid.length ? {} : Run.helping(s, v); return s.charms.filter(c => h[c.u] && h[c.u].on).map(c => c.u); };
const snap = () => ({ v: V, sets: groups(V), lit: lit(V), full: V.full, hid: s.n.hid.length });
/* was: a snap() from before the move. */
function cheer(was, late = 0) {
  if (s.phase !== 'play' || s.n.hid.length || s.n.ready && !s.n.landed) return; const v = V, n0 = was.hid ? { p: 0, f: 1, total: 0 } : was.v;
  tween($('#pN'), n0.p, v.p, 420, short); tween($('#fN'), n0.f, v.f, 420, q => fan(Math.round(q))); tween($('#total'), n0.total, v.total, 560, short);
  if (v.total > n0.total && !still) { const b = box($('.score .r')); setTimeout(() => pop(b.x + b.w / 2, b.y - 2, '+' + short(v.total - n0.total), 'f'), late + 120); kick($('#total'), 1); }
  const fresh = v.laid.concat(v.sets, v.pair ? [v.pair] : []).filter((q, i) => !was.sets.includes(groups(v)[i])); let i = 0;
  for (const q of fresh) { const els = q.tiles.map(t => $(`.rack [data-tile="${t.id}"]`)).filter(Boolean), g = els[0] && els[0].closest('.g'), lb = g && g.querySelector('.lb'), d = late + 170 * i++; if (still || !g) continue;
    if (lb) lb.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1.06)', offset: 0.7 }, { transform: 'none' }], { duration: 240, delay: d, fill: 'backwards', easing: 'ease-out' }); setTimeout(() => { if (!els[0].isConnected) return; els.forEach(e => kick(e, 0.7)); if (q.type !== 'pair') Sound.play('step', 2 + i * 2); }, d); }
  lit(v).filter(c => !was.lit.includes(c)).forEach((c, j) => setTimeout(() => { const e = $(`.shelf [data-u="${c}"]`); if (e) { kick(e, 1.2); strike(e); Sound.play('charm', j); } }, late + 200 + 130 * j));
  if (v.full && !was.full) { setTimeout(() => { const p = v.pats.includes('plum'); banner(p ? 'PLUM ON THE ROOF!' : 'FULL HAND!', p ? 'A full hand, and the plum is in it' : Run.title(v), p ? 'plumy' : ''); if (p) for (let j = 0; j < 4; j++) setTimeout(() => petals(60 + j * 90, 330 + j % 2 * 40, 9), j * 130); }, late + 260); $$('.rack [data-tile]').forEach((el, j) => setTimeout(() => el.isConnected && kick(el, 1), late + 300 + j * 28)); setTimeout(() => Sound.play('match'), late + 260); }
}
/* a paper strip across the table */
function banner(t, small, cls) { if (still) return; const e = document.createElement('div'); e.className = 'banner ' + (cls || ''); e.innerHTML = `<span class="big">${t}</span>${small && small !== 'Full hand' ? `<span>${small}</span>` : ''}`; fx.append(e); e.animate([{ transform: 'translateX(-110%) rotate(-3deg)' }, { transform: 'translateX(2%) rotate(-3deg)', offset: 0.16 }, { transform: 'translateX(0) rotate(-3deg)', offset: 0.22 }, { transform: 'translateX(0) rotate(-3deg)', offset: 0.8 }, { transform: 'translateX(110%) rotate(-3deg)' }], { duration: sv.set.fast ? 800 : 1250, easing: 'ease-out' }).onfinish = () => e.remove(); }
/* the plum rolls off the roof, falls past the guests and lands in the hand, with petals */
async function plumDrop(from, id) {
  const el = $(`.rack [data-tile="${id}"]`); if (!el || still || !from) return; const b = box(el), x = from.x + from.w / 2 - b.x - b.w / 2, y = from.y - b.y; Sound.play('charm', 9);
  petals(from.x + from.w / 2, from.y + 10, 7); await el.animate([{ transform: `translate(${x}px,${y}px) scale(.5)`, zIndex: 9 }, { transform: `translate(${x - 18}px,${y - 16}px) scale(.8) rotate(-50deg)`, offset: 0.2, zIndex: 9, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translate(0,0) scale(1.12) rotate(8deg)', offset: 0.82, zIndex: 9 }, { transform: 'translate(0,-12px) rotate(-4deg)', offset: 0.91 }, { transform: 'none' }], { duration: sv.set.fast ? 420 : 760 }).finished; petals(b.x + b.w / 2, b.y + b.h / 2, 12); Sound.play('coin');
}
function petals(x, y, n) { if (still) return; for (let i = 0; i < n; i++) { const e = document.createElement('i'), a = i / n * 6.28 + Math.random(), d = 40 + Math.random() * 60; e.className = 'petal' + (i % 3 ? '' : ' w'); e.style.cssText = `left:${x}px;top:${y}px`; fx.append(e); e.animate([{ transform: 'scale(.3)' }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d * 0.7}px) rotate(${a * 90}deg)`, opacity: 1, offset: 0.4, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * d * 1.3 + 14}px,${Math.sin(a) * d + 130}px) rotate(${a * 200}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 500, easing: 'ease-out' }).onfinish = () => e.remove(); } }
/* something bought flies to the shelf */
function flyTo(from, find) { const el = $(find); if (still || !el || !from) return; const b = box(el); el.style.transformOrigin = '0 0'; el.animate([{ transform: `translate(${from.x - b.x}px,${from.y - b.y}px) scale(${from.w / b.w})`, zIndex: 9 }, { transform: 'translate(0,-14px) scale(1.06)', offset: 0.75 }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.3,.7,.3,1)' }); }
const spend = was => { const e = $('.coins'); if (e && was !== s.coins) { const n = e.lastChild; if (n && n.nodeType === 3) { const o = { get isConnected() { return n.isConnected; }, set textContent(q) { n.nodeValue = q; } }; tween(o, was, s.coins, 380, q => String(Math.round(q))); } } };
/* cards dealt out one after the other */
const deal = (sel, d = 0) => { if (!still) $$(sel).forEach((el, i) => el.animate([{ transform: 'translateY(46px) rotate(2deg)', opacity: 0 }, { transform: 'translateY(-4px)', opacity: 1, offset: 0.75 }, { transform: 'none', opacity: 1 }], { duration: 240, delay: d + i * 85, fill: 'backwards', easing: 'ease-out' })); };

/* ---------- sheets ---------- */
/* the same sheet again (a switch was flipped) keeps its scroll and does not slide in a second time */
function openSheet(html, foot) { const e = $('#sheet'), head = () => ($('#sheet h2') || {}).textContent, old = sheet && head(), y = old && $('#sheet .body').scrollTop; sheet = true; e.innerHTML = `<button class="x" data-do="close" aria-label="Close">✕</button><div class="body">${html}</div>${foot ? `<div class="foot">${foot}</div>` : ''}`; e.hidden = $('#veil').hidden = false; scr.inert = true; if (old && old === head()) { $('#sheet .body').scrollTop = y; return; } turned = true; e.tabIndex = -1; e.focus({ preventScroll: true }); if (!still) e.animate([{ transform: 'translateY(60px)' }, { transform: 'none' }], { duration: 130, easing: 'steps(4)' }); }
function closeSheet() { if (sheet) turned = true; sheet = null; if (App) App.closed(); scr.inert = false; $('#sheet').hidden = $('#veil').hidden = true; }

/* ---------- playing ---------- */
const act = fn => async (...a) => { if (busy) return; busy = true; skip = false; try { await fn(...a); } finally { busy = false; skip = false; save(); } };
const clearSel = () => { u.sel = []; u.mode = null; };
const throwTiles = act(async () => {
  if (!may('toss')) return; if (guide() && u.sel.length < Run.advice(s, V).length) return no('Tap all the marked tiles first.'); if (!u.sel.length) return no('Tap the tiles you want to swap first.'); if (u.sel.length > Run.limit(s)) return no(`You can swap ${Run.limit(s)} tiles at a time.`); if (!Run.canThrow(s, u.sel)) return no('No tea left. Pay with this hand.');
  Sound.play('throw', u.sel.length); if (!still) { $$('.rack .sel').forEach((el, i) => el.animate([{ transform: 'translateY(-9px)' }, { transform: `translate(${60 - i * 14}px,-150px) rotate(${20 + i * 9}deg)`, opacity: 0 }], { duration: 170, delay: i * 22, fill: 'forwards', easing: 'ease-in' })); await wait(150 + u.sel.length * 22); }
  const old = spots(), c = s.coins, owed = s.n.rent, was = snap(), got = Run.toss(s, u.sel); guided(); clearSel(); render(); slide(old, got); cheer(was, 240); Sound.play('deal', got.length); if (s.coins > c) coinPop(s.coins - c); if (s.n.rent > owed) { say('The rent grows to ' + big(s.n.rent) + '.'); kick($('#rentN'), 1); } s.n.offers.forEach((o, i) => o && !o.gone && setTimeout(() => Sound.play('guest', i), 200 + i * 90)); await wait(200);
});
const coinPop = n => { const e = $('#coins'); if (e) { const b = box(e); pop(b.x + 10, b.y + 34, `+${plural(n, 'coin')}`, 'c'); Sound.play('coin'); } };
const doGrab = act(async (i, q) => {
  closeSheet(); const el = $(`.thr[data-i="${i}"] .t`), old = spots(), o = s.n.offers[i], c = s.coins, cups = s.n.cups, was = snap(); if (el) { old[o.id] = box(el); old[o.id + 0.5] = box(el); }
  if (!Run.grab(s, i, q)) return; guided(); Sound.play(q.type === 'four' ? 'four' : 'grab'); clearSel(); render(); slide(old); cheer(was, 180); if (s.coins > c) coinPop(s.coins - c); if (s.n.cups > cups) say(`${plural(s.n.cups - cups, 'cup')} of tea poured`); await wait(220);
});
function offer(i) {
  if (guide() && (!may('grab') || i)) return i && guide().want === 'grab' ? no(guideNo.grab) : 0;
  const o = s.n.offers[i]; if (!o || o.gone) return guest(i); if (Run.quiet(s)) return no(s.rule === 'silent' ? 'No grabbing in a silent house.' : 'Mister Hush allows one grab a hand.'); const l = Run.options(s, i, V);
  if (!l.length) { const run = i > 0 && R.grabs(s.n, { id: -1, k: o.k, fin: '' }, o.n, Run.ctx(s), true).length; return no(run ? 'Runs can only be grabbed from the first guest.' : 'You need two tiles that go with it.'); }
  if (l.length === 1 && l[0].better || l[0].view.full) return doGrab(i, l[0]); const name = { run: 'A run', three: 'Three of a kind', four: 'Four of a kind', finish: 'Finish the hand' };
  openSheet(`<h2>Grab it for what?</h2>${s.n.hid.length ? '<p>Some of your tiles are still face down.</p>' : l[0].better ? '' : `<p>This makes no new set. Your hand pays ${short(V.total)} now.</p>`}${l.slice(0, 5).map((q, j) => `<button class="pan green card" style="min-height:76px;--tw:36px" data-do="take1" data-i="${i}" data-j="${j}"><span class="trio" style="--tw:36px">${q.as.map(flat).join('')}</span><span class="tx"><b>${name[q.type]}</b>${s.n.hid.length ? '' : `Hand pays ${short(q.view.total)}`}</span></button>`).join('')}`);
}
/* The counting show: every set, charm and pattern has its turn, then the total lands on the rent. */
const pay = act(async () => {
  const n = s.n, v = V, c = Run.ctx(s); if (s.n.ready && !s.n.landed || !may('pay')) return; if (guide()) { s.guide = null; sv.meta.guide = true; } clearSel(); const hid = n.hid.length; if (hid) { n.hid = []; } render();
  const act = $('.act'); if (act) act.style.visibility = 'hidden'; let p = 0, f = 1, i = 0; const pN = $('#pN'), fN = $('#fN'), ti = $('#ti'), tot = $('#total'), title = ti && ti.innerHTML, base = s.know < 4 ? 600 : 420, lit = els => { $$('.play .now').forEach(e => e.classList.remove('now')); els.forEach(e => e && e.classList.add('now')); }, set = () => { pN.textContent = short(p); fN.textContent = fan(f); };
  $('.play').classList.add('counting'); $('#calc').classList.toggle('s', (short(v.p) + fan(v.f)).length > 6); tot.textContent = '';
  if (v.dead) { say('Only full hands pay here.'); Sound.play('no'); set(); await wait(900); }
  else { set(); await wait(200);
    for (const q of R.explain(v, c)) {
      const els = (q.ids || []).map(id => $(`.rack [data-tile="${id}"]`)).filter(Boolean), ch = q.kind === 'charm' ? $(`.shelf [data-charm="${q.id}"]`) : null; p += q.p || 0; f = q.x ? f * q.x : f + (q.f || 0); set(); const pace = Math.max(120, base * Math.pow(0.87, i)), heat = p * f / Math.max(1, n.rent);
      const by = (q.by || []).map(b => $(`.shelf [data-charm="${b}"]`)).filter(Boolean); lit([...els.map(e => e.closest('.g')), ch, ...by]); by.forEach(e => { kick(e, 1.6); strike(e); });
      els.forEach(el => kick(el, 0.8)); let label = q.void ? 'Pays nothing' : q.x ? '×' + fan(q.x) + ' fan' : U.effect(q); if (q.coins) label += (label ? ', ' : '') + `+${plural(q.coins, 'coin')}`; const cls = q.x ? 'x' : q.f && !q.p ? 'f' : q.coins && !q.p && !q.f ? 'c' : '';
      if (q.kind === 'set') ti.textContent = { run: 'Run', three: 'Three of a kind', four: 'Four of a kind', pair: v.special ? 'All 14 tiles' : 'Pair' }[q.type] || 'Set'; if (q.by && q.by.length) ti.textContent = D.CHARMS[q.by[0]].name; if (q.kind === 'charm' && D.CHARMS[q.id]) ti.textContent = D.CHARMS[q.id].name;
      if (ch) { kick(ch, 1.6); strike(ch); const b = box(ch); if (label) pop(b.x + b.w / 2, b.y + 6, label, cls); Sound.play(q.x ? 'mult' : 'charm', i, heat); }
      else if (els.length) { const b = box(els[Math.floor(els.length / 2)]); if (label) pop(b.x + b.w / 2, b.y - 6, label, cls); Sound.play(q.void ? 'no' : 'step', i, heat); }
      else { const b = box($('.score')), nm = q.kind === 'full' ? 'Full hand' : q.kind === 'pat' ? Run.patName(q.id.slice(4)) : q.kind === 'ready' ? 'Ready!' : q.kind === 'china' ? 'Porcelain' : q.kind === 'charm' && D.CHARMS[q.id] ? D.CHARMS[q.id].name : ''; if (nm) ti.textContent = nm; if (label) pop(b.x + 90, b.y - 6, (nm && q.kind !== 'charm' ? nm + ' ' : '') + label, cls); Sound.play(q.x ? 'mult' : 'charm', i, heat); }
      i++; await wait(pace);
    }
    lit([]); ti.innerHTML = title; tot.textContent = short(v.total); if (!still) tot.animate([{ transform: 'scale(2.1) rotate(-8deg)' }, { transform: 'scale(1)' }], { duration: 190, easing: 'cubic-bezier(.2,2,.5,1)' }); Sound.play('slam'); strike($('.score .r')); await wait(520); }
  const m = $('.match'), now = n.paid + v.total; if (m) m.style.setProperty('--at', Math.max(4, Math.min(100, now / n.rent * 100)) + '%'); 
  if (v.total && !v.dead) {   // the money goes over: coins pour and the number rolls for as long as the hand is worth. Hurrying the count still leaves this part; another tap ends it
    skip = false; const share = v.total / Math.max(1, n.rent), len = Sound.pour(share, still || sv.set.fast ? 0.55 : 1) * 1000, el = $('#paid'); Sound.play('match'); el.textContent = short(now); tween(el, n.paid, now, len, q => short(Math.round(q)));
    for (let at = 0, k = 0; at < len + 400 && !skip; at += 100, k++) { if (at < len && k % 3 === 0 && Sound.sizeOf(share) > 1) { strike(el); kick(tot, 0.6); } await new Promise(r => setTimeout(r, still ? 0 : 100)); } if (skip) Sound.cut();
  } else { $('#paid').textContent = short(now); await wait(200); }
  const coins = s.coins; hang(v); Run.pay(s); if (v.full) for (const q of v.pats) sv.meta.pats[q] = (sv.meta.pats[q] || 0) + 1; sv.meta.best = Math.max(sv.meta.best, v.total); if (v.coins) coinPop(v.coins); settle(coins); if (s.phase === 'play') say(`${big(v.total)} paid, ${big(s.n.rent - s.n.paid)} to go. New tiles, ${Run.refill(s)} more teas!`);
});
/* The wall in the cabinet: the ten hands that paid the most, with their tiles and the charms that helped. */
const WALL = 10; function hang(v) {
  const m = sv.meta; if (!v.total || m.wall.length >= WALL && v.total <= m.wall[WALL - 1].t) return; const t = l => l.map(q => [q.k, q.fin || '']);
  m.wall.push({ t: v.total, n: Run.title(v), g: v.special ? [t(v.special.tiles)] : v.laid.concat(v.sets, v.pair ? [v.pair] : []).map(q => t(q.tiles)), c: s.charms.map(c => c.id) }); m.wall.sort((a, b) => b.t - a.t); m.wall.length = Math.min(m.wall.length, WALL);
}
/* after a hand is over: a new deal, the bill, or the end */
const about = () => ({ table: Run.tableNo(s), case: s.box, lantern: s.lamp, rule: s.rule || '', daily: !!s.daily, heir: s.heir || '', soft: !!s.gentle, know: Math.min(9, sv.meta.know) });
function settle() {
  turned = true; render(); if (s.phase === 'play') { Sound.play('deal', 14); slide({}, []); return; }
  if (s.phase === 'bill') { const n = s.n, m = sv.meta; track('table_paid', { ...about(), landlord: Run.boss(s) ? Object.keys(n.dem).join('+') : '', gift: !!n.gift, hands: n.hands, _value: Math.round(n.paid / n.rent * 100) / 100 }); m.far = Math.max(m.far, s.r + 1); if (Run.boss(s)) { m.beaten++; for (const d of Object.keys(n.dem)) if (D.LANDLORDS[d]) m.lords[d] = 1; if (Run.last(s)) m.lords.owner = 1; m.far = Math.max(m.far, s.r + 2); } checkNews(); dailyNote(); Sound.play('stamp'); Sound.play(Run.boss(s) ? 'win' : 'coin'); if (!still) { $('.stamp').animate([{ transform: 'rotate(-20deg) scale(3)', opacity: 0 }, { transform: 'rotate(-8deg) scale(1)', opacity: 1 }], { duration: 210, easing: 'ease-in' }); $$('.bl').forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 60, delay: 260 + Math.floor(i / 2) * 160, fill: 'backwards' })); const c = $('#purse'); if (c) { const k = c.querySelector('.coins').lastChild, o = { get isConnected() { return k.isConnected; }, set textContent(q) { k.nodeValue = q; } }; setTimeout(() => tween(o, s.coins - n.bill.reduce((a, b) => a + b[1], 0), s.coins, 520, q => String(Math.round(q))), 260 + n.bill.length * 160); } } }
  if (s.over) { sv.meta.runs++; track('run_over', { ...about(), landlord: s.n ? Object.keys(s.n.dem).join('+') : '', charms: s.charms.length, best: s.stats.bestName, _value: s.stats.tables }); checkNews(); dailyNote(); Sound.play('lose'); render(); smoke(); }
}
/* the match goes out */
function smoke() { const e = $('.dead'); if (!e || e.hidden || still) return; e.querySelector('.flame').animate([{ transform: 'scale(1.1)' }, { transform: 'scale(1.25) rotate(8deg)', offset: 0.4 }, { transform: 'scale(0) translateY(20px)' }], { duration: 700, fill: 'forwards', easing: 'ease-in' }); const b = box(e); for (let i = 0; i < 6; i++) { const p = document.createElement('i'); p.className = 'puff'; p.style.left = b.x + b.w / 2 - 8 + 'px'; p.style.top = b.y + 14 + 'px'; fx.append(p); p.animate([{ transform: 'scale(.3)', opacity: 0 }, { opacity: 0.8, offset: 0.2 }, { transform: `translate(${(i % 2 ? 1 : -1) * (8 + i * 4)}px,-${60 + i * 12}px) scale(1.7)`, opacity: 0 }], { duration: 1300, delay: 620 + i * 130, fill: 'backwards' }).onfinish = () => p.remove(); } }
/* Only the first go at tonight’s table counts; later ones are practice and leave the result alone. */
function dailyNote() { if (sv.cur !== 'day' || !s.daily || s.practice) return; const m = sv.meta.daily, d = m[s.daily]; if (d && d.end) return; m[s.daily] = { tables: s.stats.tables, best: s.stats.best, name: s.stats.bestName, end: s.over }; const k = Object.keys(m).sort(); while (k.length > 40) delete m[k.shift()]; }
/* Before the call: what you wait for, how likely it is, and what a miss costs. */
const askReady = () => {
  if (!W || busy) return; const l = Run.calls(s, V), need = s.n.rent - s.n.paid, more = l.length > 1; if (!l.length) return; const pct = o => Math.max(1, Math.min(99, Math.round(o.odds * 100)));
  const card = (o, i) => `<button class="pan ${i ? 'navy' : 'must'} card rdy" data-do="callready" data-i="${o.id}" style="--tw:30px"><span class="big">×${fan(o.pays)}</span><span class="tx"><span class="trio">${o.kinds.slice(0, 6).map(flat).join('')}${o.kinds.length > 6 ? `<b>+${o.kinds.length - 6}</b>` : ''}</span><b class="in">${pct(o)} in 100</b>, swaps ${R.name(s.n.rack.find(t => t.id === o.id).k)}</span></button>`;
  openSheet(`<h2>Call “Ready!”?</h2><p>You are one tile from a full hand. ${more ? 'Choose what to wait for: the fewer kinds, the more it pays.' : 'The fewer kinds you wait for, the more it pays.'} You have <b>${plural(l[0].draws, 'draw')}</b>, and ${more ? 'each card' : 'the card'} says how often it comes in.</p>${l.map(card).join('')}<p><b class="red">If it doesn’t come</b>, the hand is lost and pays nothing.${l[0].draws > 2 && s.n.hands > 1 ? ' You can give up part way and keep the tea that is left.' : ''}</p>${V.total ? `<p class="last">You could pay ${big(V.total)} now${V.total >= need ? ', which <b>covers the rent</b>' : ''}.</p>` : ''}`, btn('Not yet', 'close', 'sp1'));
};
const ready = act(async e => { const w = W && Run.calls(s, V).find(o => o.id === +e.i); closeSheet(); if (!w) return; const old = spots(), t = w.id; Sound.play('gong'); if (!still) { const el = $(`.rack [data-tile="${t}"]`); if (el) { el.animate([{ transform: 'none' }, { transform: 'translate(40px,-150px) rotate(24deg)', opacity: 0 }], { duration: 200, fill: 'forwards' }); await wait(190); } } Run.callReady(s, w); clearSel(); render(); slide(old); const b = box($('.score')); pop(195, b.y - 40, 'READY!', 'x'); await wait(300); });
const fold = act(async () => { const c = s.n.cups; if (!Run.foldReady(s)) return; Sound.play('no'); settle(); say(`New hand. You kept ${plural(c, 'tea')} and got ${Run.refill(s)} more.`); await wait(200); });
const drawOne = act(async () => {
  const o = Run.readyDraw(s); if (!o) return; if (o.tile && o.landed !== 'draw') { const e = document.createElement('div'); e.style.cssText = 'position:absolute;left:158px;top:44%;--tw:74px'; e.innerHTML = tile(o.tile, { flat: true }); fx.append(e); Sound.play('deal', 1); if (!still) e.animate([{ transform: 'translateY(-90px) rotate(14deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160 }); await wait(560); if (!still) await e.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(60px) scale(.5)', opacity: 0 }], { duration: 130 }).finished; e.remove(); }
  if (o.landed !== null) { render(); turned = true; const g = o.landed === 'draw' ? null : D.GUESTS[Run.seats(s)[o.landed]].name; say(g ? `${g} threw it!` : 'You drew it!'); Sound.play('win'); $$('.rack [data-tile]').forEach((el, i) => setTimeout(() => kick(el), i * 24)); await wait(500); return; }
  if (o.lost) { Sound.play('lose'); banner('It never came', o.back ? 'The Walking Stick gives the hand back.' : `That hand is lost and pays nothing.${s.n && s.n.hands > 0 ? ` ${plural(s.n.hands, 'hand')} left.` : ''}`, 'miss'); await wait(1500); settle(); return; }
  render(); $$('.thr').forEach((el, j) => !still && el.animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 130, delay: j * 50, fill: 'backwards' })); s.n.offers.forEach((q, j) => Sound.play('guest', j)); await wait(120);
});

/* ---------- what things say when tapped ---------- */
const polish = c => (c.fin ? `<p class="grn"><b>${D.POLISH[c.fin].name}.</b> ${D.POLISH[c.fin].text}</p>` : '');
const now = c => { const m = { moon: () => `Right now: ×${s.moon.toFixed(1)}.`, owl: () => `Right now: ${s.owl * 4} fan.`, stamps: () => `Right now: ${Object.keys(s.paid).length * 3} fan.` }[c.id] || (D.CHARMS[c.id].grow && c.u && (() => `Grown so far: ${c.g || 0} fan.`)); return m && s ? `<p class="red">${m()}</p>` : ''; };
const status = c => { const h = Run.helping(s, V)[c.u]; return !h ? '' : h.used ? `<p class="grn"><b>Helping this hand:</b> ${V.special ? 'the hand needs it' : plural(h.used, 'set') + (h.used > 1 ? ' need it' : ' needs it')}. It pays ${big(V.total)}, and would pay ${big(Run.without(s, c.id))} without it.</p>` : h.why ? `<p class="red"><b>Not helping this hand.</b> ${h.why[1]}</p>` : h.always ? '<p class="grn"><b>Always on.</b></p>' : `<p class="grn"><b>Helping this hand:</b> ${[h.x > 1 ? `×${fan(h.x)} fan` : '', h.p ? `+${big(h.p)} points` : '', h.f ? `+${fan(h.f)} fan` : '', h.coins ? `+${plural(h.coins, 'coin')}` : ''].filter(Boolean).join(', ')}.</p>`; };
/* In the market: what this charm would have done for the last hand you paid. */
const wouldBe = c => {
  const q = Run.withCharm(s, c.id, c.fin); if (!q || D.CHARMS[c.id].grow || q.now === q.was && !D.IDLE[c.id]) return ''; const l = q.n > 1 ? `your last ${q.n} hands` : 'your last hand';
  return q.now === q.was ? `<p class="last">It would have added nothing to ${l}.</p>` : `<p class="last">With your charms now, ${l} would pay ${big(q.was)}${q.n > 1 ? ' in all' : ''}. With this too, <b class="red">${big(q.now)}</b>.</p>`;
};
const charmCard = (c, more) => `<div class="row" style="align-items:flex-start;gap:14px">${charm(c, { flat: true, cls: 'xl' })}<div class="sp" style="display:flex;flex-direction:column;gap:7px"><h2>${D.CHARMS[c.id].name}</h2><p>${U.charmText(c.id)}</p>${s ? now(c) : ''}${c.u && s && s.phase === 'play' && !s.n.hid.length ? status(c) : ''}${polish(c)}${more || ''}${!c.u && s && s.phase !== 'play' ? wouldBe(c) : ''}<p style="opacity:.75">${['', 'Common', 'Uncommon', 'Rare'][D.CHARMS[c.id].tier]}</p></div></div>`;
function ownCharm(id) {
  const i = s.charms.findIndex(c => c.u === id), c = s.charms[i]; if (!c) return; const can = Run.canSell(s, c), many = s.charms.length > 1 && !(s.n && s.n.ready);
  openSheet(charmCard(c, c.stuck ? '<p>It can never be sold.</p>' : '') + (many && s.charms.some(q => /ouble|riple|ultipl/.test(D.CHARMS[q.id].text)) ? '<p>Charms work from left to right. Add first, multiply after.</p>' : ''), `${many ? btn('◀', `move" data-u="${id}" data-i="${i - 1}`, 'slim', '', i === 0) + btn('▶', `move" data-u="${id}" data-i="${i + 1}`, 'slim', '', i === s.charms.length - 1) : ''}${c.stuck ? '' : btn('Sell', `sell" data-u="${id}`, 'must slim sp1', can ? plural(Run.sellPrice(s, c), 'coin') : 'Between tables', !can)}`);
}
function guest(i) {
  const g = Run.seats(s)[i], str = s.phase === 'play' && Run.canString(s); if (!g) return;
  openSheet(`<div class="row" style="align-items:flex-start;gap:14px">${U.face(g, 120, i)}<div class="sp"><h2>${D.GUESTS[g].name}</h2><p style="margin-top:7px">${D.GUESTS[g].text}</p></div></div><p>Every time you swap, they throw a new tile. ${i === 0 || Run.has(s, 'ears') ? 'It can finish a run or a three.' : 'It can finish a three, but only the first guest’s can finish a run.'} Any guest’s tile can complete a full hand.</p>${hoping(i)}${str ? `<p><b>Pull a string:</b> what should they throw?</p>${pool(g, `string" data-s="${i}`)}` : ''}`);
}
/* What to hope for from this guest with the hand on the table. */
function hoping(i) {
  if (s.phase !== 'play' || s.n.hid.length || guide() || !glows()) return ''; const h = Run.hopes(s, i); if (!h) return Run.quiet(s) ? `<p class="last">${s.rule === 'silent' ? 'No grabbing in this house.' : 'You have had your one grab this hand.'}</p>` : ''; if (!h.kinds.length) return '<p class="last">Nothing they throw fits this hand yet. Hold two tiles that need one more.</p>';
  return `<p class="last">${plural(h.kinds.length, 'tile')} of the ${h.pool} they can throw would help you now:</p><div class="row" style="--tw:30px;gap:4px;flex-wrap:wrap;padding-top:6px">${h.kinds.map(flat).join('')}</div>`;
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
  openSheet(`<h2>Settings</h2><div>${sw('Sound', 'sound', Sound.on)}${sw('Music', 'music', Sound.music && Sound.on)}${sw('Quick counting', 'fast', sv.set.fast)}${sw('Numbers on tiles', 'nums', sv.set.nums)}${sw('Show hints', 'hints', sv.set.help)}</div>${App ? App.settings() : ''}${guide() ? btn('Skip the guide', 'skipguide', 'slim') : ''}${run ? `<p>Round ${s.r + 1}, table ${s.t + 1} of 3. ${D.CASES[s.box].name}, ${D.LANTERNS[s.lamp].name.toLowerCase()}${s.rule ? `, ${D.HOUSERULES[s.rule].name}: ${D.HOUSERULES[s.rule].text}` : '.'}</p>` : ''}${sv.dev ? `<div>${sw('Testing: everything open', 'dev', true)}</div>${run ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${btn('+50 coins', 'devcoins', 'slim')}${btn('Win this table', 'devwin', 'slim')}${btn('Add a charm', 'devcharm', 'slim')}${btn('Next round', 'devround', 'slim')}</div>` : ''}<p>Hear a payout:</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[['Small', 0.1], ['Good', 0.5], ['Big', 1.2], ['Huge', 3]].map(q => btn(q[0], `devpour" data-n="${q[1]}`, 'slim')).join('')}</div>` : ''}`, run ? btn('Save and leave', 'title', 'sp1') + btn('Give up', 'giveup', 'sp1') : '');
}

/* ---------- before the guided table: what a set is ---------- */
function lesson() {
  const line = (ks, name, text) => `<div class="pan row" style="gap:12px;--tw:42px;min-height:86px"><span class="trio">${ks.map(flat).join('')}</span><span class="sp" style="line-height:1.2"><b class="big" style="font-size:20px">${name}</b><br>${text}</span></div>`;
  return `<div class="scr lesson"><div class="on-navy mid" style="padding-top:6px"><span class="big" style="font-size:29px;color:var(--must)">Pay the rent with tiles</span><p style="font-size:19px;margin-top:6px">You hold 14 tiles. Collect sets:</p></div>
  ${line([1, 2, 3], 'A run', 'Three numbers in a row, all one suit')}${line([15, 15, 15], 'Three of a kind', 'Three of the same tile')}${line([31, 31], 'One pair', 'Two of the same tile')}
  <div class="pan navy row" style="--tw:42px;gap:9px;justify-content:space-between;text-align:center"><span class="su">${flat(4)}Dots</span><span class="su">${flat(13)}Bamboo</span><span class="su"><span class="trio">${flat(31)}${flat(32)}${flat(33)}</span>Three dragons, no runs</span></div>
  <div class="act">${btn('Skip', 'skiplesson', 'sp1', 'I know how')}${btn('Show me', 'lessondone', 'go sp2', 'A guided first table')}</div></div>`;
}
/* The guided table is a run of its own, so a run that is already going stays where it is. */
function firstNight(show) { const slot = sv.run && !sv.run.over && !sv.run.done ? 'first' : 'run'; replace(slot, () => { begin({ box: 'garden', gentle: true, know: show ? 0 : sv.meta.know, plain: show }, 0, slot); if (show) { Run.enterGuided(s); render(); save(); } else { sv.meta.guide = true; save(); } }); }

/* ---------- starting and stopping ---------- */
const soft = () => sv.meta.know < 9 && !sv.dev;   // still meeting things for the first time
let yes = null; const ask = (h, p, keep, label, f) => { yes = f; openSheet(`<h2>${h}</h2><p>${p}</p>`, btn(keep, 'close', 'sp1') + btn(label, 'yes', 'go sp1')); };
const live = k => sv[k] && !sv[k].over && !sv[k].done, where = k => `round ${sv[k].r + 1}, ${['early table', 'late table', 'landlord'][Math.min(2, sv[k].t)]}`;
/* One run to a slot: before a new one takes the place of a run that is still going, say so. */
const replace = (k, f) => (live(k) ? ask('End your other run?', `You have a run going (${where(k)}). Starting this one ends it for good.`, 'Keep it', 'Start new', f) : f());
function begin(o, seed, slot) { sv.cur = slot || (o.daily ? 'day' : 'run'); s = sv[sv.cur] = Run.create(seed || (Math.random() * 2147483647) | 0 || 1, { ...o, heir: o.daily || o.plain ? null : sv.meta.heir }); if (s.heir) sv.meta.heir = null; track('run_start', about()); news = []; clearSel(); save(); go('run'); Sound.play('ui'); if (s.heir) say(`${D.CHARMS[s.heir].name} came along. Its ${Run.passCost(s.heir)} coins come out of your first ones.`); }
function resume(k) { sv.cur = k; s = sv[k]; news = []; clearSel(); go('run'); }
function buy(fn, sound) { const was = s.coins, pic = $('#sheet .charm.xl'), from = pic && box(pic), had = s.charms.map(c => c.u); if (!(typeof fn === 'function' ? fn() : fn)) return no('Not enough coins.'); closeSheet(); Sound.play(sound || 'buy'); render(); spend(was); for (const c of s.charms) if (!had.includes(c.u)) flyTo(from, `.shelf [data-u="${c.u}"]`); if (s.phase === 'open') deal('.scroll>.card', 90); if (s.phase === 'pick') deal('.pick .t'); save(); return true; }
const share = () => { const d = s.daily, b = D.CASES[s.box].name, t = `Plum on the Roof, ${d}\n${b}${s.rule ? ', ' + D.HOUSERULES[s.rule].name : ''}\n${'🔥'.repeat(Math.min(12, Math.floor(s.stats.tables / 2)))}${s.stats.tables % 2 ? '✨' : ''} ${plural(s.stats.tables, 'table')} paid\nBest hand: ${s.stats.bestName || 'none'}, ${big(s.stats.best)}`; if (App && App.share) return App.share(t); const ok = () => say('Copied. Paste it anywhere.'); try { navigator.clipboard.writeText(t).then(ok, () => copyOld(t, ok)); } catch { copyOld(t, ok); } };
function copyOld(t, ok) { const a = document.createElement('textarea'); a.value = t; document.body.append(a); a.select(); try { document.execCommand('copy'); ok(); } catch { say('Could not copy here.'); } a.remove(); }

const DO = {
  close: closeSheet, yes: () => { const f = yes; yes = null; closeSheet(); if (f) f(); }, menu, book: () => openSheet(X.book(screen === 'run' ? s : null)), title: () => { s = null; go('title'); }, lid: () => { if (++lidTaps >= 7) { lidTaps = 0; sv.dev = !sv.dev; save(); render(); say(sv.dev ? 'Testing mode: everything is open.' : 'Testing mode is off.'); } },
  new: () => { if (!sv.meta.guide) return go('lesson'); if (!sv.meta.beaten && !sv.dev && !(sv.run && !sv.run.over)) return begin({ box: 'garden', gentle: true, know: sv.meta.know }); go('setup'); }, guide: () => go('lesson'), skiplesson: () => { if (sv.meta.guide) return go('title'); firstNight(false); }, lessondone: () => firstNight(true), resumefirst: () => resume('first'),
  coach: () => { if (guide() && guide().next) { s.guide++; Sound.play('ui'); render(); save(); } }, skipguide: () => { s.guide = null; sv.meta.guide = true; closeSheet(); render(); save(); }, why: () => { if (!guide() && !s.n.hid.length && !(s.n.ready && !s.n.landed)) openSheet(X.why(s, V)); }, nums: () => { sv.set.nums = !sv.set.nums; save(); render(); menu(); }, hints: () => { sv.set.help = !sv.set.help; save(); render(); menu(); },
  resume: () => resume('run'), resumeday: () => resume('day'), daily: () => { const d = day(); if (sv.day && !sv.day.over && sv.day.daily === d.key) return resume('day'); const old = sv.meta.daily[d.key]; openSheet(`<h2>Tonight’s table</h2><p>Everyone gets the same tiles, market and landlords today.</p><p>${D.CASES[d.box].name}. ${D.CASES[d.box].text}</p>${d.rule ? `<p><b>${D.HOUSERULES[d.rule].name}.</b> ${D.HOUSERULES[d.rule].text}</p>` : ''}${old ? `<p class="red">Your result: ${plural(old.tables, 'table')} paid. Another go is practice.</p>` : '<p>Your first go is the one that counts.</p>'}`, btn(old ? 'Practice' : 'Play', 'godaily', 'go sp1')); }, godaily: () => { const d = day(), again = !!sv.meta.daily[d.key]; replace('day', () => { begin({ box: d.box, rule: d.rule, daily: d.key }, d.seed); s.practice = again; save(); }); },
  passon: e => { const on = sv.meta.heir !== e.i; sv.meta.heir = on ? e.i : null; Sound.play(on ? 'charm' : 'untap', 4); render(); save(); if (on) kick($('.heir .picked'), 1.2); }, leaveheir: () => { sv.meta.heir = null; Sound.play('untap'); render(); save(); }, setbox: e => { u.box = e.i; Sound.play('ui'); render(); }, setlamp: e => { u.lamp = +e.i; Sound.play('ui'); render(); }, setrule: e => { u.rule = e.i || null; Sound.play('ui'); render(); }, begin: () => replace('run', () => begin({ box: u.box, lamp: u.lamp, rule: u.rule, gentle: soft() && u.box === 'garden' && !u.rule && !u.lamp, know: sv.meta.know })),
  cabinet: () => { tab = 'charms'; go('cabinet'); }, tab: e => { tab = e.i; Sound.play('ui'); render(); }, look: e => openSheet(charmCard({ id: e.i, fin: '' })),
  enter: act(async () => { const boss = s.door.dem.length; Run.enter(s); clearSel(); render(); Sound.play(boss ? 'boss' : 'deal', 14); slide({}, []); if (boss) { const l = X.lordOf(s, Object.keys(s.n.dem)); banner(l.name, l.text, 'lordy'); kick($('.boss'), 1); } await wait(200); }), early: () => { const f = s.door.favour; openSheet(`<h2>${D.FAVOURS[f].name}</h2><p>${D.FAVOURS[f].text}</p><p>You skip this table, its coins and its market.</p>`, btn('Close early', 'early2', 'must sp1')); }, early2: () => { const f = s.door.favour, c = s.coins, lv = { ...s.level }; Run.closeEarly(s); closeSheet(); Sound.play('charm', 5); render(); save(); const up = Object.keys(s.level).find(p => s.level[p] > (lv[p] || 0)); if (s.phase === 'door') say(`${D.FAVOURS[f].name}: ${up ? `${D.PATTERNS[up].name} pays ${R.patFan(up, s.level)} fan now` : s.coins > c ? plural(s.coins - c, 'coin') : f === 'tailor' ? plural(s.sticks.length, 'stick') + ' in your sleeve' : f === 'potter' ? '3 of your tiles wear a glaze now' : D.FAVOURS[f].text.replace(/\.$/, '')}.`); },
  swapboss: () => { if (Run.swapBoss(s)) { Sound.play('grab'); render(); save(); } }, bossinfo: () => { const l = X.lordOf(s, Object.keys(s.n.dem)); openSheet(`${U.lord(l.id, 340)}<h2>${l.name}</h2><p>${l.text}</p>${Object.keys(s.n.dem).map(d => `<p class="last"><b>What helps:</b> ${D.LANDLORDS[d].tip}</p>`).join('')}`); },
  throw: throwTiles, pay, ready: askReady, callready: ready, draw: drawOne, fold, offer: e => offer(+e.i), take1: e => doGrab(+e.i, Run.options(s, +e.i, V)[+e.j]), guest: e => guest(+e.i), charm: e => ownCharm(+e.u), sleeve, use: e => useStick(+e.i), unmode: () => { clearSel(); render(); }, usemode: useMode,
  nudge: e => { const g = Run.seats(s)[+e.s]; openSheet(`<h2>${D.GUESTS[g].name}</h2><p>What should they throw?</p>${pool(g, `nudge2" data-i="${e.i}" data-s="${e.s}`)}`); }, nudge2: e => { if (Run.useStick(s, +e.i, [], +e.s, +e.k)) { closeSheet(); Sound.play('guest'); render(); save(); } }, string: e => { if (Run.pullString(s, +e.s, +e.k)) { closeSheet(); Sound.play('guest'); render(); save(); } },
  four: act(async e => { const old = spots(), was = snap(), up = s.n.plum, from = up && $('.plumb') && box($('.plumb')), got = Run.layFour(s, +e.k); if (!got) return; clearSel(); Sound.play('four'); render(); if (up && !s.n.plum) { if (!still) { $('#pN').textContent = short(was.v.p); $('#fN').textContent = fan(was.v.f); $('#total').textContent = short(was.v.total); } slide(old); await plumDrop(from, got[0]); cheer(was); } else { slide(old, got); cheer(was, 200); } await wait(200); }),
  plum: () => openSheet(`<div class="row" style="gap:16px;align-items:flex-start;--tw:74px">${tile({ k: D.PLUM.k, fin: 'plum' }, { flat: true })}<div class="sp"><h2>${s.n.plum ? 'The plum on the roof' : 'The roof is empty'}</h2><p style="margin-top:7px">${s.n.plum ? D.PLUM.text : 'You took this table’s plum. There is a new one at the next table.'}</p></div></div><p>A full hand with the plum in it is called <b>Plum on the Roof</b> and pays ${R.patFan('plum', s.level)} more fan. The plum lasts for one hand.</p>`),
  move: e => { Run.moveCharm(s, +e.u, +e.i); Sound.play('tap'); render(); save(); ownCharm(+e.u); }, sell: e => { const c = s.charms.find(q => q.u === +e.u), n = c && Run.sellPrice(s, c); if (Run.sell(s, +e.u)) { closeSheet(); Sound.play('coin'); render(); save(); say(`Sold for ${plural(n, 'coin')}`); } },
  market: () => { Run.toMarket(s); if (s.know < 99) sv.meta.know = Math.max(sv.meta.know, s.know); Sound.play('ui'); render(); save(); }, won: () => { track('run_won', { ...about(), charms: s.charms.length, _value: s.stats.best }); s.done = true; sv.meta.wins++; sv.meta.runs++; if (s.lamp >= sv.meta.lamp && !s.daily) sv.meta.lamp = Math.min(3, s.lamp + 1); checkNews(); Sound.play('win'); render(); save(); }, endless: () => { s.done = false; news = []; Run.toMarket(s); render(); save(); },
  buycharm: e => { const c = s.market.charms[+e.i], room = Run.fitsShelf(s, c.fin); openSheet(charmCard(c) + (room ? '' : `<p class="red">Your shelf is full. Tap a charm to sell it first.</p><div style="background:var(--navy);padding:8px 6px">${X.shelf(s, { nosleeve: true })}</div>`), btn('Buy', `buycharm2" data-i="${e.i}`, 'go sp1', plural(c.cost, 'coin'), !room || c.cost > s.coins)); }, buycharm2: e => { if (!Run.fitsShelf(s, s.market.charms[+e.i].fin)) return no('Your shelf is full.'); buy(() => Run.buyCharm(s, +e.i)); },
  buytin: e => { const t = s.market.tins[+e.i], T = D.TINS[t.kind]; openSheet(`<div class="row" style="gap:14px">${U.spr('tinp', 'tins', t.kind)}<h2 class="sp">${t.big ? 'Big ' + T.name.toLowerCase() : T.name}</h2></div><p>${T.text}</p><p>${T.show + (t.big ? 1 : 0)} inside. You keep ${t.big ? 2 : 1}.</p>`, btn('Open it', `buytin2" data-i="${e.i}`, 'go sp1', t.gift ? 'A gift, no coins' : plural(t.cost, 'coin'), t.cost > s.coins)); }, buytin2: e => buy(() => Run.buyTin(s, +e.i), 'box'),
  buystick: () => { const k = s.market.stick; openSheet(`<div class="row" style="gap:14px">${U.stick(k.id, 'l')}<div class="sp"><h2>${D.STICKS[k.id].name}</h2><p style="margin-top:7px">${D.STICKS[k.id].text}</p>${s.sticks.length >= Run.sleeve(s) ? '<p class="red">Your sleeve is full.</p>' : ''}</div></div>`, btn('Buy', 'buystick2', 'go sp1', plural(k.cost, 'coin'), k.cost > s.coins || s.sticks.length >= Run.sleeve(s))); }, buystick2: () => (s.sticks.length >= Run.sleeve(s) ? no('Your sleeve is full.') : buy(() => Run.buyStick(s))),
  buycraft: e => { const c = s.market.crafts[+e.i], C = D.CRAFTS[c.id], cost = Run.craftCost(s, +e.i); openSheet(`<div class="row" style="gap:14px"><span class="cn red" style="font-size:50px">${C.cn}</span><h2 class="sp">${C.name}</h2></div><p>${U.suitText(C.text, c.suit)}</p><p>The carver lays out ${10 + (Run.own(s, 'carver') ? 3 : 0)} tiles from your case to choose from.</p>`, btn('Buy', `buycraft2" data-i="${e.i}`, 'go sp1', plural(cost, 'coin'), cost > s.coins)); }, buycraft2: e => { u.sel = []; buy(() => Run.buyCraft(s, +e.i), 'box'); },
  buyhouse: () => { const h = s.upgrade, H = D.HOUSE[h.id][Run.own(s, h.id)], cost = Run.upgradeCost(s); openSheet(`<div class="row" style="gap:14px"><span class="cn red" style="font-size:50px">店</span><h2 class="sp">${H.name}</h2></div><p>${H.text}</p>`, btn('Buy', 'buyhouse2', 'go sp1', plural(cost, 'coin'), cost > s.coins)); }, buyhouse2: () => buy(() => Run.buyUpgrade(s)),
  buyguest: () => { const g = s.market.guest, c = Run.guestCost(s, g.id); if (c > s.coins) return no('Not enough coins.'); openSheet(`<div class="row">${U.face(g.id, 84)}<div class="sp"><h2>${D.GUESTS[g.id].name}</h2><p>${D.GUESTS[g.id].text}</p></div></div><p><b>Who gets up?</b> Runs can only be grabbed from the first seat, on your left.</p><div style="display:flex;gap:8px">${Run.seats(s).map((q, i) => (q ? `<button class="sp1 mid" data-do="seat" data-i="${i}" style="line-height:1.1">${U.face(q, Run.seats(s).length > 3 ? 72 : 96, i)}${D.GUESTS[q].name}</button>` : '')).join('')}</div>`); }, seat: e => { const n = D.GUESTS[s.market.guest.id].name; if (buy(() => Run.buyGuest(s, +e.i))) say(n + (/^The Twins/.test(n) ? ' sit down' : ' sits down')); },
  reroll: () => { const was = s.coins; if (Run.reroll(s)) { turned = true; Sound.play('box'); render(); spend(was); deal('.stall.charms .item'); save(); } else no('Not enough coins.'); }, leave: () => { Run.leave(s); Sound.play('ui'); render(); save(); },
  take: e => { const o = s.open, i = +e.i, x = o.items[i]; if (o.kind === 'charm' && !Run.fitsShelf(s, x.fin)) return no('Your shelf is full. Tap a charm below to sell it.'); if (o.kind === 'stick' && x === 'friend' && s.sticks.length >= Run.sleeve(s) && Run.room(s) <= 0) return no('Your sleeve and your shelf are both full.'); if (o.kind === 'stick' && s.sticks.length >= Run.sleeve(s)) return D.STICKS[x].play ? no('Your sleeve is full, and this one only works at a table.') : openSheet(`<h2>Your sleeve is full</h2><p>${D.STICKS[x].name}: ${D.STICKS[x].text}</p>`, btn('Use it now', `takeuse" data-i="${i}`, 'go sp1')); u.sel = []; if (Run.take(s, i)) { Sound.play(o.kind === 'midnight' ? 'gong' : 'charm', 5); render(); save(); if (o.kind === 'recipe') say(`${D.PATTERNS[x].name} pays more now`); if (o.kind === 'tile') say('Added to your case'); } }, takeuse: e => { closeSheet(); u.sel = []; if (!Run.takeAndUse(s, +e.i)) return no('It would change nothing right now.'); render(); save(); }, shut: () => { Run.shut(s); render(); save(); },
  dopick: () => { if (Run.doPick(s, u.sel)) { u.sel = []; Sound.play('stamp'); render(); save(); say('Done'); } }, unpick: () => { u.sel = []; Run.doPick(s, []); render(); save(); },
  sound: () => { Sound.toggle(); menu(); }, music: () => { if (!Sound.on) { Sound.toggle(); if (Sound.music) return menu(); } Sound.toggleMusic(); menu(); }, fast: () => { sv.set.fast = !sv.set.fast; save(); menu(); }, dev: () => { sv.dev = false; save(); closeSheet(); render(); }, giveup: () => openSheet('<h2>Give up this run?</h2><p>It ends here and cannot be continued.</p>', btn('Keep playing', 'close', 'sp1') + btn('Give up', 'giveup2', 'go sp1')), giveup2: () => { track('run_left', { ...about(), _value: s.stats.tables }); sv.meta.runs++; checkNews(); dailyNote(); if (sv.cur === 'day' && s.daily && !s.practice) sv.meta.daily[s.daily].end = true; sv[sv.cur] = null; s = null; save(); go('title'); }, share,
  devpour: e => { Sound.pour(+e.n); }, devcoins: () => { s.coins += 50; closeSheet(); render(); save(); }, devwin: () => { if (s.phase === 'door') Run.enter(s); if (s.phase !== 'play') return no('Not here.'); s.n.ready = null; s.n.rent = 0; s.n.dem = {}; Run.pay(s); closeSheet(); settle(); save(); }, devround: () => { if (s.phase !== 'door') return no('Do this on the street, between tables.'); const keep = s.t; for (let i = 0; i < 40 && !(s.t === 0 && s.phase === 'door' && i > 0); i++) { if (s.phase === 'door') { Run.enter(s); s.n.rent = 0; s.n.dem = {}; Run.pay(s); Run.toMarket(s); while (s.phase === 'open') Run.shut(s); Run.leave(s); } } void keep; closeSheet(); render(); save(); }, devcharm: () => openSheet(`<h2>Add a charm</h2><div class="grid">${Object.keys(D.CHARMS).filter(c => !Run.has(s, c)).map(c => charm({ id: c }, { attr: `data-do="devadd" data-i="${c}"` })).join('')}</div>`), devadd: e => { if (Run.room(s) <= 0) return no('The shelf is full.'); Run.addCharm(s, e.i); closeSheet(); render(); save(); }
};
if (App) Object.assign(DO, App.actions);
function tapTile(el) {
  const id = +el.dataset.tile; if (screen !== 'run' || el.dataset.laid) return el.dataset.laid ? no('Grabbed and laid sets stay down.') : 0; const max = s.phase === 'pick' ? s.pick.n : u.mode ? u.mode.n : 99, i = u.sel.indexOf(id); if (s.phase === 'play' && s.n.ready) return; if (guide() && (!may('toss') || !Run.advice(s, V).includes(id))) return guide().want === 'toss' ? no('Tap the tiles marked ✕.') : 0;
  if (i >= 0) u.sel.splice(i, 1); else { if (u.sel.length >= max) { if (max > 1) return no(`Only ${max} tiles.`); u.sel = []; } u.sel.push(id); } Sound.play(i >= 0 ? 'untap' : 'tap');
  if (s.phase === 'play') { const old = $('.act'); $$('.rack [data-tile]').forEach(t => { const on = u.sel.includes(+t.dataset.tile); t.classList.toggle('sel', on); t.setAttribute('aria-pressed', on); }); const tmp = document.createElement('div'); tmp.innerHTML = X.acts(s, V, u, W); old.replaceWith(tmp.firstElementChild); } else render();
}
/* A second tap in the same spot, right after the first one changed what is under the finger, was meant for what was there before:
   hurrying the count must not pay the next hand, and a double tap on Buy must not leave the market. */
const last = { x: 0, y: 0, t: -1e9 }; let turned = false, guard = Q.has('quick') ? 0 : 400;
function stale(e) {
  if (!e.detail) return false; const t = performance.now(), again = t - last.t < guard && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 60 * Z; Object.assign(last, { x: e.clientX, y: e.clientY, t });
  if (turned && again) return true; if (!busy) turned = false; return false;
}
let leaving = false; document.addEventListener('click', e => {
  Sound.boot(); if (stale(e)) return; if (performance.now() - saidAt > 300) hush(); if (busy) { skip = true; return; } if (leaving && !sheet) return; if (e.target.id === 'veil') return closeSheet(); const t = e.target.closest('[data-tile]'); if (t && !t.closest('[data-do]') && !u.busy) return tapTile(t);
  const b = e.target.closest('[data-do]'); if (!b || b.closest('.sold')) return; const d = b.dataset; if (b.getAttribute('aria-disabled') === 'true') { if (d.do === 'throw') return throwTiles(); return no(/buy|reroll/.test(d.do) ? 'Not enough coins.' : 'Not yet.'); } if (d.do !== 'lid') lidTaps = 0; if (!DO[d.do]) return;
  if (App && !sheet && scr.dataset.at === 'over' && ['title', 'new', 'daily'].includes(d.do) && !s.done) { leaving = true; return App.leave().finally(() => { leaving = false; turned = true; DO[d.do](d); }); } DO[d.do](d);   // an ad may show here, and only here
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet) closeSheet(); else if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('seat')) { e.preventDefault(); e.target.click(); } });
document.addEventListener('visibilitychange', () => { Sound.hush(document.hidden); if (!document.hidden && screen === 'title' && !busy) render(); }); document.addEventListener('gesturestart', e => e.preventDefault());
checkNews(); news = []; render(); if (lost) { save(); say('A saved run was damaged and had to go.'); }
if (App) App.attach({ openSheet, closeSheet, btn, say, menu }); track('app_open', { firstBoot: !sv.meta.runs && !sv.run && !sv.first });
window.__nt = { get s() { return s; }, get sv() { return sv; }, get busy() { return busy; }, get screen() { return screen; }, set guard(ms) { guard = ms; }, set(x) { s = sv[sv.cur] = x; news = []; clearSel(); go('run'); }, u, render };
})();
