/* Night Tiles: the screens. Each one takes the run (s) and what the player has selected (u) and returns HTML text. */
(function (root) {
'use strict';
const D = root.Data, R = root.Rules, Run = root.Run, U = root.UI, { tile, flat, charm, coins, btn, big, short, fan, plural } = U;
const windOf = s => D.WINDS[s.r % 4], tableName = t => ['early table', 'late table', 'landlord'][t];
const lordOf = (s, d) => (Run.last(s) ? { id: 'owner', name: D.OWNER.name, text: d.map(x => D.LANDLORDS[x].text).join(' ') } : { id: d[0], name: d.map(x => D.LANDLORDS[x].name).join(' and '), text: d.map(x => D.LANDLORDS[x].text).join(' ') });

/* ---------- at the table ---------- */
function rentBar(s) {
  const n = s.n; return `<div class="pan rent"><button class="round" data-do="menu" aria-label="Settings">${U.GEAR}</button><div class="in"><div class="top"><span>Round ${s.r + 1}, ${tableName(s.t)}</span><span id="coins">${coins(s.coins)}</span></div><div class="bar"><span class="big red" id="paid">${short(n.paid)}</span>${U.match(n.paid, n.rent)}<span class="big" id="rentN">${short(n.rent)}</span></div></div><button class="round" data-do="book" aria-label="What hands pay">${U.BOOK}</button></div>`;
}
function bossStrip(s) { const d = Object.keys(s.n.dem).filter(x => x !== 'hush' || s.rule !== 'silent'); if (!d.length) return ''; const l = lordOf(s, d); return `<button class="pan must boss ${l.text.length > 48 ? 'long' : ''}" data-do="bossinfo">${U.lord(l.id)}<div>${l.id === 'owner' ? '' : `<b>${l.name}</b><br>`}${l.text}</div></button>`; }
function seats(s, v) {
  const l = Run.seats(s), strings = Run.canString(s); return `<div class="seats ${l.length > 3 ? 'four' : ''}">${l.map((g, i) => {
    if (!g) return '<div class="seat empty">Empty</div>'; const o = s.n.offers[i], live = o && !o.gone && o.k !== undefined; let tag = '', cls = '';
    if (live) { const w = Run.options(s, i, v); if (w.length) { const good = w[0].better; cls = good ? 'good' : 'can'; tag = `<span class="burst ${good ? '' : 'weak'}">GRAB</span>`; } }
    return `<div class="seat" data-do="guest" data-i="${i}" role="button" tabindex="0" aria-label="${D.GUESTS[g].name}">${U.face(g, 0, i)}<span class="nm">${strings ? 'Pull a string' : g === 'regular' ? 'Regular' : D.GUESTS[g].name}</span>${live ? `<button class="thr ${o.n > 1 ? 'two' : ''}" data-do="offer" data-i="${i}" aria-label="${D.GUESTS[g].name} threw ${R.name(o.k)}">${cls === 'good' ? '<span class="rays"></span>' : ''}${flat(o.k)}${o.n > 1 ? flat(o.k) : ''}${tag}</button>` : ''}</div>`;
  }).join('')}</div>`;
}
/* Boxes squeeze together when there are many. */
function shelf(s, o = {}) {
  const l = s.charms, n = l.length, mid = Run.middle(s), sleeve = Run.sleeve(s), room = o.nosleeve ? 366 : 370 - Math.max(62, sleeve * 31 + 6) - 4, w = 64, gap = n > 1 ? Math.min(2, (room - w - 5) / (n - 1) - w) : 0, free = Math.max(0, Run.room(s));
  const holes = Math.max(0, Math.min(free, Math.floor((room - n * (w + 2)) / 64)));
  return `<div class="shelf"><div class="boxes" style="--gap:${gap.toFixed(1)}">${l.map(c => charm(c, { cls: (s.n && s.n.nap === c.u ? 'nap ' : '') + (mid === c ? 'midl' : ''), attr: `data-do="charm" data-u="${c.u}" data-charm="${c.id}"` })).join('')}${'<span class="slot"></span>'.repeat(holes)}</div>${o.nosleeve ? '' : `<button class="sleeve" data-do="sleeve" aria-label="Fortune sticks">${s.sticks.map(k => U.stick(k)).join('')}${'<span class="stick none"></span>'.repeat(Math.max(0, sleeve - s.sticks.length))}</button>`}</div>`;
}
function score(s, v) {
  const y = s.n.ready; if (y && !s.n.landed) return `<div class="pan must score"><div class="l"><span class="ti">Ready! Waiting for</span><div class="waits">${y.kinds.slice(0, 7).map(flat).join('')}${y.kinds.length > 7 ? `<b>+${y.kinds.length - 7}</b>` : ''}</div></div><div class="r"><span class="ti">Draws left</span><span class="big">${s.n.cups + y.extra}</span></div></div>`;
  if (s.n.hid.length) return `<div class="pan must score"><div class="l"><span class="ti">Half your tiles are face down</span><span class="calc" id="calc">?</span></div><div class="r"><span class="ti">This hand pays</span><span class="big" id="total">?</span></div></div>`;
  const p = short(v.p), f = fan(v.f); return `<div class="pan must score"><div class="l"><span class="ti" id="ti">${Run.title(v)}</span><span class="calc ${p.length + f.length > 7 ? 's' : ''}" id="calc"><span id="pN">${p}</span><i>×</i><span id="fN" class="grn">${f}</span></span></div><div class="r"><span class="ti">This hand pays</span><span class="big" id="total">${short(v.total)}</span></div></div>`;
}
/* Sets stay together on the left, loose tiles follow, the pair comes last. Rows are never cut through a set. */
function layout(s, v) {
  const g = []; for (const l of v.laid) g.push({ kind: 'laid', tiles: l.tiles }); if (s.n.hid.length) return [g.concat(s.n.rack.map(t => ({ kind: '', tiles: [t] })))].flatMap(split);
  if (v.special) { const ids = new Set(v.special.tiles.map(t => t.id)); for (const t of s.n.rack) g.push({ kind: ids.has(t.id) ? 'pair' : '', tiles: [t] }); return split(g); }
  const first = q => Math.min(...q.tiles.map(t => t.k)); for (const q of v.sets.slice().sort((a, b) => first(a) - first(b))) g.push({ kind: 'set', tiles: q.tiles }); for (const t of v.loose) g.push({ kind: '', tiles: [t] }); if (v.pair) g.push({ kind: 'pair', tiles: v.pair.tiles }); return split(g);
}
function split(g) { const len = l => l.reduce((a, q) => a + q.tiles.length, 0), n = len(g); let top = null; for (let i = 1; i <= g.length; i++) { const m = Math.max(len(g.slice(0, i)), n - len(g.slice(0, i))); if (!top || m <= top.m) top = { m, i }; } return [g.slice(0, top.i), g.slice(top.i)]; }
function rack(s, v, u) {
  const rows = layout(s, v), n = Math.max(8, ...rows.map(r => r.reduce((a, g) => a + g.tiles.length, 0))), gaps = Math.max(...rows.map(r => r.filter((g, i) => g.tiles.length > 1 || (r[i + 1] && r[i + 1].tiles.length > 1)).length)), tw = Math.min(45, (368 - gaps * 5 - n * 1.5) / n).toFixed(1);
  const one = (t, g) => tile(t, { hid: s.n.hid.includes(t.id), cls: u.sel.includes(t.id) ? 'sel' : '', tag: g.kind === 'set' ? 'set' : g.kind === 'pair' ? 'pair' : g.kind === 'laid' ? 'set' : '', attr: `data-tile="${t.id}" ${g.kind === 'laid' ? 'data-laid="1"' : ''}` });
  return `<div class="rack" style="--tw:${tw}px">${rows.map(r => `<div class="r">${r.map((g, i) => `<div class="g ${g.kind}" ${g.tiles.length === 1 && !(r[i + 1] && r[i + 1].tiles.length > 1) ? 'style="margin-right:0"' : ''}>${g.tiles.map(t => one(t, g)).join('')}</div>`).join('')}</div>`).join('')}</div>`;
}
function acts(s, v, u, w) {
  const n = s.n; if (u.mode) return `<div class="act">${btn('Cancel', 'unmode', 'sp1')}${btn('Use it', 'usemode', 'go sp2', `${u.sel.length} of ${u.mode.min === u.mode.n ? '' : 'up to '}${u.mode.n} chosen`, u.sel.length < u.mode.min)}</div>`;
  if (n.ready && !n.landed) return `<div class="act">${btn('Draw a tile', 'draw', 'must sp1', n.ready.extra ? 'Free draw' : plural(n.cups, 'cup of tea', 'cups of tea') + ' left')}</div>`;
  const free = n.warm && Run.awake(s, 'warm'); return `<div class="act ${w ? 'three' : ''}">${n.landed ? '' : btn(u.sel.length ? 'Throw ' + u.sel.length : 'Throw', 'throw', 'sp1', free ? 'Free throw' : n.cups ? plural(n.cups, 'cup') + ' of tea' : 'No tea left', !Run.canThrow(s, u.sel))}${w ? btn('Ready!', 'ready', 'must sp1', 'One away') : ''}${btn('Pay hand', 'pay', 'go sp1', n.hands > 1 ? n.hands + ' hands left' : 'Last hand')}</div>`;
}
function play(s, v, u, w, tip) {
  const four = Run.fours(s), mode = u.mode ? `<div class="pan navy tip"><span>${D.STICKS[u.mode.id].text}</span></div>` : '';
  return `<div class="scr play ${Object.keys(s.n.dem).some(x => x !== 'hush' || s.rule !== 'silent') ? 'lorded' : ''}">${rentBar(s)}${bossStrip(s)}${seats(s, v)}${shelf(s)}${score(s, v)}<div class="mid2">${mode || (tip ? `<div class="pan navy tip"><span>${tip}</span></div>` : '')}${four.length && !u.mode && !v.special ? `<button class="btn must slim" data-do="four" data-k="${four[0][0].k}">Lay down four ${R.name(four[0][0].k)}</button>` : ''}${rack(s, v, u)}</div>${acts(s, v, u, w)}</div>`;
}

/* ---------- the street: who is next ---------- */
function door(s) {
  const d = s.door, boss = Run.boss(s), L = lordOf({ ...s, t: 2 }, s.boss), rent = t => big(Run.rentFor(s, s.r, t)), pay = [4, 5, 8];
  const sign = t => { const now = t === s.t, done = t < s.t; return `<div class="pan ${now ? 'must' : 'navy'} sign" ${done ? 'style="opacity:.55"' : ''}><div class="sp"><span class="big">${['Early table', 'Late table'][t]}</span><br>${done ? 'Done' : `Rent ${rent(t)}, earns ${pay[t]} coins`}${now && d.dem.length ? `<br><span class="red">${D.LANDLORDS[d.dem[0]].text}</span>` : ''}</div>${done ? '<span class="big red">Paid</span>' : now ? '' : ''}</div>`; };
  const F = d.favour && D.FAVOURS[d.favour];
  return `<div class="scr street"><div class="row on-navy"><button class="round pan" style="border-width:8px" data-do="menu" aria-label="Settings">${U.GEAR}</button><div class="sp"><span class="big" style="font-size:23px;color:var(--must)">Round ${s.r + 1}${s.r < 8 ? ' of 8' : ''}</span><br>${windOf(s)} wind sets pay extra</div>${coins(s.coins)}<button class="round pan" style="border-width:8px" data-do="book" aria-label="What hands pay">${U.BOOK}</button></div>
  ${boss ? '' : sign(0) + sign(1)}<div class="pan poster ${boss ? 'must' : ''}"><div class="crop">${U.lord(L.id)}</div><div class="mid" style="padding-top:5px"><span class="big" style="font-size:${L.name.length > 20 ? 20 : 25}px">${L.name}</span><br><span class="red" style="font-size:18.5px">${L.text}</span><br>Rent ${rent(2)}, earns ${pay[2]} coins</div></div>
  ${boss && Run.own(s, 'lawyer') > 1 && !s.swapped ? btn('Swap this landlord', 'swapboss', 'slim must') : ''}${Run.own(s, 'lawyer') ? `<div class="on-navy mid">Next round: ${D.LANDLORDS[s.next].name}. ${D.LANDLORDS[s.next].text}</div>` : ''}
  ${s.charms.length ? shelf(s) : ''}
  <div class="act" style="height:auto">${F ? `<button class="btn sp1" data-do="early"><span style="font-size:18px">Close early</span><small>Skip it for ${F.name.replace('The ', 'the ')}</small></button>` : ''}${btn('Sit down', 'enter', 'go sp1', `Rent ${big(d.rent)}`)}</div></div>`;
}

/* ---------- paid ---------- */
function bill(s) {
  const n = s.n, sum = n.bill.reduce((a, b) => a + b[1], 0);
  return `<div class="scr" style="justify-content:center;gap:16px"><div class="pan mid" style="padding:4px 8px 6px"><div style="position:relative;margin:4px 0 12px;height:140px;display:flex;justify-content:center;gap:6px">${Run.boss(s) ? U.lord(lordOf(s, s.boss).id, 162) : Run.seats(s).slice(0, 3).map((g, i) => (g ? U.face(g, 104, i) : '')).join('')}<span class="stamp">${Run.boss(s) ? 'BEATEN' : 'PAID'}</span></div><div>${short(n.paid)} for a rent of ${short(n.rent)}</div>
  <div class="stats" style="text-align:left;margin:14px 6px 4px">${n.bill.map(([t, c]) => `<span class="bl">${t}</span><b class="bl">${c > 0 ? '+' : ''}${c}</b>`).join('')}</div><div class="row" style="border-top:2px dashed var(--ink);padding:8px 6px 0;justify-content:space-between;font-size:20px"><span>You have</span>${coins(s.coins)}</div>${n.gotStick ? `<div class="row" style="justify-content:center;padding-top:8px">The Fortune Cup drops a stick: ${D.STICKS[n.gotStick].name}</div>` : ''}</div>${s.won && Run.last(s) ? btn('Continue', 'won', 'go') : btn('To the market', 'market', 'go')}</div>`;
}

/* ---------- the night market ---------- */
function market(s) {
  const m = s.market, poor = c => c > s.coins, line = (cls, act, glyph, name, text, cost, sold) => `<button class="pan ${cls} line ${sold ? 'sold' : ''}" data-do="${act}"><span class="cnb cn">${glyph}</span><span class="tx"><b>${name}</b>${text}</span>${U.price(cost, poor(cost))}</button>`;
  const h = s.upgrade, H = h && D.HOUSE[h.id][Run.own(s, h.id) - (h.sold ? 1 : 0)], g = m.guest;
  return `<div class="scr"><div class="pan row" style="height:58px;padding:0"><button class="round" style="margin:-4px" data-do="menu" aria-label="Settings">${U.GEAR}</button><div class="sp"><span class="big red" style="font-size:22px">Night market</span></div>${coins(s.coins)}<button class="round" style="margin:-4px" data-do="book" aria-label="What hands pay">${U.BOOK}</button></div>
  <div class="scroll" id="scroll"><div>${shelf(s)}</div>
  ${s.rule === 'window' ? '' : `<div class="h">Charms</div><div class="stall">${m.charms.map((c, i) => `<span class="item ${c.sold ? 'sold' : ''}">${charm(c, { cls: m.charms.length > 3 ? '' : 'md', attr: `data-do="buycharm" data-i="${i}" ${m.charms.length > 3 ? 'style="width:78px;height:105px"' : ''}`, price: c.cost, poor: poor(c.cost) })}</span>`).join('')}</div>`}
  <div class="h">Boxes</div><div class="stall" style="gap:22px">${m.tins.map((t, i) => `<button class="item ${t.sold ? 'sold' : ''}" data-do="buytin" data-i="${i}" aria-label="${D.TINS[t.kind].name}">${U.spr('tinp', 'tins', t.kind)}${t.big ? '<span class="burst" style="right:auto;left:-6px;bottom:4px;animation:none">BIG</span>' : ''}${U.price(t.cost, poor(t.cost))}</button>`).join('')}${m.stick ? `<button class="item ${m.stick.sold ? 'sold' : ''}" data-do="buystick" aria-label="${D.STICKS[m.stick.id].name}">${U.stick(m.stick.id)}${U.price(m.stick.cost, poor(m.stick.cost))}</button>` : ''}</div>
  <div class="h">The carver</div>${m.crafts.map((c, i) => { const C = D.CRAFTS[c.id]; return line('', 'buycraft" data-i="' + i, C.cn, C.name, U.suitText(C.text, c.suit), Run.craftCost(s, i), c.sold); }).join('')}
  ${g ? `<div class="h">Wants a seat</div><button class="pan navy line ${g.sold ? 'sold' : ''}" data-do="buyguest" style="min-height:92px">${U.face(g.id, 72)}<span class="tx"><b>${D.GUESTS[g.id].name}</b>${D.GUESTS[g.id].text}</span>${U.price(Run.guestCost(s, g.id), poor(Run.guestCost(s, g.id)))}</button>` : ''}
  ${H ? `<div class="h">For the house</div>${line('leaf', 'buyhouse', '店', H.name, H.text, Run.upgradeCost(s), h.sold)}` : ''}</div>
  <div class="act">${s.rule === 'window' ? '' : btn('New charms', 'reroll', 'sp1', plural(Run.rerollCost(s), 'coin'), poor(Run.rerollCost(s)))}${btn('Next table', 'leave', 'go sp1', `Rent ${big(Run.rentFor(s, s.r, s.t))}`)}</div></div>`;
}

/* ---------- an opened box ---------- */
const recipeGain = (s, p) => { const P = D.PATTERNS[p], l = s.level[p] || 0; return `Pays ${P.f + P.up * l} fan, then ${P.f + P.up * (l + 1)}`; };
function open(s) {
  const o = s.open, T = D.TINS[o.kind]; const title = o.why || (o.kind === 'boss' ? 'The Postman' : T.name), text = o.kind === 'boss' ? 'Choose this round’s landlord.' : o.picks > 1 ? `Choose ${o.picks}.` : 'Choose one.';
  const card = (i, x) => {
    const gone = o.got.includes(i), a = `data-do="take" data-i="${i}"`, wrap = (cls, inner) => `<button class="pan ${cls} card item ${gone ? 'sold' : ''}" ${a}>${inner}</button>`;
    if (o.kind === 'charm') return wrap('', `${charm(x, { flat: true, cls: 'md' })}<span class="tx"><b>${D.CHARMS[x.id].name}</b>${U.charmText(x.id)}${x.fin ? `<br><span class="grn">${D.POLISH[x.fin].name}: ${D.POLISH[x.fin].text}</span>` : ''}</span>`);
    if (o.kind === 'tile') return wrap('green', `<span class="trio">${x.ks.map((k, j) => tile({ k, fin: x.fin, chop: j ? '' : x.chop }, { flat: true })).join('')}</span><span class="tx">${x.fin ? `<b>${D.FINS[x.fin].name}</b>${D.FINS[x.fin].text}` : 'Plain tiles'}${x.chop ? `<br>${D.CHOPS[x.chop].name}: ${D.CHOPS[x.chop].text}` : ''}</span>`);
    if (o.kind === 'recipe') { const P = D.PATTERNS[x]; return wrap('pink', `<span class="dish"><span class="cn">${P.cn}</span>${P.dish}</span><span class="tx"><b>${P.name}</b>${P.text}<br><span class="grn">${recipeGain(s, x)}</span></span>`); }
    if (o.kind === 'stick') { const S = D.STICKS[x]; return wrap('navy', `${U.stick(x)}<span class="tx"><b>${S.name}</b>${S.text}</span>`); }
    if (o.kind === 'boss') { const L = D.LANDLORDS[x]; return wrap('must', `${U.lord(x, 104)}<span class="tx"><b>${L.name}</b>${L.text}</span>`); }
    const B = D.BARGAINS[x.id]; return wrap('dark', `<span class="dish cn" style="font-size:46px;color:var(--must)">${B.cn}</span><span class="tx"><b>${B.name}</b>You get: ${U.suitText(B.get, x.suit || 0)}<br><span style="color:var(--pink)">You give: ${B.give}</span></span>`);
  };
  return `<div class="scr" style="justify-content:center"><div class="row on-navy">${o.kind === 'boss' ? '' : U.spr('tinp', 'tins', o.kind)}<div><span class="big" style="font-size:25px;color:var(--must)">${title}</span><br>${text}</div></div><div class="scroll" style="flex:0 1 auto">${o.items.map((x, i) => card(i, x)).join('')}</div>${o.kind === 'charm' ? shelf(s) : ''}${btn('Take nothing', 'shut', 'slim wide')}</div>`;
}
/* choosing tiles from the case for the carver or a stick */
function pick(s, u) {
  const p = s.pick, S = p.stick ? D.STICKS[p.id] : D.CRAFTS[p.id], l = p.tiles.map(id => s.wall.find(t => t.id === id)), c = Run.suits(s);
  return `<div class="scr" style="justify-content:center"><div class="pan row"><span class="cn red" style="font-size:44px">${S.cn}</span><div><span class="big" style="font-size:22px">${S.name}</span><br>${U.suitText(S.text, p.suit || 0)}</div></div><div class="pan dark"><div class="pick">${l.map(t => tile(t, { cls: u.sel.includes(t.id) ? 'sel' : '', attr: `data-tile="${t.id}"` })).join('')}</div></div><div class="on-navy mid">Your case holds ${s.wall.length} tiles: ${R.SUITS.map((n, i) => c[i] && `${c[i]} ${n}`).filter(Boolean).join(', ')}.</div><div class="act">${btn('Skip', 'unpick', 'sp1')}${btn('Do it', 'dopick', 'go sp1', `${u.sel.length} of ${p.min === p.n ? '' : 'up to '}${p.n}`, u.sel.length < p.min)}</div></div>`;
}

/* ---------- the end ---------- */
function over(s, news, daily) {
  const n = s.n, S = s.stats, won = s.won; return `<div class="scr" style="justify-content:center;gap:12px"><div class="mid on-navy"><span class="big" style="font-size:33px;color:var(--must)">${s.done ? 'The street is yours' : 'The match burned out'}</span><br>${s.done ? 'You beat the Owner and paid every rent.' : `The rent was ${big(n.rent)}. You paid ${big(n.paid)}.${won ? ' You had already won this run.' : ''}`}</div>
  <div class="pan"><div class="row">${s.done ? U.lamp(s.lamp, 90) : n && Object.keys(n.dem).length ? U.lord(lordOf(s, Object.keys(n.dem)).id, 104) : U.lamp(s.lamp, 90)}<div class="stats sp"><span>Reached</span><b>Round ${s.r + 1}</b><span>Tables paid</span><b>${S.tables}</b><span>Full hands</span><b>${S.full}</b><span>Tiles grabbed</span><b>${S.grabs}</b></div></div>${S.best ? `<div class="mid" style="border-top:2px dashed var(--ink);margin-top:9px;padding-top:7px">Best hand: ${S.bestName}, <span class="big red">${short(S.best)}</span></div>` : ''}</div>
  ${s.charms.length ? shelf(s, { nosleeve: true }) : ''}${news.length ? `<div class="pan must"><span class="big" style="font-size:19px">New in the cabinet</span>${news.map(x => `<br>${x}`).join('')}</div>` : ''}
  ${daily ? btn('Share', 'share', 'must', 'Copies your result') : ''}<div class="act">${btn('Title', 'title', 'sp1')}${s.done ? btn('Keep going', 'endless', 'go sp1', 'The rent never stops') : btn(daily ? 'Practice again' : 'New run', daily ? 'daily' : 'new', 'go sp1')}</div></div>`;
}

/* ---------- title and the big box ---------- */
function title(sv, day) {
  const r = sv.run && !sv.run.over, d = sv.meta.daily[day.key]; return `<div class="scr title"><div class="sp" style="flex:.4"></div><button class="spr lid" data-do="lid" aria-label="Night Tiles" style="background-size:100% 100%"></button><div class="btns">${r ? btn('Continue', 'resume', 'go', `Round ${sv.run.r + 1}, ${tableName(Math.min(2, sv.run.t))}`) + btn('New run', 'new', 'slim') : btn('Play', 'new', 'go')}
  ${sv.meta.runs || sv.dev ? btn('Tonight’s table', 'daily', 'must slim', d ? `You paid ${plural(d.tables, 'table')}` : 'The same tiles for everyone') : ''}<div class="act" style="height:auto">${btn('Cabinet', 'cabinet', 'slim sp1')}${btn('How to play', 'lesson', 'slim sp1')}<button class="round pan" style="width:56px;height:auto;border-width:9px" data-do="menu" aria-label="Settings">${U.GEAR}</button></div></div></div>`;
}
function setup(sv, u, open) {
  const boxes = Object.keys(D.CASES), rules = Object.keys(D.HOUSERULES), B = D.CASES[u.box], L = D.LANTERNS[u.lamp], ok = open.box(u.box);
  const pics = { garden: [0, 9, 31], harbor: [9, 18, 27], short: [1, 11, 21], trade: [6, 15, 24], teller: [4, 22, 33], full: [27, 31, 0] };
  return `<div class="scr"><div class="row on-navy"><span class="big sp" style="font-size:25px;color:var(--must)">A new run</span></div><div class="scroll"><div class="h">Your case of tiles</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;--tw:27px">${boxes.map(b => `<button class="pan ${u.box === b ? 'must' : ''} mid" data-do="setbox" data-i="${b}" style="padding:0;min-height:84px;${open.box(b) ? '' : 'opacity:.62'}"><span style="display:flex;justify-content:center;gap:2px;margin-bottom:9px">${open.box(b) ? pics[b].map(flat).join('') : '<span class="big" style="font-size:33px">?</span>'}</span><span style="line-height:1.05;display:block">${D.CASES[b].name.replace(' case', '')}</span></button>`).join('')}</div>
  <div class="pan navy"><span class="big" style="font-size:19px">${B.name}</span><br>${ok ? B.text : 'Locked. ' + open.how(u.box)}</div>
  <div class="h">Lantern</div><div class="row" style="justify-content:space-between">${D.LANTERNS.map((l, i) => `<button data-do="setlamp" data-i="${i}" class="pan ${u.lamp === i ? 'must' : ''}" style="padding:0;${i <= open.lamp ? '' : 'opacity:.5'}" aria-label="${l.name}">${U.lamp(i, 60)}</button>`).join('')}</div><div class="on-navy">${L.name}: ${u.lamp <= open.lamp ? L.text : `win with the ${D.LANTERNS[u.lamp - 1].name.toLowerCase()} first.`}</div>
  <div class="h">House rule</div>${open.rules ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px"><button class="pan ${u.rule ? '' : 'must'} mid" data-do="setrule" data-i="">None</button>${rules.map(r => `<button class="pan ${u.rule === r ? 'must' : ''} mid" style="padding:0" data-do="setrule" data-i="${r}">${D.HOUSERULES[r].name}</button>`).join('')}</div>${u.rule ? `<div class="on-navy">${D.HOUSERULES[u.rule].text}</div>` : ''}` : '<div class="on-navy">Beat your first landlord to open these.</div>'}</div>
  <div class="act">${btn('Back', 'title', 'sp1')}${btn('Start', 'begin', 'go sp2', '', !ok || u.lamp > open.lamp)}</div></div>`;
}
function cabinet(sv, tab) {
  const m = sv.meta, all = sv.dev, ids = Object.keys(D.CHARMS), found = id => all || m.found[id]; let body = '';
  if (tab === 'charms') body = `<div class="on-navy">${plural(ids.filter(found).length, 'charm')} found of ${ids.length}. Charms you have owned stay here.</div><div class="grid">${ids.map(id => (found(id) ? charm({ id }, { attr: `data-do="look" data-i="${id}"` }) : `<span class="charm unk">${U.spr('', 'charms', id)}</span>`)).join('')}</div>`;
  else if (tab === 'hands') body = `<div class="pan">${Object.keys(D.PATTERNS).map(p => `<div class="pat"><b>${D.PATTERNS[p].name}</b><span class="f" style="grid-column:auto">+${D.PATTERNS[p].f} fan</span><span>${D.PATTERNS[p].text} ${m.pats[p] ? `Paid ${plural(m.pats[p], 'time')}.` : ''}</span></div>`).join('')}${Object.keys(D.LEGENDS).map(p => { const f = all || m.pats[p]; return `<div class="pat"><b>${f ? D.LEGENDS[p].name : 'A legend'}</b><span class="f" style="grid-column:auto">${f ? `+${D.LEGENDS[p].f} fan` : '?'}</span><span>${f ? D.LEGENDS[p].text : 'Nobody on this street has paid with it yet.'}</span></div>`; }).join('')}</div>`;
  else if (tab === 'lords') body = Object.keys(D.LANDLORDS).concat('owner').map(d => { const L = D.LANDLORDS[d] || D.OWNER, f = all || m.lords[d]; return `<div class="pan ${f ? '' : 'navy'} card" style="min-height:80px">${f ? U.lord(d, 104) : '<span class="big mid" style="width:104px;font-size:40px">?</span>'}<span class="tx"><b>${f ? L.name : 'Not beaten yet'}</b>${f ? L.text : ''}</span></div>`; }).join('');
  else body = Object.keys(D.GUESTS).map(g => `<div class="pan navy card">${U.face(g, 72)}<span class="tx"><b>${D.GUESTS[g].name}</b>${D.GUESTS[g].text}</span></div>`).join('');
  return `<div class="scr"><div class="tabs">${[['charms', 'Charms'], ['hands', 'Hands'], ['lords', 'Landlords'], ['guests', 'Guests']].map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-do="tab" data-i="${k}">${n}</button>`).join('')}</div><div class="scroll" id="scroll">${body}</div>${btn('Back', 'title', 'slim')}</div>`;
}
/* what sets and patterns pay right now, as a sheet */
function book(s) {
  const w = s ? windOf(s) : 'East', lv = s ? s.level : {}, B = D.BASE, set = (ks, name, b) => `<div class="pat"><b>${name}</b><span class="f" style="grid-column:auto"><span style="color:var(--ink)">${b.p ? '+' + b.p : ''}</span>${b.f ? ` +${b.f} fan` : b.p ? '' : 'its tiles'}</span><span style="display:flex;gap:2px;--tw:24px;padding:2px 0 5px">${ks.map(flat).join('')}</span></div>`;
  return `<h2>What hands pay</h2><p>Points times fan. Every tile in a set adds its number in points. Winds and dragons add 10.</p><div>${set([10, 11, 12], 'A run', B.run)}${set([5, 5, 5], 'Three of a kind', B.three)}${set([31, 31, 31, 31], 'Four of a kind', B.four)}${set([22, 22], 'A pair', B.pair)}</div><p>A set of ${w} winds pays 20 more points and 3 more fan this round.</p><p>Four sets and a pair make a <b>full hand</b>: 40 more points, 3 more fan, and these patterns on top.</p><div>${Object.keys(D.PATTERNS).map(p => `<div class="pat"><b>${D.PATTERNS[p].name}</b><span class="f" style="grid-column:auto">+${R.patFan(p, lv)} fan</span><span>${D.PATTERNS[p].text}${lv[p] ? ` <span class="red">Recipe level ${lv[p]}.</span>` : ''}</span></div>`).join('')}</div>`;
}
root.Screens = { acts, play, door, bill, market, open, pick, over, title, setup, cabinet, book, shelf, score, rack, lordOf, windOf, recipeGain, layout };
})(window);
