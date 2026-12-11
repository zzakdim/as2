// Skin: the frames behind buttons, panels, cards and ribbons. Each one is a small SVG used as a
// 9-slice border-image, so corners stay crisp at any size. Edges get a seeded wobble so they read
// as inked by hand rather than as perfect rounded rectangles. Injected as one <style> block.
(function () {
  const K = '#2b1b14';
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const j = (v, a) => +(v + (rnd() - 0.5) * 2 * a).toFixed(1);
  // A closed path through pts with each straight edge split into wobbling steps.
  function wob(pts, amp = 0.7, steps = 4) {
    let d = '';
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
      if (!i) d += `M${x0},${y0}`;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
        d += s === steps ? ` L${x1},${y1}` : ` L${j(x, amp)},${j(y, amp)}`;
      }
    }
    return d + 'Z';
  }
  const url = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  const svgw = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;
  const inset = (pts, k, c) => pts.map(([x, y]) => [x + Math.sign(c[0] - x) * k, y + Math.sign(c[1] - y) * k]);

  // Plaque: a cut-corner board with a shadow under it and a thin engraved rule inside.
  function plaque(fill, rule = K, shade = K) {
    const P = [[9, 3], [55, 3], [61, 9], [61, 53], [55, 59], [9, 59], [3, 53], [3, 9]];
    const sh = P.map(([x, y]) => [x, y + 4]);
    return url(svgw(64, 64,
      `<path d="${wob(sh, 0.5)}" fill="${shade}"/>` +
      `<path d="${wob(P, 0.6)}" fill="${fill}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="${wob(inset(P, 4.5, [32, 31]), 0.4)}" fill="none" stroke="${rule}" stroke-width="1.2" opacity="0.4"/>`));
  }
  // Banner: a cloth ribbon with swallowtail ends, for the main call to action.
  function banner(fill, dark) {
    const P = [[3, 3], [61, 3], [53, 31], [61, 59], [3, 59], [11, 31]];
    return url(svgw(64, 64,
      `<path d="${wob(P.map(([x, y]) => [x, y + 4]), 0.5)}" fill="${K}"/>` +
      `<path d="${wob(P, 0.6)}" fill="${fill}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>` +
      `<path d="M14,47 L50,47 L52,52 L12,52 Z" fill="${dark}" opacity="0.6"/>` +
      `<path d="M13,9 L51,9" stroke="#fff" stroke-width="1.6" opacity="0.25"/>`));
  }
  // Parchment sheet with a deckled edge and small corner flourishes.
  function sheet(fill, edge) {
    const P = [[6, 6], [90, 6], [90, 90], [6, 90]];
    const fl = (x, y, sx, sy) => `<path d="M${x},${y + 16 * sy} Q${x},${y} ${x + 16 * sx},${y} M${x + 4 * sx},${y + 10 * sy} Q${x + 4 * sx},${y + 4 * sy} ${x + 10 * sx},${y + 4 * sy}" fill="none" stroke="${K}" stroke-width="1.6" opacity="0.55"/><circle cx="${x + 3 * sx}" cy="${y + 3 * sy}" r="1.6" fill="${K}" opacity="0.6"/>`;
    return url(svgw(96, 96,
      `<path d="${wob(P.map(([x, y]) => [x, y + 5]), 1.1, 9)}" fill="${K}" opacity="0.75"/>` +
      `<path d="${wob(P, 1.1, 9)}" fill="${fill}" stroke="${K}" stroke-width="3.2" stroke-linejoin="round"/>` +
      `<path d="${wob(P.map(([x, y]) => [x + (x < 48 ? 5 : -5), y + (y < 48 ? 5 : -5)]), 0.8, 9)}" fill="none" stroke="${edge}" stroke-width="3" opacity="0.5"/>` +
      fl(14, 14, 1, 1) + fl(82, 14, -1, 1) + fl(14, 82, 1, -1) + fl(82, 82, -1, -1)));
  }
  // Ribbon scroll for rarity tags: a band with folded tails.
  function ribbon(fill) {
    return url(svgw(48, 24,
      `<path d="M1,6 L9,6 L9,21 L1,21 L5,13.5 Z" fill="${fill}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M47,6 L39,6 L39,21 L47,21 L43,13.5 Z" fill="${fill}" stroke="${K}" stroke-width="1.6" stroke-linejoin="round"/>` +
      `<path d="M9,21 L13,18 L9,18 Z M39,21 L35,18 L39,18 Z" fill="${K}"/>` +
      `<path d="${wob([[7, 2], [41, 2], [41, 18], [7, 18]], 0.4, 3)}" fill="${fill}" stroke="${K}" stroke-width="1.8" stroke-linejoin="round"/>` +
      `<path d="M9,5 L39,5" stroke="#fff" stroke-width="1" opacity="0.3"/>`));
  }
  // Wax seal for round buttons.
  function seal(fill, ring) {
    let d = '';
    for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI * 2, r = 25 + (i % 2 ? 1.6 : -0.6) + (rnd() - 0.5) * 1.4; d += (i ? ' L' : 'M') + (32 + Math.cos(a) * r).toFixed(1) + ',' + (31 + Math.sin(a) * r).toFixed(1); }
    return url(svgw(64, 64,
      `<path d="${d}Z" fill="${K}" transform="translate(0,3.5)"/>` +
      `<path d="${d}Z" fill="${fill}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>` +
      `<circle cx="32" cy="31" r="18" fill="none" stroke="${ring}" stroke-width="2" stroke-dasharray="3 3" opacity="0.7"/>` +
      `<path d="M20,18 Q28,12 38,14" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round" opacity="0.3"/>`));
  }
  // Paper grain and wood grain, tiled behind screens.
  const grain = (base, op) => url(svgw(220, 220, `<filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 ${op} 0"/></filter><rect width="220" height="220" fill="${base}"/><rect width="220" height="220" filter="url(#n)"/>`));
  const wood = url(svgw(400, 160, `<filter id="w"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.12" numOctaves="3" seed="9"/><feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.07  0 0 0 0 0.04  0 0 0 0.55 0"/></filter><rect width="400" height="160" fill="#4a3122"/><rect width="400" height="160" filter="url(#w)"/>`));

  const TIER = {Common: '#8f8a80', Uncommon: '#4f8a3a', Rare: '#2f63ad', Epic: '#7a3fb0', Legendary: '#c98a12'};
  const css = [
    `:root{--plaque:${plaque('#f1dfb4')};--plaque-on:${plaque('#f2c84b', '#7a5410')};--plaque-red:${plaque('#e9b3a6')};--plaque-dark:${plaque('#3b2619', '#f1dfb4', '#120a06')};` +
    `--banner:${banner('#b8342c', '#6e1a14')};--banner-gold:${banner('#e2b23c', '#8a6514')};--sheet:${sheet('#f3e3bd', '#c9a96a')};--card:${sheet('#efdcb2', '#b9965a')};` +
    `--seal:${seal('#9a2e24', '#f1dfb4')};--seal-gold:${seal('#d9a838', '#5a3d10')};--paper:${grain('#ead6a8', 0.16)};--wood:${wood}}`,
  ];
  for (const t in TIER) css.push(`.rib-${t}{border-image:${ribbon(TIER[t])} 4 10 6 10 fill / 4px 10px 6px 10px stretch}`);
  const st = document.createElement('style'); st.id = 'skin'; st.textContent = css.join('\n');
  document.head.appendChild(st);
})();
