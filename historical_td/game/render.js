// Canvas drawing: sprite rasterising, level backgrounds, units, effects.
(function (root) {
'use strict';
const {ATK, UNITS, ENEMIES, WARBANDS, THEMES} = root.DATA;
const {track} = root.ENGINE;
const TAU = Math.PI * 2, W = 1280, H = 600, FLY = 34;
const VB = {x: -100, y: -215, w: 200, h: 230};
/* global ART, SPR */
const ARTS = typeof ART !== 'undefined' ? ART : root.ART, SPRS = typeof SPR !== 'undefined' ? SPR : root.SPR;
const OUTC = '#2b1b14', SLW = 4.2;

// ------------------------------------------------------------ rasterising
function svgImage(svg, w, h) {
  const im = new Image();
  im.decoding = 'async';
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return im;
}
const pending = [];
function track_(im) { pending.push(new Promise(res => { if (im.complete && im.naturalWidth) res(); else { im.onload = res; im.onerror = res; } })); return im; }
function tintSvg(s, tint) { if (!tint) return s; for (const k in tint) s = s.split(k).join(tint[k]); return s; }

const unitCache = {};
// Layers for a sprite key ('huscarl', or an enemy type, which may tint its base sprite), at raster scale rs.
function unitLayers(key, rs) {
  const ck = key + '@' + rs; if (unitCache[ck]) return unitCache[ck];
  const E = ENEMIES[key]; const base = E ? E.spr : key; const tint = E && E.tint;
  const spr = SPRS[base];
  const layers = spr.layers.map(([part, inner]) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(VB.w * rs)}" height="${Math.ceil(VB.h * rs)}" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}"><g stroke="${OUTC}" stroke-width="${SLW}" stroke-linejoin="round" stroke-linecap="round">${tintSvg(inner, tint)}</g></svg>`;
    return {part, im: track_(svgImage(svg))};
  });
  return (unitCache[ck] = {layers, pivot: spr.pivot});
}
// Buildings and scenery from art.js. Bounding boxes are measured once with a hidden SVG.
const artBox = {};
function measureArt() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg'); svg.setAttribute('width', '10'); svg.setAttribute('height', '10');
  svg.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
  document.body.appendChild(svg);
  for (const k in ARTS) {
    const g = document.createElementNS(ns, 'g'); g.innerHTML = ARTS[k].svg; svg.appendChild(g);
    const b = g.getBBox(); const pad = ARTS[k].lw + 2;
    artBox[k] = {x: Math.floor(b.x - pad), y: Math.floor(b.y - pad), w: Math.ceil(b.width + pad * 2), h: Math.ceil(b.height + pad * 2)};
  }
  svg.remove();
}
const artCache = {};
function artImage(key, rs) {
  const ck = key + '@' + rs; if (artCache[ck]) return artCache[ck];
  const A = ARTS[key], b = artBox[key];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(b.w * rs)}" height="${Math.ceil(b.h * rs)}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}"><g stroke="${OUTC}" stroke-width="${A.lw}" stroke-linejoin="round" stroke-linecap="round">${A.svg}</g></svg>`;
  return (artCache[ck] = {im: track_(svgImage(svg)), b});
}
function drawArt(ctx, key, x, y, s, rs, flip) {
  const a = artImage(key, rs); if (!a.im.naturalWidth) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s); ctx.drawImage(a.im, a.b.x, a.b.y, a.b.w, a.b.h); ctx.restore();
}
function ready() { return Promise.all(pending.splice(0)); }

// ------------------------------------------------------------ background
function rngFrom(seed) { let s = seed >>> 0; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
function levelBackgroundSVG(L, paths) {
  const T = THEMES[L.theme] || THEMES.grass; const rnd = rngFrom(L.id * 977 + 13);
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`];
  o.push(`<rect width="${W}" height="${H}" fill="${T.ground}"/>`);
  for (let i = 0; i < 28; i++) o.push(`<ellipse cx="${(rnd() * W) | 0}" cy="${(rnd() * H) | 0}" rx="${(40 + rnd() * 80) | 0}" ry="${(20 + rnd() * 30) | 0}" fill="${T.blobs[i % T.blobs.length]}" opacity="0.6"/>`);
  o.push(fieldsSVG(L, paths, T));
  for (let i = 0; i < 120; i++) { const x = (rnd() * W) | 0, y = (rnd() * H) | 0; o.push(`<path d="M${x},${y} l-3,-7 M${x},${y} l0,-9 M${x},${y} l3,-7" stroke="${T.tuft}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`); }
  for (let i = 0; i < 50; i++) o.push(`<circle cx="${(rnd() * W) | 0}" cy="${(rnd() * H) | 0}" r="2.4" fill="${T.flowers[i % T.flowers.length]}"/>`);
  if (L.sea) { // open water along one edge, with a sand line and ripples
    o.push(`<path d="${L.sea}" fill="#e6d3a0" stroke="none" transform="translate(0,-14)"/>`,
      `<path d="${L.sea}" fill="#3f8fc2" stroke="${OUTC}" stroke-width="5"/>`,
      `<path d="${L.sea}" fill="#5aaad6" stroke="none" transform="translate(0,14)"/>`);
    for (let i = 0; i < 26; i++) { const x = (rnd() * W) | 0, y = 470 + ((rnd() * 160) | 0); o.push(`<path d="M${x},${y} q8,-6 16,0 q8,-6 16,0" fill="none" stroke="#bfe3f2" stroke-width="2.4" stroke-linecap="round" opacity="0.8" clip-path="url(#seaclip)"/>`); }
    o.push(`<clipPath id="seaclip"><path d="${L.sea}" transform="translate(0,16)"/></clipPath>`);
  }
  if (L.river) {
    const R = L.river;
    o.push(`<path d="${R}" fill="none" stroke="${OUTC}" stroke-width="64" stroke-linecap="round"/>`,
      `<path d="${R}" fill="none" stroke="#c9b07c" stroke-width="58" stroke-linecap="round"/>`,
      `<path d="${R}" fill="none" stroke="#3f8fc2" stroke-width="46" stroke-linecap="round"/>`,
      `<path d="${R}" fill="none" stroke="#5aaad6" stroke-width="28" stroke-linecap="round"/>`,
      `<path d="${R}" fill="none" stroke="#bfe3f2" stroke-width="3" stroke-dasharray="14 40" stroke-linecap="round" transform="translate(-6,0)"/>`);
  }
  const roads = L.paths;
  for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="${OUTC}" stroke-width="80" stroke-linecap="round"/>`);
  const RC = T.road || ['#b8894f', '#ddb77c'];
  for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="${RC[0]}" stroke-width="74" stroke-linecap="round"/>`);
  for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="${RC[1]}" stroke-width="60" stroke-linecap="round"/>`);
  if (T.snow) for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="#f4f7f8" stroke-width="8" stroke-dasharray="30 50 12 70" stroke-linecap="round" opacity="0.8"/>`);
  // wheel ruts and a shaded north verge, so the road looks worn rather than painted
  for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="#a87c45" stroke-width="5" stroke-dasharray="60 14 30 10" transform="translate(0,-11)" opacity="0.45" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#a87c45" stroke-width="5" stroke-dasharray="44 12 70 16" transform="translate(0,11)" opacity="0.45" stroke-linecap="round"/>`);
  for (const d of roads) o.push(`<path d="${d}" fill="none" stroke="${OUTC}" stroke-width="2" stroke-dasharray="3 7" transform="translate(0,-25)" opacity="0.28"/>`);
  // bridges where a road crosses the river
  let riverPts = null;
  if (L.river) {
    riverPts = root.PATH.makePath(L.river).pts;
    for (const p of paths) {
      const over = p.pts.map((q, i) => [i, Math.min(...riverPts.filter((r, j) => j % 3 === 0).map(r => Math.hypot(r[0] - q[0], r[1] - q[1])))]).filter(([, d]) => d < 40).map(([i]) => i);
      if (!over.length) continue;
      const i0 = Math.max(0, over[0] - 6), i1 = Math.min(p.pts.length - 1, over[over.length - 1] + 6);
      for (const side of [-1, 1]) {
        let dd = ''; for (let i = i0; i <= i1; i += 2) { const q = p.pts[i], t = p.tan(i * 2); dd += (i === i0 ? 'M' : 'L') + (q[0] - t[1] * 33 * side).toFixed(1) + ',' + (q[1] + t[0] * 33 * side).toFixed(1); }
        o.push(`<path d="${dd}" fill="none" stroke="${OUTC}" stroke-width="10" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="#d8cbb0" stroke-width="6" stroke-linecap="round"/>`);
      }
    }
  }
  // pebbles and road-edge grass
  const all = paths.flatMap(p => p.pts);
  for (let i = 0; i < 160; i++) { const q = all[(rnd() * all.length) | 0]; const x = q[0] + (rnd() - 0.5) * 48, y = q[1] + (rnd() - 0.5) * 40; const r = 1.6 + rnd() * 1.8; if (riverPts && riverPts.some(z => Math.hypot(z[0] - x, z[1] - y) < 34)) continue; o.push(`<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${r.toFixed(1)}" ry="${(r * 0.7).toFixed(1)}" fill="${['#c4a06a', '#b48e58', '#e8cc98'][i % 3]}"/>`); }
  for (let i = 0; i < 90; i++) { const q = all[(rnd() * all.length) | 0]; const a = rnd() * TAU; const x = (q[0] + Math.cos(a) * (47 + rnd() * 9)) | 0, y = (q[1] + Math.sin(a) * (45 + rnd() * 9)) | 0; if (all.some(z => Math.hypot(z[0] - x, z[1] - y) < 44)) continue; o.push(`<path d="M${x},${y} l-3,-8 M${x},${y} l0,-10 M${x},${y} l3,-8" stroke="${T.edge}" stroke-width="2" stroke-linecap="round" fill="none"/>`); }
  // paper grain over everything, the same tooth as the menus
  o.push(`<filter id="g" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="2" seed="${L.id}"/><feColorMatrix values="0 0 0 0 0.17  0 0 0 0 0.1  0 0 0 0 0.05  0 0 0 0.16 0"/></filter><rect width="${W}" height="${H}" filter="url(#g)"/>`);
  o.push('</svg>');
  return o.join('');
}
// Farm fields and walls in the open ground: ploughed strips with hedges on green maps,
// cracked hardpan with stone walls on dry ones. They keep clear of roads, river and plots.
const fieldCache = {};
let seaCtx = null;
function inSea(L, x, y, pad = 30) {
  if (!L.sea) return false;
  if (!seaCtx) seaCtx = document.createElement('canvas').getContext('2d');
  const P = new Path2D(L.sea); return seaCtx.isPointInPath(P, x, y + pad) || seaCtx.isPointInPath(P, x, y);
}
function fieldPlan(L, paths) {
  if (fieldCache[L.id]) return fieldCache[L.id];
  const rnd = rngFrom(L.id * 53 + 7);
  const all = paths.flatMap(p => p.pts.filter((_, i) => i % 4 === 0));
  const riv = L.river ? root.PATH.makePath(L.river).pts.filter((_, i) => i % 4 === 0) : [];
  const placed = [];
  for (let tries = 0; tries < 400 && placed.length < 6; tries++) {
    const w = 120 + rnd() * 110, h = 64 + rnd() * 54, x = 20 + rnd() * (W - w - 40), y = 70 + rnd() * (H - h - 90), a = (rnd() - 0.5) * 16;
    const cx = x + w / 2, cy = y + h / 2, R = Math.hypot(w, h) / 2;
    const near = (q, m) => Math.abs(q[0] - cx) < w / 2 + m && Math.abs(q[1] - cy) < h / 2 + m;
    if (all.some(q => near(q, 52)) || riv.some(q => near(q, 44)) || L.plots.some(q => near(q, 56))) continue;
    if (placed.some(f => Math.hypot(f.cx - cx, f.cy - cy) < f.R + R - 30)) continue;
    if (x < 300 && y < 100) continue;
    if (inSea(L, cx, cy + h / 2, 30) || inSea(L, x, cy + h / 2, 30) || inSea(L, x + w, cy + h / 2, 30)) continue;
    placed.push({x, y, w, h, a, cx, cy, R});
  }
  return (fieldCache[L.id] = placed);
}
function fieldsSVG(L, paths, T) {
  const rnd = rngFrom(L.id * 59 + 3);
  const green = L.theme === 'grass' || L.theme === 'ruins';
  const out = [];
  fieldPlan(L, paths).forEach(({x, y, w, h, a, cx, cy}, n) => {
    const tf = `rotate(${a.toFixed(1)} ${cx.toFixed(0)} ${cy.toFixed(0)})`;
    const rect = `x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}"`;
    if (green) {
      const kind = n % 3, fill = ['#c9b964', '#a98a57', '#a9c26a'][kind], line = ['#a8963f', '#8a6c3c', '#8aa64c'][kind];
      let furrows = ''; for (let fx = x + 9; fx < x + w - 4; fx += 9) furrows += `M${fx.toFixed(0)},${(y + 4).toFixed(0)} V${(y + h - 4).toFixed(0)} `;
      out.push(`<g transform="${tf}"><rect ${rect} fill="${fill}" opacity="0.85"/><path d="${furrows}" stroke="${line}" stroke-width="2.4" opacity="0.8"/>` +
        `<rect ${rect} fill="none" stroke="#4f6e2a" stroke-width="9" stroke-dasharray="2 7" stroke-linecap="round"/><rect ${rect} fill="none" stroke="#6f8c3a" stroke-width="4" stroke-dasharray="1 5" stroke-linecap="round"/></g>`);
    } else {
      let cracks = ''; for (let k = 0; k < (T.snow ? 0 : 7); k++) { let px = x + rnd() * w, py = y + rnd() * h; cracks += `M${px.toFixed(0)},${py.toFixed(0)}`; for (let s2 = 0; s2 < 3; s2++) { px += (rnd() - 0.5) * 34; py += (rnd() - 0.5) * 22; cracks += ` L${px.toFixed(0)},${py.toFixed(0)}`; } }
      let stones = ''; const per = 2 * (w + h); for (let d = 0; d < per * 0.55; d += 11) { const t = d / per * 4; const side = Math.floor(t), f = t - side; const sx = side === 0 ? x + f * w : side === 1 ? x + w : x + w - f * w, sy = side === 0 ? y : side === 1 ? y + f * h : y + h; stones += `<ellipse cx="${sx.toFixed(0)}" cy="${sy.toFixed(0)}" rx="5.5" ry="4" fill="#cfc2a4" stroke="${OUTC}" stroke-width="1.6"/>`; }
      out.push(`<g transform="${tf}"><rect ${rect} rx="18" fill="${T.blobs[1]}" opacity="0.6"/><path d="${cracks}" fill="none" stroke="${T.edge}" stroke-width="1.6" opacity="0.6"/>${stones}</g>`);
    }
  });
  return out.join('');
}
// Scenery positions: scattered away from roads, river, plots and the HUD corners.
// Scenery for the bands above and below the field on tall screens. mh: band height in world units.
function marginDecor(L, paths, mh) {
  const T = THEMES[L.theme] || THEMES.grass; const rnd = rngFrom(L.id * 97 + 3), out = [];
  const near = (x, y) => paths.some(p => p.pts.some(q => Math.hypot(q[0] - x, q[1] - y) < 70));
  for (const [y0, y1] of [[-mh + 30, -8], [H + 24, H + mh - 6]]) {
    if (y1 - y0 < 20) continue;
    for (let tries = 0; tries < 80 && out.length < 40; tries++) {
      const x = 20 + rnd() * (W - 40), y = y0 + rnd() * (y1 - y0);
      const ey = y < 0 ? 4 : H - 4;
      if (near(x, ey) || inSea(L, x, ey, 0) || (L.river && root.PATH.makePath(L.river).pts.some(q => Math.abs(q[0] - x) < 50 && Math.abs(q[1] - ey) < 60))) continue;
      if (out.some(o => Math.hypot(o.x - x, o.y - y) < 60)) continue;
      out.push({x, y, k: T.decor[(rnd() * T.decor.length) | 0], s: 0.55 + rnd() * 0.25, flip: rnd() < 0.5});
    }
  }
  return out.sort((a, c) => a.y - c.y);
}
function scatterDecor(L, paths) {
  const T = THEMES[L.theme] || THEMES.grass; const rnd = rngFrom(L.id * 31 + 5);
  const all = paths.flatMap(p => p.pts.filter((_, i) => i % 3 === 0));
  const riverPts = L.river ? root.PATH.makePath(L.river).pts.filter((_, i) => i % 3 === 0) : [];
  const out = [];
  for (let tries = 0; tries < 900 && out.length < 34; tries++) {
    const x = 20 + rnd() * (W - 40), y = 40 + rnd() * (H - 50);
    if (all.some(q => Math.hypot(q[0] - x, q[1] - y) < 58)) continue;
    if (riverPts.some(q => Math.hypot(q[0] - x, q[1] - y) < 44)) continue;
    if (L.plots.some(p => Math.hypot(p[0] - x, (p[1] - y) * 1.3) < 78)) continue;
    if (inSea(L, x, y, 20)) continue;
    if (fieldPlan(L, paths).some(f => Math.abs(f.cx - x) < f.w / 2 + 14 && Math.abs(f.cy - y) < f.h / 2 + 30)) continue;
    if (out.some(o => Math.hypot(o.x - x, o.y - y) < 46)) continue;
    if (x < 300 && y < 90) continue;
    out.push({x, y, k: T.decor[(rnd() * T.decor.length) | 0], s: 0.55 + rnd() * 0.25, flip: rnd() < 0.5});
  }
  // the city gate where the road leaves
  const exit = paths[0].pts.find(q => q[0] < 70 && q[0] > 0) || paths[0].pts[paths[0].pts.length - 1];
  out.push({x: 118, y: exit[1] - 52, k: 'gate', s: 0.62}); // clear of the phone's camera cutout
  return out;
}

// ------------------------------------------------------------ drawing units
// Each unit gets its own rhythm so a squad never breathes in lockstep.
const seedOf = u => u.seed ?? (u.seed = ((u.id || 0) * 2654435761 % 1000) / 1000 * TAU + (u.cyc || 0));
function pose(u, t) {
  const P = {legL: [0, 0], legR: [0, 0], bob: 0, lean: 0, wa: 0, wx: 0, bx: 0, sx: 1, sy: 1, sh: 0, spin: 0, th: 0, tw: 1, pull: 0, hx: 0, hy: 0, shy: 0};
  const ph0 = seedOf(u), big = u.side === 1 && ENEMIES[u.type] && ENEMIES[u.type].big;
  if (u.fly) { const s = Math.sin(u.ph), s2 = Math.sin(u.ph - 0.8); P.legL = [0, s * 12]; P.legR = [0, -s * 9]; P.bob = s * 5; P.lean = -0.06 + s * 0.05; P.hy = -s2 * 3; P.shy = s2 * 2; return P; }
  if (u.state === 'walk' || u.state === 'move') {
    // stride: legs swing, the body dips and squashes as each foot lands, the torso rocks, the weapon bounces
    const s = Math.sin(u.ph), plant = Math.abs(Math.cos(u.ph));
    const stride = big ? 4 : 5.5;
    P.legL = [s * stride, -Math.max(0, s) * stride]; P.legR = [-s * stride, -Math.max(0, -s) * stride];
    P.bob = -plant * (big ? 3 : 4.5); P.sy = 1 - (1 - plant) * (big ? 0.07 : 0.045); P.sx = 1 + (1 - plant) * (big ? 0.05 : 0.03);
    P.lean = s * (big ? 0.035 : 0.055) - 0.03; P.wa = s * 0.1 - 0.04;
    // floating hands pump against the stride and lag the body a little
    const lag = Math.sin(u.ph - 0.6), lagc = Math.abs(Math.cos(u.ph - 0.6));
    P.hx = -lag * (big ? 2.5 : 4); P.hy = -(1 - lagc) * 2.2 + 1; P.sh = lag * (big ? 2 : 3); P.shy = -(1 - lagc) * 1.6 + 0.8;
  } else if (u.state === 'fight' && !u.atk) {
    // ready stance between blows: crouched, weight forward, weapon up, a quick bounce
    const b = Math.sin(t * 5.5 + ph0);
    P.legL = [-4, 0]; P.legR = [5, 0]; P.bob = 1.5 + b * 1.1; P.sy = 0.965 + b * 0.012; P.sx = 1.02; P.lean = -0.06; P.wa = -0.22 + Math.sin(t * 2.1 + ph0) * 0.05;
    // guard up: the hands hover out of step with the bounce and feint now and then
    const hb = Math.sin(t * 5.5 + ph0 - 1.3), fe = Math.max(0, Math.sin(t * 1.7 + ph0 * 2)) ** 6;
    P.hx = -2 - fe * 5 + Math.sin(t * 3.1 + ph0) * 1.2; P.hy = -2 + hb * 1.8; P.sh = -3 + Math.sin(t * 2.6 + ph0 + 2) * 1.2; P.shy = -1.5 + hb * 1.2;
  } else {
    // idle: breathing, a slow weight shift, the weapon resting and swaying, now and then a look around
    const br = Math.sin(t * 2.2 + ph0), sh = Math.sin(t * 0.7 + ph0 * 1.7);
    P.bob = br * 0.9; P.sy = 1 + br * 0.028; P.sx = 1 - br * 0.016; P.bx = sh * 1.4; P.lean = sh * 0.025;
    P.legL = [sh > 0 ? 1.2 : 0, 0]; P.legR = [sh < 0 ? -1.2 : 0, 0];
    P.wa = 0.06 + Math.sin(t * 1.3 + ph0 * 0.6) * 0.06;
    // hands drift on their own, a beat behind the breath, in small loops
    P.hx = Math.sin(t * 1.1 + ph0) * 1.3; P.hy = Math.sin(t * 2.2 + ph0 - 1) * 1.6 + Math.cos(t * 1.1 + ph0) * 0.6;
    P.sh = Math.sin(t * 0.9 + ph0 + 2) * 1; P.shy = Math.sin(t * 2.2 + ph0 - 1.6) * 1.2;
    const lk = ((t + ph0 * 3) % 7.5) / 7.5; if (lk > 0.9) { const q = Math.sin((lk - 0.9) / 0.1 * Math.PI); P.tw = 1 - q * 0.12; P.bx += q * 1.5; }
  }
  if (u.atk) {
    const A = ATK[u.atk.kind], k = Math.min(1, u.atk.t);
    for (const key of ['wa', 'wx', 'lean', 'bx', 'sy', 'sh', 'spin', 'th', 'tw', 'pull']) { const v = track(A[key], k); if (v !== null) P[key] = v; }
    P.sx = (1 + (1 - P.sy) * 0.7) * P.tw; const lunge = P.bx;
    // the weapon hand winds up back and high, snaps out past the body on the hit, then shudders to rest;
    // the off hand tucks in on the wind-up and flings back on the blow (a counterweight)
    if (!A.shot) {
      const hit = A.hits[0], wind = k < hit ? Math.sin(Math.min(1, k / hit) * Math.PI / 2) ** 2 : 0;
      const d = k - hit, snap = d >= 0 ? Math.exp(-d * 7) : 0, wob = d >= 0 ? Math.sin(d * 34) * Math.exp(-d * 9) : 0;
      P.hx += wind * 5 - snap * 7 + wob * 2.5; P.hy += -wind * 6 + snap * 3 - wob * 1.5;
      if (!A.sh) { P.sh += wind * 3 + snap * 4; P.shy += -wind * 2 + snap * 1.5; }
    } else { P.hy += -Math.sin(Math.min(1, k / 0.6) * Math.PI) * 1.5; } P.legL = [lunge * 0.55 - 3, lunge < -4 ? -1.5 : 0]; P.legR = [4 - lunge * 0.15, 0];
  }
  if (u.charge && u.charge.phase === 'run') { P.wa = -1.45; P.lean = -0.08; }
  if (u.hurt > 0) { const h = u.hurt / 0.28, e = h * h * (3 - 2 * h); P.lean += 0.26 * e - 0.05 * Math.sin(h * Math.PI); P.sy *= 1 - 0.14 * e; P.sx *= 1 + 0.12 * e; P.bx += 7 * e; P.wa += 0.25 * e; P.hx += 5 * e; P.hy -= 4 * e; P.sh -= 3 * e; P.shy -= 3 * e; }
  return P;
}
const WBASE = -Math.PI / 2;
function smear(ctx, u, P, A, pivot) {
  if (!A.smear) return; const k = u.atk.t; const [px, py] = pivot;
  for (const S of A.smear) {
    if (k < S.t0 || k > S.t1 + 0.12) continue;
    const fade = k > S.t1 ? 1 - (k - S.t1) / 0.12 : 1;
    ctx.save(); ctx.globalAlpha = 0.82 * fade; ctx.fillStyle = '#fffbe8'; ctx.strokeStyle = 'rgba(43,27,20,0.35)'; ctx.lineWidth = 2;
    if (S.k === 'h') {
      const a0 = track(A.th, S.t0), a1 = track(A.th, Math.min(k, S.t1)); const R = A.len, N = 22, cx = px * 0.35, cy = py - 6;
      const pt = (a, r) => [cx - Math.cos(a) * r, cy + Math.sin(a) * r * 0.32];
      ctx.beginPath(); for (let i = 0; i <= N; i++) { const [x, y] = pt(a0 + (a1 - a0) * i / N, R); ctx.lineTo(x, y); }
      for (let i = N; i >= 0; i--) { const f = i / N; const [x, y] = pt(a0 + (a1 - a0) * f, R * (S.wide ? 0.45 : 0.6) + R * (S.wide ? 0.5 : 0.35) * (1 - f)); ctx.lineTo(x, y); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (S.k === 'thrust') {
      ctx.translate(px + P.wx, py); ctx.rotate(WBASE + P.wa); ctx.lineCap = 'round';
      for (const [o, w] of [[-7, 3], [0, 5], [7, 3]]) { ctx.lineWidth = w; ctx.strokeStyle = '#fffbe8'; ctx.beginPath(); ctx.moveTo(A.len * 0.25, o); ctx.lineTo(A.len * 0.25 + 40, o); ctx.stroke(); }
    } else if (S.k === 'ring') {
      const a = P.spin * TAU; ctx.translate(0, -44); ctx.scale(1, 0.45); ctx.beginPath(); ctx.arc(0, 0, 86, a - 2.2, a, false); ctx.arc(0, 0, 56, a, a - 2.2, true); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}
// Draws a unit at (u.x,u.y). sprKey: unit type, or enemy type (for tinted foes).
function drawUnit(ctx, u, t, rs, opt = {}) {
  const isFoe = u.side === 1; const key = u.type;
  const sc = isFoe ? ENEMIES[key].sc : UNITS[key].sc;
  const L = unitLayers(key, rs); const pivot = L.pivot;
  let alpha = 1, fall = 0, fx = 0, fy = 0;
  if (u.state === 'dying') {
    const d = u.die, k = Math.min(1, d / 0.38); fall = 1 - (1 - k) ** 2; fx = (u.dd || 1) * 18 * fall; fy = -14 * Math.sin(Math.PI * k);
    if (d > 0.38 && d < 0.6) fy = -3 * Math.sin(Math.PI * (d - 0.38) / 0.22); if (d > 1.5) alpha = Math.max(0, 1 - (d - 1.5) / 0.7);
  }
  if (u.temp !== undefined && u.temp < 1.5) alpha *= Math.max(0, u.temp / 1.5);
  if (isFoe && u.under > 0 && u.state !== 'dying') { drawMound(ctx, u, t, sc); return; }
  const P = pose(u, t); const flip = u.face > 0 ? -1 : 1; const spinS = P.spin ? Math.cos(P.spin * TAU) : 1;
  const dl = im => ctx.drawImage(im, VB.x, VB.y, VB.w, VB.h);
  ctx.save(); ctx.translate(u.x + fx, u.y); ctx.globalAlpha = alpha;
  if (u.hero && u.state !== 'dying') { // heroes stand on a gold ring
    ctx.save(); ctx.strokeStyle = OUTC; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.ellipse(0, 1, 17, 6.5, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#f2c84b'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.restore();
  }
  if (((u.hero && (u.buffT > 0 || u.whirl > 0)) || u.glow > 0) && u.state !== 'dying') { // skill active: a pulsing gold halo
    const k = 0.5 + 0.5 * Math.sin(t * 14), R = u.whirl > 0 ? 34 : u.hero ? 24 : 17;
    ctx.save(); ctx.globalAlpha *= 0.35 + 0.3 * k; ctx.fillStyle = '#ffd95a'; ctx.beginPath(); ctx.ellipse(0, 1, R + k * 4, (R + k * 4) * 0.38, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.save(); ctx.scale(sc, sc); for (const {part, im} of L.layers) if (part === 'shadow' && im.naturalWidth) dl(im); ctx.restore();
  const lift = u.fly && u.state !== 'dying' ? FLY : u.fly ? FLY * (1 - fall) : 0;
  ctx.translate(0, fy - lift); ctx.rotate(u.state === 'dying' ? (u.dd || 1) * fall * 1.5 : 0);
  ctx.scale(flip * sc * spinS, sc); ctx.scale(P.sx, P.sy);
  const A = u.atk ? ATK[u.atk.kind] : null;
  const behind = Math.cos(P.th) < -0.05; const order = behind ? [...L.layers.filter(l => l.part === 'weapon'), ...L.layers.filter(l => l.part !== 'weapon')] : L.layers;
  for (const {part, im} of order) {
    if (!im.naturalWidth || part === 'shadow') continue; ctx.save();
    if (part === 'legL' || part === 'legR') { const o = P[part]; ctx.translate(o[0], o[1]); }
    else {
      ctx.translate(P.bx, P.bob); ctx.rotate(P.lean);
      if (part === 'weapon') {
        const [px, py] = pivot;
        ctx.translate(P.wx + P.hx, P.hy); ctx.translate(px, py + Math.sin(P.th) * 5); ctx.scale(Math.cos(P.th), 1); ctx.rotate(P.wa); ctx.translate(-px, -py);
      }
      if (part === 'shield') ctx.translate(P.sh, P.shy);
    }
    dl(im);
    if (part === 'weapon' && key === 'longbow') {
      const px = -24 + 30 * P.pull; ctx.lineWidth = 1.8; ctx.strokeStyle = '#efe6d2'; ctx.beginPath(); ctx.moveTo(-24, -118); ctx.lineTo(px, -62); ctx.lineTo(-24, -6); ctx.stroke();
      if (u.atk && u.atk.t < 0.62 && u.atk.t > 0.12) { ctx.strokeStyle = OUTC; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(px, -62); ctx.lineTo(px - 58, -62); ctx.stroke(); ctx.strokeStyle = '#c9a46a'; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#dfe5ea'; ctx.beginPath(); ctx.moveTo(px - 58, -67); ctx.lineTo(px - 70, -62); ctx.lineTo(px - 58, -57); ctx.fill(); }
    }
    ctx.restore();
  }
  if (A) { ctx.save(); ctx.translate(P.bx, P.bob); ctx.rotate(P.lean); smear(ctx, u, P, A, pivot); ctx.restore(); }
  if (u.flash > 0) {
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85 * alpha;
    for (const {part, im} of L.layers) if (part !== 'shadow' && im.naturalWidth) { ctx.save(); if (part === 'legL' || part === 'legR') { const o = P[part]; ctx.translate(o[0], o[1]); } else { ctx.translate(P.bx, P.bob); ctx.rotate(P.lean); } dl(im); ctx.restore(); }
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();
  const top = u.y - (key === 'comanche' ? 165 : 130) * sc - 4 - (u.fly ? FLY : 0);
  if (isFoe && ENEMIES[key].ward && u.state !== 'dying') drawWard(ctx, u, t, top, ENEMIES[key].ward);
  if (!opt.noBar && u.state !== 'dying' && u.state !== 'dead' && (u.hp < u.max || u.hero)) {
    const big = isFoe && ENEMIES[key].big; const bw = big === 2 ? 46 : big ? 30 : u.hero ? 24 : 16; const by = top;
    ctx.fillStyle = OUTC; ctx.fillRect(u.x - bw / 2 - 1, by - 1, bw + 2, 5); ctx.fillStyle = '#5a1f17'; ctx.fillRect(u.x - bw / 2, by, bw, 3);
    ctx.fillStyle = isFoe ? '#e0533a' : u.hero || key === 'jarl' ? '#f2c84b' : '#7cc243'; ctx.fillRect(u.x - bw / 2, by, bw * Math.max(0, u.hp / u.max), 3);
  }
  if (u.hero && !opt.noBar && u.state !== 'dying' && u.state !== 'dead') { // level badge
    const bx = u.x - 17, by = top + 1.5; ctx.fillStyle = '#9a2e24'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(bx, by, 6, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f6e7c4'; ctx.font = "800 9px 'Alegreya SC', serif"; ctx.textAlign = 'center'; ctx.fillText(u.lv, bx, by + 3);
  }
  if (u.stun > 0 && u.state !== 'dying') { // little circling stars
    for (let i = 0; i < 3; i++) { const a = t * 6 + i * TAU / 3; ctx.fillStyle = '#fff3b0'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(u.x + Math.cos(a) * 9, top - 4 + Math.sin(a) * 3, 2.2, 0, TAU); ctx.fill(); ctx.stroke(); }
  }
}

// A burrowed foe: a moving hump of loose earth with a crack along the top.
function drawMound(ctx, u, t, sc) {
  const w = 30 * sc / 0.26, h = 9 * sc / 0.26, wob = Math.sin(t * 14 + u.id) * 1.5;
  ctx.save(); ctx.translate(u.x, u.y);
  ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(0, 2, w * 0.62, h * 0.45, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a5835a'; ctx.strokeStyle = OUTC; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-w / 2, 2); ctx.bezierCurveTo(-w / 3, -h - wob, w / 3, -h + wob, w / 2, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c9a877'; ctx.beginPath(); ctx.ellipse(-w * 0.12, -h * 0.45, w * 0.16, h * 0.18, -0.2, 0, TAU); ctx.fill();
  ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-w * 0.22, -h * 0.55); ctx.lineTo(-w * 0.05, -h * 0.75); ctx.lineTo(w * 0.08, -h * 0.6); ctx.lineTo(w * 0.22, -h * 0.72); ctx.stroke();
  for (let i = 0; i < 3; i++) { const a = t * 5 + i * 2.1 + u.id; ctx.fillStyle = '#8a6a44'; ctx.beginPath(); ctx.arc(Math.cos(a) * w * 0.45, -2 - Math.abs(Math.sin(a * 1.3)) * h * 0.6, 1.8, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// A standard-bearer's banner on a pole, and a faint ring showing who it hardens.
function drawWard(ctx, u, t, top, W) {
  ctx.save();
  ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 3); ctx.strokeStyle = '#b48ad0'; ctx.lineWidth = 2; ctx.setLineDash([6, 6]);
  ctx.beginPath(); ctx.ellipse(u.x, u.y, W.r, W.r * 0.42, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  const px = u.x - u.face * 7, py = top - 2;
  ctx.strokeStyle = OUTC; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(px, u.y - 6); ctx.lineTo(px, py - 22); ctx.stroke();
  ctx.strokeStyle = '#7a5536'; ctx.lineWidth = 2; ctx.stroke();
  const fl = Math.sin(t * 6 + u.id) * 3, dir = -u.face;
  ctx.fillStyle = '#6d2f86'; ctx.strokeStyle = OUTC; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(px, py - 22); ctx.quadraticCurveTo(px + dir * 9, py - 24 + fl, px + dir * 18, py - 20); ctx.lineTo(px + dir * 14, py - 13 + fl * 0.5); ctx.lineTo(px + dir * 18, py - 6); ctx.quadraticCurveTo(px + dir * 9, py - 9 + fl, px, py - 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c84b'; ctx.beginPath(); ctx.arc(px + dir * 8, py - 14 + fl * 0.6, 2.6, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f2c84b'; ctx.beginPath(); ctx.moveTo(px, py - 27); ctx.lineTo(px + 3, py - 22); ctx.lineTo(px - 3, py - 22); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------ battle renderer
class BattleView {
  constructor(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d'); this.K = 1; this.ox = 0; this.oy = 0; this.dpr = 1; this.rs = 1; this.bg = null; this.sel = null; this.shake = 0; }
  resize(w, h, dpr) {
    this.dpr = dpr; this.cw = w; this.ch = h;
    this.cv.width = Math.round(w * dpr); this.cv.height = Math.round(h * dpr); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    // fit the field; if filling the screen instead only crops a sliver, fill it (no thin strips at the edges)
    const fit = Math.min(w / W, h / H), fill = Math.max(w / W, h / H);
    this.K = fill / fit < 1.06 ? fill : fit; this.ox = (w - W * this.K) / 2; this.oy = (h - H * this.K) / 2;
    this.rs = Math.max(0.5, Math.min(2.2, Math.round(this.K * dpr * 0.42 * 1.25 * 4) / 4));
    this.brs = Math.max(0.5, Math.min(2.5, Math.round(this.K * dpr * 0.8 * 4) / 4));
    if (this.battle) this.makeBg();
  }
  toWorld(px, py) { return [(px - this.ox) / this.K, (py - this.oy) / this.K]; }
  toScreen(x, y) { return [x * this.K + this.ox, y * this.K + this.oy]; }
  setBattle(b) { this.battle = b; this.margin = null; this.decor = scatterDecor(b.L, b.paths); this.makeBg(); }
  makeBg() {
    const b = this.battle; const svg = levelBackgroundSVG(b.L, b.paths);
    const pw = Math.round(W * this.K * this.dpr), ph = Math.round(H * this.K * this.dpr);
    const c = document.createElement('canvas'); c.width = pw; c.height = ph; const x = c.getContext('2d');
    const T = THEMES[b.L.theme] || THEMES.grass; x.fillStyle = T.ground; x.fillRect(0, 0, pw, ph);
    this.bg = c; this.bgReady = false;
    const im = new Image();
    im.onload = () => {
      x.drawImage(im, 0, 0, pw, ph);
      x.setTransform(pw / W, 0, 0, ph / H, 0, 0);
      const ds = [...this.decor].sort((a, c2) => a.y - c2.y);
      const draw = () => { for (const d of ds) drawArt(x, d.k, d.x, d.y, d.s, this.brs * d.s, d.flip); this.bgReady = true; };
      for (const d of ds) artImage(d.k, this.brs * d.s);
      ready().then(draw);
    };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(`width="${W}" height="${H}"`, `width="${pw}" height="${ph}"`));
  }
  draw(ui) {
    const b = this.battle, ctx = this.ctx, K = this.K, dpr = this.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const T = THEMES[b.L.theme] || THEMES.grass;
    ctx.fillStyle = T.ground; ctx.fillRect(0, 0, this.cw, this.ch);
    let sx = 0, sy = 0; if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake; sy = (Math.random() - 0.5) * this.shake; }
    ctx.translate(this.ox + sx * K, this.oy + sy * K);
    if (this.oy > 2 && this.bgReady) { // tall screens (iPad): carry the field's edges out into the bands above and below
      if (!this.edges || this.edges.src !== this.bg) { // the top and bottom rows, softened so thin details don't streak
        const e = document.createElement('canvas'); e.width = 160; e.height = 2; const ex = e.getContext('2d'); ex.imageSmoothingQuality = 'high';
        ex.drawImage(this.bg, 0, 2, this.bg.width, 1, 0, 0, 160, 1); ex.drawImage(this.bg, 0, this.bg.height - 3, this.bg.width, 1, 0, 1, 160, 1);
        try { // thin details at the edge (tufts, outlines) would streak: paint them as plain ground; roads and water stay
          const g = (THEMES[this.battle.L.theme] || THEMES.grass).ground, gr = parseInt(g.slice(1, 3), 16), gg = parseInt(g.slice(3, 5), 16), gb = parseInt(g.slice(5, 7), 16);
          const d = ex.getImageData(0, 0, 160, 2), px = d.data;
          // keep only wide runs of non-ground colour (roads, rivers, sea): anything under 4 samples wide is plain ground
          for (let r = 0; r < 2; r++) {
            const off = j => (r * 160 + j) * 4, far = j => Math.abs(px[off(j)] - gr) + Math.abs(px[off(j) + 1] - gg) + Math.abs(px[off(j) + 2] - gb) >= 90;
            const keep = []; for (let j = 0; j < 160; j++) keep[j] = far(j);
            for (let j = 0; j < 160;) { if (!keep[j]) { j++; continue; } let k = j; while (k < 160 && keep[k]) k++; if (k - j < 4) for (let q = j; q < k; q++) keep[q] = false; j = k; }
            for (let j = 0; j < 160; j++) if (!keep[j]) { const i = off(j); px[i] = gr; px[i + 1] = gg; px[i + 2] = gb; }
          }
          ex.putImageData(d, 0, 0);
        } catch (err) { /* a tainted canvas: keep the softened rows */ }
        this.edges = {src: this.bg, c: e};
      }
      const m = this.oy + 12, E = this.edges.c;
      ctx.drawImage(E, 0, 0, 160, 1, 0, -m, W * K, m + 1);
      ctx.drawImage(E, 0, 1, 160, 1, 0, H * K - 1, W * K, m + 1);
    }
    ctx.drawImage(this.bg, 0, 0, W * K, H * K);
    ctx.scale(K, K);
    if (this.oy > 2) { // and scatter a little scenery there, clear of roads and water
      if (!this.margin || this.margin.oy !== this.oy) this.margin = {oy: this.oy, items: marginDecor(b.L, b.paths, this.oy / K)};
      for (const d of this.margin.items) drawArt(ctx, d.k, d.x, d.y, d.s, this.brs * d.s, d.flip);
    }
    const t = b.t, brs = this.brs;
    // selection range
    if (ui.sel && ui.sel.tower) {
      const tw = ui.sel.tower; const ranged = tw.kind !== 'melee';
      const r = tw.kind === 'siege' ? 235 : tw.kind === 'ranged' ? (tw.units[0] ? b.rangeOf(tw.units[0]) : UNITS[WARBANDS[tw.wb].unit].ranged) : root.ENGINE.RALLY_RANGE;
      ctx.save(); ctx.fillStyle = 'rgba(255,248,220,0.16)'; ctx.strokeStyle = 'rgba(255,248,220,0.75)'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
      ctx.beginPath(); if (ranged) ctx.ellipse(tw.x, tw.y, r, r / (tw.kind === 'siege' ? 1.2 : 1.25), 0, 0, TAU); else ctx.arc(tw.x, tw.y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (ui.heroAim && b.hero) { const h = b.hero; ctx.save(); ctx.strokeStyle = '#f2c84b'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(h.x, h.y, 26, 10, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    if (ui.powerAim) { const r = ui.powerAim === 'volley' ? 62 * ((b.council.volley || 0) >= 1 ? 1.2 : 1) : 30; if (ui.aimAt) { ctx.save(); ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.ellipse(ui.aimAt[0], ui.aimAt[1], r, r * 0.6, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
      else { // touch screens have no hover: suggest a spot on the foe furthest along, pulsing
        const lead = b.enemies.filter(e => e.state !== 'dying' && !e.gone && !(e.under > 0)).sort((p, q) => q.d - p.d)[0];
        if (lead) { const pu = 0.5 + 0.5 * Math.sin(t * 6); ctx.save(); ctx.globalAlpha = 0.45 + 0.4 * pu; ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20; ctx.beginPath(); ctx.ellipse(lead.x, lead.y, r * (0.9 + 0.1 * pu), r * 0.6 * (0.9 + 0.1 * pu), 0, 0, TAU); ctx.stroke(); ctx.restore(); } } }
    // empty plots
    for (const p of b.plots) if (!p.tower) {
      const hot = ui.sel && ui.sel.plot === p.i;
      drawArt(ctx, 'plot', p.x, p.y, hot ? 0.82 : 0.75, brs * 0.8);
      if (hot) { ctx.save(); ctx.strokeStyle = '#fff3b0'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, 36, 14, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    }
    // rings under slams
    for (const p of b.parts) if (p.k === 'healring') { const k = p.t / p.life; ctx.globalAlpha = (1 - k) * 0.8; ctx.strokeStyle = p.gold ? '#f2c84b' : '#8fe07a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * (0.4 + k * 0.6), p.r * 0.4 * (0.4 + k * 0.6), 0, 0, TAU); ctx.stroke(); }
    for (const p of b.parts) if (p.k === 'ring') { const k = p.t / p.life, r = p.r || 1; ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(p.x, p.y, (8 + k * 34) * r, (3 + k * 12) * r, 0, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1;
    // y-sorted: buildings and units
    const items = [];
    for (const tw of b.towers) items.push({y: tw.y, tw});
    for (const e of b.enemies) if (!e.gone && e.x > -60) items.push({y: e.y, u: e});
    for (const s of b.soldiers) if (s.state !== 'dead') items.push({y: s.y + (s.archer ? 0.5 : 0), u: s});
    items.sort((a, c) => a.y - c.y);
    for (const it of items) {
      if (it.tw) this.drawTower(ctx, it.tw, t, ui);
      else drawUnit(ctx, it.u, t, this.rs);
    }
    // rally flag for the selected barracks
    if (ui.sel && ui.sel.tower && ui.sel.tower.kind === 'melee') drawArt(ctx, 'flag', ui.sel.tower.rally[0], ui.sel.tower.rally[1], 1, brs);
    if (ui.rallyFlash && ui.rallyFlash.t > 0) { drawArt(ctx, 'flag', ui.rallyFlash.x, ui.rallyFlash.y, 1, brs); }
    // arrows
    for (const a of b.arrows) {
      const k = Math.min(1, a.t / a.fl); const pt = k2 => [a.sx + (a.tx - a.sx) * k2, a.sy + (a.ty - a.sy) * k2 - Math.sin(k2 * Math.PI) * 45]; const [x, y] = pt(k), [x2, y2] = pt(Math.min(1, k + 0.02));
      if (!a.done && k > 0.04) { ctx.save(); ctx.strokeStyle = 'rgba(255,251,232,0.55)'; ctx.lineWidth = a.bolt ? 2.2 : 1.6; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i <= 6; i++) { const [tx, ty] = pt(Math.max(0, k - 0.12 + i * 0.02)); ctx.lineTo(tx, ty); } ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.translate(x, y); ctx.rotate(a.done ? (a.tx > a.sx ? 0.9 : Math.PI - 0.9) : Math.atan2(y2 - y, x2 - x)); if (a.bolt) this.boltShape(ctx); else this.arrowShape(ctx); ctx.restore();
    }
    for (const j of b.javelins) {
      const k = Math.min(1, j.t / j.fl); const pt = k2 => [j.sx + ((j.tx ?? j.sx) - j.sx) * k2, j.sy + ((j.ty ?? j.sy) - j.sy) * k2 - Math.sin(k2 * Math.PI) * 50]; const [x, y] = pt(k), [x2, y2] = pt(Math.min(1, k + 0.02));
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(y2 - y, x2 - x)); ctx.scale(1.6, 1.2); this.arrowShape(ctx); ctx.restore();
    }
    for (const bo of b.boulders) {
      const k = Math.min(1, bo.t / bo.fl); const x = bo.sx + (bo.tx - bo.sx) * k, y = bo.sy + (bo.ty - bo.sy) * k - Math.sin(k * Math.PI) * 150;
      ctx.save(); ctx.globalAlpha = 0.25; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(bo.tx, bo.ty, 6 + k * 8, 3 + k * 3, 0, 0, TAU); ctx.fill(); ctx.restore();
      ctx.save(); ctx.fillStyle = '#e8d6ae'; for (let i = 1; i <= 4; i++) { const k2 = Math.max(0, k - i * 0.05); const x2 = bo.sx + (bo.tx - bo.sx) * k2, y2 = bo.sy + (bo.ty - bo.sy) * k2 - Math.sin(k2 * Math.PI) * 150; ctx.globalAlpha = 0.35 * (1 - i / 5); ctx.beginPath(); ctx.arc(x2, y2, 5 - i * 0.6, 0, TAU); ctx.fill(); } ctx.restore();
      ctx.save(); ctx.translate(x, y); ctx.rotate(k * 7); ctx.fillStyle = '#a39985'; ctx.strokeStyle = OUTC; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = 7.5 + (i % 2) * 1.6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#7f776b'; ctx.beginPath(); ctx.arc(2, 2, 3, 0, TAU); ctx.fill(); ctx.restore();
    }
    for (const st of b.stones) { const k = Math.min(1, st.t / st.fl); const x = st.sx + ((st.tx ?? st.sx) - st.sx) * k, y = st.sy + ((st.ty ?? st.sy) - st.sy) * k - Math.sin(k * Math.PI) * 22; ctx.fillStyle = '#8f877a'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, 2.6, 0, TAU); ctx.fill(); ctx.stroke(); }
    for (const r of b.rains) for (const a of r.arrows) {
      const k = Math.max(0, Math.min(1, (r.t - a.delay) / 0.45)); if (r.t < a.delay) continue;
      const y = a.y - (1 - k) * 260, x = a.x + (1 - k) * 60;
      ctx.save(); ctx.globalAlpha = r.t > 1.6 ? Math.max(0, 1 - (r.t - 1.6) / 0.6) : 1; ctx.translate(x, y); ctx.rotate(k < 1 ? Math.atan2(260, -60) : 1.9); this.arrowShape(ctx); ctx.restore();
    }
    // particles
    for (const p of b.parts) {
      if (p.t < 0) continue; const k = p.t / p.life;
      if (p.k === 'spark') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#fff3b0'; ctx.fillRect(p.x - 1, p.y - 1, 2.2, 2.2); }
      else if (p.k === 'dust') { ctx.globalAlpha = (1 - k) * 0.7; ctx.fillStyle = '#e8d6ae'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + k), 0, TAU); ctx.fill(); }
      else if (p.k === 'heal') { ctx.globalAlpha = 1 - k; ctx.fillStyle = '#8fe07a'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.2; const y = p.y - k * 16; ctx.beginPath(); ctx.rect(p.x - 1.6, y - 5, 3.2, 10); ctx.rect(p.x - 5, y - 1.6, 10, 3.2); ctx.fill(); ctx.stroke(); }
      else if (p.k === 'coin') {
        const e = 1 - (1 - k) * (1 - k), y = p.y - e * 30 - Math.sin(k * Math.PI) * 8; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
        ctx.save(); ctx.translate(p.x + k * 6, y); ctx.scale(Math.max(0.15, Math.abs(Math.cos(k * 9))), 1); ctx.fillStyle = '#f2c84b'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#b58a1c'; ctx.fillRect(-0.8, -2.5, 1.6, 5); ctx.restore();
      }
      else if (p.k === 'star') {
        { const n = p.r > 9 ? 6 : 4; ctx.save(); ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = '#fffbe8'; ctx.lineCap = 'round'; ctx.lineWidth = p.r > 9 ? 2.4 : 1.8;
          for (let i = 0; i < n; i++) { const a = p.rot + i / n * TAU, r0 = p.r * (0.9 + k * 1.2), r1 = r0 + p.r * 0.9 * (1 - k); ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * r0, p.y + Math.sin(a) * r0 * 0.7); ctx.lineTo(p.x + Math.cos(a) * r1, p.y + Math.sin(a) * r1 * 0.7); ctx.stroke(); } ctx.restore(); } ctx.globalAlpha = 1 - k * k; const r = p.r * (0.6 + k * 0.8); ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, rr = i % 2 ? r * 0.38 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); ctx.fillStyle = '#fffbe8'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.4; ctx.fill(); ctx.stroke(); ctx.restore(); }
    }
    ctx.globalAlpha = 1; ctx.font = "800 16px 'Alegreya SC', serif"; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = OUTC; ctx.lineJoin = 'round';
    for (const tx of b.texts) {
      if (tx.big) { // a shout: pops in big, wobbles, rises
        const a = tx.t + 0.4, pop = a < 0.15 ? 0.4 + a / 0.15 * 0.85 : 1.25 - Math.min(0.25, (a - 0.15) * 1.2);
        ctx.save(); ctx.globalAlpha = Math.min(1, 1.6 - a * 1.1); ctx.translate(tx.x, tx.y - a * 14); ctx.rotate(Math.sin(a * 18) * 0.05 * Math.max(0, 1 - a * 2)); ctx.scale(pop, pop);
        ctx.font = "800 26px 'Alegreya SC', serif"; ctx.lineWidth = 6; ctx.strokeText(tx.s, 0, 0); ctx.fillStyle = '#ffd34d'; ctx.fillText(tx.s, 0, 0); ctx.restore(); continue;
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, 1 - tx.t)); ctx.strokeText(tx.s, tx.x, tx.y - tx.t * 18); ctx.fillStyle = '#f2c84b'; ctx.fillText(tx.s, tx.x, tx.y - tx.t * 18);
    }
    ctx.font = "800 16px 'Alegreya SC', serif"; ctx.lineWidth = 3;
    ctx.globalAlpha = 1;
  }
  // Rank banners: a pennant at rank 2, a bigger gold-fringed banner at rank 3, both waving.
  drawBanner(ctx, tw, t, s) {
    const b = artBox[WARBANDS[tw.wb].bld]; if (!b) return;
    const col = (root.DATA.TIERS[WARBANDS[tw.wb].tier] || {}).col || '#b8342c', r3 = tw.rank >= 3;
    const x = tw.x + (b.x + b.w * 0.16) * s, y0 = tw.y + 8 + (b.y + b.h * 0.3) * s, hgt = r3 ? 34 : 26, L = r3 ? 20 : 15, Hh = r3 ? 12 : 8;
    const ph = t * 4 + tw.id * 1.7;
    ctx.save(); ctx.lineCap = 'round';
    ctx.strokeStyle = OUTC; ctx.lineWidth = 3.4; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y0 - hgt); ctx.stroke();
    ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 1.6; ctx.stroke();
    const top = y0 - hgt + 2, N = 8, pts = [];
    for (let i = 0; i <= N; i++) { const f = i / N; pts.push([x + f * L, top + Math.sin(ph - f * 3) * 2.2 * f]); }
    ctx.beginPath(); ctx.moveTo(x, top); for (const [px, py] of pts) ctx.lineTo(px, py);
    if (r3) { for (let i = N; i >= 0; i--) { const [px, py] = pts.at(i); ctx.lineTo(px, py + Hh - (i === N ? 0 : 0)); } }
    else { const [ex, ey] = pts.at(-1); ctx.lineTo(ex, ey + Hh * 0.5); const [mx, my] = pts.at(0); ctx.lineTo(mx, my + Hh); }
    ctx.closePath(); ctx.fillStyle = col; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.fill(); ctx.stroke();
    if (r3) { ctx.strokeStyle = '#f2c84b'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i <= N; i++) { const [px, py] = pts.at(i); ctx.lineTo(px, py + Hh - 1.5); } ctx.stroke(); }
    ctx.fillStyle = '#f2c84b'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y0 - hgt - 1, 2.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  boltShape(ctx) { ctx.lineCap = 'round'; ctx.strokeStyle = OUTC; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.fillStyle = '#9aa3ab'; ctx.beginPath(); ctx.moveTo(3, -2.8); ctx.lineTo(8, 0); ctx.lineTo(3, 2.8); ctx.fill(); }
  arrowShape(ctx) { ctx.lineCap = 'round'; ctx.strokeStyle = OUTC; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(4, 0); ctx.stroke(); ctx.fillStyle = '#dfe5ea'; ctx.beginPath(); ctx.moveTo(4, -2.2); ctx.lineTo(8, 0); ctx.lineTo(4, 2.2); ctx.fill(); }
  drawTower(ctx, tw, t, ui) {
    const W2 = WARBANDS[tw.wb]; const age = t - tw.built; const pop = age < 0.35 ? 0.75 + 0.25 * Math.sin(age / 0.35 * Math.PI / 2) + 0.08 * Math.sin(age / 0.35 * Math.PI) : 1;
    const up = tw.upAt !== undefined ? t - tw.upAt : 9;
    let s = 0.66 * pop * (up < 0.4 ? 1 + 0.09 * Math.sin(up / 0.4 * Math.PI) * (1 - up / 0.4) * 2 : 1);
    // build and upgrade: a dust ring kicks out from the base
    const kick = Math.min(age, up);
    if (kick < 0.6) {
      const k = kick / 0.6; ctx.save(); ctx.globalAlpha = (1 - k) * 0.75; ctx.fillStyle = '#e8d6ae';
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, r = 26 + k * 30; ctx.beginPath(); ctx.arc(tw.x + Math.cos(a) * r, tw.y + 10 + Math.sin(a) * r * 0.35, (5 + (i % 3) * 2) * (1 - k * 0.5), 0, TAU); ctx.fill(); }
      if (up < age) { ctx.globalAlpha = 1 - k; ctx.strokeStyle = '#f2c84b'; ctx.lineWidth = 3 * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(tw.x, tw.y + 10, 30 + k * 34, 10 + k * 12, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
    }
    if (tw.kind === 'siege' && tw.throwT !== undefined && t - tw.throwT < 0.3) s *= 1 + 0.05 * Math.sin((t - tw.throwT) / 0.3 * Math.PI);
    drawArt(ctx, W2.bld, tw.x, tw.y + 8, s, this.brs * 0.7);
    if (tw.rank >= 2) this.drawBanner(ctx, tw, t, s);
    const nsk = Object.keys(tw.skills || {}).length;
    for (let i = 0; i < nsk; i++) { // veteran skills: small red shields beside the stars
      const x = tw.x + (i ? 1 : -1) * (tw.rank * 7 + 10), y = tw.y + 20;
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(-5, -6); ctx.lineTo(5, -6); ctx.lineTo(5, 0); ctx.quadraticCurveTo(5, 5, 0, 7); ctx.quadraticCurveTo(-5, 5, -5, 0); ctx.closePath();
      ctx.fillStyle = '#b8342c'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.8; ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // rank pips
    for (let i = 0; i < tw.rank; i++) {
      const x = tw.x - (tw.rank - 1) * 7 + i * 14, y = tw.y + 20;
      ctx.save(); ctx.translate(x, y); ctx.beginPath(); for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j / 10 * TAU, r = j % 2 ? 2.6 : 6; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath();
      ctx.fillStyle = '#f2c84b'; ctx.strokeStyle = OUTC; ctx.lineWidth = 1.8; ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
}

// Draws one unit on its own small canvas (collection cards, menus). Returns a stepper.
function portrait(canvas, type, opt = {}) {
  const ctx = canvas.getContext('2d'); const dpr = Math.min(3, window.devicePixelRatio || 1);
  const isFoe = !!ENEMIES[type]; const def = isFoe ? ENEMIES[type] : UNITS[type];
  const cw = canvas.clientWidth || canvas.width, ch = canvas.clientHeight || canvas.height;
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
  const z = (opt.zoom || 1) * ch * 0.72 / (135 * def.sc);
  const rs = Math.max(0.75, Math.min(3, Math.round(def.sc * z * dpr * 1.3 * 4) / 4));
  const u = {type, side: isFoe ? 1 : 0, x: 0, y: 0, state: 'idle', hp: 1, max: 1, ph: 0, atk: null, hurt: 0, flash: 0, kb: 0, die: 0, n: 0, face: isFoe ? -1 : (opt.face || 1), cyc: opt.delay || 0};
  const atkKind = def.atk;
  return function step(dt, time) {
    const A = ATK[atkKind]; u.cyc += dt; const per = A.dur + 1.5;
    if (u.cyc > 0) {
      const c = u.cyc % per;
      if (u.atk) { u.atk.t += dt / A.dur; if (u.atk.t >= 1) u.atk = null; u.state = 'fight'; }
      else if (c < 0.9) { u.state = 'move'; u.ph += dt * 15; }
      else { u.state = 'idle'; if (c > 1.3 && c < 1.3 + dt * 1.5) { u.state = 'fight'; u.atk = {kind: atkKind, t: 0, done: []}; } }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
    ctx.translate(cw / 2, ch * 0.9); ctx.scale(z, z);
    drawUnit(ctx, u, time, rs, {noBar: true});
  };
}

root.RENDER = {BattleView, drawUnit, drawArt, artImage, unitLayers, measureArt, ready, portrait, W, H};
})(this);
