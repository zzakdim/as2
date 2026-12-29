/* Age of Crab pixel art, drawn by code. Every shape gets a 1 px plum outline and four
   light-to-dark tones lit from the top left, after the studio's pixel style guide. */
(function (root) {
'use strict';
const INK = '#2a1a2e';
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const u32 = h => { const c = hex(h); return (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; };
/* dark, base, light, glint */
const R = {
  coral: ['#b23245', '#ee5f55', '#ff9476', '#ffd0a8'],
  teal:  ['#1c6476', '#2ea2a4', '#66d6c0', '#c4f7dc'],
  sand:  ['#b98a4e', '#e0b66c', '#f4d791', '#fff0bf'],
  shell: ['#b08a92', '#ead2c4', '#fff1de', '#ffffff'],
  rock:  ['#5b5470', '#8b86a0', '#b9b5c8', '#e4e2ec'],
  plum:  ['#3f2550', '#6a3f86', '#9a68b8', '#d3a4e6'],
  wood:  ['#6b4430', '#a06c46', '#c99a69', '#ecca98'],
  gold:  ['#c9781c', '#ffb02e', '#ffe27a', '#ffffff'],
  brown: ['#6e4a3c', '#a57a5c', '#cfa886', '#eed6b8'],
  empty: ['#d9c4a4', '#f3e6cd', '#fbf2e0', '#ffffff'],
  pearl: ['#a98fc0', '#d9c8ea', '#f6eefc', '#ffffff'],
  weed:  ['#2f5b3a', '#4f8f4a', '#86bd5c', '#c4e288'],
  water: ['#3696c0', '#5cc2ea', '#94dcf6', '#ffffff']
};
const TEAM = ['coral', 'teal'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function sheet(w, h) {
  const buf = new Uint32Array(w * h), ink = u32(INK);
  const put = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < w && y < h) buf[y * w + x] = c; };
  /* f(x,y) gives null outside, or a brightness from -1 to 1 */
  function shape(f, ramp, o) {
    o = o || {};
    const cols = (R[ramp] || [ramp, ramp, ramp, ramp]).map(u32), hit = [];
    const inside = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const b = f(x + 0.5, y + 0.5); if (b === null) continue;
      const v = b + (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5) * (o.grain === undefined ? 0.16 : o.grain);
      inside[y * w + x] = 1; hit.push(x, y, v < -0.28 ? 0 : v < 0.38 ? 1 : v < 0.86 ? 2 : 3);
    }
    if (o.line !== false) for (let i = 0; i < hit.length; i += 3) {
      const x = hit[i], y = hit[i + 1];
      if (!inside[y * w + x - 1]) put(x - 1, y, ink); if (!inside[y * w + x + 1]) put(x + 1, y, ink);
      if (!inside[(y - 1) * w + x]) put(x, y - 1, ink); if (!inside[(y + 1) * w + x]) put(x, y + 1, ink);
    }
    for (let i = 0; i < hit.length; i += 3) put(hit[i], hit[i + 1], cols[hit[i + 2]]);
  }
  const lit = (nx, ny) => { const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)); return nx * -0.5 + ny * -0.62 + nz * 0.6; };
  const S = {
    w, h, buf, put: (x, y, c) => put(x, y, u32(c)), clear: (x, y) => { buf[y * w + x] = 0; },
    ell(cx, cy, rx, ry, ramp, o) {
      const a = (o && o.a) || 0, ca = Math.cos(a), sa = Math.sin(a);
      shape((x, y) => { const dx = x - cx, dy = y - cy, p = (dx * ca + dy * sa) / rx, q = (-dx * sa + dy * ca) / ry;
        return p * p + q * q > 1 ? null : lit(p * ca - q * sa, p * sa + q * ca); }, ramp, o);
    },
    cap(x1, y1, x2, y2, r1, r2, ramp, o) {
      const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1;
      shape((x, y) => { const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / L)), r = r1 + (r2 - r1) * t;
        const px = (x - x1 - dx * t) / r, py = (y - y1 - dy * t) / r; return px * px + py * py > 1 ? null : lit(px, py); }, ramp, o);
    },
    poly(pts, ramp, o) {
      let y0 = 1e9, y1 = -1e9; for (const p of pts) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      let x0 = 1e9, x1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
      shape((x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
        return c ? 0.95 - ((x - x0) / (x1 - x0 || 1)) * 0.9 - ((y - y0) / (y1 - y0 || 1)) * 0.6 : null; }, ramp, o);
    },
    box(x, y, bw, bh, ramp, o) { shape((px, py) => px < x || py < y || px >= x + bw || py >= y + bh ? null
      : px < x + 1.5 || py < y + 1.5 ? 0.6 : px > x + bw - 2 || py > y + bh - 2 ? -0.6 : 0.1, ramp, o); },
    /* upright cylinder, for towers */
    tube(x, y, bw, bh, ramp, o) { shape((px, py) => { if (px < x || py < y || px >= x + bw || py >= y + bh) return null;
      const n = (px - x) / bw * 2 - 1; return 0.55 - Math.abs(n + 0.35) * 0.95 + (py < y + 1.2 ? 0.4 : 0); }, ramp, Object.assign({ grain: 0.5 }, o)); },
    rect(x, y, bw, bh, c) { const v = u32(c); for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) put(x + i, y + j, v); },
    eye(x, y, big) { // white with a dark pupil and a shine
      if (big) { S.rect(x - 1, y - 1, 3, 4, INK); S.put(x - 1, y - 1, '#ffffff'); } else { S.rect(x, y, 2, 3, INK); S.put(x, y, '#ffffff'); }
    },
    canvas(flip, tint) {
      const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), im = g.createImageData(w, h);
      const d = new Uint32Array(im.data.buffer);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = buf[y * w + (flip ? w - 1 - x : x)]; d[y * w + x] = v && tint ? (v === ink ? v : tint) : v; }
      g.putImageData(im, 0, 0); return c;
    }
  };
  return S;
}

/* Frames: 0-3 walk, 4 wind-up, 5 strike. Sprites face right; feet sit near the bottom edge. */
const DRAW = {
  nipper(S, team, f) {
    const up = f === 4 ? -3 : f === 5 ? -5 : 0, sq = f < 4 && f % 2 ? 1 : 0, cx = 13, cy = 12 + sq;
    for (let i = 0; i < 3; i++) { const l = ((f + i) % 2) && f < 4 ? -1 : 0;
      S.cap(cx - 4, cy + 1, cx - 9 + i * 1.8, cy + 4 + i * 0.7 + l, 0.7, 0.7, team); S.cap(cx + 4, cy + 1, cx + 9 - i * 1.8, cy + 4 + i * 0.7 + (l ? 0 : -1), 0.7, 0.7, team); }
    for (const d of [-1, 1]) {
      S.cap(cx + d * 5, cy - 1, cx + d * 9, cy - 3 + up * 0.6, 1, 1, team);
      S.ell(cx + d * 9.5, cy - 5 + up, 2.9, 3.2, team); S.rect(cx + d * 9.5 - (d > 0 ? 1 : 0), cy - 9 + up, 1, 4, INK);
    }
    S.ell(cx, cy, 6.6, 4.6, team);
    for (const d of [-1, 1]) { S.cap(cx + d * 2.5, cy - 4, cx + d * 2.5, cy - 6, 1.6, 1.9, 'shell'); S.rect(cx + d * 2.5 - 0.5, cy - 7, 2, 3, INK); S.put(cx + d * 2.5 - 0.5, cy - 7, '#ffffff'); }
    S.rect(cx - 2, cy + 1, 4, 1, INK); S.put(cx - 5, cy + 1, '#ffb7b0'); S.put(cx + 4, cy + 1, '#ffb7b0');
  },
  squirt(S, team, f) {
    const sq = [0, 1, 0, -1, 2, -2][f], cx = 9, base = 20;
    S.ell(cx, base - 2, 6, 2.4, 'rock');
    S.cap(cx, base - 5, cx, base - 11 + sq, 5.4 + sq * 0.25, 3.6, team);
    S.cap(cx + 1, base - 11 + sq, cx + 5, base - 15 + sq, 2.4, 2.6, team); S.ell(cx + 6, base - 16.4 + sq, 1.8, 1.2, INK, { line: false });
    S.cap(cx - 3, base - 10 + sq, cx - 5.5, base - 11.5 + sq, 1.6, 1.8, team); S.rect(cx - 7, base - 13 + sq, 2, 2, INK);
    S.eye(cx - 3, base - 8 + sq); S.eye(cx + 2, base - 8 + sq); S.put(cx, base - 5 + sq, INK); S.put(cx - 5, base - 5 + sq, '#ffc2d4'); S.put(cx + 4, base - 5 + sq, '#ffc2d4');
  },
  limpet(S, team, f) {
    const l = f === 5 ? 3 : f === 4 ? -1 : 0, w = f < 4 ? [0, 1, 0, 1][f] : 0, cx = 14, by = 21;
    S.ell(cx + 1 + l, by - 2, 9.5 + w * 0.5, 2.8, 'brown');
    S.eye(cx + 6 + l, by - 4); S.eye(cx + 9 + l, by - 4);
    const pts = [[cx - 11 + l, by - 4], [cx - 9 + l, by - 8], [cx - 4 + l, by - 15 + w], [cx + l, by - 17 + w], [cx + 3 + l, by - 15 + w], [cx + 9 + l, by - 8], [cx + 11 + l, by - 5], [cx + 6 + l, by - 6], [cx + 2 + l, by - 4], [cx - 3 + l, by - 5.5], [cx - 7 + l, by - 3.5]];
    S.poly(pts, team);
    for (const k of [-7, -2, 3, 7]) for (let i = 0; i < 9; i++) { const t = i / 9; if (i % 3 !== 2) S.put(cx + l + k * (1 - t * 0.95), by - 6 - t * 9 + w, R[team][0]); }
    S.ell(cx + l, by - 16 + w, 2, 1.4, 'shell', { line: false });
  },
  runner(S, team, f) {
    const cx = 12, cy = 9 + (f % 2 && f < 4 ? 1 : 0), st = f < 4 ? [[-3, 3], [0, 0], [3, -3], [0, 0]][f] : [2, -2], pk = f === 5 ? 3 : f === 4 ? -1 : 0;
    S.cap(cx - 1, cy + 4, cx - 1 + st[0], 20, 0.6, 0.6, INK, { line: false }); S.cap(cx + 1, cy + 4, cx + 1 + st[1], 20, 0.6, 0.6, INK, { line: false });
    S.poly([[cx - 11, cy - 1], [cx - 4, cy - 3], [cx - 4, cy + 3]], 'brown');
    S.ell(cx, cy, 7, 5, 'shell'); S.ell(cx - 2, cy - 1, 5, 3, 'brown', { a: 0.2 });
    S.cap(cx + 9 + pk, cy - 4 + (pk > 0 ? 2 : 0), cx + 15 + pk, cy - 3 + (pk > 0 ? 3 : 0), 0.8, 0.6, INK, { line: false });
    S.ell(cx + 6 + pk, cy - 5 + (pk > 0 ? 1 : 0), 3.6, 3.4, 'shell'); S.rect(cx + 7 + pk, cy - 6 + (pk > 0 ? 1 : 0), 2, 2, INK); S.put(cx + 7 + pk, cy - 6 + (pk > 0 ? 1 : 0), '#ffffff');
    S.cap(cx + 2 + pk * 0.5, cy - 2, cx + 7 + pk * 0.5, cy, 1.3, 1.3, team); S.cap(cx + 2, cy - 1, cx - 2, cy + 1 + f % 2, 1.2, 0.8, team);
  },
  urchin(S, team, f) {
    const cx = 13, cy = 13, a0 = f * 0.2, k = f === 5 ? 3 : f === 4 ? -2 : 0;
    for (let i = 0; i < 13; i++) { const a = a0 + i / 13 * Math.PI * 2, L = 10.5 + (i % 2) + k * 0.7; S.cap(cx + Math.cos(a) * 5, cy + Math.sin(a) * 5, cx + Math.cos(a) * L, cy + Math.sin(a) * L * 0.95, 1.7, 0.4, team); }
    S.ell(cx, cy, 7, 6.6, 'plum'); S.eye(cx - 3, cy - 2); S.eye(cx + 2, cy - 2);
    S.rect(cx - 2, cy + 3, 4, 1, INK); S.put(cx - 4, cy - 4, INK); S.put(cx - 3, cy - 3, INK); S.put(cx + 4, cy - 4, INK); S.put(cx + 3, cy - 3, INK);
  },
  eel(S, team, f) {
    const n = 9, ph = f < 4 ? f * Math.PI / 2 : 0, lunge = f === 5 ? 4 : f === 4 ? -2 : 0;
    const at = i => [4 + i * 1.95 + lunge * i / n, 15 - i * 0.45 + Math.sin(i * 0.95 - ph) * 2.2 * (1 - i / 13)];
    for (let i = 1; i < n - 1; i++) { const p = at(i); S.poly([[p[0] - 2, p[1] - 2], [p[0], p[1] - 6], [p[0] + 2, p[1] - 2]], 'gold'); }
    for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1); S.cap(p[0], p[1], q[0], q[1], 1.1 + i * 0.27, 1.3 + i * 0.27, team, { line: true }); }
    for (let i = 0; i < n - 1; i++) { const p = at(i), q = at(i + 1); S.cap(p[0], p[1], q[0], q[1], 0.9 + i * 0.25, 1.1 + i * 0.25, team, { line: false }); if (i % 2) S.put(p[0], p[1] - 1, R[team][3]); }
    const h = at(n); S.ell(h[0], h[1] - 1, 4.8, 4, team); S.eye(h[0] + 1, h[1] - 4);
    if (f > 3) { S.poly([[h[0] + 1, h[1]], [h[0] + 7, h[1] - 2], [h[0] + 6, h[1] + 3]], INK, { line: false }); S.put(h[0] + 4, h[1] - 1, '#ffffff'); S.put(h[0] + 4, h[1] + 1, '#ffffff'); }
    else S.rect(h[0] + 1, h[1] + 1, 4, 1, INK);
  },
  oldclaw(S, team, f) {
    const cx = 20, cy = 20, b = f < 4 && f % 2 ? 1 : 0, up = f === 4 ? -2 : f === 5 ? -6 : 0;
    for (let i = 3; i >= 0; i--) S.ell(cx, cy + 5 + i * 2.6, 6 - i * 0.9, 2.6, team);
    for (const d of [-1, 0, 1]) S.ell(cx + d * 4, cy + 15, 2.6, 1.9, team, { a: d * 0.5 });
    for (let i = 0; i < 4; i++) for (const d of [-1, 1]) S.cap(cx + d * 5, cy + i * 1.6, cx + d * 11, cy + 2 + i * 2.4 + ((i + f + (d > 0 ? 1 : 0)) % 2 && f < 4 ? -1 : 0), 1, 0.7, team);
    for (const d of [-1, 1]) { const u = up + (d > 0 && f < 4 ? b : 0);
      S.cap(cx + d * 5, cy - 3, cx + d * 12, cy - 6 + u * 0.5, 1.9, 2, team);
      S.ell(cx + d * 13, cy - 11 + u, d > 0 ? 5.4 : 4.6, d > 0 ? 6.8 : 5.8, team, { a: d * 0.25 });
      S.poly([[cx + d * 13 - 1, cy - 11 + u], [cx + d * 12 - 1.6, cy - 19 + u], [cx + d * 12 + 1.8, cy - 19 + u]], INK, { line: false });
      S.cap(cx + d * 2, cy - 9, cx + d * 6, cy - 17 + b, 0.5, 0.5, R[team][0], { line: false });
    }
    S.ell(cx, cy, 7.2, 8, team); S.ell(cx, cy + 3, 4.6, 3.4, 'rock', { line: false });
    for (const [x, y] of [[-4, 3], [3, 5], [0, 1], [2, -2]]) { S.rect(cx + x, cy + y, 2, 2, R.shell[2]); S.put(cx + x + 1, cy + y + 1, R.shell[0]); }
    for (const d of [-1, 1]) { S.ell(cx + d * 3.5, cy - 7, 2.2, 2.4, 'shell'); S.rect(cx + d * 3.5 - (d > 0 ? 1 : 0), cy - 7, 2, 2, INK); S.cap(cx + d * 1.5, cy - 10, cx + d * 6, cy - 11.5, 0.7, 0.7, INK, { line: false }); }
    S.cap(cx - 3, cy - 3.5, cx + 3, cy - 3.5, 1.1, 1.1, 'shell');
  },
  fiddler(S, team, f) { // one giant claw, with a pebble in it until the throw
    const cx = 14, cy = 21, b = f < 4 && f % 2 ? 1 : 0, [ax, ay] = f === 4 ? [-5, -9] : f === 5 ? [18, -3] : [15, -10 + b], load = f !== 5;
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) S.cap(cx + d * 5, cy + 1, cx + d * (11 - i * 2), cy + 5 + i * 0.8 - ((f + i + (d > 0 ? 1 : 0)) % 2 && f < 4 ? 1 : 0), 0.8, 0.7, team);
    S.cap(cx - 6, cy, cx - 10, cy - 3, 1, 1, team); S.ell(cx - 11, cy - 5, 2, 2.2, team);
    S.ell(cx, cy + b, 8.4, 5.4, team); for (const d of [-1, 1]) { S.cap(cx + d * 2.5, cy - 4 + b, cx + d * 2.5, cy - 9 + b, 1, 1.6, 'shell'); S.rect(cx + d * 2.5 - 0.5, cy - 11 + b, 2, 3, INK); S.put(cx + d * 2.5 - 0.5, cy - 11 + b, '#ffffff'); }
    S.rect(cx - 2, cy + 2 + b, 5, 1, INK); S.put(cx - 5, cy + 1 + b, '#ffd0a8'); S.put(cx + 5, cy + 1 + b, '#ffd0a8');
    S.cap(cx + 6, cy - 1, cx + ax * 0.72, cy + ay * 0.55, 1.7, 2, team);
    const x = cx + ax, y = cy + ay, u = f === 5 ? 0 : 1; // fingers point up while it carries, ahead after the throw
    if (load) S.ell(x + 1, y - 6.5, 3.2, 3, 'rock');
    S.ell(x, y, 5.6, 4.8, 'gold'); if (u) { S.cap(x - 4, y - 2, x - 3.4, y - 8, 2, 0.9, 'gold'); S.cap(x + 4.4, y - 2, x + 5, y - 8, 2, 0.9, 'gold'); } else { S.cap(x + 2, y - 3, x + 7, y - 4.5, 2, 0.9, 'gold'); S.cap(x + 2, y + 3, x + 7, y + 3.5, 2, 0.9, 'gold'); }
  },
  bird(S, team, f) {
    const flap = f < 4 ? [-7, -2, 5, 0][f] : f === 4 ? -8 : 4, cx = 15, cy = 15, open = f === 5;
    S.poly([[cx - 3, cy - 1], [cx + 5, cy - 1], [cx - 5, cy - 3 + flap * 1.2], [cx - 9, cy - 1 + flap]], 'rock');
    S.poly([[cx - 13, cy - 1], [cx - 5, cy - 3], [cx - 5, cy + 3]], 'shell');
    S.ell(cx, cy, 8.4, 5.2, 'shell'); S.cap(cx + 6, cy - 2, cx + 9, cy - 8, 2.4, 2.2, 'shell');
    S.poly([[cx + 10, cy - 8], [cx + 21, cy - 5 + (open ? 3 : 0)], [cx + 15, cy + 2 + (open ? 3 : 0)], [cx + 10, cy - 4]], 'gold');
    S.poly([[cx + 9, cy - 10], [cx + 22, cy - 7 - (open ? 2 : 0)], [cx + 10, cy - 7]], 'gold');
    S.ell(cx + 9, cy - 10, 3.6, 3.4, 'shell'); S.eye(cx + 9, cy - 11);
    S.cap(cx + 6, cy - 13, cx + 11, cy - 13, 1.5, 1.3, team); S.rect(cx + 6, cy - 15, 3, 1, R[team][2]);
    S.poly([[cx - 5, cy - 2], [cx + 5, cy - 2], [cx + 1, cy + 1 + flap * 1.5], [cx - 8, cy + flap * 1.5]], 'shell');
    S.poly([[cx - 6, cy + flap], [cx + 1, cy + flap], [cx + 1, cy + 1 + flap * 1.5], [cx - 8, cy + flap * 1.5]], team, { line: false });
  },
  sponge(S, team, f) { // a sponge crab, wearing the sponge like a hat
    const cx = 14, cy = 20, b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 3 : f === 4 ? -1 : 0;
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) S.cap(cx + d * 5, cy, cx + d * (10 - i * 2), cy + 4 + i * 0.6 - ((f + i + (d > 0 ? 1 : 0)) % 2 && f < 4 ? 1 : 0), 0.8, 0.7, team);
    S.box(cx - 11, cy - 17 + b, 22, 12, 'gold'); for (const [x, y, w] of [[-8, -14, 3], [-2, -15, 2], [4, -14, 3], [-5, -10, 2], [1, -11, 3], [7, -10, 2], [-9, -9, 1]]) S.rect(cx + x, cy + y + b, w, w > 1 ? 2 : 1, R.gold[0]);
    for (const d of [-1, 1]) { S.cap(cx + d * 6, cy - 1, cx + d * 10, cy - 3, 1, 1.2, team); S.ell(cx + d * 10.5 + (d > 0 ? r : 0), cy - 3 + b, 2.4, 2.6, team); }
    S.ell(cx, cy - 1 + b, 7.4, 4.8, team); for (const d of [-1, 1]) { S.ell(cx + d * 2.8, cy - 4 + b, 2, 2.2, 'shell'); S.rect(cx + d * 2.8 - 0.5, cy - 5 + b, 2, 3, INK); } S.rect(cx - 1, cy + 1 + b, 3, 1, INK);
  },
  boxer(S, team, f) { // an anemone in each claw, like pom-poms
    const cx = 16, cy = 13, b = f < 4 && f % 2 ? 1 : 0, jab = f === 5 ? 5 : f === 4 ? -3 : 0;
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) S.cap(cx + d * 4, cy + 1, cx + d * (9 - i * 2), cy + 5 + i * 0.7 - ((f + i + (d > 0 ? 1 : 0)) % 2 && f < 4 ? 1 : 0), 0.8, 0.7, team);
    for (const d of [-1, 1]) { const x = cx + d * 9 + (d > 0 ? jab : -jab * 0.4), y = cy - 4 - (d > 0 ? 0 : b); S.cap(cx + d * 5, cy - 1, x, y + 2, 1.2, 1.2, team);
      for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + f * 0.3; S.cap(x, y, x + Math.cos(a) * 4.6, y + Math.sin(a) * 4.4, 1, 0.9, 'pearl'); } S.ell(x, y, 2.6, 2.6, 'plum', { line: false }); }
    S.ell(cx, cy + b, 6.8, 4.8, team); for (const d of [-1, 1]) { S.cap(cx + d * 2.5, cy - 4 + b, cx + d * 2.5, cy - 6 + b, 1.5, 1.8, 'shell'); S.rect(cx + d * 2.5 - 0.5, cy - 7 + b, 2, 3, INK); }
    S.cap(cx - 5, cy - 9 + b, cx - 1.5, cy - 8 + b, 0.5, 0.5, INK, { line: false }); S.cap(cx + 5, cy - 9 + b, cx + 1.5, cy - 8 + b, 0.5, 0.5, INK, { line: false }); S.rect(cx - 1, cy + 2 + b, 3, 1, INK);
  },
  mantis(S, team, f) { // a mantis shrimp: striped tail, periscope eyes, two clubs
    const b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 8 : f === 4 ? -3 : 0, y = 16;
    S.poly([[1, y - 7], [6, y - 4], [6, y + 2], [1, y + 4]], 'gold'); for (let i = 0; i < 5; i++) S.ell(7 + i * 3.6, y - 1 - Math.sin(i / 4 * 3.14) * 2 + (i % 2 ? b : 0), 3.6, 4.2, i % 2 ? 'weed' : team);
    for (let i = 0; i < 4; i++) S.cap(9 + i * 3.4, y + 2, 8.6 + i * 3.4 + ((f + i) % 2 && f < 4 ? 1.4 : 0), y + 6, 0.7, 0.6, 'gold');
    S.ell(24, y - 5 + b, 4.6, 5, team); for (const d of [0, 4]) { S.cap(23 + d, y - 9 + b, 23.6 + d, y - 12 + b, 0.8, 0.8, team); S.ell(23.8 + d, y - 13 + b, 2.1, 2.1, 'plum'); S.rect(23.5 + d, y - 14 + b, 1, 2, '#ffffff'); }
    for (const d of [0, 4]) { S.cap(25, y - 3 + d * 0.6, 28 + r * 0.6, y - 4 + d, 1, 1.1, 'gold'); S.ell(29 + r * 0.75, y - 5 + d, 2.4, 2, 'coral'); }
  },
  decor(S, team, f) { // a decorator crab under a heap of weed and shells
    const cx = 14, cy = 17, b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 3 : 0;
    for (let i = 0; i < 3; i++) for (const d of [-1, 1]) S.cap(cx + d * 5, cy, cx + d * (11 - i * 2), cy + 4 + i * 0.7 - ((f + i + (d > 0 ? 1 : 0)) % 2 && f < 4 ? 1 : 0), 0.8, 0.7, team);
    for (const [x, h, w] of [[-7, 6, 1.5], [-4, 10, 1.7], [0, 8, 1.7], [4, 11, 1.7], [7, 5, 1.5]]) S.cap(cx + x, cy - 3 + b, cx + x + Math.sin(f * 1.57 + x) * 1.6, cy - 3 - h + b, w + 0.5, w * 0.6, 'weed');
    S.ell(cx, cy - 2 + b, 8.6, 5, 'weed'); S.ell(cx - 4, cy - 5 + b, 1.8, 1.7, 'coral'); S.ell(cx + 5, cy - 4 + b, 1.7, 1.6, 'gold');
    for (const d of [-1, 1]) { S.ell(cx + d * 2.6, cy - 2 + b, 1.9, 2, 'shell'); S.rect(cx + d * 2.6 - 0.5, cy - 3 + b, 2, 3, INK); S.ell(cx + d * 9.5 + (d > 0 ? r : 0), cy - 1 + b, 2.2, 2.1, team); }
  },
  hermit(S, team, f) {
    const cx = 13, by = 21, b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 3 : f === 4 ? -1 : 0;
    for (let i = 0; i < 3; i++) S.cap(cx + 2 + i * 2.5, by - 5, cx + 4 + i * 3.2, by - 1 - ((f + i) % 2 && f < 4 ? 1 : 0), 0.8, 0.6, team);
    S.cap(cx + 4, by - 6, cx + 8 + r, by - 6, 3, 2.8, team); S.ell(cx + 11 + r, by - 4 - (r > 0 ? 2 : 0), 3, 2.4, team); S.rect(cx + 12 + r, by - 5 - (r > 0 ? 2 : 0), 2, 1, INK);
    S.cap(cx + 7 + r, by - 9, cx + 7 + r, by - 11, 1.5, 1.7, 'shell'); S.rect(cx + 7 + r, by - 12, 2, 3, INK); S.put(cx + 7 + r, by - 12, '#ffffff');
    S.ell(cx - 2, by - 8 - b, 8, 6.8, 'gold'); S.ell(cx - 5, by - 12 - b, 5, 4.4, 'gold'); S.ell(cx - 7, by - 15 - b, 2.8, 2.4, 'gold');
    for (let i = 0; i < 9; i++) { S.put(cx - 6 + i, by - 6 - b - Math.round(Math.sin(i / 2.6) * 3), R.gold[0]); if (i < 6) S.put(cx - 8 + i, by - 12 - b - Math.round(Math.sin(i / 1.8) * 2), R.gold[0]); }
    S.rect(cx - 3, by - 3 - b, 6, 1, R.gold[0]);
  },
  bare(S, team, f) {
    const cx = 9, by = 15, b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 2 : 0;
    S.cap(cx - 2, by - 5 - b, cx - 6, by - 7, 2.6, 1.4, 'shell'); S.cap(cx - 6, by - 7, cx - 5, by - 10, 1.3, 0.9, 'shell');
    for (let i = 0; i < 3; i++) S.cap(cx - 1 + i * 2, by - 4, cx - 1 + i * 2.6, by - 1 - ((f + i) % 2 ? 1 : 0), 0.7, 0.5, team);
    S.ell(cx + 1, by - 5 - b, 4, 3.2, team); S.ell(cx + 5 + r, by - 4 - b, 2, 1.8, team);
    for (const d of [0, 3]) { S.cap(cx + d, by - 8 - b, cx + d, by - 9 - b, 1.2, 1.3, 'shell'); S.rect(cx + d, by - 10 - b, 1, 2, INK); }
  },
  star(S, team, f) {
    const cx = 12, cy = 12, a0 = -Math.PI / 2 + [0, 0.14, 0, -0.14, 0, 0][f], g = f === 5 ? 1.6 : f === 4 ? -1 : 0;
    const pts = []; for (let i = 0; i < 10; i++) { const a = a0 + i * Math.PI / 5, q = i % 2 ? 5.4 : 10.4 + g; pts.push([cx + Math.cos(a) * q, cy + 0.6 + Math.sin(a) * q]); }
    S.poly(pts, team); S.ell(cx, cy + 0.5, 5.2, 5, team, { line: false });
    for (let i = 0; i < 5; i++) { const a = a0 + i * Math.PI * 2 / 5; for (const q of [6, 8]) S.put(cx + Math.cos(a) * q, cy + 0.6 + Math.sin(a) * q, R[team][3]); }
    S.eye(cx - 3, cy - 1); S.eye(cx + 2, cy - 1); S.rect(cx - 1, cy + 3, 3, 1, INK); S.put(cx - 2, cy + 2, INK); S.put(cx + 2, cy + 2, INK); S.put(cx - 4, cy + 2, '#ffc2d4'); S.put(cx + 4, cy + 2, '#ffc2d4');
  },
  turtle(S, team, f) {
    const cx = 19, by = 28, b = f < 4 && f % 2 ? 1 : 0, r = f === 5 ? 5 : f === 4 ? -2 : 0, st = f < 4 ? [2, 0, -2, 0][f] : 0;
    S.cap(cx - 9, by - 7, cx - 11 - st, by - 2, 2.8, 2.2, 'weed'); S.cap(cx + 7, by - 7, cx + 8 + st, by - 2, 2.8, 2.2, 'weed');
    S.poly([[cx - 18, by - 5], [cx - 12, by - 9], [cx - 12, by - 5]], 'weed');
    S.cap(cx + 10, by - 9 - b, cx + 15 + r, by - 13 - b, 3, 3, 'weed'); S.ell(cx + 17 + r, by - 15 - b, 5, 4.4, 'weed');
    S.eye(cx + 18 + r, by - 17 - b); S.rect(cx + 17 + r, by - 13 - b, 4, 1, INK); S.rect(cx + 16 + r, by - 19 - b, 4, 1, INK);
    S.ell(cx - 1, by - 7 - b, 14.5, 3.2, 'shell');
    const top = []; for (let i = 0; i <= 14; i++) { const a = Math.PI + i / 14 * Math.PI; top.push([cx - 1 + Math.cos(a) * 14, by - 8 - b + Math.sin(a) * 15]); } S.poly(top, team);
    for (const [x, y, w] of [[-8, -11, 3], [-1, -14, 4], [6, -11, 3], [-5, -18, 2.4], [3, -18, 2.4]]) { S.ell(cx - 1 + x, by + y - b, w, w * 0.8, R[team][0], { line: false }); S.ell(cx - 1.6 + x, by + y - b - 0.6, w - 1, w * 0.8 - 0.8, team, { line: false }); }
  },
  gull(S, team, f) {
    const w = f ? 5 : -4, cx = 20, cy = 11;
    S.poly([[cx - 4, cy - 2], [cx - 17, cy - 2 + w], [cx - 12, cy + 1 + w * 0.5], [cx - 2, cy + 3]], 'rock'); S.poly([[cx + 4, cy - 2], [cx + 17, cy - 2 + w], [cx + 12, cy + 1 + w * 0.5], [cx + 2, cy + 3]], 'rock');
    S.ell(cx, cy + 1, 4.6, 6.4, 'shell'); S.ell(cx, cy - 5, 3.6, 3.4, 'shell'); S.poly([[cx - 1.5, cy - 4], [cx + 1.5, cy - 4], [cx, cy + 1]], 'gold'); S.rect(cx - 3, cy - 6, 2, 2, INK); S.rect(cx + 2, cy - 6, 2, 2, INK);
  },
  breakwater(S, team) {
    for (let i = 0; i < 6; i++) S.cap(7 + i * 10, 20, 10 + i * 10, 6 + (i * 7) % 4, 2.3, 1.9, 'wood');
    S.cap(4, 13, 62, 11, 2.7, 2.4, 'wood'); S.cap(5, 18, 61, 18, 2.6, 2.8, 'wood');
    for (const x of [14, 34, 52]) { S.rect(x, 9, 3, 11, R.shell[1]); S.rect(x, 9, 1, 11, R.shell[3]); S.rect(x + 3, 9, 1, 11, INK); }
    for (const [x, y] of [[8, 15], [25, 19], [44, 15], [57, 19]]) { S.ell(x, y, 2, 1.8, 'shell'); S.put(x, y, INK); }
    S.cap(33, 8, 33, 1, 0.6, 0.6, INK, { line: false }); S.poly([[34, 1], [42, 3], [34, 6]], team);
  }
};
/* The same pens at a larger scale, so bosses are bigger without fatter pixels. */
const big = (S, k) => ({ box: (x, y, w, h, r, o) => S.box(Math.round(x * k), Math.round(y * k), Math.round(w * k), Math.round(h * k), r, o), ell: (x, y, a, b, r, o) => S.ell(x * k, y * k, a * k, b * k, r, o), cap: (a, b, c, d, r, q, m, o) => S.cap(a * k, b * k, c * k, d * k, r * k, q * k, m, o), poly: (p, r, o) => S.poly(p.map(v => [v[0] * k, v[1] * k]), r, o),
  rect: (x, y, w, h, c) => S.rect(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)), c), put: (x, y, c) => S.rect(Math.round(x * k), Math.round(y * k), 1, 1, c), eye: (x, y) => { const X = Math.round(x * k), Y = Math.round(y * k); S.rect(X, Y, 3, 5, INK); S.rect(X, Y, 2, 2, '#ffffff'); } });
Object.assign(DRAW, {
  bmudge(S, team, f) { const B = big(S, 1.7); DRAW.limpet(B, team, f); // moustache and a barnacle crown
    B.cap(18, 19.4, 21, 20.4, 0.9, 0.5, 'shell'); B.cap(24, 19.4, 27, 20.4, 0.9, 0.5, 'shell'); for (const [x, y] of [[8, 12], [13, 8.5], [18, 10.5]]) { B.ell(x, y, 1.7, 1.5, 'shell'); B.rect(x - 0.4, y - 0.4, 0.8, 0.8, INK); } },
  bbrack(S, team, f) { const B = big(S, 1.45); DRAW.oldclaw(B, team, f); // captain's hat and an eye patch
    B.poly([[11.5, 10], [13.5, 4.5], [20, 1.5], [26.5, 4.5], [28.5, 10], [20, 8]], 'plum'); B.cap(12.5, 10, 27.5, 10, 1, 1, 'gold'); B.ell(20, 5.6, 1.7, 1.7, 'pearl'); B.rect(21.5, 11, 4.4, 4, INK); B.cap(16, 9.5, 22, 12, 0.35, 0.35, INK, { line: false }); },
  bgale(S, team, f) { const B = big(S, 1.45); DRAW.bird(B, team, f); // rain bonnet and shawl
    B.ell(22.5, 3.2, 5, 2.9, 'gold'); B.cap(17.5, 5, 28.5, 5, 1.1, 0.9, 'gold'); B.cap(19.5, 6, 21, 10.5, 0.8, 0.8, 'gold'); B.poly([[17, 11], [25, 12], [22, 17.5]], team); },
  bocta(S, team, f) { // an octopus queen: arms that curl, a pearl crown and a sash in her side's color
    const B = big(S, 1.5), cx = 22, cy = 17, b = f < 4 && f % 2 ? 1 : 0, reach = f === 5 ? 1 : f === 4 ? -1 : 0;
    for (const [i, d, w, h] of [[0, -1, 17, 11], [1, 1, 17, 11], [2, -1, 11, 16], [3, 1, 11, 16], [4, -1, 4, 17], [5, 1, 4, 17]]) {
      const s = Math.sin(f * 1.57 + i * 1.3) * (f < 4 ? 1.3 : 0), up = i < 2 && reach ? reach * 9 : 0, x = cx + d * w, y = cy + h - up + s * 0.5;
      B.cap(cx + d * w * 0.35, cy + 6 + b, cx + d * w * 0.85, y, 3, 2.1, 'plum'); B.cap(cx + d * w * 0.85, y, x + d * 1.5, y - 3 - Math.max(0, up) * 0.4 + s, 2, 1.1, 'plum');
      for (let k = 0; k < 3; k++) { const t = 0.35 + k * 0.25; B.rect(cx + d * w * (0.35 + 0.5 * t), cy + 6 + b + (y - cy - 6 - b) * t + 0.4, 1, 1, R.pearl[1]); }
    }
    B.ell(cx, cy - 3 + b, 11, 10.5, 'plum'); B.ell(cx, cy + 5 + b, 8.4, 5, 'plum', { line: false });
    B.cap(cx - 7.5, cy + 7.5 + b, cx + 7.5, cy + 7.5 + b, 1.5, 1.5, team); B.ell(cx, cy + 7.8 + b, 1.8, 1.7, 'gold');
    B.ell(cx - 6, cy - 6 + b, 1.6, 1.2, R.plum[3], { line: false }); B.ell(cx - 7.4, cy - 2.6 + b, 0.9, 0.8, R.plum[3], { line: false });
    for (const d of [-1, 1]) { B.ell(cx + d * 4, cy + 0.5 + b, 2.9, 3, 'shell'); B.rect(cx + d * 4 - 0.6, cy - 0.3 + b, 1.8, 2.6, INK); B.cap(cx + d * 1.6, cy - 3.4 + b, cx + d * 6.8, cy - 4.8 + b, 0.7, 0.7, INK, { line: false }); }
    B.cap(cx - 1.6, cy + 4.9 + b, cx + 1.6, cy + 4.9 + b, 0.5, 0.5, INK, { line: false });
    B.poly([[cx - 7, cy - 11 + b], [cx - 8, cy - 16.5 + b], [cx - 4, cy - 13.4 + b], [cx, cy - 16.8 + b], [cx + 4, cy - 13.4 + b], [cx + 8, cy - 16.5 + b], [cx + 7, cy - 11 + b]], 'gold');
    for (const x of [-8, 0, 8]) B.ell(cx + x, cy - 15.6 + b, 1.2, 1.2, 'pearl');
  }
});
const SIZE = { bocta: [66, 56], bmudge: [50, 41], bbrack: [61, 56], bgale: [60, 45],  nipper: [27, 20], squirt: [19, 22], limpet: [29, 23], runner: [31, 22], urchin: [27, 26], eel: [30, 21], oldclaw: [42, 38], fiddler: [40, 30], breakwater: [66, 24], hermit: [30, 23], sponge: [30, 26], boxer: [34, 22], mantis: [38, 25], decor: [30, 25], bare: [18, 17], star: [24, 25], turtle: [46, 31], gull: [41, 22] };
const cache = new Map();
function sprite(type, side, f, flip, white, k) {
  const key = type + side + f + (flip ? 'l' : 'r') + (white ? 'w' : '') + (k > 1 ? k : '');
  let c = cache.get(key);
  if (!c) { const S = sheet(...SIZE[type].map(v => Math.ceil(v * (k || 1)))); DRAW[type](k > 1 ? big(S, k) : S, TEAM[side], f); c = S.canvas(flip, white ? u32('#fff6e0') : 0); cache.set(key, c); }
  return c;
}

/* A one-pixel rim outside the plum outline, so a crowd still shows who belongs to whom. Two pixels wider and taller than the sprite. */
function rim(type, side, f, flip, k, c) {
  const key = 'rim' + type + side + f + (flip ? 'l' : 'r') + (k > 1 ? k : '') + c; let o = cache.get(key); if (o) return o;
  const s = sprite(type, side, f, flip, false, k), t = document.createElement('canvas'), q = t.getContext('2d'); o = document.createElement('canvas'); o.width = t.width = s.width + 2; o.height = t.height = s.height + 2;
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) q.drawImage(s, x, y); q.globalCompositeOperation = 'source-in'; q.fillStyle = c; q.fillRect(0, 0, t.width, t.height); o.getContext('2d').drawImage(t, 0, 0); cache.set(key, o); return o;
}

/* Castles: front view, 110 x 62, sand towers that gain wings with each growth. */
function castle(side, tier, hurtLevel) {
  const key = 'castle' + side + tier + hurtLevel; if (cache.has(key)) return cache.get(key);
  const S = sheet(112, 66), T = TEAM[side], G = 60;
  const flag = (x, y) => { S.rect(x, y - 8, 1, 9, INK); S.poly([[x + 1, y - 8], [x + 8, y - 6], [x + 1, y - 3]], T); };
  const tower = (x, w, h, flagged) => {
    S.tube(x, G - h, w, h, 'sand');
    S.tube(x - 1, G - h - 2, w + 2, 4, 'sand');
    for (let i = 0; i < w + 2; i += 4) S.box(x - 1 + i, G - h - 5, 2, 3, 'sand');
    for (let y = G - h + 6; y < G - 3; y += 5) for (let i = (y % 2) * 3 + 2; i < w - 2; i += 6) S.rect(x + i, y, 3, 1, R.sand[0]);
    if (flagged) flag(x + (w >> 1), G - h - 5);
  };
  const win = (x, y) => { S.rect(x, y, 3, 5, INK); S.rect(x + 1, y - 1, 1, 1, INK); };
  S.ell(56, G, 26 + tier * 9, 5, 'sand', { grain: 0.5 });
  if (tier >= 2) { for (let i = 0; i < 9; i++) { const x = 9 + i * 12 - (i > 4 ? 2 : 0); S.cap(x, G + 1, x + (i % 2), G - 13 - (i * 5) % 4, 2.6, 2, 'wood'); } S.cap(6, G - 6, 106, G - 6, 1.5, 1.5, 'wood'); }
  if (tier >= 2) { tower(12, 14, 25, true); tower(86, 14, 25, true); win(17, G - 17); win(92, G - 17); }
  if (tier >= 1) { tower(27, 15, 27 + tier * 2); tower(70, 15, 27 + tier * 2); win(33, G - 20 - tier); win(76, G - 20 - tier); S.ell(34.5, G - 9, 3.4, 3.2, 'shell'); S.ell(77.5, G - 9, 3.4, 3.2, 'shell'); S.rect(34, G - 11, 1, 5, R.shell[0]); S.rect(77, G - 11, 1, 5, R.shell[0]); }
  const h = 27 + tier * 5;
  tower(43, 26, h, tier < 3);
  if (tier >= 3) { S.ell(56, G - h - 7, 8.5, 8, 'pearl'); S.cap(47, G - h - 2, 65, G - h - 2, 1.6, 1.6, T); S.rect(52, G - h - 12, 2, 2, '#ffffff'); }
  win(49, G - h + 9); win(60, G - h + 9);
  S.ell(56, G - 6, 6.5, 8, T); S.ell(56, G - 5, 4.6, 6.4, INK, { line: false }); S.rect(48, G - 1, 17, 4, R.sand[1]); S.rect(48, G - 1, 17, 1, R.sand[2]);
  if (hurtLevel) for (let k = 0; k < hurtLevel * 4; k++) { // cracks and slumped sand
    const half = [10, 26, 40, 40][tier]; let x = 56 - half + (k * 37) % (half * 2), y = G - 24 + (k * 11) % 12; for (let i = 0; i < 7; i++) { S.put(x, y, INK); y++; x += ((k + i) * 7 % 3) - 1; if (i % 3 === 0) S.put(x + 1, y, R.sand[0]); }
  }
  const c = S.canvas(); cache.set(key, c); return c;
}

/* The low wall in front of a castle, 124 x 15. It runs the width of the lane, so you can see where attackers stop and what they hit. */
function wall(side, hurtLevel) {
  const key = 'wall' + side + hurtLevel; if (cache.has(key)) return cache.get(key);
  const S = sheet(124, 16), T = TEAM[side];
  S.box(3, 4, 118, 9, 'sand'); for (let x = 9; x < 112; x += 7) S.box(x, 1, 4, 4, 'sand');
  for (let y = 7; y < 12; y += 3) for (let x = 12 + (y % 2) * 4; x < 110; x += 9) S.rect(x, y, 4, 1, R.sand[0]);
  for (const x of [1, 114]) { S.box(x, 1, 9, 13, 'sand'); S.box(x + 2, 4, 5, 6, T); }
  for (let k = 0; k < Math.min(3, hurtLevel) * 3; k++) { let x = 14 + (k * 41) % 94; for (let y = 5; y < 12; y++) { S.put(x, y, INK); x += ((k + y) * 7 % 3) - 1; } }
  const c = S.canvas(); cache.set(key, c); return c;
}

function bit(name) {
  if (cache.has(name)) return cache.get(name);
  const S = sheet(11, 11);
  if (name === 'shell0') { S.poly([[5.5, 9], [1, 4], [3, 1.4], [8, 1.4], [10, 4]], 'coral'); S.rect(5, 3, 1, 5, R.coral[3]); S.put(3, 4, R.coral[3]); S.put(7, 4, R.coral[3]); }
  if (name === 'shell1') { S.cap(3, 8, 8, 3, 2.4, 1, 'gold'); S.put(4, 6, R.gold[0]); S.put(6, 6, R.gold[0]); S.put(6, 4, R.gold[0]); }
  if (name === 'shell2') { S.ell(5.5, 5.5, 3.8, 3.4, 'pearl'); S.put(5, 5, R.pearl[0]); S.put(6, 6, R.pearl[0]); S.put(6, 4, R.pearl[0]); }
  if (name === 'pearl') { S.ell(5.5, 5.5, 4.2, 4.2, 'pearl'); S.rect(3, 3, 2, 2, '#ffffff'); }
  if (name === 'star' || name === 'nostar') { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 2.3 : 5; pts.push([5.5 + Math.cos(a) * q, 6 + Math.sin(a) * q]); } S.poly(pts, name === 'star' ? 'gold' : 'empty'); }
  if (name === 'heart') { S.poly([[5.5, 9], [1, 4.5], [2.5, 2], [5.5, 4], [8.5, 2], [10, 4.5]], 'coral'); }
  if (name === 'dollar') { S.ell(5.5, 5.5, 4.4, 4.2, 'shell'); for (const [x, y] of [[5, 2], [2, 4], [8, 4], [3, 8], [7, 8]]) S.rect(x, y, 1, 1, R.shell[0]); S.rect(5, 5, 1, 1, R.brown[1]); S.put(5, 3, R.shell[0]); S.put(3, 5, R.shell[0]); S.put(7, 5, R.shell[0]); }
  if (name === 'pebble') { S.ell(5.5, 5.5, 3.2, 2.8, 'rock'); }
  if (name === 'drop') { S.ell(5.5, 5.5, 2, 2, 'water'); }
  const c = S.canvas(); cache.set(name, c); return c;
}

/* Banded gold logo from hand-set 5x7 letters. */
const GLYPH = { W: '1000110001100011010110101110111000 1'.replace(' ', ''), R: '11110100011000111110101001001010001', A: '01110100011000111111100011000110001', C: '01111100001000010000100001000001111',
  K: '10001100101010011000101001001010001', L: '10000100001000010000100001000011111', I: '11111001000010000100001000010011111', N: '10001110011010110011100011000110001', E: '11111100001000011110100001000011111',
  G: '01111100001000010011100011000101111', O: '01110100011000110001100011000101110', F: '11111100001000011110100001000010000', B: '11110100011000111110100011000111110' };
function logo(word, k) {
  const n = word.length, S = sheet(n * 6 * k + 6, 7 * k + 8), on = (ci, x, y) => word[ci] !== ' ' && GLYPH[word[ci]][y * 5 + x] === '1';
  const each = fn => { for (let c = 0; c < n; c++) for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) if (on(c, x, y)) fn(2 + (c * 6 + x) * k, 2 + y * k + (c % 2), y); };
  each((x, y) => S.rect(x - 1, y - 1, k + 2, k + 5, INK));
  each((x, y) => S.rect(x, y + k, k, 2, R.coral[0]));
  each((x, y, r) => { S.rect(x, y, k, k, r < 2 ? '#fffbe6' : r < 5 ? '#ffe27a' : '#ffb02e'); if (r === 2 || r === 5) for (let i = 0; i < k; i++) if ((x + i) % 2) S.put(x + i, y, r === 2 ? '#fffbe6' : '#ffe27a'); });
  return S.canvas();
}
/* The captains: a creature with a hat of its own. */
const HATS = {
  pip(S) { S.poly([[9, 7], [18, 7], [17, 2], [10, 2]], 'shell'); S.rect(9, 5, 9, 2, R.teal[1]); S.cap(7, 8, 20, 8, 0.8, 0.8, 'shell'); },
  bea(S) { S.poly([[4, 9], [14, 9], [12.5, 2], [5.5, 2]], 'gold'); S.cap(3, 9.5, 15, 9.5, 0.9, 0.9, 'gold'); S.rect(5, 6, 8, 2, R.coral[1]); },
  shelly(S) { S.ell(37, 13, 4.4, 3, 'pearl'); S.ell(39, 10.5, 2, 1.6, 'coral'); S.ell(34, 11, 1.8, 1.6, 'gold'); S.cap(31, 15.5, 43, 15.5, 0.8, 0.8, 'pearl'); },
  mo(S) { S.poly([[14, 9], [25, 9], [23, 3], [16, 3]], 'weed'); S.rect(15, 6, 9, 2, R.gold[1]); S.cap(12, 9.5, 27, 9.5, 0.9, 0.9, 'weed'); },
  gus(S) { S.poly([[13, 9], [13, 2], [17, 6], [20.5, 0.5], [24, 6], [28, 2], [28, 9]], 'gold'); S.rect(20, 5, 2, 2, R.coral[1]); }
};
const FACES = { pip: 'nipper', bea: 'squirt', shelly: 'turtle', mo: 'hermit', gus: 'oldclaw' };
function captain(id, f) {
  const key = 'captain ' + id + (f || 0); if (cache.has(key)) return cache.get(key); const face = FACES[id], [w, h] = SIZE[face], up = 7, body = sprite(face, 0, f || 0), S = sheet(w, h + up), c = document.createElement('canvas'); c.width = w; c.height = h + up;
  HATS[id](S); const g = c.getContext('2d'); g.drawImage(body, 0, up); g.drawImage(S.canvas(), 0, f % 2 ? 1 : 0); cache.set(key, c); return c;
}
/* Things left on the sand at the edges of a beach. */
function prop(name) {
  const key = 'prop ' + name; if (cache.has(key)) return cache.get(key); const [w, h] = { pail: [20, 22], spade: [12, 24], ball: [18, 18], towel: [22, 34], lamp: [15, 34], rock: [26, 20], bottle: [32, 17] }[name], S = sheet(w, h);
  if (name === 'pail') { S.poly([[3, 8], [17, 8], [15, 21], [5, 21]], 'coral'); S.ell(10, 8, 7, 2.4, 'sand'); S.rect(5, 13, 10, 2, R.coral[3]); for (let i = 0; i < 9; i++) S.put(4 + i * 1.5, 6 - Math.round(Math.sin(i / 8 * 3.14) * 5), INK); }
  if (name === 'spade') { S.cap(6, 3, 6, 13, 1.2, 1.2, 'wood'); S.cap(3.5, 2.5, 8.5, 2.5, 1.4, 1.4, 'gold'); S.poly([[2.5, 12], [9.5, 12], [9.5, 19], [6, 23], [2.5, 19]], 'teal'); }
  if (name === 'ball') { S.ell(9, 9, 7.4, 7.4, 'shell'); for (let y = 2; y < 16; y++) for (let x = 2; x < 16; x++) { const a = x - 8.5, b = y - 8.5; if (a * a + b * b < 46 && Math.floor((Math.atan2(b, a) + 3.3) / 1.05) % 2) S.put(x, y, R.coral[a + b < -3 ? 2 : a + b > 6 ? 0 : 1]); } S.rect(8, 8, 2, 2, '#ffffff'); }
  if (name === 'towel') { S.box(2, 2, 17, 29, 'shell'); for (let y = 5; y < 29; y += 6) S.rect(2, y, 17, 3, R.teal[1]); }
  if (name === 'lamp') { S.cap(7.5, 14, 7.5, 32, 1.3, 1.3, 'wood'); S.box(4, 5, 7, 9, 'gold'); S.rect(6, 7, 3, 5, '#ffffff'); S.poly([[2.5, 5.5], [7.5, 1.5], [12.5, 5.5]], 'plum'); }
  if (name === 'bottle') { S.cap(8, 9, 19, 9, 6.4, 6.4, 'water'); S.cap(23, 9, 26, 9, 2.6, 2.4, 'water'); S.box(27, 7, 3, 5, 'wood'); S.rect(7, 8, 10, 6, R.sand[1]); S.rect(7, 5, 3, 4, R.sand[2]); S.rect(14, 5, 3, 4, R.sand[2]); S.rect(11, 6, 2, 3, R.sand[2]); S.rect(11, 11, 2, 3, INK); S.rect(6, 4, 9, 1, '#ffffff'); S.rect(4, 6, 1, 4, '#ffffff'); }
  if (name === 'rock') { S.ell(10, 13, 8.5, 6, 'rock'); S.ell(19, 15, 5, 4, 'rock'); S.ell(7, 10, 2, 1, 'weed', { line: false }); S.rect(12, 16, 4, 1, R.weed[1]); }
  const c = S.canvas(); cache.set(key, c); return c;
}
/* The giant beach ball, in eight turns of a roll. r is its radius on the beach. */
function roller(r, turn) {
  r = Math.round(r); const key = 'roller ' + r + turn; if (cache.has(key)) return cache.get(key); const n = r * 2 + 4, S = sheet(n, n), m = n / 2; S.ell(m, m, r, r, 'shell');
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = x + 0.5 - m, b = y + 0.5 - m, q = Math.hypot(a, b); if (q > r - 0.7) continue; const w = Math.floor((Math.atan2(b, a) + 6.283 + turn * Math.PI / 12) / (Math.PI / 3)) % 3; if (w && q > r * 0.2) S.put(x, y, R[w > 1 ? 'coral' : 'teal'][a + b < -r * 0.5 ? 3 : a + b > r * 0.7 ? 1 : 2]); }
  const c = S.canvas(); cache.set(key, c); return c;
}
/* Solid eight-tooth gear, a real gear and not a sun. */
function icon(name, size) {
  const S = sheet(15, 15);
  if (name === 'wave') { for (let i = 0; i < 2; i++) for (let x = 1; x < 14; x++) { const y = 5 + i * 5 + Math.round(Math.sin(x * 0.95) * 1.4); S.rect(x, y, 1, 3, R.water[i ? 0 : 1]); S.put(x, y, '#ffffff'); } }
  if (name === 'crown') { S.poly([[2, 12], [2, 4], [5.5, 7.5], [7.5, 2.5], [9.5, 7.5], [13, 4], [13, 12]], 'gold'); }
  if (name === 'pause') { S.rect(4, 3, 3, 9, INK); S.rect(9, 3, 3, 9, INK); }
  if (name === 'pockets') { S.ell(7.5, 9, 5, 4.6, 'brown'); S.cap(5, 4, 10, 4, 1.3, 1.3, 'gold'); S.rect(7, 7, 2, 4, R.gold[2]); }
  if (name === 'cork') { S.cap(2.5, 5, 12.5, 5, 1.8, 1.8, 'wood'); S.cap(2.5, 10, 12.5, 10, 1.8, 1.8, 'wood'); S.rect(6, 2, 2, 11, R.shell[2]); }
  if (name === 'boots') { S.cap(5, 3, 5, 10, 2, 2, 'weed'); S.cap(5, 11, 10.5, 11, 1.9, 1.7, 'weed'); }
  if (name === 'nose') { S.poly([[7.5, 13], [1.5, 6], [4, 2], [11, 2], [13.5, 6]], 'coral'); S.rect(7, 4, 1, 7, R.coral[3]); S.put(4, 5, R.coral[3]); S.put(10, 5, R.coral[3]); }
  if (name === 'spout') { S.cap(3, 11, 8, 6, 2.4, 1.8, 'gold'); for (const [x, y] of [[11, 3], [13, 5], [10, 1]]) S.rect(x, y, 2, 2, R.water[1]); }
  if (name === 'drum') { S.tube(3, 5, 9, 7, 'coral'); S.ell(7.5, 5, 4.8, 2, 'shell'); S.rect(4, 9, 1, 2, R.gold[2]); S.rect(7, 9, 1, 2, R.gold[2]); S.rect(10, 9, 1, 2, R.gold[2]); }
  if (name === 'mend') { S.poly([[3, 5], [12, 5], [10.5, 13], [4.5, 13]], 'teal'); S.ell(7.5, 5, 4.5, 1.6, 'sand'); S.cap(4, 3.5, 7.5, 1.6, 0.4, 0.4, INK, { line: false }); S.cap(7.5, 1.6, 11, 3.5, 0.4, 0.4, INK, { line: false }); }
  if (name === 'ball') { S.ell(7.5, 7.5, 5.6, 5.6, 'shell'); for (let y = 2; y < 13; y++) for (let x = 2; x < 13; x++) { const a = x - 7, b = y - 7; if (a * a + b * b < 27 && Math.floor((Math.atan2(b, a) + 3.3) / 1.05) % 2) S.put(x, y, R.coral[a + b < -3 ? 2 : 1]); } }
  if (name === 'whistle') { S.cap(2.5, 5, 8, 5, 1.8, 1.8, 'gold'); S.ell(9.5, 8.6, 4.2, 4.2, 'gold'); S.rect(8, 7, 3, 3, INK); S.rect(5, 4, 2, 2, INK); S.cap(13, 3, 13.5, 1.5, 0.4, 0.4, 'coral', { line: false }); }
  if (name === 'snack') { S.poly([[3.5, 7], [11.5, 7], [7.5, 14]], 'wood'); S.ell(7.5, 5.4, 4.4, 3.8, 'coral'); S.rect(5, 3, 2, 1, '#ffffff'); S.rect(9, 5, 1, 2, R.gold[2]); S.rect(6, 6, 2, 1, R.teal[2]); }
  if (name === 'moon') { S.ell(7, 7.5, 5.6, 5.6, 'gold'); for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) { const a = x + 0.5 - 10.5, b = y + 0.5 - 6; if (a * a + b * b < 17) S.clear(x, y); } }
  if (name === 'castle') { S.box(3, 6, 9, 7, 'sand'); S.box(2, 3, 3, 4, 'sand'); S.box(6, 3, 3, 4, 'sand'); S.box(10, 3, 3, 4, 'sand'); S.rect(6, 9, 3, 4, INK); }
  return S.canvas();
}

root.Art = { INK, R, TEAM, SIZE, BAYER, sheet, sprite, rim, castle, wall, bit, prop, roller, captain, logo, icon, u32, hex };
})(window);
