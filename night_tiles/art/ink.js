/* The matchbox press: seven inks, halftone shadows, dark key lines a little out of register. Every function returns SVG text.
   Runs in a browser page only while baking (tools/bake.js); the game itself ships pictures. */
const N = '#14304a', V = '#d23c27', M = '#eea61e', G = '#23765a', P = '#f2a78f', C = '#f5e6c4', K = '#1a1a22', B = '#5b3323', S = '#4c9a80';
let uid = 0;
const T = (x, y, s, size, fill, o = {}) => `<text x="${x}" y="${y}" font-family="${o.f || 'Slab'}" font-size="${size}" fill="${fill}" text-anchor="${o.a || 'middle'}" ${o.w ? `textLength="${o.w}" lengthAdjust="spacingAndGlyphs"` : ''} letter-spacing="${o.ls || 0}">${s}</text>`;
/* flat ink, knocked slightly out of register, with a halftone shadow and a dark key line */
function thing(k, col, alt, key) {
  const o = OBJ[k], i = 'c' + uid++, main = o.main.join(''), A = o.alt.join('');
  return `<g ${o.tf ? `transform="${o.tf}"` : ''}><clipPath id="${i}"><path d="${main + ' ' + A}" clip-rule="evenodd"/></clipPath><g transform="translate(1.7 -1.3)">${main ? `<path d="${main}" fill="${col}"/>` : ''}<path d="${A}" fill="${alt}" fill-rule="evenodd"/>${(o.bead || []).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7.4" ry="3.7" fill="${y < 40 ? alt : col}"/>`).join('')}</g>
 <g clip-path="url(#${i})"><path d="${halftone(100, 110, 3.7, (x, y) => (x * .62 + y * .8 - 62) / 62)}" fill="${key}" opacity=".9"/></g>
 <g fill="none" stroke="${key}" stroke-linejoin="round" stroke-linecap="round"><path d="${main + A}" stroke-width="2.6"/><path d="${o.line.join('')}" stroke-width="2.2"/><path d="${(o.thin || []).join('')}" stroke-width="1.8"/>${o.thick ? `<path d="${o.thick.join('')}" stroke-width="9.5"/><path d="${o.thick.join('')}" stroke="${col}" stroke-width="4.6"/>` : ''}${(o.bead || []).map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="7.4" ry="3.7" stroke-width="1.7"/>`).join('')}</g>${o.hole ? `<path d="${o.hole}" fill="${key}"/>` : ''}</g>`;
}
/* label ground, first ink, second ink, lettering */
const LOOK = {
  kettle: [G, M, V, C], warm: [V, P, M, C], lantern: [M, V, C, N], lion: [P, S, C, N], pearls: [N, C, P, C], whisk: [C, G, M, N], brush: [V, M, V, C], chime: [S, C, M, N], slippers: [M, G, P, N], radio: [C, V, M, N],
  sleeves: [P, N, M, N], buns: [G, M, C, C], abacus: [C, V, M, N], cat: [V, C, M, C], tips: [N, S, M, C], bowl: [M, S, C, N], match: [P, V, C, N], bell: [C, M, V, N], cage: [P, M, G, N], thimble: [S, M, V, N], broom: [M, C, V, N], purse: [G, V, M, C],
  cap: [C, V, M, N], jar: [P, C, S, N], soup: [V, S, P, C], shoes: [C, V, M, N], thread: [N, V, M, C], stones: [S, M, V, N], bridge: [P, V, S, N], topsy: [G, C, M, C], stool: [M, V, S, N], ears: [V, C, P, C], magpie: [C, N, S, N], stamps: [S, C, V, N],
  gong: [S, M, V, N], cracker: [M, V, C, N], envelope: [G, V, M, C], kite: [C, G, V, N], license: [N, C, V, C], fortune: [P, V, M, N], owl: [N, V, M, C], gostones: [V, M, C, C], vane: [C, V, M, N], photo: [G, M, P, C], stick: [M, V, G, N], umbrella: [G, V, M, C],
  ticket: [P, M, C, N], puppet: [S, V, M, N], kiln: [N, V, P, C], rug: [C, V, M, N], slate: [M, V, G, N], jade: [V, S, M, C], fish: [N, V, M, C], loom: [P, G, M, N], empty: [P, G, C, N], moon: [N, M, C, C], susan: [S, C, V, N], bowls: [V, M, C, C], mask: [V, M, C, C], train: [G, V, M, C]
};
/* a little box of matches, label up, with the striker down one side. Rarer boxes carry a richer frame. */
const BOXW = 74, BOXH = 100;
function box(k) {
  const [bg, col, alt, ti] = LOOK[k], D = Data.CHARMS[k], w = 68, h = 94, key = ti, long = D.name.length, fs = long > 13 ? 10.5 : long > 9 ? 11.5 : 13.5, circ = bg === C ? P : C;
  const corner = [[5, 5], [w - 5, 5], [5, h - 5], [w - 5, h - 5]].map(([a, b]) => D.tier === 3 ? `<path d="${starAt(a, b, 5.6, 2.6)}" fill="${bg === M ? V : M}" stroke="${key}" stroke-width=".9"/>` : `<circle cx="${a}" cy="${b}" r="4.4" fill="${D.tier === 2 ? key : bg}" stroke="${key}" stroke-width="1.3"/><circle cx="${a}" cy="${b}" r="1.5" fill="${D.tier === 2 ? bg : key}"/>`).join('');
  return `<path d="M${w} 0l5 4v${h}l-5-4Z" fill="${B}"/><path d="M0 ${h}l5 4h${w}l-5-4Z" fill="#c9b186"/><path d="M${w + 1} 6v${h - 8}M${w + 3} 8v${h - 8}" stroke="#2e1710" stroke-width="1" stroke-dasharray="1 1.6"/><rect width="${w}" height="${h}" fill="${C}"/><rect x="2.6" y="2.6" width="${w - 5.2}" height="${h - 5.2}" fill="${bg}"/><rect x="5" y="5" width="${w - 10}" height="${h - 10}" fill="none" stroke="${key}" stroke-width="1.3"/>${D.tier > 1 ? `<rect x="7.4" y="7.4" width="${w - 14.8}" height="${h - 14.8}" fill="none" stroke="${key}" stroke-width=".7"/>` : ''}${corner}
 <circle cx="34" cy="50.5" r="25" fill="${circ}"/>${D.tier === 3 ? `<path d="${rays(34, 50.5, 17, 25)}" fill="${M}" opacity=".8"/>` : ''}<circle cx="34" cy="50.5" r="25" fill="none" stroke="${key}" stroke-width="1.2"/><g transform="translate(9 25.5) scale(.5)">${thing(k, col, alt, K)}</g>
 ${T(34, 20.8, D.name.toUpperCase(), fs, key, { f: 'Osw', w: Math.min(50, long * 6.9) })}${T(34, 86.2, D.cn, 9.2, key, { f: 'TC', ls: 2 })}`;
}
function starAt(x, y, a, b) { let d = ''; for (let i = 0; i < 10; i++) { const q = i / 10 * Math.PI * 2 - Math.PI / 2, R = i % 2 ? b : a; d += (i ? 'L' : 'M') + (x + Math.cos(q) * R).toFixed(2) + ' ' + (y + Math.sin(q) * R).toFixed(2); } return d + 'Z'; }
function rays(x, y, a, b) { let d = ''; for (let i = 0; i < 16; i++) { const q = i / 16 * Math.PI * 2, w = .08; d += `M${(x + Math.cos(q - w) * b).toFixed(1)} ${(y + Math.sin(q - w) * b).toFixed(1)}L${(x + Math.cos(q + w) * b).toFixed(1)} ${(y + Math.sin(q + w) * b).toFixed(1)}L${(x + Math.cos(q) * a).toFixed(1)} ${(y + Math.sin(q) * a).toFixed(1)}Z`; } return d; }

/* ---------- tiles: only the face; the page draws the body so it can wear a glaze ---------- */
const INKS = { '#1f5fa8': N, '#c8322f': V, '#1f8a55': G, '#1d2433': K, '#fffdf6': C };
const TW = 64, TH = 84;
function face(k) { if (k === 34) return `<g transform="translate(2 2.200)">${blossom(30, 38, 26, V)}<path d="M8 73Q30 66 52 73" fill="none" stroke="${B}" stroke-width="3.600" stroke-linecap="round"/></g>`; let s = MJTiles.face(k); for (const a in INKS) s = s.split(a).join(INKS[a]); return `<g transform="translate(2 2.2)">${s}</g>`; }
/* ---------- printed panels, cut into nine by the page ---------- */
const PANELS = { creamred: [C, V], creamnavy: [C, N], creamgreen: [C, G], mustard: [M, K], green: [G, C], red: [V, C], navy: [N, M], pink: [P, K], dim: ['#b9ad90', '#5c5a55'] };
const PW = 90;
const panel = k => { const [bg, key] = PANELS[k]; return `<rect x="2" y="2" width="86" height="86" fill="${bg}" stroke="${K}" stroke-width="2"/><rect x="7" y="7" width="76" height="76" fill="none" stroke="${key}" stroke-width="1.8"/>`; };
/* ---------- the wide drawer boxes the market sells ---------- */
const TINW = 118, TINH = 84;
function tin(k) {
  const t = { tile: [G, C, 'TILES'], stick: [V, C, 'STICKS'], recipe: [P, K, 'RECIPES'], charm: [M, K, 'CHARMS'], midnight: [N, C, 'MIDNIGHT'] }[k], [bg, key, name] = t, cn = Data.TINS[k].cn;
  const small = (id, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${box(id)}</g>`, mini = (q, x, y, r) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(.34)"><rect y="6" width="64" height="86" rx="6" fill="${S}" stroke="${K}" stroke-width="4"/><rect width="64" height="84" rx="6" fill="${C}" stroke="${K}" stroke-width="4"/>${face(q)}</g>`;
  const pic = { tile: mini(14, 9, 17, -10) + mini(31, 24, 13, 8), stick: `<g stroke="${K}" stroke-width="1.4" fill="${M}"><path d="M14 18h6v34h-6ZM24 13h6v39h-6ZM34 20h6v32h-6Z"/><path d="M10 34h34l-3 22H13Z" fill="${C}"/></g>`, recipe: `<path d="M12 16h30v40H12Z" fill="${C}" stroke="${K}" stroke-width="1.8"/><path d="M16 16v40" stroke="${V}" stroke-width="3"/><path d="M22 25h15M22 32h15M22 39h15M22 46h9" stroke="${K}" stroke-width="1.8"/>`, charm: small('cat', 11, 10, .5), midnight: `<path d="M27 16a21 21 0 1 0 14 32a17 17 0 1 1-14-32Z" fill="${M}"/><path d="${starAt(40, 24, 5, 2.2)}" fill="${C}"/>` }[k];
  return `<path d="M104 6h12v62h-12Z" fill="#c9b186" stroke="${K}" stroke-width="1.6"/><rect x="2" y="2" width="104" height="76" fill="${C}" stroke="${K}" stroke-width="1.8"/><rect x="6" y="6" width="96" height="58" fill="${bg}" stroke="${K}" stroke-width="1.4"/><path d="M2 67h104v11H2Z" fill="${B}" stroke="${K}" stroke-width="1.4"/><path d="M5 71h98M7 74.500h96" stroke="#2e1710" stroke-width="1.6" stroke-dasharray="1.4 2"/>${pic}${T(74, 33, name, 13.5, key, { f: 'Osw', w: 46 })}${T(74, 54, cn, cn.length > 1 ? 16 : 20, key, { f: 'TC' })}`;
}
/* ---------- lanterns, the bar match's flame, coins, tea ---------- */
const LANT = { 0: [C, V], 1: [V, M], 2: ['#3f7fb5', M], 3: ['#454552', V] };
const lamp = k => `<g transform="translate(4 2) scale(.72)">${thing('lantern', LANT[k][0], LANT[k][1], K)}</g>`;
const COIN = `<g transform="translate(2 2)"><circle cx="20" cy="20" r="18" fill="${M}" stroke="${K}" stroke-width="3"/><circle cx="20" cy="20" r="13" fill="none" stroke="${K}" stroke-width="1.6"/><rect x="15" y="15" width="10" height="10" fill="${C}" stroke="${K}" stroke-width="2.4"/></g>`;
const TEA = `<g transform="translate(2 2)"><path d="M4 14H36C36 28 30 36 26 37H14C10 36 4 28 4 14Z" fill="${C}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M8 18H32C31 23 29 27 27 29H13C11 27 9 23 8 18Z" fill="${G}"/><path d="M14 9Q11 6 14 3M21 9Q18 6 21 3M28 9Q25 6 28 3" stroke="${C}" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
const HAND_ = `<g transform="translate(2 2)"><rect x="3" y="12" width="12" height="20" rx="2" fill="${C}" stroke="${K}" stroke-width="2.6"/><rect x="14" y="8" width="12" height="24" rx="2" fill="${C}" stroke="${K}" stroke-width="2.6"/><rect x="25" y="12" width="12" height="20" rx="2" fill="${C}" stroke="${K}" stroke-width="2.6"/><circle cx="20" cy="19" r="3.4" fill="${V}"/></g>`;
const ICONS = { coin: COIN, tea: TEA, hand: HAND_ };
/* ---------- scrolling clouds, printed on the table ---------- */
const CLOUDW = 144, CLOUDH = 108;
function clouds() { let d = ''; for (const [x, y] of [[-30, 48], [42, 48], [114, 48], [6, -6], [78, -6], [6, 102], [78, 102], [-66, 48], [-66, -6], [150, -6]]) d += `<path d="M${x} ${y + 20}h44c10 0 10-14 0-14c-1-13-18-14-21-3c-7-6-17 0-13 8c-8-2-14 3-10 9M${x + 20} ${y + 12}c5-5 12 0 8 5M${x + 56} ${y + 30}h-30"/>`; return `<rect width="144" height="108" fill="${N}"/><g fill="none" stroke="#24496a" stroke-width="2" stroke-linecap="round">${d}</g>`; }
/* ---------- the lid of the big box ---------- */
const LIDW = 340, LIDH = 372;
/* the mahjong tile with the plum on it */
const plumTile = (x, y, s, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="3" y="11" width="64" height="86" rx="7" fill="${K}" opacity=".5"/><rect y="7" width="64" height="86" rx="7" fill="${V}" stroke="${K}" stroke-width="2.600"/><rect width="64" height="84" rx="7" fill="${C}" stroke="${K}" stroke-width="2.600"/>${blossom(32, 42, 28, V)}</g>`;
function lid() {
  const bough = `<g fill="none" stroke-linecap="round" stroke-linejoin="round">${[[K, 13, 8, 6], [B, 8, 4.5, 3]].map(([c, a1, a2, a3]) => `<path d="M-8 74Q34 66 56 46T112 26" stroke="${c}" stroke-width="${a1}"/><path d="M40 60Q60 78 86 80M72 38Q82 22 80 6" stroke="${c}" stroke-width="${a2}"/><path d="M20 68Q26 92 44 104" stroke="${c}" stroke-width="${a3}"/>`).join('')}</g>`;
  return `<rect width="${LIDW}" height="${LIDH}" fill="${C}"/><clipPath id="lidc"><rect x="6" y="6" width="${LIDW - 12}" height="${LIDH - 12}"/></clipPath><g clip-path="url(#lidc)"><rect width="${LIDW}" height="${LIDH}" fill="${N}"/><path d="${halftone(LIDW, LIDH, 8, (x, y) => (170 - y) / 300)}" fill="${K}" opacity=".9"/>${[[250, 38, 5], [300, 92, 4], [284, 30, 3], [28, 150, 4], [312, 150, 3], [206, 24, 3]].map(q => `<path d="${starAt(q[0], q[1], q[2], q[2] * 0.42)}" fill="${C}"/>`).join('')}
  <circle cx="178" cy="126" r="97" fill="${M}"/><circle cx="178" cy="126" r="97" fill="none" stroke="${C}" stroke-width="5"/><path d="${halftone(LIDW, LIDH, 6, (x, y) => (Math.hypot(x - 178, y - 126) < 93 ? (y - 120) / 150 : 0))}" fill="${V}" opacity=".9"/>
  <g transform="translate(219 98) scale(.98)"><path d="${OBJ.cat.main.join('')}" fill="${K}"/>${thing('cat', C, V, K)}</g>
  ${roof(-14, 194, 368, 84, { n: 13, top: 0.36, k: 2.300 })}${plumTile(118, 76, 1.22, -5)}${bough}${blossom(56, 46, 17, V)}${blossom(88, 81, 13, P, { dark: V, line: V })}${blossom(112, 25, 14, V)}${blossom(80, 6, 11, P, { dark: V, line: V })}${blossom(45, 105, 11, V)}${blossom(18, 70, 11, P, { dark: V, line: V })}
  ${[[72, 128, 20], [96, 160, -40], [262, 74, 60], [36, 176, 10]].map(q => `<path transform="translate(${q[0]} ${q[1]}) rotate(${q[2]})" d="M0 -6Q8 -4 5 5Q-5 6 -5 -2Q-4 -5 0 -6Z" fill="${V}" stroke="${K}" stroke-width="1.600"/>`).join('')}<path d="M0 284H340V372H0Z" fill="${N}"/></g>
  <path d="M12 278H328V340H12Z" fill="${C}" stroke="${K}" stroke-width="2.400"/><rect x="17" y="283" width="306" height="52" fill="none" stroke="${V}" stroke-width="1.600"/>${T(82, 326, 'PLUM', 45, K, { w: 118 })}${T(258, 326, 'ROOF', 45, K, { w: 118 })}${T(170, 306, 'ON', 20, '#b52d1b', { f: 'Slab' })}${T(170, 327, 'THE', 20, '#b52d1b', { f: 'Slab', w: 38 })}${T(170, 360, '屋上梅花', 16, C, { f: 'TC', ls: 6 })}<path d="M24 354H112M230 354H316" stroke="${C}" stroke-width="2"/><rect x="6" y="6" width="${LIDW - 12}" height="${LIDH - 12}" fill="none" stroke="${K}" stroke-width="2.400"/>`;
}
/* the app icon: the tile on the ridge, the moon behind it. No words, big shapes, and it fills the square. */
const ICONW = 256;
const icon = () => `<clipPath id="icc"><rect width="256" height="256"/></clipPath><g clip-path="url(#icc)"><rect width="256" height="256" fill="${N}"/><path d="${halftone(256, 256, 9, (x, y) => (130 - y) / 260)}" fill="${K}" opacity=".85"/><circle cx="128" cy="112" r="98" fill="${M}"/><circle cx="128" cy="112" r="98" fill="none" stroke="${C}" stroke-width="6"/><path d="${halftone(256, 256, 7, (x, y) => (Math.hypot(x - 128, y - 112) < 94 ? (y - 110) / 160 : 0))}" fill="${V}" opacity=".9"/>${roof(-46, 186, 348, 92, { n: 9, top: 0.34, k: 3.200, lift: 0.3 })}${plumTile(72, 28, 1.76, -6)}</g>`;
/* the roof in the corner of the table: with its plum, or bare */
const ROOFW = 60, ROOFH = 45;
const small = k => `${roof(3, 27, 54, 14, { n: 7, top: 0.3, k: 1.200, dots: false, ...(k === 'bare' ? { col: '#8f8a78', light: '#b9ad90' } : {}) })}${k === 'plum' ? blossom(30, 15, 13.500, V, { dots: false, w: 1.500 }) : ''}`;
