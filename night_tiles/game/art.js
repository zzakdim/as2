/* Night Tiles pixel art, drawn by code: tiles, charms, guests and the tea house. The pen (sheet) is the studio's, shared with
   Wrackline: a 1 px plum outline and four tones lit from the top left. */
(function (root) {
'use strict';
const INK = '#2a1a2e';
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const u32 = h => { const c = hex(h); return (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0; };
/* dark, base, light, glint */
const R = {
  red:   ['#8f2038', '#d8404a', '#f4796a', '#ffc3a0'], rose: ['#a84a72', '#e2799a', '#f7aebf', '#ffe0e4'],
  gold:  ['#b9701c', '#f5a52a', '#ffd65c', '#fff6c4'], cream: ['#c3a48e', '#efe0c8', '#fff6e2', '#ffffff'],
  jade:  ['#17564a', '#2f9272', '#6fcf9c', '#cdf5d0'], leaf: ['#2c6332', '#57a043', '#97cf62', '#dcf2a0'],
  blue:  ['#234a86', '#3f7fc4', '#7db9ea', '#d3efff'], night: ['#1b1838', '#332f63', '#544f94', '#8d8acb'],
  plum:  ['#43204f', '#7a3f86', '#ad6cb8', '#e0afe2'], wood: ['#5d3528', '#96603c', '#c48f58', '#ecc98f'],
  steel: ['#4d4a66', '#827f9c', '#b7b4ca', '#eceaf4'], ink: ['#1d1424', '#3a2c44', '#5c4c68', '#8c7c98'],
  tea:   ['#5b3a1c', '#9a6a2c', '#c99a4a', '#efd28a'], pearl: ['#a392c4', '#d8cdea', '#f5effc', '#ffffff'],
  skin1: ['#c4806a', '#f0b592', '#fcd4b4', '#ffeeda'], skin2: ['#8d5540', '#c98a62', '#e4ad83', '#f8d3ad'], skin3: ['#5a3430', '#8d5a46', '#b07a5c', '#d8a684'],
  grey:  ['#7f7a8c', '#b5b0bd', '#dcd8de', '#ffffff'], ghost: ['#5f8fb0', '#a4d2e4', '#d6f1f6', '#ffffff']
};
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
    w, h, buf, put: (x, y, c) => put(x, y, u32(c)),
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


const cache = new Map();
const keep = (key, make) => { let c = cache.get(key); if (!c) cache.set(key, c = make()); return c; };
/* rows of '#' stamped in one colour */
const stamp = (S, x, y, rows, c) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.' && r[i] !== ' ') S.put(x + i, y + j, c); });

/* ---------- glyphs, set by hand ---------- */
const NUMS = [
  ['...........', '...........', '...........', '###########', '...........', '...........', '...........'],
  ['...........', '..#######..', '...........', '...........', '...........', '###########', '...........'],
  ['.#########.', '...........', '...........', '..#######..', '...........', '...........', '###########'],
  ['###########', '#...#.#...#', '#...#.#...#', '#..##.#...#', '#.##..####.'.replace(/.$/, '#'), '#.........#', '###########'],
  ['.#########.', '....#......', '....#......', '.########..', '...#...#...', '...#...#...', '###########'],
  ['.....#.....', '.....##....', '###########', '...........', '...#...#...', '..##...##..', '##.......##'],
  ['....#......', '....#...###', '....#####..', '#####......', '....#......', '....#.....#', '....#######'],
  ['....#.#....', '....#.#....', '...##.#....', '...#..##...', '..##...#...', '.##....##..', '##......###'],
  ['....#......', '....#......', '.########..', '....#..#...', '...##..#...', '..##...#..#', '###....####']
];
const WAN = ['...#...#...', '###########', '...#...#...', '.#########.', '.#...#...#.', '.#########.', '.#...#...#.', '.#########.', '.....#.....', '###########', '#....#..#.#', '#.######..#', '#.........#'];
const BIG = {
  27: ['......#......', '#############', '......#......', '..#########..', '..#...#...#..', '..#########..', '..#...#...#..', '..#########..', '......#......', '....#####....', '...#..#..#...', '.##...#...##.', '#.....#.....#', '......#......'],
  28: ['......#......', '#############', '......#......', '......#......', '.###########.', '.#...#.#...#.', '.#..#...#..#.', '.#.#######.#.', '.#....#....#.', '.#.#######.#.', '.#....#....#.', '.#....#....#.', '.#....#..###.'],
  29: ['#############', '....#...#....', '....#...#....', '.###########.', '.#..#...#..#.', '.#..#...#..#.', '.#..#...#..#.', '.#.#....##.#.', '.##........#.', '.#.........#.', '.#.........#.', '.###########.', '.#.........#.'],
  30: ['....#...#....', '....#...#....', '....#...#..##', '#####...###..', '....#...#....', '....#...#....', '....#...#....', '....#...#....', '....#...#....', '..###...#...#', '###.#...#...#', '....#...#####'],
  31: ['......#......', '......#......', '#############', '#.....#.....#', '#.....#.....#', '#.....#.....#', '#.....#.....#', '#############', '......#......', '......#......', '......#......', '......#......', '......#......'],
  32: ['.#####.#..#..', '.....#..##..#', '..#.#...#.##.', '...#.....#...', '.##.#####.##.', '#...........#', '.####.####...', '....#.#..#..#', '.####.#..####', '.#....#......', '.####.#####..', '....#..#..#..', '....#...##...', '..##..##..##.']
};
const DIGIT = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '##.', '..#', '##.'], 6: ['.##', '#..', '###', '#.#', '###'], 7: ['###', '..#', '.#.', '.#.', '.#.'], 8: ['###', '#.#', '###', '#.#', '###'], 9: ['###', '#.#', '###', '..#', '##.'],
  E: ['###', '#..', '##.', '#..', '###'], S: ['.##', '#..', '.#.', '..#', '##.'], W: ['#.#.#', '#.#.#', '#.#.#', '#.#.#', '.#.#.'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'] };

/* ---------- tiles: 24 x 36, the number or wind letter is printed on the front lip ---------- */
const TW = 24, TH = 36;
const FACE = { '': ['#fff8e6', '#f1e2ca', '#d3bda6'], jade: ['#d8f7d6', '#a9e3b8', '#6bb890'], gold: ['#fff2ad', '#ffdc66', '#dba23a'], lacquer: ['#ffdccf', '#f9b3a4', '#cf6f68'], glass: ['#ecfbff', '#c4e8f4', '#86bdd6'] };
const LIP = { '': ['#1f7a5c', '#35a077', '#0f4c3d'], jade: ['#0f8a62', '#4fd49a', '#075038'], gold: ['#b46a10', '#f5a52a', '#7c4308'], lacquer: ['#a3263a', '#e2525a', '#651428'], glass: ['#3d86ad', '#8fd0ea', '#245a7a'] };
const RED = '#c22a3a', GREEN = '#1f8050', BLUE = '#2459a6';
function dot(S, x, y, c, big) { // 5x5 or 6x6 coin with a pale centre
  if (big) { stamp(S, x, y, ['.####.', '######', '######', '######', '######', '.####.'], c); stamp(S, x + 2, y + 2, ['##', '##'], '#fff8e6'); S.put(x + 1, y + 1, '#ffffff'); }
  else { stamp(S, x, y, ['.###.', '#####', '#####', '#####', '.###.'], c); S.put(x + 2, y + 2, '#fff8e6'); S.put(x + 1, y + 1, '#ffffff'); }
}
function face(S, k) {
  const s = Rules.suit(k), n = Rules.rank(k);
  if (s === 0) {
    if (n === 1) { const c = [12, 14.5]; for (let y = 4; y < 26; y++) for (let x = 2; x < 22; x++) { const d = Math.hypot(x + 0.5 - c[0], y + 0.5 - c[1]); if (d < 8.6) S.put(x, y, d > 6.6 ? GREEN : d > 5.4 ? '#fff8e6' : d > 2.6 ? RED : d > 1.4 ? '#fff8e6' : RED); } for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; S.put(c[0] + Math.cos(a) * 4, c[1] + Math.sin(a) * 4, '#ffd0b8'); } return; }
    const A = 3, B = 9, C = 15, L = { 2: [[9, 5, GREEN], [9, 18, BLUE]], 3: [[3, 3, BLUE], [9, 11, RED], [15, 20, GREEN]], 4: [[4, 5, BLUE], [14, 5, GREEN], [4, 18, GREEN], [14, 18, BLUE]], 5: [[3, 3, BLUE], [15, 3, GREEN], [9, 11, RED], [3, 20, GREEN], [15, 20, BLUE]], 6: [[4, 3, GREEN], [14, 3, GREEN], [4, 12, RED], [14, 12, RED], [4, 20, RED], [14, 20, RED]] }[n];
    if (L) { for (const [x, y, c] of L) dot(S, x, y, c, true); return; }
    if (n === 7) { [[3, 2], [10, 5], [16, 8]].forEach(p => dot(S, p[0], p[1], GREEN)); [[5, 15], [14, 15], [5, 21], [14, 21]].forEach(p => dot(S, p[0], p[1], RED)); }
    if (n === 8) for (let i = 0; i < 8; i++) dot(S, i % 2 ? 14 : 5, 3 + (i >> 1) * 6, BLUE);
    if (n === 9) for (let i = 0; i < 9; i++) dot(S, 3 + (i % 3) * 7 - (i % 3 === 2 ? 1 : 0), 4 + Math.floor(i / 3) * 8, [BLUE, RED, GREEN][Math.floor(i / 3)]);
    return;
  }
  if (s === 1) {
    if (n === 1) { S.ell(12, 17, 6, 5.4, 'leaf'); S.ell(15.4, 9.6, 3.8, 3.6, 'leaf'); S.poly([[19, 9], [22, 10.4], [19, 11.6]], 'gold'); S.rect(15, 8, 2, 2, INK); S.put(15, 8, '#ffffff'); S.poly([[7, 15], [1.5, 9], [3, 18]], 'red'); S.cap(9, 16, 14, 18, 1.8, 1, 'jade'); S.rect(10, 23, 1, 3, INK); S.rect(14, 23, 1, 3, INK); return; }
    const st = (x, y, h, c) => { const q = c === RED ? ['#8f2038', RED, '#f4796a'] : c === BLUE ? ['#17356e', BLUE, '#7db9ea'] : ['#0f5236', GREEN, '#6fcf8a']; S.rect(x, y, 4, h, q[1]); S.rect(x + 1, y + 1, 1, h - 2, q[2]); S.rect(x + 3, y, 1, h, q[0]); const m = y + (h >> 1); S.rect(x, m, 4, 1, q[0]); if (h > 7) { S.put(x, y, q[2]); } S.rect(x, y + h - 1, 4, 1, q[0]); };
    const L = { 2: [[10, 3, 11], [10, 15, 11]], 3: [[10, 3, 11], [5, 15, 11], [15, 15, 11]], 4: [[5, 3, 11], [15, 3, 11], [5, 15, 11], [15, 15, 11]], 5: [[4, 3, 10], [16, 3, 10], [10, 9, 11, RED], [4, 16, 10], [16, 16, 10]], 6: [[4, 3, 11], [10, 3, 11], [16, 3, 11], [4, 15, 11], [10, 15, 11], [16, 15, 11]],
      7: [[10, 2, 7, RED], [4, 10, 8], [10, 10, 8], [16, 10, 8], [4, 19, 8], [10, 19, 8], [16, 19, 8]], 8: [[3, 3, 11], [8, 3, 11, BLUE], [13, 3, 11, BLUE], [18, 3, 11], [3, 15, 11], [8, 15, 11, BLUE], [13, 15, 11, BLUE], [18, 15, 11]], 9: [0, 1, 2].flatMap(r => [4, 10, 16].map((x, i) => [x, 2 + r * 9 - (r ? 0 : 0), 7, i === 1 ? RED : GREEN])) }[n];
    for (const [x, y, h, c] of L) st(x, y, h, c || GREEN); return;
  }
  if (s === 2) { stamp(S, 6, 3, NUMS[n - 1], '#241830'); stamp(S, 6, 13, WAN, RED); return; }
  if (k === 33) { S.rect(5, 4, 14, 1, BLUE); S.rect(5, 24, 14, 1, BLUE); S.rect(4, 5, 1, 19, BLUE); S.rect(19, 5, 1, 19, BLUE); S.rect(5, 5, 14, 1, '#7db9ea'); S.rect(5, 5, 1, 19, '#7db9ea'); for (const [x, y] of [[7, 7], [16, 7], [7, 21], [16, 21]]) S.rect(x, y, 2, 2, BLUE); return; }
  const c = k === 31 ? RED : k === 32 ? GREEN : '#241830'; stamp(S, 5, 7, BIG[k], c);
}
function tile(k, fin) {
  return keep('t' + k + (fin || ''), () => {
    const S = sheet(TW, TH), f = FACE[fin || ''], l = LIP[fin || ''];
    S.rect(1, 0, TW - 2, TH, INK); S.rect(0, 1, TW, TH - 2, INK);
    S.rect(1, 1, TW - 2, 27, f[1]); S.rect(1, 1, TW - 2, 1, f[0]); S.rect(1, 1, 1, 27, f[0]); S.rect(2, 2, TW - 4, 25, f[0]); S.rect(TW - 2, 2, 1, 26, f[2]); S.rect(2, 27, TW - 3, 1, f[2]);
    if (fin) for (let y = 2; y < 27; y++) for (let x = 2; x < TW - 2; x++) if ((x + y) % 2 && x + y > 26) S.put(x, y, f[1]);
    S.rect(1, 28, TW - 2, 7, l[0]); S.rect(1, 28, TW - 2, 1, l[1]); S.rect(1, 34, TW - 2, 1, l[2]);
    face(S, k);
    if (fin) { for (const [x, y] of [[2, 2], [3, 2], [2, 3]]) S.put(x, y, '#ffffff'); }
    const g = k < 27 ? DIGIT[Rules.rank(k)] : k < 31 ? DIGIT['ESWN'[k - 27]] : null; if (g) stamp(S, Math.floor((TW - g[0].length) / 2), 29, g, '#fffbe6');
    return S.canvas();
  });
}
const back = () => keep('back', () => { const S = sheet(TW, TH); S.rect(1, 0, TW - 2, TH, INK); S.rect(0, 1, TW, TH - 2, INK); S.rect(1, 1, TW - 2, 34, '#1f7a5c'); S.rect(1, 1, TW - 2, 1, '#6fcf9c'); S.rect(1, 1, 1, 33, '#35a077'); for (let y = 4; y < 32; y++) for (let x = 3; x < 21; x++) if ((x + y) % 4 === 0) S.put(x, y, '#35a077'); return S.canvas(); });

/* ---------- charms: 28 x 28 ---------- */
const star = (S, x, y, r, ramp, o) => { const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } S.poly(p, ramp, o); };
const mini = (S, x, y, c) => { S.box(x, y, 8, 11, 'cream'); S.rect(x, y + 9, 8, 2, '#1f7a5c'); if (c) S.rect(x + 3, y + 3, 2, 4, c); };
const flat = { line: false };
const CH = {
  kettle(S) { S.cap(8, 9, 20, 9, 1.2, 1.2, 'wood'); S.cap(8, 9, 7, 13, 1, 1, 'steel'); S.cap(20, 9, 21, 13, 1, 1, 'steel'); S.cap(21, 17, 25.5, 12, 1.8, 1.2, 'steel'); S.ell(14, 18, 8.4, 7, 'steel'); S.cap(9, 12.4, 19, 12.4, 1.2, 1.2, 'steel'); S.ell(14, 11, 1.8, 1.4, 'red'); S.cap(6, 25, 22, 25, 0.8, 0.8, 'ink', flat); },
  warm(S) { S.cap(21, 13, 24, 9, 1.8, 1.1, 'jade'); S.ell(6, 15, 3.4, 4, 'jade'); S.ell(6, 15, 1.4, 2, INK, flat); S.ell(14, 16, 8, 6.4, 'jade'); S.cap(10, 10.6, 18, 10.6, 1.2, 1.2, 'jade'); S.ell(14, 8.6, 1.6, 1.4, 'gold'); for (const x of [9, 14, 19]) S.poly([[x - 2.4, 27], [x + 0.4, 21.6], [x + 2.6, 27]], x === 14 ? 'gold' : 'red'); },
  lantern(S) { S.rect(14, 1, 1, 4, INK); S.ell(14, 13.5, 9, 8, 'red'); for (const x of [9, 14, 18]) S.cap(x, 7.5, x, 19.5, 0.4, 0.4, R.red[0], flat); S.ell(12, 12, 3, 4, R.red[3], flat); S.cap(10, 5.6, 18, 5.6, 1, 1, 'gold'); S.cap(10, 21.6, 18, 21.6, 1, 1, 'gold'); S.rect(13, 23, 1, 4, '#f5a52a'); S.rect(15, 23, 1, 4, '#f5a52a'); },
  lion(S) { S.box(5, 21, 18, 5, 'steel'); S.ell(14, 17, 6, 5, 'steel'); for (const [x, y] of [[7, 6], [5, 10], [7, 14], [21, 6], [23, 10], [21, 14], [14, 4], [10, 4], [18, 4]]) S.ell(x, y, 2.8, 2.8, 'steel'); S.ell(14, 10, 6.6, 6, 'steel'); S.rect(10, 8, 2, 3, INK); S.rect(16, 8, 2, 3, INK); S.ell(14, 11.6, 1.8, 1.2, 'ink', flat); S.rect(11, 14, 6, 1, INK); S.put(11, 15, '#ffffff'); S.put(16, 15, '#ffffff'); },
  pearls(S) { for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2; S.ell(14 + Math.cos(a) * 9, 13 + Math.sin(a) * 8, 2.5, 2.5, 'pearl'); } S.ell(14, 23, 3.4, 3.4, 'blue'); S.put(13, 21, '#ffffff'); },
  whisk(S) { S.cap(14, 3, 14, 11, 3, 3.2, 'tea'); S.rect(11, 10, 7, 2, '#8f2038'); for (let i = -4; i <= 4; i++) S.cap(14 + i * 0.7, 12, 14 + i * 2.1, 24 - Math.abs(i) * 0.7, 0.6, 0.6, i % 2 ? R.tea[2] : R.tea[3], flat); for (let i = -4; i <= 4; i++) S.put(14 + i * 2.1, 25 - Math.abs(i) * 0.7, INK); S.cap(7, 20, 21, 20, 0.5, 0.5, R.leaf[1], flat); },
  brush(S) { S.cap(22, 3, 12, 15, 1.6, 1.8, 'wood'); S.cap(12, 15, 10, 17.4, 2.2, 2.4, 'gold'); S.poly([[7.5, 15.5], [12.5, 20], [4, 25]], 'ink'); S.cap(6, 25, 23, 25, 0.8, 0.6, R.ink[0], flat); S.rect(18, 22, 5, 1, R.ink[1]); },
  chime(S) { S.cap(5, 6, 23, 6, 1.6, 1.6, 'wood'); S.rect(14, 1, 1, 4, INK); [[7, 17], [11, 21], [17, 20], [21, 16]].forEach(([x, y]) => { S.rect(x, 8, 1, 3, INK); S.cap(x + 0.5, 11, x + 0.5, y, 1.4, 1.4, 'steel'); }); S.rect(14, 8, 1, 8, INK); S.ell(14.5, 15.5, 2.4, 2.4, 'red'); S.rect(14, 18, 1, 5, INK); S.poly([[11.5, 27], [14.5, 21.6], [17.5, 27]], 'gold'); },
  slippers(S) { for (const [x, y] of [[9, 13], [19, 15]]) { S.cap(x, y - 6, x, y + 7, 3.6, 4, 'plum'); S.ell(x, y - 6.4, 2.4, 2.2, 'cream', flat); S.cap(x - 2.6, y + 1, x + 2.6, y + 1, 1.4, 1.4, 'gold'); star(S, x, y + 6, 2, '#ffd65c', flat); } },
  radio(S) { S.cap(20, 9, 24.5, 2, 0.5, 0.5, 'steel'); S.box(3, 9, 22, 15, 'red'); S.ell(10, 16.5, 5, 5, 'cream'); S.ell(10, 16.5, 3.2, 3.2, 'ink', flat); for (const [x, y] of [[8, 15], [10, 17], [12, 15], [9, 18], [11, 19]]) S.put(x, y, R.cream[2]); S.box(17, 12, 6, 4, 'gold'); S.rect(19, 12, 1, 4, INK); S.ell(18.4, 20, 1.4, 1.4, 'cream'); S.ell(22.4, 20, 1.4, 1.4, 'cream'); },
  sleeves(S) { S.poly([[2, 4], [15, 4], [20, 12], [26, 22], [12, 25], [8, 13], [2, 13]], 'blue'); S.poly([[12, 25], [26, 22], [25, 19], [11, 21.6]], 'gold'); S.ell(20, 25, 3, 2.2, 'skin1'); for (const [x, y] of [[6, 8], [12, 10], [16, 16]]) { S.put(x, y, '#d3efff'); S.put(x + 1, y + 1, '#d3efff'); S.put(x - 1, y + 1, '#d3efff'); } },
  buns(S) { S.ell(14, 23, 12, 3.4, 'tea'); S.box(3, 18, 22, 6, 'tea'); for (let x = 4; x < 25; x += 3) S.rect(x, 19, 1, 4, R.tea[0]); S.ell(8.5, 15, 5, 4.4, 'cream'); S.ell(19.5, 15, 5, 4.4, 'cream'); S.ell(14, 11, 5.4, 4.8, 'cream'); S.rect(13, 9, 3, 2, RED); S.rect(8, 13, 2, 1, RED); S.rect(19, 13, 2, 1, RED); S.put(9, 4, '#ffffff'); S.put(10, 3, '#ffffff'); S.put(17, 3, '#ffffff'); S.put(18, 2, '#ffffff'); },
  abacus(S) { S.box(3, 4, 22, 21, 'wood'); S.box(6, 7, 16, 15, 'cream', flat); for (const x of [8, 13, 18]) { S.rect(x + 1, 7, 1, 15, R.wood[0]); S.ell(x + 1.5, 9.5, 2.2, 1.6, 'red'); S.ell(x + 1.5, x === 13 ? 16 : 19.5, 2.2, 1.6, 'gold'); S.ell(x + 1.5, x === 8 ? 15.5 : 19.8, 2.2, 1.6, 'gold'); } S.rect(6, 12, 16, 1, R.wood[0]); },
  cat(S) { S.poly([[6, 12], [7, 3], [13, 8]], 'cream'); S.poly([[15, 8], [20, 4], [22, 12]], 'cream'); S.cap(23, 14, 23.4, 6, 2.2, 2.6, 'cream'); S.ell(14, 20, 8, 6.6, 'cream'); S.ell(14, 12.4, 8, 6.4, 'cream'); S.rect(9, 11, 2, 3, INK); S.rect(17, 11, 2, 3, INK); S.put(9, 11, '#ffffff'); S.put(17, 11, '#ffffff'); S.rect(13, 14, 2, 1, RED); S.put(8, 15, '#f7aebf'); S.put(19, 15, '#f7aebf'); S.cap(8, 18.4, 20, 18.4, 1, 1, 'red'); S.ell(14, 22, 3.2, 3.2, 'gold'); S.rect(14, 21, 1, 3, R.gold[0]); },
  tips(S) { S.box(7, 8, 14, 17, 'ghost'); S.box(8, 5, 12, 3, 'wood'); for (const [x, y] of [[11, 22], [16.5, 22.4], [13.5, 18.6], [18, 18], [10.4, 17.6]]) S.ell(x, y, 2.4, 1.8, 'gold'); S.rect(9, 10, 1, 8, '#ffffff'); S.ell(14, 1.8, 2, 1.6, 'gold'); },
  bowl(S) { S.poly([[3, 11], [25, 11], [21.5, 21], [16.5, 24], [11.5, 24], [6.5, 21]], 'blue'); S.box(10, 23, 8, 3, 'blue'); S.ell(14, 11, 11, 2.6, 'cream'); S.ell(14, 11.2, 9, 1.5, 'tea', flat); for (const [x, y] of [[17, 12], [16, 14], [17, 15], [15, 17], [16, 18], [14, 20], [15, 21]]) S.rect(x, y, 1, 2, INK); S.rect(7, 15, 2, 1, '#d3efff'); S.rect(9, 18, 2, 1, '#d3efff'); },
  thread(S) { S.box(7, 5, 14, 3, 'wood'); S.box(7, 21, 14, 3, 'wood'); S.tube(9, 8, 10, 13, 'red'); for (let y = 9; y < 21; y += 2) S.rect(9, y, 10, 1, R.red[0]); S.cap(19, 18, 24, 24, 0.5, 0.5, RED, flat); S.cap(24, 24, 20, 26.4, 0.5, 0.5, RED, flat); S.cap(3, 3, 6, 12, 0.6, 0.4, 'steel'); },
  stones(S) { S.box(0, 0, 28, 28, '#2f6f9c', flat); for (const [x, y] of [[5, 5], [18, 9], [8, 16], [22, 20], [12, 25]]) S.rect(x, y, 5, 1, '#7db9ea'); S.ell(7, 22, 5.4, 3.2, 'steel'); S.ell(14.5, 14, 5, 3, 'steel'); S.ell(21, 6.6, 4.6, 2.8, 'steel'); },
  bridge(S) { S.ell(20, 6, 4, 4, 'gold'); S.box(0, 23, 28, 5, '#2f6f9c', flat); const p = []; for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; p.push([14 + Math.cos(a) * 12.5, 23 + Math.sin(a) * 11]); } for (let i = 12; i >= 0; i--) { const a = Math.PI + i / 12 * Math.PI; p.push([14 + Math.cos(a) * 7, 23 + Math.sin(a) * 5.4]); } S.poly(p, 'red'); for (let i = 1; i < 6; i++) { const a = Math.PI + i / 6 * Math.PI, x = 14 + Math.cos(a) * 11, y = 23 + Math.sin(a) * 11; S.rect(x, y - 4, 1, 4, INK); } S.rect(5, 25, 6, 1, '#7db9ea'); S.rect(16, 26, 6, 1, '#7db9ea'); },
  rug(S) { S.box(3, 6, 22, 17, 'plum'); const c = ['blue', 'jade', 'red', 'gold', 'rose', 'leaf']; for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) S.box(4 + i * 5, 7 + j * 5, 5, 5, c[(i + j * 2) % 6], flat); for (let y = 7; y < 23; y += 2) { S.put(1, y, R.gold[1]); S.put(2, y, R.gold[1]); S.put(25, y, R.gold[1]); S.put(26, y, R.gold[1]); } },
  topsy(S) { S.poly([[5, 24], [8, 9], [20, 9], [23, 24]], 'rose'); S.ell(14, 24, 9.4, 2.4, 'rose'); S.box(10, 6, 8, 3, 'rose'); stamp(S, 9, 13, ['.##', '#..', '###', '#.#', '###'], '#ffffff'); stamp(S, 16, 13, ['###', '#.#', '###', '..#', '##.'], '#ffffff'); S.put(3, 6, '#ffd65c'); S.put(24, 5, '#ffd65c'); S.put(25, 9, '#ffd65c'); },
  stool(S) { S.cap(7, 11, 20, 26, 1.1, 1.1, 'wood'); S.cap(21, 11, 8, 26, 1.1, 1.1, 'wood'); S.box(3, 7, 22, 4, 'red'); S.rect(4, 8, 20, 1, R.red[2]); },
  ears(S) { S.ell(9.5, 13, 7, 9.4, 'skin1'); S.ell(9.6, 12, 4, 6, R.skin1[0], flat); S.ell(10.4, 12.6, 2.8, 4.6, 'skin1', flat); S.ell(8, 22, 3, 2.4, 'skin1', flat); for (const r of [0, 1, 2]) for (let a = -0.7; a <= 0.7; a += 0.12) S.put(16 + Math.cos(a) * (3 + r * 3.4), 12 + Math.sin(a) * (3 + r * 3.4), '#ffd65c'); },
  magpie(S) { S.poly([[12, 17], [2, 25], [4, 26.5], [14, 21]], 'blue'); S.ell(14, 15.6, 6.4, 6, 'ink'); S.ell(16, 18, 4, 3.6, 'cream', flat); S.ell(18, 8.4, 4.4, 4, 'ink'); S.poly([[22, 8], [26.5, 9.6], [22, 11]], 'steel'); S.rect(19, 7, 2, 2, '#ffffff'); S.put(20, 8, INK); S.poly([[10, 12], [16, 14], [8, 20]], 'blue'); S.rect(13, 22, 1, 4, INK); S.rect(17, 22, 1, 4, INK); S.box(23, 11, 4, 6, 'cream'); },
  stamps(S) { S.box(3, 4, 11, 20, 'cream'); S.box(14, 4, 11, 20, 'cream'); S.box(5, 7, 6, 6, 'red'); S.box(16, 7, 6, 6, 'jade'); S.box(5, 15, 6, 6, 'blue'); for (const [x, y] of [[7, 9], [18, 9], [7, 17]]) S.rect(x, y, 2, 2, '#ffffff'); S.rect(16, 15, 6, 1, R.cream[0]); S.rect(16, 20, 6, 1, R.cream[0]); S.rect(16, 15, 1, 6, R.cream[0]); S.rect(21, 15, 1, 6, R.cream[0]); },
  gong(S) { S.cap(4, 4, 24, 4, 1.4, 1.4, 'wood'); S.cap(4, 4, 4, 26, 1.3, 1.3, 'wood'); S.cap(24, 4, 24, 26, 1.3, 1.3, 'wood'); S.rect(10, 5, 1, 4, INK); S.rect(18, 5, 1, 4, INK); S.ell(14, 15, 7.6, 7.6, 'gold'); S.ell(14, 15, 5.2, 5.2, R.gold[0], flat); S.ell(14, 15, 4.4, 4.4, 'gold', flat); S.ell(14, 15, 1.8, 1.8, 'gold'); },
  cracker(S) { for (let i = 0; i < 4; i++) { S.cap(10 - (i % 2), 8 + i * 5, 5 - (i % 2), 11 + i * 5, 2, 2, 'red'); S.cap(14 + (i % 2), 8 + i * 5, 19 + (i % 2), 11 + i * 5, 2, 2, 'red'); } S.rect(12, 5, 1, 20, R.gold[1]); S.cap(12, 5, 17, 2.4, 0.5, 0.5, R.wood[1], flat); star(S, 21, 4.6, 4.6, 'gold'); },
  envelope(S) { S.box(6, 3, 16, 22, 'red'); S.poly([[6, 4], [22, 4], [14, 11]], 'red'); S.ell(14, 13.6, 4.2, 4.2, 'gold'); stamp(S, 12, 11, ['..#..', '#####', '#.#.#', '#####', '..#..'].map(r => r.slice(0, 5)), R.red[0]); S.rect(9, 21, 10, 1, R.gold[1]); },
  kite(S) { S.poly([[14, 2], [23, 9], [14, 20], [5, 9]], 'jade'); S.poly([[14, 2], [23, 9], [14, 9]], 'gold', flat); S.poly([[14, 9], [14, 20], [5, 9]], 'red', flat); S.rect(14, 3, 1, 17, INK); S.rect(6, 9, 17, 1, INK); S.cap(14, 20, 17, 23, 0.4, 0.4, INK, flat); S.cap(17, 23, 13, 26, 0.4, 0.4, INK, flat); S.rect(16, 21, 3, 2, RED); S.rect(13, 25, 3, 2, '#f5a52a'); },
  license(S) { S.box(4, 3, 20, 22, 'cream'); S.rect(7, 7, 14, 2, R.ink[1]); for (const y of [11, 14, 17]) S.rect(7, y, y === 17 ? 7 : 14, 1, R.cream[0]); S.ell(19, 20, 4, 4, 'red'); S.rect(17, 19, 5, 1, R.red[3]); S.rect(19, 18, 1, 5, R.red[3]); S.ell(9.6, 21.4, 2.4, 2.4, 'gold'); S.ell(10.8, 20.8, 1.9, 1.9, R.cream[2], flat); },
  slate(S) { const c = tile(33); S.box(6, 1, 16, 25, 'cream'); S.rect(6, 21, 16, 5, '#1f7a5c'); S.rect(6, 21, 16, 1, '#35a077'); star(S, 14, 11.6, 6.4, 'gold'); S.rect(12, 10, 1, 2, INK); S.rect(15, 10, 1, 2, INK); S.rect(12, 13, 4, 1, INK); },
  jade(S) { S.cap(5, 22, 12, 24, 2.6, 3, 'jade'); S.cap(12, 24, 19, 20, 3, 3, 'jade'); S.cap(19, 20, 14, 14, 3, 2.8, 'jade'); S.cap(14, 14, 11, 8, 2.8, 3, 'jade'); S.ell(14, 6.6, 5, 4, 'jade'); S.cap(17, 7.4, 21.4, 8.4, 2, 1.6, 'jade'); S.cap(12, 3.4, 8, 1.6, 0.8, 0.5, 'gold'); S.cap(15, 3, 13, 1, 0.8, 0.5, 'gold'); S.rect(15, 5, 2, 2, '#ffffff'); S.put(16, 6, INK); for (const [x, y] of [[8, 10], [10, 15], [17, 16], [16, 25], [8, 20]]) S.poly([[x - 1.6, y + 1], [x - 0.4, y - 3], [x + 2, y + 1]], 'gold', flat); S.put(22, 8, INK); },
  fish(S) { const f = (x, y, d, r) => { S.poly([[x - d * 6, y], [x - d * 11, y - 5], [x - d * 11, y + 5]], r); S.ell(x, y, 7.4, 4.4, r); S.rect(x + d * 4, y - 2, 2, 2, '#ffffff'); S.put(x + d * 4 + (d > 0 ? 1 : 0), y - 1, INK); for (const q of [-3, 0]) S.rect(x + q * d, y - 1, 1, 3, R[r][0]); }; f(15.6, 8, 1, 'red'); f(12.4, 20, -1, 'gold'); },
  loom(S) { S.cap(4, 3, 4, 25, 1.4, 1.4, 'wood'); S.cap(24, 3, 24, 25, 1.4, 1.4, 'wood'); S.cap(4, 4, 24, 4, 1.4, 1.4, 'wood'); S.cap(4, 23, 24, 23, 1.4, 1.4, 'wood'); for (let x = 7; x < 22; x += 2) S.rect(x, 6, 1, 8, R.cream[2]); S.box(7, 13, 14, 8, 'rose'); S.rect(7, 15, 14, 1, R.gold[2]); S.rect(7, 18, 14, 1, R.gold[2]); S.cap(10, 11, 18, 11, 1, 1, 'gold'); },
  empty(S) { S.cap(20, 17, 25, 21, 1.8, 1.2, 'ink'); S.ell(6, 14, 3.4, 4, 'ink'); S.ell(6, 14, 1.4, 2, '#0f0a16', flat); S.ell(14, 13, 8, 6.8, 'ink'); S.ell(15.6, 19, 3.6, 1.6, 'gold'); S.ell(15.6, 19, 2.4, 0.9, '#0f0a16', flat); S.put(25, 25, R.blue[2]); S.put(25, 26, R.blue[1]); S.cap(10, 7, 14, 6.2, 1.1, 1.1, 'ink'); for (const [x, y] of [[4, 4], [23, 6], [21, 2]]) S.put(x, y, '#ffd65c'); },
  moon(S) { S.ell(14, 14, 11.4, 11.4, 'night'); S.ell(14, 14, 8.6, 8.6, 'gold'); S.ell(18, 11.4, 7, 7, '#332f63', flat); for (const [x, y] of [[17, 9], [20, 13], [16, 14]]) { S.put(x, y, '#fff6c4'); } S.put(5, 8, '#8d8acb'); S.put(22, 20, '#8d8acb'); }
};
const charm = id => keep('c' + id, () => { const S = sheet(28, 28); CH[id](S); return S.canvas(); });

/* ---------- people: 34 x 34 busts ---------- */
function person(o) {
  const S = sheet(34, 34), sk = o.skin || 'skin1', X = 17, w = o.wide || 8;
  if (o.behind) o.behind(S);
  if (o.long) { S.ell(X, 17, w + 3, 12, o.hair); }
  S.ell(X, 35, 13 + (o.big || 0), 9.4, o.cloth); S.poly([[X - 4, 26], [X + 4, 26], [X, 32]], o.collar || 'cream');
  S.cap(X, 23, X, 26, 3, 3, sk, flat);
  S.ell(X - w, 17, 2, 2.8, sk); S.ell(X + w, 17, 2, 2.8, sk); S.ell(X, 16, w, 8.8, sk);
  if (o.hair && !o.bald) { S.ell(X, 9.4, w + 0.6, 4.8, o.hair); S.rect(X - w, 12, 2, 3, R[o.hair][1]); S.rect(X + w - 2, 12, 2, 3, R[o.hair][1]); if (o.bun) S.ell(X, 4.4, 4, 3.4, o.hair); }
  const e = o.eyes || 'dot', y = 16;
  if (e === 'dot') { S.rect(X - 5, y, 2, 3, INK); S.rect(X + 3, y, 2, 3, INK); S.put(X - 5, y, '#ffffff'); S.put(X + 3, y, '#ffffff'); }
  if (e === 'happy') for (const d of [-6, 3]) { S.put(X + d, y + 1, INK); S.rect(X + d + 1, y, 2, 1, INK); S.put(X + d + 3, y + 1, INK); }
  if (e === 'sly') for (const d of [-6, 3]) { S.rect(X + d, y, 4, 1, INK); S.rect(X + d + 1, y + 1, 2, 1, INK); }
  if (e === 'shut') for (const d of [-6, 3]) S.rect(X + d, y + 1, 4, 1, INK);
  if (e === 'angry') { S.rect(X - 5, y + 1, 2, 2, INK); S.rect(X + 3, y + 1, 2, 2, INK); S.rect(X - 7, y - 2, 2, 1, INK); S.rect(X - 5, y - 1, 3, 1, INK); S.rect(X + 5, y - 2, 2, 1, INK); S.rect(X + 2, y - 1, 3, 1, INK); }
  S.put(X - 6, 20, R.rose[2]); S.put(X - 5, 20, R.rose[2]); S.put(X + 5, 20, R.rose[2]); S.put(X + 4, 20, R.rose[2]); S.rect(X - 1, 19, 2, 1, R[sk][0]);
  const m = o.mouth || 'smile'; if (m === 'smile') { S.put(X - 2, 21, INK); S.rect(X - 1, 22, 3, 1, INK); S.put(X + 2, 21, INK); } if (m === 'flat') S.rect(X - 2, 22, 5, 1, INK); if (m === 'frown') { S.rect(X - 1, 21, 3, 1, INK); S.put(X - 2, 22, INK); S.put(X + 2, 22, INK); } if (m === 'open') S.ell(X, 22, 1.8, 1.5, INK, flat);
  if (o.extra) o.extra(S, X); return S.canvas();
}
const glasses = (S, X) => { for (const d of [-7, 2]) { S.rect(X + d, 14, 6, 1, INK); S.rect(X + d, 19, 6, 1, INK); S.rect(X + d - 1, 15, 1, 4, INK); S.rect(X + d + 6, 15, 1, 4, INK); } };
const beard = r => (S, X) => { S.poly([[X - 6, 21], [X + 6, 21], [X + 2, 30], [X, 32], [X - 2, 30]], r); S.rect(X - 2, 22, 4, 1, INK); };
const PEOPLE = {
  regular: { skin: 'skin2', hair: 'ink', cloth: 'steel' },
  regular1: { skin: 'skin1', hair: 'wood', cloth: 'leaf', eyes: 'happy' }, regular2: { skin: 'skin3', hair: 'ink', cloth: 'tea', mouth: 'flat' }, regular3: { skin: 'skin1', hair: 'grey', cloth: 'plum' },
  pearl: { skin: 'skin1', hair: 'plum', bun: true, cloth: 'blue', eyes: 'happy', extra(S, X) { for (let i = -2; i <= 2; i++) S.ell(X + i * 3, 28.4 - Math.abs(i), 1.6, 1.6, 'pearl'); S.ell(X - 8, 21, 1.3, 1.3, 'pearl'); S.ell(X + 8, 21, 1.3, 1.3, 'pearl'); S.rect(X - 1, 22, 3, 1, RED); } },
  bo: { skin: 'skin2', hair: 'wood', cloth: 'leaf', extra(S, X) { S.poly([[X - 15, 12], [X, 1], [X + 15, 12]], 'tea'); for (const d of [-8, -3, 3, 8]) S.rect(X + d, 9, 1, 3, R.tea[0]); } },
  scribe: { skin: 'skin1', hair: 'ink', cloth: 'night', eyes: 'dot', mouth: 'flat', extra(S, X) { S.box(X - 7, 3, 14, 6, 'ink'); S.box(X - 3, 1, 6, 3, 'ink'); glasses(S, X); S.cap(X + 9, 22, X + 13, 12, 0.8, 0.8, 'wood'); S.poly([[X + 8, 21], [X + 11, 22], [X + 8, 26]], 'ink'); } },
  sailor: { skin: 'skin3', hair: 'grey', cloth: 'blue', eyes: 'sly', extra(S, X) { S.poly([[X - 7, 20], [X + 7, 20], [X + 4, 27], [X - 4, 27]], 'grey'); S.rect(X - 2, 22, 4, 1, INK); S.box(X - 9, 5, 18, 5, 'cream'); S.cap(X - 9, 11, X + 9, 11, 1, 1, 'blue'); S.rect(X - 1, 6, 3, 3, BLUE); } },
  dancer: { skin: 'skin1', hair: 'ink', cloth: 'red', eyes: 'happy', mouth: 'open', extra(S, X) { S.ell(X, 7, 13, 6, 'red'); for (const d of [-10, -4, 4, 10]) S.ell(X + d, 11, 2.6, 2.2, 'gold'); S.ell(X - 5, 5.4, 2.6, 2.6, 'cream'); S.ell(X + 5, 5.4, 2.6, 2.6, 'cream'); S.rect(X - 5, 5, 2, 2, INK); S.rect(X + 4, 5, 2, 2, INK); S.poly([[X - 2, 3], [X, -1], [X + 2, 3]], 'gold'); } },
  student: { skin: 'skin2', hair: 'ink', long: true, cloth: 'cream', collar: 'red', eyes: 'dot', extra(S, X) { glasses(S, X); S.box(X + 6, 26, 9, 7, 'gold'); S.rect(X + 8, 28, 5, 1, R.gold[0]); } },
  watchman: { skin: 'skin2', hair: 'ink', cloth: 'night', eyes: 'shut', mouth: 'flat', extra(S, X) { S.box(X - 8, 4, 16, 6, 'night'); S.cap(X - 10, 11, X + 10, 11, 1.1, 1.1, 'ink'); S.rect(X - 1, 5, 3, 3, '#ffd65c'); S.rect(27, 14, 1, 8, INK); S.ell(27.5, 24, 3.6, 4, 'gold'); S.rect(27, 22, 2, 4, '#fff6c4'); } },
  broker: { skin: 'skin1', hair: 'ink', cloth: 'jade', eyes: 'sly', extra(S, X) { S.ell(X, 7.4, 8, 3.6, 'red'); S.ell(X, 3.4, 1.6, 1.6, 'gold'); S.cap(X - 5, 21, X - 8, 26, 0.7, 0.4, 'ink', flat); S.cap(X + 5, 21, X + 8, 26, 0.7, 0.4, 'ink', flat); S.ell(X + 10, 27, 3.8, 3.8, 'gold'); S.rect(X + 9, 26, 2, 2, INK); } },
  cook: { skin: 'skin2', hair: 'wood', wide: 9, cloth: 'cream', eyes: 'happy', extra(S, X) { S.ell(X - 5, 5, 5, 4.4, 'cream'); S.ell(X + 5, 5, 5, 4.4, 'cream'); S.ell(X, 3.8, 5, 4, 'cream'); S.box(X - 8, 7, 16, 5, 'cream'); S.cap(X - 5, 20.4, X - 1, 20, 1, 1.4, 'wood', flat); S.cap(X + 5, 20.4, X + 1, 20, 1, 1.4, 'wood', flat); } },
  twins: { skin: 'skin1', custom: true },
  grandma: { skin: 'skin2', hair: 'grey', bun: true, cloth: 'rose', eyes: 'happy', extra(S, X) { glasses(S, X); S.cap(X - 3, 4.6, X + 4, 3.4, 0.5, 0.5, 'red'); S.put(X - 7, 21, R.skin2[0]); S.put(X + 6, 21, R.skin2[0]); } },
  /* landlords */
  dots: { skin: 'rose', hair: 'ink', bald: true, wide: 9.6, big: 2, cloth: 'plum', eyes: 'sly', mouth: 'frown', extra(S, X) { S.ell(X, 18.6, 3, 2.2, 'rose'); S.put(X - 2, 18, INK); S.put(X + 1, 18, INK); S.box(X - 5, 0, 11, 7, 'ink'); S.cap(X - 8, 7.6, X + 8, 7.6, 1, 1, 'ink'); S.rect(X - 5, 5, 11, 1, RED); } },
  bamboo: { skin: 'leaf', hair: 'red', long: true, cloth: 'night', eyes: 'angry', mouth: 'frown', extra(S, X) { for (const [x, y] of [[8, 7], [13, 3], [20, 3], [26, 7]]) S.poly([[x - 2, y + 3], [x, y - 4], [x + 2, y + 3]], 'plum'); S.ell(X, 28, 2, 2, 'red'); } },
  chars: { skin: 'skin1', hair: 'grey', cloth: 'ink', eyes: 'angry', mouth: 'flat', extra(S, X) { S.ell(X + 4, 17, 4, 4, INK, flat); S.ell(X + 4, 17, 3, 3, 'ghost', flat); S.rect(X + 4, 16, 2, 3, INK); S.cap(X + 8, 19, X + 9, 28, 0.4, 0.4, R.gold[1], flat); S.poly([[X - 12, 2], [X - 9, 1], [X - 7, 10], [X - 9, 10]], 'cream'); } },
  hush: { skin: 'steel', hair: 'night', cloth: 'night', eyes: 'shut', mouth: 'none', extra(S, X) { S.poly([[X - 9, 19], [X + 9, 19], [X + 5, 27], [X - 5, 27]], 'plum'); S.cap(X, 16, X, 24, 1.4, 1.5, 'steel'); } },
  dry: { skin: 'skin2', hair: 'wood', cloth: 'blue', eyes: 'sly', extra(S, X) { S.ell(X, 8, 9, 4.6, 'red'); S.cap(X, 11.4, X + 13, 11.4, 1.2, 1, 'red'); S.cap(X - 4, 20.6, X + 4, 20.6, 1.6, 1.6, 'wood'); S.cap(27, 32, 27, 22, 1.4, 1.4, 'steel'); S.ell(27, 20, 3, 2.4, 'steel'); S.rect(26, 17, 2, 3, INK); } },
  short: { skin: 'skin1', hair: 'gold', cloth: 'red', eyes: 'angry', mouth: 'frown', extra(S, X) { S.box(X - 13, 28, 7, 6, 'gold'); S.box(X + 6, 28, 7, 6, 'gold'); S.rect(X - 1, 27, 3, 6, INK); } },
  toll: { skin: 'skin3', hair: 'red', cloth: 'wood', eyes: 'sly', extra(S, X) { S.poly([[X - 12, 9], [X - 6, 2], [X + 6, 2], [X + 12, 9], [X, 6.6]], 'ink'); S.ell(X, 4.6, 2, 2, 'gold'); S.ell(X - 8, 21, 1.6, 1.8, 'gold'); S.rect(X + 3, 14, 4, 5, INK); S.cap(X - 7, 11, X + 5, 15, 0.4, 0.4, INK, flat); } },
  full: { skin: 'cream', hair: 'grey', long: true, cloth: 'ink', eyes: 'angry', mouth: 'frown', extra(S, X) { for (let y = 14; y < 29; y += 4) { S.ell(X - 10, y, 2.4, 2.2, 'grey'); S.ell(X + 10, y, 2.4, 2.2, 'grey'); } } },
  nap: { skin: 'ghost', hair: 'cream', cloth: 'pearl', eyes: 'shut', mouth: 'open', extra(S, X) { S.poly([[X - 9, 11], [X + 1, 1], [X + 9, 11]], 'night'); S.cap(X + 1, 2, X + 11, 7, 1.6, 1, 'night'); S.ell(X + 12, 8.4, 2, 2, 'gold'); stamp(S, 1, 4, ['####', '..#.', '.#..', '####'], '#ffffff'); stamp(S, 5, 1, ['###', '.#.', '###'], '#8d8acb'); } }
};
const guest = id => keep('g' + id, () => {
  if (id !== 'twins') return person(PEOPLE[id] || PEOPLE.regular);
  const S = sheet(34, 34); for (const [x, r] of [[10, 'rose'], [24, 'blue']]) { S.ell(x, 34, 8, 7, r); S.ell(x, 19, 6.4, 7, 'skin1'); S.ell(x, 14.4, 6.8, 4.2, 'ink'); S.ell(x - 5, 11, 2.6, 2.6, 'ink'); S.ell(x + 5, 11, 2.6, 2.6, 'ink'); S.rect(x - 4, 19, 2, 2, INK); S.rect(x + 2, 19, 2, 2, INK); S.rect(x - 1, 23, 3, 1, INK); S.put(x - 5, 22, R.rose[2]); S.put(x + 4, 22, R.rose[2]); } return S.canvas();
});

/* ---------- small pictures ---------- */
const icon = id => keep('i' + id, () => {
  const S = sheet(15, 15);
  if (id === 'coin') { S.ell(7.5, 7.5, 5.6, 5.6, 'gold'); S.rect(6, 6, 3, 3, INK); }
  if (id === 'tea') { S.ell(11.6, 8, 2.4, 2.4, 'jade'); S.ell(11.6, 8, 1, 1, '#174f42', flat); S.poly([[2, 5], [11, 5], [9.5, 12], [3.5, 12]], 'jade'); S.ell(6.5, 5, 4.6, 1.4, 'tea'); S.put(5, 1, '#ffffff'); S.put(6, 2, '#ffffff'); S.put(8, 1, '#ffffff'); }
  if (id === 'cup0') { S.ell(11.6, 8, 2.4, 2.4, 'ink'); S.ell(11.6, 8, 1, 1, '#17402f', flat); S.poly([[2, 5], [11, 5], [9.5, 12], [3.5, 12]], 'ink'); S.ell(6.5, 5, 4.6, 1.4, 'ink'); }
  if (id === 'hand') { S.box(1, 3, 6, 9, 'cream'); S.box(7, 3, 6, 9, 'cream'); S.rect(1, 10, 6, 2, '#1f7a5c'); S.rect(7, 10, 6, 2, '#1f7a5c'); S.rect(3, 5, 2, 3, RED); S.rect(9, 5, 2, 3, BLUE); }
  if (id === 'gear') { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; S.cap(7.5, 7.5, 7.5 + Math.cos(a) * 5.2, 7.5 + Math.sin(a) * 5.2, 1.5, 1.4, 'steel'); } S.ell(7.5, 7.5, 4.6, 4.6, 'steel', flat); S.ell(7.5, 7.5, 1.8, 1.8, INK, flat); }
  if (id === 'book') { S.box(2, 2, 11, 11, 'red'); S.rect(4, 5, 7, 1, '#fff6e2'); S.rect(4, 8, 5, 1, '#fff6e2'); }
  if (id === 'wall') { for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) S.box(1 + x * 4.3, 2 + y * 6, 4, 5, 'jade'); }
  if (id === 'dice') { S.cap(4, 4, 11, 4, 0.8, 0.8, 'cream'); S.cap(11, 4, 11, 8, 0.8, 0.8, 'cream'); S.poly([[8, 7], [14, 7], [11, 11]], 'cream'); S.cap(3, 11, 8, 11, 0.8, 0.8, 'cream'); S.cap(3, 7, 3, 11, 0.8, 0.8, 'cream'); }
  return S.canvas();
});
const CRAFTPIC = { jade: 'jade', gold: 'gold', lacquer: 'lacquer', glass: 'glass' };
const work = id => keep('w' + id, () => {
  const S = sheet(28, 28), c = S; const plate = (x, y, fin) => { const f = FACE[fin || ''], l = LIP[fin || '']; S.rect(x, y, 13, 19, INK); S.rect(x + 1, y + 1, 11, 13, f[0]); S.rect(x + 1, y + 13, 11, 1, f[2]); S.rect(x + 11, y + 1, 1, 13, f[2]); S.rect(x + 1, y + 14, 11, 4, l[0]); S.rect(x + 1, y + 14, 11, 1, l[1]); };
  if (CRAFTPIC[id]) { plate(3, 3, id); plate(12, 7, id); for (const [x, y] of [[6, 7], [16, 12], [19, 15]]) { S.put(x, y, '#ffffff'); S.put(x + 1, y + 1, '#ffffff'); S.put(x - 1, y + 1, '#ffffff'); S.put(x, y + 2, '#ffffff'); } }
  if (id === 'chisel') { plate(3, 6); S.cap(24, 4, 17, 13, 2, 1.8, 'wood'); S.poly([[17.5, 11.5], [19.5, 14], [12, 20]], 'steel'); S.rect(9, 9, 1, 3, INK); S.rect(8, 12, 1, 3, INK); for (const [x, y] of [[20, 20], [22, 24], [18, 24]]) S.rect(x, y, 2, 2, R.cream[1]); }
  if (id === 'mold') { plate(1, 5); plate(8, 5); plate(14, 5); }
  if (id === 'paint') { plate(3, 6); S.rect(4, 7, 11, 6, '#7db9ea'); S.cap(24, 4, 18, 11, 1.6, 1.6, 'wood'); S.poly([[15, 9.6], [20, 13.6], [12, 17]], 'blue'); }
  return S.canvas();
});

/* A dithered green table, tiled. */
const felt = () => keep('felt', () => { const n = 64, S = sheet(n, n), c = ['#1b4d44', '#205a4e', '#256757']; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 1 + Math.sin(x / n * Math.PI * 2) * 0.5 + Math.sin(y / n * Math.PI * 2 + 1) * 0.5 + (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5); S.put(x, y, c[v < 0.55 ? 0 : v < 1.45 ? 1 : 2]); } return S.canvas(); });

/* The tea house at night, for the title. w x h art pixels. */
function scene(w, h) {
  const S = sheet(w, h), m = w >> 1, base = h - 26; const sky = ['#16122f', '#1f1a42', '#2c2458', '#43306c'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = y / base * 3.4 + (BAYER[(y & 3) * 4 + (x & 3)] / 15 - 0.5); S.put(x, y, sky[Math.max(0, Math.min(3, Math.floor(v)))]); }
  for (let i = 0; i < 46; i++) { const x = (i * 71 + 13) % w, y = (i * 37 + 5) % Math.floor(base * 0.7); S.put(x, y, i % 3 ? '#8d8acb' : '#ffffff'); if (i % 9 === 0) { S.put(x - 1, y, '#8d8acb'); S.put(x + 1, y, '#8d8acb'); S.put(x, y - 1, '#8d8acb'); S.put(x, y + 1, '#8d8acb'); } }
  S.ell(w - 32, 24, 13, 13, 'gold'); S.ell(w - 36, 20, 2.4, 2, '#f5a52a', flat); S.ell(w - 27, 29, 3, 2.4, '#f5a52a', flat);
  for (let i = 0; i < 7; i++) { const x = i * w / 6, r = 20 + (i * 13) % 14; S.ell(x, base + 4, r, r * 0.9, i % 2 ? '#241c46' : '#1d1638', flat); }
  // house
  const L = m - 58, W = 116, top = base - 44; S.box(L, top, W, 46, 'wood'); for (let x = L + 8; x < L + W; x += 12) S.rect(x, top, 1, 46, R.wood[0]);
  const pane = (x, y, a, b) => { S.box(x, y, a, b, 'gold', { grain: 0.4 }); for (let i = 1; i * 6 < a; i++) S.rect(x + i * 6, y, 1, b, R.wood[0]); for (let i = 1; i * 7 < b; i++) S.rect(x, y + i * 7, a, 1, R.wood[0]); };
  pane(L + 7, top + 13, 30, 21); pane(L + W - 37, top + 13, 30, 21); S.box(m - 14, top + 10, 28, 36, 'red'); S.box(m - 12, top + 12, 24, 34, 'gold', { grain: 0.4 }); S.rect(m, top + 12, 1, 34, R.wood[0]);
  S.ell(m - 23, top + 27, 4, 4, '#5d3528', flat); S.ell(m - 23, top + 34, 6, 4, '#5d3528', flat); S.ell(m + 40, top + 27, 4, 4, '#5d3528', flat); S.ell(m + 40, top + 34, 6, 4, '#5d3528', flat); S.rect(L, top + 34, 38, 12, R.wood[1]); S.rect(L + W - 38, top + 34, 38, 12, R.wood[1]);
  const roof = (y, half, tall) => { const p = [[m - half - 9, y - 4], [m - half, y + 1], [m + half, y + 1], [m + half + 9, y - 4], [m + half * 0.72, y - tall * 0.72], [m + half * 0.55, y - tall], [m - half * 0.55, y - tall], [m - half * 0.72, y - tall * 0.72]]; S.poly(p, 'jade', { grain: 0.4 }); for (let x = -half + 4; x < half; x += 6) S.cap(m + x, y - 1, m + x * 0.7, y - tall + 2, 0.5, 0.5, R.jade[0], flat); S.cap(m - half * 0.58, y - tall, m + half * 0.58, y - tall, 1.6, 1.6, 'gold'); S.cap(m - half, y + 1.4, m + half, y + 1.4, 1.2, 1.2, 'gold'); };
  S.box(m - 32, top - 30, 64, 22, 'wood'); pane(m - 26, top - 25, 52, 13); roof(top - 28, 40, 18); roof(top + 3, 66, 16);
  for (const x of [L + 2, m - 22, m + 22, L + W - 2]) { S.rect(x, top + 5, 1, 4, INK); S.ell(x + 0.5, top + 13, 4.4, 4.2, 'red'); S.rect(x - 1, top + 11, 1, 3, R.red[3]); S.rect(x, top + 18, 1, 3, R.gold[1]); }
  // ground, path of light, wall of tiles
  for (let y = base; y < h; y++) for (let x = 0; x < w; x++) { const g = Math.abs(x - m) < 18 + (y - base) * 1.6, v = BAYER[(y & 3) * 4 + (x & 3)] / 15; S.put(x, y, g && v < 0.72 - (y - base) * 0.012 ? (v < 0.3 ? '#c98a3c' : '#8a5636') : v < 0.4 ? '#2b1f45' : '#231a3b'); }
  return S.canvas();
}
/* Banded gold lettering, drawn in blocks from hand-set 5 x 7 letters. */
const GL = { N: '10001 11001 10101 10011 10001 10001 10001', I: '111 010 010 010 010 010 111', G: '01110 10001 10000 10111 10001 10001 01110', H: '10001 10001 10001 11111 10001 10001 10001', T: '11111 00100 00100 00100 00100 00100 00100', L: '10000 10000 10000 10000 10000 10000 11111', E: '11111 10000 10000 11110 10000 10000 11111', S: '01111 10000 10000 01110 00001 00001 11110' };
function logo(word, k) {
  const g = [...word].map(c => GL[c].split(' ')), w = g.reduce((a, q) => a + (q[0].length + 1) * k, 0), S = sheet(w + 6, 7 * k + 8);
  const each = fn => { let X = 2; g.forEach((q, i) => { q.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '1') fn(X + x * k, 2 + y * k + (i % 2), y); }); X += (q[0].length + 1) * k; }); };
  each((x, y) => S.rect(x - 1, y - 1, k + 2, k + 5, INK)); each((x, y) => S.rect(x, y + k, k, 2, R.red[0])); each((x, y, r) => { S.rect(x, y, k, k, r < 2 ? '#fffbe6' : r < 5 ? '#ffd65c' : '#f5a52a'); }); return S.canvas();
}
root.Art = { INK, R, TW, TH, tile, back, charm, guest, icon, work, felt, scene, logo, CH, PEOPLE };
})(window);
