/* Draws the beach at one art pixel per canvas pixel; CSS scales it by a whole number of screen pixels. */
(function (root) {
'use strict';
const { MID, LANE, UNITS, TIDE, SHELTER, frontY, home, isKing, flooded, sheltered } = Sim;
const { INK, R, BAYER, u32 } = Art;
const TOP = -16, BOTTOM = 280;           // slice of the world that is always on screen
let cv, g, W = 0, H = 0, ox = 0, oy = 0, img, px, field, sandA, sandB, glint, wetTo = -10, parts = [], shake = 0, clock = 0;
const C = { foam: u32('#ffffff'), w1: u32('#bde8f6'), w2: u32('#94dcf6'), w3: u32('#5cc2ea'), w4: u32('#46a9d6'),
  s: ['#e2c283', '#ecd096', '#f4deaa', '#fbecc4'].map(u32), d: ['#b98f5c', '#c79f69', '#d3ae78', '#dcba88'].map(u32), weed: u32('#4f8f4a'), weedD: u32('#2f5b3a'), ink: u32(INK) };
const DIGITS = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111', '+': '000010111010000' };

const hash = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function smooth(x, y, k) { const X = Math.floor(x / k), Y = Math.floor(y / k), a = x / k - X, b = y / k - Y, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  return (hash(X, Y) * (1 - u) + hash(X + 1, Y) * u) * (1 - v) + (hash(X, Y + 1) * (1 - u) + hash(X + 1, Y + 1) * u) * v; }

function layout(canvas, box) {
  cv = canvas; const dpr = window.devicePixelRatio || 1, bw = box.clientWidth, bh = box.clientHeight; if (!bw || !bh) return;
  const S = Math.max(1, Math.min(Math.floor(bw * dpr / 164), Math.floor(bh * dpr / (BOTTOM - TOP))));
  W = Math.ceil(bw * dpr / S); H = Math.ceil(bh * dpr / S);
  cv.width = W; cv.height = H; cv.style.width = W * S / dpr + 'px'; cv.style.height = H * S / dpr + 'px';
  g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  ox = Math.round(W / 2 - LANE.cx); oy = Math.round(-TOP + (H - (BOTTOM - TOP)) / 2);
  img = g.createImageData(W, H); px = new Uint32Array(img.data.buffer);
  field = new Float32Array(W * H); sandA = new Uint32Array(W * H); sandB = new Uint32Array(W * H); glint = new Uint8Array(W * H);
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
  const tick = Math.floor(clock * 14), mark = s.tide.mark, wob = Math.floor(clock * 3);
  for (let y = 0; y < H; y++) {
    const wy = y - oy; let dry = 0;
    for (const l of lee) if (wy > l[0] && wy < l[1]) dry = Math.max(dry, 4 + Math.min(54, 60 * Math.sin(Math.PI * Math.min(1, 0.22 + (wy - l[0]) / (l[1] - l[0]) * 0.56))));
    for (let x = 0; x < W; x++) {
      const i = y * W + x; let q = lv - field[i];
      if (dry) { const e = Math.abs(x - ox - LANE.cx) + (glint[i] & 3) - dry; if (e < q && e < 13) q = e; }
      if (q <= 0) { const wet = field[i] < wetTo; px[i] = mark && Math.abs(field[i] - mark) < 1.6 && glint[i] > 120 ? (glint[i] & 1 ? C.weed : C.weedD) : wet ? sandB[i] : sandA[i]; continue; }
      const b = BAYER[(y & 3) * 4 + (x & 3)] / 4;
      px[i] = q < 1.6 ? C.foam : q < 3.5 + b ? C.w1 : q > 6 && q < 7.2 && ((x + wob) & 7) < 4 ? C.foam : q < 13 + b * 2 ? C.w2 : ((glint[i] + tick) & 255) < 5 ? C.w1 : q < 42 + b * 5 ? C.w3 : C.w4;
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
  const king = isKing(s), near = t.phase === 'rise' || t.left < TIDE.warn; const reach = Math.min(t.reach, 100), run = near ? Math.floor(clock * 12) : 0;
  g.globalAlpha = near ? (Math.sin(clock * 9) > -0.4 ? 1 : 0.55) : 0.4;
  for (const d of [-1, 1]) { const y = Y(MID + d * reach);
    for (let x = -4; x < W; x += 8) { const a = x + run % 8; if (near) { g.fillStyle = INK; g.fillRect(a - 1, y - 1, 6, 3); } g.fillStyle = king ? '#ee5f55' : near ? '#ffffff' : '#8a6a48'; g.fillRect(a, y, 4, 1); }
    if (near) for (const cx of [14, W - 15]) for (let k = 0; k < 2; k++) for (let i = -3; i <= 3; i++) { const yy = y - d * (6 + k * 4 + Math.abs(i) - Math.floor(clock * 6) % 3); g.fillStyle = INK; g.fillRect(cx + i, yy, 1, 3); g.fillStyle = king ? '#ee5f55' : '#ffffff'; g.fillRect(cx + i, yy, 1, 2); }
  }
  g.globalAlpha = 1;
}

function castle(s, side) {
  const p = s.sides[side], k = p.hp / p.max, c = Art.castle(side, p.tier, k <= 0 ? 4 : k < 0.3 ? 3 : k < 0.6 ? 1 : 0), jig = p.jig > 0 ? Math.round(Math.sin(clock * 60)) : 0;
  const base = side ? frontY(1) + 2 : frontY(0) + 52;
  const sink = s.over && s.over.winner !== side ? Math.min(44, Math.round((s.over.age || 0) * 26)) : 0;
  g.drawImage(c, 0, 0, 112, 62 - sink, X(LANE.cx) - 56 + jig, Y(base) - 60 + sink, 112, 62 - sink);
}

function unit(s, u) {
  const d = UNITS[u.type], [w, h] = Art.SIZE[u.type], wet = flooded(s, u.y) && !sheltered(s, u), fly = u.type === 'pelican';
  if (u.type === 'breakwater') { const f = Math.floor(clock * 20) % 2 && u.hurt > 0; g.drawImage(Art.sprite(u.type, u.side, 0, false, f), X(u.x) - (w >> 1), Y(u.y) - 16); bar(X(u.x), Y(u.y) + 9, 24, u.hp / u.max, u.side); return; }
  const pace = u.st === 'swim' ? 12 : 4 + d.speed / 6;
  const f = u.st === 'fight' ? (u.act > 0 ? 5 : u.cd < 0.18 ? 4 : 0) : u.st === 'wait' ? Math.floor(u.age * 2) % 2 : Math.floor(u.age * pace) % 4;
  let x = X(u.x), y = Y(u.y); const sp = Art.sprite(u.type, u.side, f, u.face < 0, u.hurt > 0.07);
  if (u.st === 'swept') { x += Math.round(Math.sin(u.age * 9 + u.id) * 2); y += Math.round(Math.sin(u.age * 6 + u.id)); }
  if (!wet || fly) { ring(x, y, Math.round(w * 0.36), 2, u.side ? '#1c6476' : '#8f2a40'); }
  if (fly) g.drawImage(sp, x - (w >> 1), y - h - 8 + Math.round(Math.sin(u.age * 5) * 1.5));
  else if (wet) {
    const cut = u.st === 'swept' ? 6 : 4; g.drawImage(sp, 0, 0, w, h - cut, x - (w >> 1), y - h + cut + 2, w, h - cut);
    g.fillStyle = '#ffffff'; const k = Math.round(w * 0.36); for (let i = -k; i < k; i++) if ((i + Math.floor(clock * 8)) % 4) g.fillRect(x + i, y + 1 + (i % 2 ? 0 : 1), 1, 1);
  } else g.drawImage(sp, x - (w >> 1), y - h + 2);
  if (u.hp < u.max) bar(x, y - h - (fly ? 11 : 2), Math.min(20, 8 + (d.hp / 45 | 0)), u.hp / u.max, u.side);
}

function puff(x, y, n, cols, sp, up) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - (up || 0), g: 90, life: 0.3 + Math.random() * 0.35, c: cols[i % cols.length], z: Math.random() < 0.4 ? 2 : 1 }); } if (parts.length > 260) parts.splice(0, parts.length - 260); }
function events(s) {
  for (const e of s.ev) {
    if (e.k === 'hit') puff(e.x, e.y - 8, 4, e.type === 'squirt' || e.type === 'jet' ? ['#ffffff', '#94dcf6'] : ['#ffffff', '#ffe27a'], 40, 10);
    if (e.k === 'boom') { puff(e.x, e.y - 4, 16, e.type === 'urchin' ? ['#d3a4e6', '#ffffff', '#6a3f86'] : ['#f4d791', '#b98a4e', '#e4e2ec'], 80, 30); if (e.type === 'pelican') shake = Math.max(shake, 0.12); }
    if (e.k === 'die') puff(e.x, e.y - 6, 12, [R[Art.TEAM[e.side]][1], R[Art.TEAM[e.side]][3], '#ffffff'], 60, 30);
    if (e.k === 'swept') puff(e.x, e.y - 4, 8, ['#ffffff', '#bde8f6'], 50, 40);
    if (e.k === 'pick') parts.push({ x: e.x, y: e.y - 8, vx: 0, vy: -20, g: 0, life: 0.8, txt: '+' + e.val, c: e.side ? '#66d6c0' : '#ffe27a' });
    if (e.k === 'wall') { puff(e.x, e.y - (e.side ? 6 : -10), 7, ['#f4d791', '#b98a4e'], 55, 30); s.sides[e.side].jig = 0.15; if (e.dmg > 25) shake = Math.max(shake, 0.15); }
    if (e.k === 'grow') puff(LANE.cx, e.side ? 30 : 256, 30, ['#ffe27a', '#ffffff', R[Art.TEAM[e.side]][2]], 100, 50);
    if (e.k === 'over') shake = 0.7;
  }
}

function draw(s, dt) {
  if (!W) return; clock += dt; for (const p of s.sides) if (p.jig > 0) p.jig -= dt; if (s.over) s.over.age = (s.over.age || 0) + dt;
  water(s, dt); forecast(s);
  if (shake > 0) shake -= dt;
  castle(s, 1);
  for (const l of s.loot) { const pop = l.age < 0.25 ? -Math.round(Math.sin(l.age / 0.25 * 3.14) * 6) : 0; if (l.age > 54 && Math.floor(clock * 8) % 2) continue; g.drawImage(Art.bit(l.pearl ? 'pearl' : 'shell' + l.look), X(l.x) - 5, Y(l.y) - 8 + pop); if (l.pearl && Math.floor(clock * 3) % 3 === 0) { g.fillStyle = '#ffffff'; g.fillRect(X(l.x) + 4, Y(l.y) - 9, 1, 3); g.fillRect(X(l.x) + 3, Y(l.y) - 8, 3, 1); } }
  const list = s.units.slice().sort((a, b) => a.y - b.y || a.id - b.id); let front = false;
  for (const u of list) { if (!front && u.y > frontY(0) + 1) { castle(s, 0); front = true; } unit(s, u); if (front && u.side === 0) castle(s, 0); }
  if (!front) castle(s, 0);
  for (const q of s.shots) { const arc = q.kind === 'pebble' ? 34 : q.kind === 'jet' ? 8 : 12, z = Math.sin(Math.PI * q.k) * arc, y0 = q.kind === 'pebble' ? 14 * (1 - q.k) : 4;
    if (q.kind === 'pebble') ring(X(q.x), Y(q.y), 3, 1, '#8a6a48'); g.drawImage(Art.bit(q.kind === 'pebble' ? 'pebble' : 'drop'), X(q.x) - 5, Y(q.y - z - y0) - 5); }
  for (const p of parts) { p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; if (p.life <= 0) continue; if (p.txt) num(p.txt, X(p.x), Y(p.y), p.c); else { g.fillStyle = p.c; g.fillRect(X(p.x), Y(p.y), p.z, p.z); } }
  parts = parts.filter(p => p.life > 0);
  cv.style.transform = shake > 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches ? `translate(${Math.round(Math.sin(clock * 70) * 3)}px,${Math.round(Math.cos(clock * 55) * 3)}px)` : '';
}
root.View = { layout, draw, events, reset() { parts = []; wetTo = -10; shake = 0; } };
})(window);
