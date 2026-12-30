/* Draws the beach at one art pixel per canvas pixel; CSS scales it by a whole number of screen pixels. */
(function (root) {
'use strict';
const { MID, LANE, UNITS, TIDE, SHELTER, frontY, home, isKing, flooded, sheltered, GULL, BOSS, BUCKET } = Sim;
const { INK, R, BAYER, u32 } = Art;
const TOP = -16, BOTTOM = 288;           // slice of the world that is always on screen
let plain = false, cv, art, soft = 0, g, W = 0, H = 0, ox = 0, oy = 0, img, px, field, sandA, sandB, glint, wetTo = -10, parts = [], shake = 0, clock = 0, fogY = 200;
/* Two sets of colours: daylight and moonlight. C is the one in use. */
const tones = (water, s, d) => ({ foam: u32(water[0]), w1: u32(water[1]), w2: u32(water[2]), w3: u32(water[3]), w4: u32(water[4]), s: s.map(u32), d: d.map(u32), weed: u32('#4f8f4a'), weedD: u32('#2f5b3a') });
const DAY = tones(['#ffffff', '#bde8f6', '#94dcf6', '#5cc2ea', '#46a9d6'], ['#e2c283', '#ecd096', '#f4deaa', '#fbecc4'], ['#b98f5c', '#c79f69', '#d3ae78', '#dcba88']);
const NIGHT = tones(['#eaf2ff', '#9cc0ea', '#5c8acb', '#36609f', '#28497f'], ['#8580a3', '#938fb1', '#a29ebf', '#b6b3cf'], ['#5a567c', '#666289', '#736f97', '#807ca4']);
let C = DAY;
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000' };

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function smooth(x, y, k) { const X = Math.floor(x / k), Y = Math.floor(y / k), a = x / k - X, b = y / k - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v; }

function layout(canvas, box) {
  cv = canvas; const dpr = window.devicePixelRatio || 1, bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
  // Whole-number pixels when they fill the space. Otherwise draw one size up and let the browser shrink it a little, so the beach never ends up tiny.
  const fit = Math.max(1, Math.min(bw * dpr / 164, bh * dpr / (BOTTOM - TOP))), whole = Math.floor(fit); soft = fit / whole > 1.12 ? whole + 1 : 0; const S = soft ? fit : whole;
  W = Math.ceil(bw * dpr / S); H = Math.ceil(bh * dpr / S);
  art = soft ? document.createElement('canvas') : cv; cv.width = W * (soft || 1); cv.height = H * (soft || 1); art.width = W; art.height = H; cv.style.imageRendering = soft ? 'auto' : ''; cv.style.width = W * S / dpr + 'px'; cv.style.height = H * S / dpr + 'px';
  g = art.getContext('2d'); g.imageSmoothingEnabled = false;
  ox = Math.round(W / 2 - LANE.cx); oy = Math.round(-TOP + (H - (BOTTOM - TOP)) * 0.8);
  img = g.createImageData(W, H); px = new Uint32Array(img.data.buffer);
  field = new Float32Array(W * H); sandA = new Uint32Array(W * H); sandB = new Uint32Array(W * H); glint = new Uint8Array(W * H);
  paint();
}
/* Works out every grain of sand once, in the colours of the moment. */
function paint() {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const wx = x - ox, wy = y - oy, i = y * W + x, n = smooth(wx + 900, wy + 900, 22), m = smooth(wx + 300, wy + 700, 7);
    field[i] = Math.abs(wy - MID) - Math.max(0, Math.abs(wx - LANE.cx) - 60) * 1.15 + (n - 0.5) * 12 + (m - 0.5) * 4;
    const v = n * 1.7 + m * 0.9 + (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * 0.9, k = v < 0.75 ? 0 : v < 1.5 ? 1 : v < 2.3 ? 2 : 3, s = hash(wx, wy);
    sandA[i] = s < 0.012 ? C.s[0] : s > 0.993 ? C.s[3] : C.s[k]; sandB[i] = s < 0.012 ? C.d[0] : C.d[k];
    glint[i] = Math.floor(hash(Math.floor(wx / 4) + 50, wy * 3) * 255);
  }
}

function water(s, dt) {
  const lv = s.tide.level; wetTo = lv > wetTo ? lv : Math.max(-10, wetTo - dt * 2.2);
  const lee = s.units.filter(u => u.type === 'breakwater').map(b => { const a = b.y - home(b.side) * 4, z = b.y + home(b.side) * SHELTER; return [Math.min(a, z), Math.max(a, z)]; });
  const calm = s.units.filter(u => u.type === 'turtle');
  const tick = Math.floor(clock * 14), mark = s.tide.mark, wob = Math.floor(clock * 3);
  for (let y = 0; y < H; y++) {
    const wy = y - oy; let dry = 0;
    for (const l of lee) if (wy > l[0] && wy < l[1]) dry = Math.max(dry, 4 + Math.min(54, 60 * Math.sin(Math.PI * Math.min(1, 0.22 + (wy - l[0]) / (l[1] - l[0]) * 0.56))));
    for (let x = 0; x < W; x++) {
      const i = y * W + x; let q = lv - field[i];
      if (dry) { const e = Math.abs(x - ox - LANE.cx) + (glint[i] & 3) - dry; if (e < q && e < 13) q = e; }
      if (q > 0) for (const c of calm) { const dx = x - ox - c.x, dy = (wy - c.y) * 1.25, e = Math.sqrt(dx * dx + dy * dy) - UNITS.turtle.shelter + (glint[i] & 3); if (e < q && e < 13) q = e; }
      if (q <= 0) { const wet = field[i] < wetTo; px[i] = mark && Math.abs(field[i] - mark) < 1.6 && glint[i] > 120 ? (glint[i] & 1 ? C.weed : C.weedD) : wet ? sandB[i] : sandA[i]; continue; }
      const b = BAYER[(y & 3) * 4 + (x & 3)] / 4;
      px[i] = q < 1.6 ? C.foam : q < 3.5 + b ? C.w1 : q > 6 && q < 7.2 && ((x + wob) & 7) < 4 ? C.foam : q < 13 + b * 2 ? C.w2 : ((glint[i] + tick) & 255) < (C === NIGHT && Math.abs(x - ox - LANE.cx) < 26 ? 34 : 5) ? C.w1 : q < 42 + b * 5 ? C.w3 : C.w4;
    }
  }
  g.putImageData(img, 0, 0);
}
const X = x => Math.round(x + ox), Y = y => Math.round(y + oy);
function ring(x, y, rx, ry, c) { g.fillStyle = c; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.5)) ** 2)); g.fillRect(x - w, y + j, w * 2, 1); } }
function bar(x, y, w, k, side) { g.fillStyle = INK; g.fillRect(x - (w >> 1) - 1, y - 1, w + 2, 4); g.fillStyle = '#6b5a6e'; g.fillRect(x - (w >> 1), y, w, 2); g.fillStyle = R[Art.TEAM[side]][2]; g.fillRect(x - (w >> 1), y, Math.max(1, Math.round(w * k)), 2); }
function num(str, x, y, c) { x -= str.length * 2; for (const pass of [INK, c]) { g.fillStyle = pass; [...str].forEach((ch, n) => { for (let i = 0; i < 15; i++) if (DIGITS[ch][i] === '1') { const a = x + n * 4 + i % 3, b = y + (i / 3 | 0); if (pass === INK) g.fillRect(a - 1, b - 1, 3, 3); else g.fillRect(a, b, 1, 1); } }); } }

function forecast(s) {
  const t = s.tide; if (t.phase !== 'low' && t.phase !== 'rise') return;
  const king = isKing(s), near = t.phase === 'rise' || t.left < Math.min(TIDE.warn, s.rules.low * 0.6); const reach = Math.min(t.reach, 100), run = near ? Math.floor(clock * 12) : 0;
  g.globalAlpha = near ? (Math.sin(clock * 9) > -0.4 ? 1 : 0.55) : 0.4;
  for (const d of [-1, 1]) { const y = Y(MID + d * reach);
    for (let x = -4; x < W; x += 8) { const a = x + run % 8; if (near) { g.fillStyle = INK; g.fillRect(a - 1, y - 1, 6, 3); } g.fillStyle = king ? '#ee5f55' : near ? '#ffffff' : '#8a6a48'; g.fillRect(a, y, 4, 1); }
    if (near) for (const cx of [14, W - 15]) for (let k = 0; k < 2; k++) for (let i = -3; i <= 3; i++) { const yy = t.rip ? y - d * 12 + t.rip * (k * 4 - Math.abs(i) + Math.floor(clock * 6) % 3) : y - d * (6 + k * 4 + Math.abs(i) - Math.floor(clock * 6) % 3); g.fillStyle = INK; g.fillRect(cx + i, yy, 1, 3); g.fillStyle = king ? '#ee5f55' : '#ffffff'; g.fillRect(cx + i, yy, 1, 2); }
  }
  g.globalAlpha = 1;
}

function castle(s, side) {
  const p = s.sides[side], k = p.hp / p.max, hurt = k <= 0 ? 4 : k < 0.3 ? 3 : k < 0.6 ? 1 : 0, c = Art.castle(side, p.tier, hurt), jig = p.jig > 0 ? Math.round(Math.sin(clock * 60)) : 0;
  const base = side ? frontY(1) + 2 : frontY(0) + 52;
  const sink = s.over && s.over.winner !== side ? Math.min(44, Math.round((s.over.age || 0) * 26)) : 0;
  const low = Math.min(16, sink); if (low < 16) g.drawImage(Art.wall(side, hurt), 0, 0, 124, 16 - low, X(LANE.cx) - 62 + jig, Y(frontY(side)) - (side ? 14 : 5) + low, 124, 16 - low); // where attackers stop
  g.drawImage(c, 0, 0, 112, 62 - sink, X(LANE.cx) - 56 + jig, Y(base) - 60 + sink, 112, 62 - sink);
}

const RIM = ['#ff8a78', '#4fd6cf'];
function unit(s, u) {
  if (Sim.hidden(u) && u.hurt <= 0) { const w = Art.SIZE[u.type][0]; g.drawImage(Art.sprite(u.type, u.side, Math.floor(u.age * 4) % 4, u.face < 0), X(u.x) - (w >> 1), Y(u.y) - Art.SIZE[u.type][1] + 2); return; } // no outline, so it passes for seaweed
  const d = UNITS[u.type], big = u.big || 1, [w, h] = Art.SIZE[u.type].map(v => Math.ceil(v * big)), wet = flooded(s, u.y) && !sheltered(s, u);
  if (u.type === 'breakwater') { const f = Math.floor(clock * 20) % 2 && u.hurt > 0; g.drawImage(Art.sprite(u.type, u.side, 0, false, f), X(u.x) - (w >> 1), Y(u.y) - 16); bar(X(u.x), Y(u.y) + 9, 24, u.hp / u.max, u.side); return; }
  const pace = u.st === 'swim' ? 12 : 4 + d.speed / 6;
  const f = u.st === 'fight' ? (u.act > 0 ? 5 : u.cd < 0.18 ? 4 : 0) : u.st === 'wait' ? Math.floor(u.age * 2) % 2 : Math.floor(u.age * pace) % 4;
  let x = X(u.x), y = Y(u.y); const sp = Art.sprite(u.type, u.side, f, u.face < 0, false, big), rim = Art.rim(u.type, u.side, f, u.face < 0, big, u.hurt > 0.06 ? '#ffffff' : u.fate ? '#ffd23e' : RIM[u.side]);
  if (u.st === 'swept') { x += Math.round(Math.sin(u.age * 9 + u.id) * 2); y += Math.round(Math.sin(u.age * 6 + u.id)); }
  if (!wet) { ring(x, y, Math.round(w * 0.36), 2, u.side ? '#1c6476' : '#8f2a40'); }
  if (wet) {
    const cut = u.st === 'swept' ? 6 : 4; g.drawImage(rim, 0, 0, w + 2, h - cut + 1, x - (w >> 1) - 1, y - h + cut + 1, w + 2, h - cut + 1); g.drawImage(sp, 0, 0, w, h - cut, x - (w >> 1), y - h + cut + 2, w, h - cut);
    g.fillStyle = '#ffffff'; const k = Math.round(w * 0.36); for (let i = -k; i < k; i++) if ((i + Math.floor(clock * 8)) % 4) g.fillRect(x + i, y + 1 + (i % 2 ? 0 : 1), 1, 1);
  } else {
    // new arrivals spring up out of the sand, and a bite carries its owner forward
    const k = u.age / 0.32, sy = plain || k >= 1 ? 1 : k < 0.5 ? 0.55 + k * 1.2 : 1.15 - (k - 0.5) * 0.3, W2 = Math.round(w * (2 - sy)), H2 = Math.round(h * sy);
    if (u.act > 0 && u.st === 'fight') y -= home(u.side) * Math.round(Math.sin(u.act / 0.28 * Math.PI) * (d.range > 20 ? -1 : 3));
    if (sy === 1) { g.drawImage(rim, x - (w >> 1) - 1, y - h + 1); g.drawImage(sp, x - (w >> 1), y - h + 2); } else { g.drawImage(rim, x - (W2 >> 1) - 1, y - H2 + 1, W2 + 2, H2 + 2); g.drawImage(sp, x - (W2 >> 1), y - H2 + 2, W2, H2); }
  }
  if (u.fate) g.drawImage(Art.bit('star'), x - 5, y - h - 13 + Math.round(Math.sin(clock * 4) * 1.4)); // the chosen one
  if (u.pep > 0) for (let i = 0; i < 4; i++) { const a = x - (w >> 1) + Math.round(hash(i, u.id) * w), b = y + 3 + (Math.floor(clock * 20 + i * 5) % 9); g.fillStyle = INK; g.fillRect(a - 1, b, 3, 5); g.fillStyle = '#ffe27a'; g.fillRect(a, b, 1, 4); } // hurrying
  if (u.froze > 0) { g.globalAlpha = 0.55; g.fillStyle = '#bde8f6'; g.fillRect(x - (w >> 1), y - h + 3, w, h); g.globalAlpha = 1; g.fillStyle = '#ffffff'; g.fillRect(x - (w >> 1), y - h + 3, w, 1); g.fillRect(x - (w >> 1), y - h + 3, 1, h); g.fillRect(x - (w >> 1) + 3, y - h + 6, 1, 5); g.fillStyle = INK; g.fillRect(x - (w >> 1) - 1, y - h + 2, w + 2, 1); g.fillRect(x - (w >> 1) - 1, y + 3, w + 2, 1); g.fillRect(x - (w >> 1) - 1, y - h + 3, 1, h); g.fillRect(x + w - (w >> 1), y - h + 3, 1, h); }
  if (u.chill > 0) { g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) g.fillRect(x - 7 + i * 4 + (u.id + i) % 2, y - 3 - (i * 5 + u.id) % 9, 2, 2); }
}
/* Health goes on top of everything, and only where it helps: small creatures show it once they are half gone. */
function health(s, u) {
  if (u.type === 'breakwater' || (u.side && Sim.hidden(u)) || u.hp >= u.max * (UNITS[u.type].cost < 45 && !u.giant ? 0.5 : 1)) return; const h = Math.ceil(Art.SIZE[u.type][1] * (u.big || 1));
  bar(X(u.x), Y(u.y) - h - 2, Math.min(20, 8 + (UNITS[u.type].hp / 45 | 0)), u.hp / u.max, u.side);
}

/* Fog swallows everything past the player's front line. */
function fog(s, dt) {
  let lead = frontY(0) - 40; for (const u of s.units) if (u.side === 0 && u.type !== 'breakwater') lead = Math.min(lead, u.y - 44);
  fogY += (Math.max(-40, s.over ? -80 : lead) - fogY) * Math.min(1, dt * 2.5); const edge = Y(fogY); if (edge < -14) return;
  g.globalAlpha = 0.93; g.fillStyle = '#d3dbe4'; g.fillRect(0, 0, W, Math.max(0, edge - 6));
  for (const [c, off, r] of [['#d3dbe4', 0, 11], ['#e6ebf0', -8, 9]]) for (let x = -20; x < W + 20; x += 13) { const n = hash(Math.round(x / 13), r); ring(Math.round(x + Math.sin(clock * 0.5 + n * 6) * 4), edge - 8 + off + Math.round(n * 7), r + Math.round(n * 5), 5 + Math.round(n * 3), c); }
  g.globalAlpha = 0.6; for (let i = 0; i < 9; i++) { const y = Math.round(hash(i, 5) * (edge - 30)); if (y < 0) continue; ring(Math.round((hash(i, 9) * (W + 80) + clock * (3 + i % 4)) % (W + 80)) - 40, y, 24, 4, '#e6ebf0'); }
  g.globalAlpha = 1;
}
function gull(q) {
  if (!q || q.hover <= 0) return; const k = q.hover / GULL.hover, x = X(q.x), y = Y(q.y);
  g.globalAlpha = 0.45; ring(x, y, Math.round(8 + (1 - k) * 8), 3, INK); g.globalAlpha = 1;
  g.drawImage(Art.sprite('gull', 0, Math.floor(clock * 7) % 2), x - 20 + Math.round(Math.sin(clock * 3) * 3), y - 20 - Math.round(k * k * 80) - 6);
}

/* The boss waits beside the castle, and marks where the move will land. */
function bossUnder(s) {
  const b = s.boss; if (!b) return; const D = BOSS[b.kind], blink = Math.floor(clock * 9) % 2;
  if (b.kind === 'mudge' && (b.tell > 0 || b.last > 0)) { const y = Y(b.at[0].y), k = b.tell > 0 ? 1 - b.tell / D.tell : Math.min(1, b.last * 1.5);
    for (let j = -D.half; j <= D.half; j++) { const w = Math.round((64 + hash(j, 3) * 7) * Math.sqrt(1 - (j / (D.half + 2)) ** 2) * k); g.fillStyle = b.tell > 0 && blink ? '#a57a5c' : j < -D.half + 4 ? '#8b5a40' : '#6e4a3c'; g.fillRect(X(LANE.cx) - w, y + j, w * 2, 1); }
    if (b.last > 0) for (let i = 0; i < 14; i++) { const a = X(LANE.cx - 50 + hash(i, 1) * 100), c = y - 12 + Math.round(hash(i, 2) * 24), r = 1 + Math.floor((clock * 1.5 + hash(i, 4) * 3) % 3); ring(a, c, r + 1, r > 2 ? 1 : 0, '#a57a5c'); } }
  if (b.kind === 'brack' && b.tell > 0) for (const q of b.at) { const x = X(q.x), y = Y(q.y), r = Math.round(D.r + b.tell * 9); for (let i = 0; i < 28; i++) { const a = i / 28 * 6.283 + clock * 2; g.fillStyle = blink ? '#ffffff' : '#b23245'; g.fillRect(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.75), 2, 2); } }
  if (b.kind === 'octa' && b.tell > 0) for (const q of b.at) { const x = X(q.x), y = Y(q.y); ring(x, y, 15, 5, blink ? '#ffffff' : '#6a3f86'); ring(x, y, 13, 4, '#3f2550'); }
}
/* Arms come up out of the sand around whoever they are after, then snap. */
function arms(b, D) {
  if (b.kind !== 'octa' || !(b.tell > 0)) return; const k = Math.min(1, (D.tell - b.tell) / D.tell * 1.4);
  for (const q of b.at) for (const d of [-1, 1]) {
    const x = X(q.x) + d * 15, y = Y(q.y) + 4, n = Math.round(30 * k), at = i => { const t = i / 30; return [x + Math.round(Math.sin(t * 3.5 + clock * 5) * 2 - d * Math.max(0, t - 0.45) * 20), t < 0.4 ? 3 : t < 0.75 ? 2 : 1]; };
    g.fillStyle = INK; for (let i = 0; i <= n; i++) { const [c, r] = at(i); g.fillRect(c - r - 1, y - i - 1, r * 2 + 3, 3); }
    for (let i = 0; i <= n; i++) { const [c, r] = at(i); g.fillStyle = '#6a3f86'; g.fillRect(c - r, y - i, r * 2 + 1, 1); g.fillStyle = '#9a68b8'; g.fillRect(c - r, y - i, r, 1); if (i % 4 === 2) { g.fillStyle = '#d9c8ea'; g.fillRect(c - (d > 0 ? r : -r), y - i, 1, 2); } }
  }
}
function bossOver(s, dt) {
  const b = s.boss; if (!b || b.out) return; const D = BOSS[b.kind], type = 'b' + b.kind, [w, h] = Art.SIZE[type], fly = b.kind === 'gale', busy = b.tell > 0, gone = s.over && s.over.winner === 0;
  const x = X(LANE.cx - 62), y = Y(frontY(1) + 10) - (busy ? Math.abs(Math.round(Math.sin(clock * 12) * 3)) : 0) - (fly ? 6 + Math.round(Math.sin(clock * 3) * 2) : 0) - (gone ? Math.round((s.over.age || 0) * 60) : 0);
  if (!gone) ring(x, Y(frontY(1) + 10), Math.round(w * 0.34), 3, '#1c6476'); g.drawImage(Art.sprite(type, 1, busy ? 4 + Math.floor(clock * 6) % 2 : fly ? Math.floor(clock * 4) % 4 : Math.floor(clock * 2) % 2), x - (w >> 1), y - h + 2);
  if (b.kind === 'brack' && b.tell > 0 && b.tell < 0.8) for (const q of b.at) { const k = 1 - b.tell / 0.8, a = x + (X(q.x) - x) * k, c = y - 30 + (Y(q.y) - y + 30) * k - Math.sin(k * 3.14) * 50; ring(Math.round(a), Math.round(c), 4, 3, INK); ring(Math.round(a) - 1, Math.round(c) - 1, 1, 1, '#8b86a0'); }
  arms(b, D);
  if (b.kind === 'gale' && (busy || b.last > 0)) { const v = b.last > 0 ? 260 : 60; for (let i = 0; i < (b.last > 0 ? 34 : 12); i++) { const px0 = Math.round(hash(i, 21) * W + Math.sin(clock * 5 + i) * 3), len = b.last > 0 ? 16 + i % 9 : 6, py = Math.round((hash(i, 22) * H + clock * v * (0.7 + hash(i, 23) * 0.6)) % (H + 30)) - 30; g.fillStyle = i % 3 ? '#ffffff' : '#bde8f6'; g.fillRect(px0, py, 1, len); } }
}

/* The captain stands in front of your castle, clear of the buttons, and hops when a bucket flies. */
function captain(s) { const id = s.run && s.run.captain; if (!id || plain) return; const c = Art.captain(id), busy = s.shots.some(q => q.kind === 'bucket' && !q.side), x = X(LANE.cx - 46), y = Y(frontY(0) + 50) - (busy ? Math.abs(Math.round(Math.sin(clock * 12) * 4)) : 0); ring(x, Y(frontY(0) + 50), Math.round(c.width * 0.34), 2, '#8a6a48'); g.drawImage(c, x - (c.width >> 1), y - c.height + 2); }

let pailPic = null;
function puff(x, y, n, cols, sp, up) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - (up || 0), g: 90, life: 0.3 + Math.random() * 0.35, c: cols[i % cols.length], z: Math.random() < 0.4 ? 2 : 1 }); } if (parts.length > 260) parts.splice(0, parts.length - 260); }
function events(s) {
  for (const e of s.ev) {
    if (e.k === 'hit') puff(e.x, e.y - 8, 4, e.type === 'squirt' || e.type === 'jet' ? ['#ffffff', '#94dcf6'] : ['#ffffff', '#ffe27a'], 40, 10);
    if (e.k === 'boom') { puff(e.x, e.y - 4, 16, e.type === 'urchin' ? ['#d3a4e6', '#ffffff', '#6a3f86'] : ['#f4d791', '#b98a4e', '#e4e2ec'], 80, 30); if (e.type === 'fiddler') shake = Math.max(shake, 0.12); }
    if (e.k === 'send' && e.type !== 'breakwater') puff(LANE.cx, frontY(e.side) - home(e.side) * 4, 6, ['#f4d791', '#b98a4e'], 40, 20);
    if (e.k === 'die' && e.type !== 'breakwater') parts.push({ x: e.x, y: e.y, vx: Math.random() * 60 - 30, vy: -95, g: 360, life: 0.6, ko: e.type, side: e.side, big: e.big || 1 });
    if (e.k === 'die') puff(e.x, e.y - 6, 12, [R[Art.TEAM[e.side]][1], R[Art.TEAM[e.side]][3], '#ffffff'], 60, 30);
    if (e.k === 'heal' && Math.random() < 0.7) parts.push({ x: e.x + Math.random() * 10 - 5, y: e.y - 14, vx: 0, vy: -16, g: 0, life: 0.6, c: '#c4f7dc', plus: 1 });
    if (e.k === 'crack') puff(e.x, e.y - 8, 14, ['#ffb02e', '#ffe27a', '#c9781c'], 80, 40);
    if (e.k === 'chosen1' || e.k === 'bigger') puff(e.x, e.y - 10, e.k === 'bigger' ? 8 : 22, ['#ffe27a', '#ffffff', '#ffb02e'], 60, 40);
    if (e.k === 'house') puff(e.x, e.y - 8, 12, ['#ead2c4', '#ffffff', '#f4d791'], 50, 30);
    if (e.k === 'snatch') { puff(e.x, e.y - 4, 14, ['#ffffff', '#ead2c4', '#f4d791'], 70, 40); parts.push({ x: e.x, y: e.y - 6, vx: 34, vy: -120, g: 0, life: 1.6, bird: 1, prey: e.type, side: e.side, c: '' }); }
    if (e.k === 'boss-in') { shake = Math.max(shake, 0.5); puff(e.x, e.y, 34, ['#f4d791', '#b98a4e', '#ffffff'], 120, 50); }
    if (e.k === 'tossed') puff(e.x, e.y, 14, ['#6a3f86', '#d3a4e6', '#f4d791'], 90, 40);
    if (e.k === 'boss') { shake = Math.max(shake, 0.3); if (e.kind === 'mudge') puff(LANE.cx, s.boss.at[0].y, 30, ['#6e4a3c', '#a57a5c', '#8b5a40'], 110, 40); }
    if (e.k === 'mend') puff(LANE.cx, 250, 30, ['#f4d791', '#ffffff', '#c4f7dc'], 90, 60);
    if (e.k === 'num' && e.val > 0) parts.push({ x: e.x + (Math.random() * 6 - 3), y: e.y - 16, vx: 0, vy: -26, g: 0, life: 0.9, txt: String(Math.min(999, e.val)), c: '#ffffff' });
    if (e.k === 'power' && e.id === 'whistle') { shake = Math.max(shake, 0.2); for (const d of [0, 0.16, 0.32]) parts.push({ x: LANE.cx, y: frontY(e.side), vx: 0, vy: 0, g: 0, life: 0.7 + d, all: 0.7 + d, wave: 150, gold: 1 }); }
    if (e.k === 'power' && e.id === 'snack') puff(e.x, e.y - 4, 18, ['#ff8a78', '#ffffff', '#ffe27a'], 60, 40);
    if (e.k === 'power' && e.id === 'moon') { shake = Math.max(shake, 0.4); for (const y of [MID - 30, MID, MID + 30]) puff(LANE.cx, y, 20, ['#ffffff', '#bde8f6', '#94dcf6'], 120, 40); }
    if (e.k === 'soak') { puff(e.x, e.y - 4, 44, e.ice ? ['#ffffff', '#c4f7dc', '#bde8f6'] : ['#ffffff', '#94dcf6', '#5cc2ea'], 95 * e.big, 45); parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.5, all: 0.5, wave: BUCKET.r * e.big + 4 }); if (e.n > 1) shake = Math.max(shake, 0.12); }
    if (e.k === 'zap') { parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, g: 0, life: 0.22, bolt: 1 + Math.floor(Math.random() * 99) }); puff(e.x, e.y - 6, 6, ['#fff6a8', '#ffffff'], 60, 20); }
    if (e.k === 'swept') puff(e.x, e.y - 4, 8, ['#ffffff', '#bde8f6'], 50, 40);
    if (e.k === 'pick') parts.push({ x: e.x, y: e.y - 8, vx: 0, vy: -20, g: 0, life: 0.8, txt: '+' + e.val, c: e.side ? '#66d6c0' : '#ffe27a' });
    if (e.k === 'rally') { shake = Math.max(shake, 0.25); for (const x of [-18, 0, 18]) puff(LANE.cx + x, e.y, 9, ['#f4d791', '#b98a4e', '#fff0bf'], 80, 40); }
    if (e.k === 'wall') { puff(e.x, e.y - (e.side ? 6 : -4), 7, ['#f4d791', '#b98a4e'], 55, 30); s.sides[e.side].jig = 0.15; if (e.dmg > 25) shake = Math.max(shake, 0.15); }
    if (e.k === 'grow') puff(LANE.cx, e.side ? 30 : 256, 30, ['#ffe27a', '#ffffff', R[Art.TEAM[e.side]][2]], 100, 50);
    if (e.k === 'chosen') puff(LANE.cx, 250, 26, ['#ffe27a', '#ffffff', '#c4f7dc'], 95, 60);
    if (e.k === 'over') shake = 0.7;
  }
}

/* Things people left at the edges of the sand, clear of the lane. */
const PROPS = [[['pail', -1, 236], ['spade', 1, 196], ['ball', -1, 66], ['towel', 1, 44]], [['lamp', 1, 212], ['rock', -1, 230], ['lamp', -1, 62], ['rock', 1, 50]]];
function props(night) {
  for (const [k, d, y] of PROPS[night ? 1 : 0]) { const c = Art.prop(k), x = d < 0 ? 3 : W - 3 - c.width, py = Y(y); if (W < LANE.cx * 2 - 20) return;
    if (k === 'lamp') for (const [r, a] of [[24, 0.13], [16, 0.16], [9, 0.2]]) { g.globalAlpha = a + Math.sin(clock * 5 + y) * 0.015; ring(x + (c.width >> 1), py - 12, r, Math.round(r * 0.8), '#ffd98a'); } g.globalAlpha = 1;
    g.drawImage(c, x, py - c.height); }
}
function draw(s, dt) {
  if (!W) return; clock += dt; for (const p of s.sides) if (p.jig > 0) p.jig -= dt; if (s.over) s.over.age = (s.over.age || 0) + dt;
  if (C !== (s.rules.night ? NIGHT : DAY)) { C = s.rules.night ? NIGHT : DAY; paint(); }
  water(s, dt); props(s.rules.night); forecast(s);
  if (shake > 0) shake -= dt;
  if (s.over && s.over.winner === 0 && !plain && s.over.age < 1.7 && Math.random() < dt * 14) puff(LANE.cx + Math.random() * 120 - 60, 60 + Math.random() * 90, 12, ['#ffe27a', '#ffffff', '#ee5f55', '#66d6c0'], 90, 50);
  const keep = () => { if (!plain) castle(s, 0); }; if (!plain) castle(s, 1); bossUnder(s);
  for (const l of s.loot) { const pop = l.age < 0.25 ? -Math.round(Math.sin(l.age / 0.25 * 3.14) * 6) : 0; if (l.age > 54 && Math.floor(clock * 8) % 2) continue; g.drawImage(Art.bit(l.pearl ? 'pearl' : 'shell' + l.look), X(l.x) - 5, Y(l.y) - 8 + pop); if (l.pearl && Math.floor(clock * 3) % 3 === 0) { g.fillStyle = '#ffffff'; g.fillRect(X(l.x) + 4, Y(l.y) - 9, 1, 3); g.fillRect(X(l.x) + 3, Y(l.y) - 8, 3, 1); } }
  for (const c of s.snacks || []) { // the ring shows who can smell it
    const x = X(c.x), y = Y(c.y), r = Math.round(c.r); g.fillStyle = c.left < 1 && Math.floor(clock * 8) % 2 ? '#ffffff' : '#ff8a78'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283 + clock; g.fillRect(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r), 2, 2); }
  }
  const list = s.units.slice().sort((a, b) => a.y - b.y || a.id - b.id); let front = false;
  for (const u of list) { if (!front && u.y > frontY(0) + 1) { keep(); front = true; } unit(s, u); if (front && u.side === 0) keep(); }
  if (!front) keep(); captain(s); if (s.run && s.run.foe && s.run.foe.bottle && !plain) g.drawImage(Art.prop('bottle'), X(LANE.cx + 44), Y(frontY(1) + 2));
  for (const u of list) health(s, u);
  for (const u of list) if (Sim.treat(s, u)) g.drawImage(Art.bit('heart'), X(u.x) - 5, Y(u.y) - Math.ceil(Art.SIZE[u.type][1] * (u.big || 1)) - 13 + Math.round(Math.sin(clock * 7 + u.id) * 1.5));
  for (const c of s.snacks || []) { const y = Y(c.y) - 46 + Math.round(Math.sin(clock * 5) * 2); g.drawImage(Art.icon('snack'), X(c.x) - 15, y, 30, 30); }
  for (const b of s.balls || []) { const c = Art.roller(b.r, 7 - Math.floor(clock * 14) % 8), hop = Math.abs(Math.round(Math.sin(clock * 9) * 3)); ring(X(b.x), Y(b.y) + 2, Math.round(b.r * 0.8), 4, '#8a6a48'); g.drawImage(c, X(b.x) - (c.width >> 1), Y(b.y) - c.height + 6 - hop); }
  for (const q of s.shots) { const pail = q.kind === 'bucket', arc = pail ? 46 : q.kind === 'pebble' ? 34 : q.kind === 'jet' ? 8 : 12, z = Math.sin(Math.PI * q.k) * arc, y0 = q.kind === 'pebble' ? 14 * (1 - q.k) : 4;
    if (pail) { ring(X(q.x), Y(q.y), 6, 2, '#8a6a48'); g.drawImage(pailPic = pailPic || Art.icon('mend'), X(q.x) - 7, Y(q.y - z) - 12); continue; }
    if (q.kind === 'pebble') ring(X(q.x), Y(q.y), 3, 1, '#8a6a48'); g.drawImage(Art.bit(q.kind === 'pebble' ? 'pebble' : 'drop'), X(q.x) - 5, Y(q.y - z - y0) - 5); }
  for (const q of s.shots) if (q.kind === 'bucket') { const x = X(q.tx), y = Y(q.ty), r = Math.round(BUCKET.r * (s.run ? Sim.run.bucket(s, q.side).r : 1)); g.fillStyle = q.side ? '#1c6476' : '#ffffff'; for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + clock * 3; g.fillRect(x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * 0.75), 2, 1); } }
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.life <= 0) continue; if (p.bird) { if (p.prey) g.drawImage(Art.sprite(p.prey, p.side, 1), X(p.x) - (Art.SIZE[p.prey][0] >> 1), Y(p.y)); g.drawImage(Art.sprite('gull', 0, Math.floor(clock * 9) % 2), X(p.x) - 20, Y(p.y) - 16); } else if (p.ko) { const c = Art.sprite(p.ko, p.side, 0, false, p.life > 0.52, p.big); if (p.life > 0.2 || Math.floor(clock * 24) % 2) { g.save(); g.translate(X(p.x), Y(p.y) - (c.height >> 1)); g.scale(1, -1); g.drawImage(c, -(c.width >> 1), -(c.height >> 1)); g.restore(); } } else if (p.wave) { const k = 1 - p.life / p.all, r = p.wave * (0.4 + k * 0.7); g.fillStyle = p.gold && Math.floor(k * 12) % 2 ? '#ffb02e' : '#ffffff'; for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283; g.fillRect(X(p.x + Math.cos(a) * r), Y(p.y + Math.sin(a) * r * 0.75), p.gold ? 5 : k < 0.5 ? 3 : 2, p.gold ? 3 : k < 0.5 ? 2 : 1); } } else if (p.bolt) { let bx = X(p.x), by = Y(p.y) - 4; for (let i = 0; i < 9; i++) { const nx = bx + Math.round((hash(i, p.bolt) - 0.5) * 9); g.fillStyle = INK; g.fillRect(Math.min(bx, nx) - 1, by - 5, Math.abs(nx - bx) + 4, 6); g.fillStyle = i % 2 ? '#ffffff' : '#fff6a8'; g.fillRect(Math.min(bx, nx), by - 4, Math.abs(nx - bx) + 2, 4); bx = nx; by -= 5; } } else if (p.plus) { g.fillStyle = INK; g.fillRect(X(p.x) - 2, Y(p.y) - 2, 5, 5); g.fillStyle = p.c; g.fillRect(X(p.x) - 1, Y(p.y), 3, 1); g.fillRect(X(p.x), Y(p.y) - 1, 1, 3); } else if (p.txt) num(p.txt, X(p.x), Y(p.y), p.c); else { g.fillStyle = p.c; g.fillRect(X(p.x), Y(p.y), p.z, p.z); } }
  parts = parts.filter(p => p.life > 0);
  bossOver(s); gull(s.gull); if (s.run) s.run.gulls.forEach(gull); if (s.rules.fog) fog(s, dt);
  if (soft) { const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(art, 0, 0, cv.width, cv.height); }
  cv.style.transform = shake > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches ? `translate(${Math.round(Math.sin(clock * 70) * 3)}px,${Math.round(Math.cos(clock * 55) * 3)}px)` : '';
}
/* Where on the beach a screen point is. */
function at(cx, cy) { const b = cv.getBoundingClientRect(); return { x: (cx - b.left) / b.width * W - ox, y: (cy - b.top) / b.height * H - oy }; }
root.View = { at, set plain(v) { plain = v; }, layout, draw, events, reset() { parts = []; wetTo = -10; shake = 0; fogY = 200; } };
})(window);
