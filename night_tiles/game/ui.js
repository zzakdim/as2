/* Plum on the Roof: small printed parts that the screens are made of. Everything here returns HTML text. */
(function (root) {
'use strict';
const D = root.Data, R = root.Rules, S = root.Sheets;
/* where a picture sits on its sheet, as a style */
function at(sheet, id) { const q = S[sheet], i = q.ids.indexOf(id), x = i % q.cols, y = Math.floor(i / q.cols); return `background-size:${q.cols * 100}% ${q.rows * 100}%;background-position:${q.cols > 1 ? x / (q.cols - 1) * 100 : 0}% ${q.rows > 1 ? y / (q.rows - 1) * 100 : 0}%`; }
const spr = (cls, sheet, id, more) => `<span class="spr ${cls}" style="${at(sheet, id)}${more ? ';' + more : ''}"></span>`;
const ic = n => `<span class="ic" style="${at('icons', n)}" aria-hidden="true"></span>`;
const coins = n => `<span class="coins">${ic('coin')}${n}</span>`;
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const big = n => Math.round(n).toLocaleString('en-US');
/* long numbers get shorter so they never leave their panel */
const short = n => (n < 1e6 ? big(n) : n < 1e9 ? (n / 1e6).toFixed(n < 1e7 ? 2 : 1) + 'M' : (n / 1e9).toFixed(1) + 'B');
const fan = f => (Math.abs(f - Math.round(f)) < 0.05 ? big(f) : f.toFixed(1));

const tileName = t => t.fin === 'plum' ? D.PLUM.name : R.name(t.k) + (t.fin ? ', ' + D.FINS[t.fin].name.toLowerCase() : '') + (t.chop ? ', ' + D.CHOPS[t.chop].name.toLowerCase() : '');
/* o: cls, out (marked as worth swapping away), attr, hid */
function tile(t, o = {}) {
  if (o.hid) return `<button class="t back ${o.cls || ''}" ${o.attr || ''} aria-label="Face down"></button>`;
  return `<${o.flat ? 'span' : 'button'} class="t ${t.fin || ''} ${o.cls || ''}" ${o.attr || ''} ${o.flat ? '' : `aria-label="${tileName(t)}"`}>${spr('', 'faces', t.fin === 'plum' ? 34 : t.k)}${t.k < 31 && t.fin !== 'plum' ? `<b class="num ${'dbcw'[Math.floor(t.k / 9)]}">${t.k < 27 ? t.k % 9 + 1 : 'ESWN'[t.k - 27]}</b>` : ''}${t.chop ? `<i class="chop ${t.chop}">印</i>` : ''}${o.out ? '<span class="out">✕</span>' : ''}</${o.flat ? 'span' : 'button'}>`;
}
const flat = k => tile({ k }, { flat: true });
/* c: { id, fin }, o: cls, attr */
const charm = (c, o = {}) => `<${o.flat ? 'span' : 'button'} class="charm ${o.cls || ''}" ${o.attr || ''} ${o.flat ? '' : `aria-label="${D.CHARMS[c.id].name}"`}>${spr('', 'charms', c.id)}${c.fin ? `<span class="fin ${c.fin}" aria-hidden="true"></span>` : ''}${o.badge || ''}${o.price !== undefined ? price(o.price, o.poor) : ''}</${o.flat ? 'span' : 'button'}>`;
const price = (n, poor) => `<span class="price ${poor ? 'poor' : ''}">${n}</span>`;
/* regulars look different in every seat */
const face = (id, w, seat) => spr('gface', 'guests', id === 'regular' && seat ? id + seat : id, w ? `width:${w}px;height:${Math.round(w * 1.17)}px` : '');
const lord = (id, w) => spr('lord', 'lords', id, w ? `width:${w}px;height:${Math.round(w * 0.862)}px` : '');
const lamp = (i, w) => spr('lamp', 'lamps', i, `width:${w}px;height:${Math.round(w * 0.95)}px`);
const stick = (id, cls) => `<span class="stick ${cls || ''}"><span class="cn">${D.STICKS[id].cn}</span></span>`;
/* the plum on its roof, or the bare roof once somebody took it */
const plum = (on, cls) => `<span class="spr roof ${cls || ''}" style="${at('roof', on ? 'plum' : 'bare')}" aria-hidden="true"></span>`;
const btn = (label, act, cls, small, off) => `<button class="btn ${cls || ''}" data-do="${act}" ${off ? 'aria-disabled="true"' : ''}><span>${label}</span>${small ? `<small>${small}</small>` : ''}</button>`;
const FLAME = '<svg class="flame" viewBox="-14 -28 30 40" aria-hidden="true"><path d="M0 10C-14 4-10-12-2-22C0-14 6-14 5-26C16-14 15 6 0 10Z" fill="#d23c27" stroke="#1a1a22" stroke-width="1.4"/><path d="M0 9C-8 4-5-5 0-11C1-5 8-2 6 4C5 7 3 9 0 9Z" fill="#eea61e"/><path d="M0 8C-3 5-2 1 1-2C4 2 4 7 0 8Z" fill="#f5e6c4"/></svg>';
const match = (paid, rent) => `<div class="match" style="--at:${Math.max(4, Math.min(100, paid / rent * 100)).toFixed(1)}%"><u></u><b></b>${paid < rent ? FLAME : ''}</div>`;
const tooth = Array.from({ length: 8 }, (_, i) => `<rect x="-3.6" y="-14.500" width="7.200" height="7" rx="1.200" transform="rotate(${i * 45})"/>`).join('').replace(/00"/g, '"');
const GEAR = `<svg viewBox="-16 -16 32 32" aria-hidden="true"><g fill="#1a1a22">${tooth}<path fill-rule="evenodd" d="M0 -10.500a10.500 10.500 0 1 0 .01 0ZM0 -4.400a4.400 4.400 0 1 1 -.01 0Z"/></g></svg>`;
const BOOK = '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4h20q3 0 3 3v21H8q-3 0-3-3Z" fill="#d23c27" stroke="#1a1a22" stroke-width="2.200"/><path d="M5 25q0-3 3-3h20" fill="none" stroke="#1a1a22" stroke-width="2.200"/><path d="M11 10h11M11 15h8" stroke="#f5e6c4" stroke-width="2.600"/></svg>';
const nice = s => s.replace(/(\.\d)00\b/g, '$1');

/* What a charm, stick or bargain says right now */
const charmText = id => D.CHARMS[id].text;
const suitText = (s, q) => s.replace('{suit}', R.SUITS[q]);
const effect = p => [p.p ? `${p.p > 0 ? '+' : ''}${big(p.p)}` : '', p.f ? `${p.f > 0 ? '+' : ''}${fan(p.f)} fan` : ''].filter(Boolean).join(', ');

root.UI = { at, spr, ic, coins, plural, big, short, fan, tileName, tile, flat, charm, price, face, lord, lamp, stick, plum, btn, match, FLAME, GEAR: nice(GEAR), BOOK: nice(BOOK), charmText, suitText, effect };
})(window);
