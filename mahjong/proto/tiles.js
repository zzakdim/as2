// Tile faces as SVG (viewBox 0 0 60 80). Our own drawings of the traditional suits.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.MJTiles = factory(root.MJ);
})(typeof self !== 'undefined' ? self : this, function (MJ) {
  'use strict';
  const BLUE = '#1f5fa8', RED = '#c8322f', GREEN = '#1f8a55', INK = '#1d2433';
  const NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const WIND = ['東', '南', '西', '北'], WIND_L = ['E', 'S', 'W', 'N'];

  const DOT_POS = {
    1: [[30, 40]], 2: [[30, 22], [30, 58]], 3: [[16, 18], [30, 40], [44, 62]],
    4: [[18, 22], [42, 22], [18, 58], [42, 58]], 5: [[17, 19], [43, 19], [30, 40], [17, 61], [43, 61]],
    6: [[19, 16], [41, 16], [19, 40], [41, 40], [19, 64], [41, 64]],
    7: [[14, 13], [30, 21], [46, 29], [19, 48], [41, 48], [19, 66], [41, 66]],
    8: [[19, 13], [41, 13], [19, 31], [41, 31], [19, 49], [41, 49], [19, 67], [41, 67]],
    9: [[14, 16], [30, 16], [46, 16], [14, 40], [30, 40], [46, 40], [14, 64], [30, 64], [46, 64]],
  };
  const DOT_COL = { 1: [RED], 2: [GREEN, BLUE], 3: [BLUE, RED, GREEN], 4: [BLUE, GREEN, GREEN, BLUE], 5: [BLUE, GREEN, RED, GREEN, BLUE],
    6: [GREEN, GREEN, RED, RED, RED, RED], 7: [GREEN, GREEN, GREEN, RED, RED, RED, RED], 8: new Array(8).fill(BLUE),
    9: [BLUE, BLUE, BLUE, RED, RED, RED, GREEN, GREEN, GREEN] };
  function dot(x, y, r, col) {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x}" cy="${y}" r="${r * 0.68}" fill="#fffdf6"/>` +
      `<circle cx="${x}" cy="${y}" r="${r * 0.42}" fill="${col}"/>`;
  }
  function dots(n) {
    if (n === 1) return `<circle cx="30" cy="40" r="20" fill="${GREEN}"/><circle cx="30" cy="40" r="15" fill="#fffdf6"/><circle cx="30" cy="40" r="11" fill="${RED}"/>` +
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 4; return `<circle cx="${30 + Math.cos(a) * 6}" cy="${40 + Math.sin(a) * 6}" r="1.7" fill="#fffdf6"/>`; }).join('') +
      `<circle cx="30" cy="40" r="2.6" fill="#fffdf6"/>`;
    const r = n <= 2 ? 11 : n <= 4 ? 9.5 : n <= 6 ? 8 : 7;
    return DOT_POS[n].map((p, i) => dot(p[0], p[1], r, DOT_COL[n][i])).join('');
  }
  function stick(x, y, h, col) {
    const w = 6.2;
    return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="3" fill="${col}"/>` +
      `<rect x="${x - w / 2 + 1.3}" y="${y - h / 2 + 2}" width="1.4" height="${h - 4}" rx=".7" fill="#ffffff" opacity=".35"/>` +
      `<rect x="${x - w / 2 - 0.6}" y="${y - 1}" width="${w + 1.2}" height="2" rx="1" fill="${col}" opacity=".9"/>`;
  }
  const BAM = {
    2: [[30, 22], [30, 58]], 3: [[30, 22], [19, 58], [41, 58]], 4: [[19, 22], [41, 22], [19, 58], [41, 58]],
    5: [[16, 22], [44, 22], [30, 40], [16, 58], [44, 58]], 6: [[16, 22], [30, 22], [44, 22], [16, 58], [30, 58], [44, 58]],
    7: [[30, 13], [16, 40], [30, 40], [44, 40], [16, 66], [30, 66], [44, 66]],
    8: [[13, 22], [24, 22], [36, 22], [47, 22], [13, 58], [24, 58], [36, 58], [47, 58]],
    9: [[16, 13], [30, 13], [44, 13], [16, 40], [30, 40], [44, 40], [16, 67], [30, 67], [44, 67]],
  };
  function bamboo(n) {
    if (n === 1) {
      // a little bamboo sparrow
      return `<ellipse cx="30" cy="44" rx="15" ry="12" fill="${GREEN}"/><circle cx="38" cy="30" r="8" fill="${GREEN}"/>` +
        `<path d="M45 29 l8 -2 l-7 5z" fill="#e3a21a"/><circle cx="40" cy="28" r="2" fill="#fffdf6"/><circle cx="40.5" cy="28" r="1" fill="${INK}"/>` +
        `<path d="M17 44 q-9 -2 -10 -12 q8 3 14 6z" fill="${RED}"/><path d="M22 48 q8 -10 20 -2" stroke="#fffdf6" stroke-width="2" fill="none"/>` +
        `<path d="M26 56 v10 M34 56 v10" stroke="${INK}" stroke-width="2"/>`;
    }
    const h = n === 7 || n === 9 ? 22 : n >= 5 ? 26 : 30;
    return BAM[n].map((p, i) => stick(p[0], p[1], h, (n === 5 && i === 2) || (n === 9 && i % 3 === 1) || (n === 7 && i === 0) ? RED : n === 8 && i % 2 ? BLUE : GREEN)).join('');
  }
  const txt = (x, y, s, size, col, w = 700) => `<text x="${x}" y="${y}" font-size="${size}" fill="${col}" font-weight="${w}" text-anchor="middle" font-family="'Noto Serif SC','Songti SC','PingFang SC','WenQuanYi Zen Hei',serif">${s}</text>`;

  function face(k) {
    const s = MJ.suitOf(k), r = MJ.rankOf(k);
    if (s === 'd') return dots(r);
    if (s === 'b') return bamboo(r);
    if (s === 'c') return txt(30, 36, NUM[r - 1], 26, INK) + txt(30, 70, '萬', 28, RED);
    if (s === 'w') return txt(30, 54, WIND[r - 1], 36, INK);
    if (s === 'r') {
      if (r === 1) return txt(30, 54, '中', 40, RED);
      if (r === 2) return txt(30, 54, '發', 38, GREEN);
      return `<rect x="12" y="14" width="36" height="52" rx="4" fill="none" stroke="${BLUE}" stroke-width="3.5"/><rect x="18" y="20" width="24" height="40" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.6"/>`;
    }
    // flowers 1-4 and seasons 5-8
    const col = [RED, '#c2569b', '#d08a17', GREEN][(r - 1) % 4];
    const petals = r <= 4
      ? [0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / 5; return `<ellipse cx="${30 + Math.cos(a) * 9}" cy="${40 + Math.sin(a) * 9}" rx="7" ry="5" transform="rotate(${a * 180 / Math.PI} ${30 + Math.cos(a) * 9} ${40 + Math.sin(a) * 9})" fill="${col}"/>`; }).join('') + `<circle cx="30" cy="40" r="4" fill="#e3a21a"/>`
      : `<circle cx="30" cy="40" r="11" fill="none" stroke="${col}" stroke-width="3"/>` + [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = i * Math.PI / 4; return `<line x1="${30 + Math.cos(a) * 14}" y1="${40 + Math.sin(a) * 14}" x2="${30 + Math.cos(a) * 19}" y2="${40 + Math.sin(a) * 19}" stroke="${col}" stroke-width="3" stroke-linecap="round"/>`; }).join('');
    return petals + `<path d="M30 52 q-2 10 2 18" stroke="${GREEN}" stroke-width="2" fill="none"/>` + txt(48, 74, String(((r - 1) % 4) + 1), 11, col);
  }
  // Small corner index for beginners: rank + suit colour (E/S/W/N for winds).
  function corner(k) {
    const s = MJ.suitOf(k), r = MJ.rankOf(k);
    if (s === 'r' || s === 'f') return '';
    const label = s === 'w' ? WIND_L[r - 1] : String(r);
    const col = s === 'd' ? BLUE : s === 'b' ? GREEN : s === 'c' ? RED : INK;
    return `<text x="7" y="13" font-size="12" font-weight="800" fill="${col}" font-family="system-ui,sans-serif" text-anchor="middle">${label}</text>`;
  }
  const cache = {};
  function svg(k, withCorner) {
    const key = k + (withCorner ? 'c' : '');
    if (!cache[key]) {
      // characters/winds/dragons are big glyphs; the corner index sits clear of them
      cache[key] = `<svg viewBox="0 0 60 80" aria-hidden="true">${face(k)}${withCorner ? corner(k) : ''}</svg>`;
    }
    return cache[key];
  }
  return { svg, face };
});
