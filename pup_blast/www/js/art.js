// Shared hand-drawn look: the same language as the pups and the Dig Spot yard. Every shape gets a
// slightly wobbly edge, an outline in a darker shade of its own colour (never plain black), a lit top,
// a shaded bottom and a soft shine. Drawn once at startup and handed to CSS as custom properties:
//   --tile-<color>-<variant>   board and tray blocks (7 colours × 3 hand-drawn variants)
//   --icon-dig, --icon-kennel  the home tiles (and ICONS: small inline icons used in place of emoji)
(function (root) {
  'use strict';

  function rng(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  // Mix a #rrggbb colour toward white (amt > 0) or toward a deep warm dark (amt < 0).
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const ch = [n >> 16, (n >> 8) & 255, n & 255];
    const to = amt > 0 ? [255, 255, 255] : [40, 18, 36];
    const a = Math.abs(amt);
    return '#' + ch.map((c, i) => Math.round(c + (to[i] - c) * a).toString(16).padStart(2, '0')).join('');
  }
  const f = (n) => +n.toFixed(2);

  // A rounded rectangle traced by hand: points along the outline, each nudged in or out a little,
  // joined with smooth curves. Same seed, same shape.
  function wobblyRect(x0, y0, x1, y1, r, seed, jitter) {
    const rand = rng(seed);
    const pts = [];
    const corner = (cx, cy, a0) => { for (let k = 0; k <= 3; k++) { const a = a0 + (k / 3) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
    const edge = (ax, ay, bx, by) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 7)); for (let k = 1; k < n; k++) pts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); };
    corner(x1 - r, y0 + r, -Math.PI / 2); edge(x1, y0 + r, x1, y1 - r);
    corner(x1 - r, y1 - r, 0); edge(x1 - r, y1, x0 + r, y1);
    corner(x0 + r, y1 - r, Math.PI / 2); edge(x0, y1 - r, x0, y0 + r);
    corner(x0 + r, y0 + r, Math.PI); edge(x0 + r, y0, x1 - r, y0);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const p = pts.map(([x, y]) => { const d = Math.hypot(x - cx, y - cy) || 1, j = (rand() - 0.5) * 2 * jitter; return [x + (x - cx) / d * j, y + (y - cy) / d * j]; });
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let m = mid(p[p.length - 1], p[0]);
    let d = `M${f(m[0])} ${f(m[1])}`;
    for (let i = 0; i < p.length; i++) { const q = p[i], n = mid(q, p[(i + 1) % p.length]); d += `Q${f(q[0])} ${f(q[1])} ${f(n[0])} ${f(n[1])}`; }
    return d + 'Z';
  }

  // One block: a chunky candy tile with a darker side, a lit face, a shine swoosh and a few specks.
  function blockTile(hex, seed) {
    const rand = rng(seed * 97 + 13);
    const line = shade(hex, -0.58), side = shade(hex, -0.24), top = shade(hex, 0.2);
    const specks = Array.from({ length: 3 }, () => `<circle cx="${f(9 + rand() * 22)}" cy="${f(14 + rand() * 16)}" r="${f(0.6 + rand() * 0.6)}" fill="${side}" opacity=".45"/>`).join('');
    const sx = f(11 + rand() * 2), sy = f(9 + rand());
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset=".7" stop-color="${hex}"/></linearGradient></defs>`
      + `<path d="${wobblyRect(1.6, 1.8, 38.4, 38.4, 8, seed, 0.55)}" fill="${side}" stroke="${line}" stroke-width="2.1" stroke-linejoin="round"/>`
      + `<path d="${wobblyRect(3.6, 3.4, 36.4, 33.8, 6.5, seed + 5, 0.45)}" fill="url(#g)"/>`
      + specks
      + `<path d="M${sx - 5} ${sy + 4}Q${sx - 4} ${sy - 2} ${sx + 4} ${sy - 3.2}" stroke="#fff" stroke-opacity=".7" stroke-width="2.6" stroke-linecap="round" fill="none"/>`
      + `<circle cx="${f(sx + 8.5)}" cy="${f(sy - 3.4)}" r="1.4" fill="#fff" opacity=".65"/>`
      + `<path d="M8 35.6Q20 37.2 32 35.6" stroke="${line}" stroke-opacity=".25" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>`;
  }

  // The same seven colours as --c1 … --c7 in style.css.
  const COLORS = ['#ff6f6f', '#ffa94d', '#ffd84d', '#5fd98a', '#4fc0f5', '#9a86ff', '#ff86cf'];

  // Home tile icons, drawn like the yard sign and the pups: outlined, shaded, a little uneven.
  const ICON_DIG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
    <ellipse cx="22" cy="43.6" rx="17" ry="3" fill="#000" opacity=".25"/>
    <g transform="translate(29 3) rotate(30)">
      <path d="M-5.6 1.6H5.6Q7.4 1.8 7 3.8Q6.6 5.4 5 5.4H-5Q-6.6 5.4-7 3.8Q-7.4 1.8-5.6 1.6Z" fill="#6b4329" stroke="#3a2010" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M0 5V24" stroke="#3a2010" stroke-width="6" stroke-linecap="round"/>
      <path d="M0 5V24" stroke="#c98a52" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M-.7 7.5V21" stroke="#ecb784" stroke-width="1.1" stroke-linecap="round"/>
      <path d="M-9 23.4Q0 20.6 9 23.4Q10 33.6 0 42.6Q-10 33.6-9 23.4Z" fill="#b9c6d4" stroke="#475563" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M-6.4 26Q-6.4 32 -2.4 36.4" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round" fill="none"/>
      <path d="M5.6 27.4Q5.4 32.6 2.4 36" stroke="#7b8a99" stroke-width="1.4" stroke-linecap="round" fill="none"/>
    </g>
    <path d="M5 43.4Q6.4 34.6 14.6 33.2Q19 30.6 24 33.6Q33.6 34 37.6 43.4Z" fill="#8a5a33" stroke="#4a2c16" stroke-width="2" stroke-linejoin="round"/>
    <path d="M10 38.4Q13 35.4 17.6 35.6" stroke="#b07a4a" stroke-width="2" stroke-linecap="round" fill="none"/>
    <circle cx="27.6" cy="39.4" r="1.4" fill="#c9a37a"/><circle cx="13.4" cy="41" r="1" fill="#5e3b1c"/><circle cx="32" cy="41.6" r=".9" fill="#5e3b1c"/>
  </svg>`;
  const ICON_KENNEL = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48">
    <ellipse cx="24" cy="43" rx="18" ry="3.2" fill="#000" opacity=".25"/>
    <path d="M8.6 20.6L9 42H39.2L39.4 20.4" fill="#e8925a" stroke="#6b3418" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M10.6 30Q24 31.4 37.6 29.8M10.8 36.4Q24 37.4 37.8 36" stroke="#c46a3a" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    <path d="M17 42V33.6Q17.4 26.4 24 26.2Q30.6 26.4 31 33.6V42Z" fill="#3a1f10" stroke="#2a140a" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M19.4 33Q20 28.6 23.6 28.2" stroke="#5a3420" stroke-width="1.4" fill="none" stroke-linecap="round"/>
    <path d="M4 22.4L23.8 5.4L44 22Q44.6 24.6 42 24.4L23.8 9.6L6.2 24.6Q3.4 24.8 4 22.4Z" fill="#d94a4a" stroke="#6e1a22" stroke-width="2.1" stroke-linejoin="round"/>
    <path d="M9.6 19.8L23.8 7.8" stroke="#ff8a7a" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M19 16.6Q24 13.6 29 16.6L28 20.2Q24 18.6 20 20.2Z" fill="#ffe3b0" stroke="#a8743c" stroke-width="1.4" stroke-linejoin="round"/>
    <circle cx="35.6" cy="27.2" r="1.1" fill="#6b3418"/>
  </svg>`;


  // Small inline icons in the same style, to replace emoji (which bring Apple's glossy look along).
  const ICONS = {
    lock: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.6 11V8.4Q7.8 3.6 12 3.4Q16.2 3.6 16.4 8.4V11" fill="none" stroke="#5c6470" stroke-width="4.2" stroke-linecap="round"/><path d="M7.6 11V8.4Q7.8 3.6 12 3.4Q16.2 3.6 16.4 8.4V11" fill="none" stroke="#c3ccd6" stroke-width="2" stroke-linecap="round"/><path d="M5 11.4Q5.2 9.8 6.8 9.8H17.2Q18.8 9.8 19 11.4L19.2 18.6Q19 20.8 16.8 21H7.2Q5 20.8 4.8 18.6Z" fill="#ffc93a" stroke="#8a5a10" stroke-width="1.7" stroke-linejoin="round"/><path d="M7 12.4Q12 11.6 17 12.4" stroke="#fff3c4" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M12 14.2a1.6 1.6 0 0 1 .9 2.9l.4 2h-2.6l.4-2a1.6 1.6 0 0 1 .9-2.9z" fill="#6b4210"/></svg>`,
    gift: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.6Q8.6 2.4 6.6 4.6Q5.6 6.6 9 7.6M12 7.6Q15.4 2.4 17.4 4.6Q18.4 6.6 15 7.6" fill="#ffd04a" stroke="#8a5a10" stroke-width="1.5" stroke-linejoin="round"/><path d="M4.6 12.4L5 20.2Q5.2 21.2 6.2 21.2H17.8Q18.8 21.2 19 20.2L19.4 12.4Z" fill="#e8554e" stroke="#6e1a22" stroke-width="1.7" stroke-linejoin="round"/><path d="M3.6 8.6Q3.6 7.4 4.8 7.4H19.2Q20.4 7.4 20.4 8.6V11.6Q20.4 12.6 19.2 12.6H4.8Q3.6 12.6 3.6 11.6Z" fill="#ff7a6e" stroke="#6e1a22" stroke-width="1.7" stroke-linejoin="round"/><path d="M10.4 7.6H13.6V21.1H10.4Z" fill="#ffd04a" stroke="#8a5a10" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.6 9.4H9" stroke="#ffd0c8" stroke-width="1.4" stroke-linecap="round"/></svg>`,
    dig: `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><g transform="translate(15 1.6) rotate(32)"><path d="M0 2.4V11" stroke="#3a2010" stroke-width="3.6" stroke-linecap="round"/><path d="M0 2.4V11" stroke="#c98a52" stroke-width="1.8" stroke-linecap="round"/><path d="M-4.6 10.6Q0 9.2 4.6 10.6Q5 15.8 0 20.4Q-5 15.8-4.6 10.6Z" fill="#b9c6d4" stroke="#475563" stroke-width="1.5" stroke-linejoin="round"/><path d="M-3 12.2Q-3 15.2-1 17.2" stroke="#fff" stroke-opacity=".85" stroke-width="1.2" stroke-linecap="round" fill="none"/></g><path d="M2.6 21.8Q3.4 17.4 7.6 16.8Q10 15.4 12.4 17Q17.4 17.2 19.2 21.8Z" fill="#8a5a33" stroke="#4a2c16" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    paw: `<svg xmlns="http://www.w3.org/2000/svg" class="ico" viewBox="0 0 24 24" aria-hidden="true"><g fill="#c9773a" stroke="#5a3214" stroke-width="1.4"><path d="M12 11.6Q16.8 11.8 17.6 16.6Q17.6 20.2 14.6 19.8Q12 19 9.4 19.8Q6.4 20.2 6.4 16.6Q7.2 11.8 12 11.6Z"/><ellipse cx="5.4" cy="10" rx="2.2" ry="2.7" transform="rotate(-20 5.4 10)"/><ellipse cx="9.4" cy="5.8" rx="2.2" ry="2.8"/><ellipse cx="14.6" cy="5.8" rx="2.2" ry="2.8"/><ellipse cx="18.6" cy="10" rx="2.2" ry="2.7" transform="rotate(20 18.6 10)"/></g><path d="M9.4 14.4Q11 13.2 12.8 13.6" stroke="#f0b27a" stroke-width="1.2" stroke-linecap="round" fill="none"/></svg>`,
  };

  const toUrl = (s) => `url("data:image/svg+xml,${encodeURIComponent(s.replace(/\s*\n\s*/g, ''))}")`;
  function install(doc) {
    const st = (doc || root.document).documentElement.style;
    COLORS.forEach((c, i) => { for (let v = 0; v < 3; v++) st.setProperty(`--tile-${i + 1}-${v}`, toUrl(blockTile(c, i * 7 + v * 31 + 3))); });
    st.setProperty('--icon-dig', toUrl(ICON_DIG));
    st.setProperty('--icon-kennel', toUrl(ICON_KENNEL));
    st.setProperty('--icon-paw', toUrl(ICONS.paw));
  }

  root.PB = root.PB || {};
  root.PB.Art = { rng, shade, wobblyRect, blockTile, COLORS, ICONS, install };
  if (root.document) install(root.document);
})(typeof globalThis !== 'undefined' ? globalThis : this);
