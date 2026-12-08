// Trip postcards: an ink drawing per chapter, built from 10 pieces. Each level won draws one piece.
// Postcards.svg(chapterId, done[10], newIndex (the piece to animate, or -1), locked) -> SVG string (viewBox 300 x 200).
(function (root) {
  const K = '#23222b';
  const s = (d, w = 2) => `<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const f = (d, fill, w = 2) => `<path d="${d}" fill="${fill}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const wash = (d, fill, o = 0.55) => `<path d="${d}" fill="${fill}" opacity="${o}"/>`;

  const ART = {
    seaside: [
      // 0 sun
      wash('M0 0h300v120H0z', '#f1d8a8', 0.5) + f('M222 52a20 20 0 1 0 40 0a20 20 0 1 0-40 0', '#f0b64a'),
      // 1 sea
      wash('M0 112h300v88H0z', '#9cc0cf', 0.7) + s('M0 112h300') + s('M20 130q10-6 20 0t20 0M90 146q10-6 20 0t20 0M200 132q10-6 20 0t20 0M150 168q10-6 20 0t20 0', 1.6),
      // 2 sand
      f('M0 200V172q70-18 150-10t150-6V200z', '#e8cf9a'),
      // 3 lighthouse
      f('M44 112l6-56h16l6 56z', '#fffaf0') + f('M47 88h22l1 10H46zM50 64h16l1 9H49z', '#b4413c') + f('M50 46h16v10H50z', '#f0b64a') + s('M46 46l12-8 12 8z'),
      // 4 sailboat
      s('M176 120h44l-8 10h-30z') + f('M198 118V74l18 40z', '#fffaf0') + f('M196 118V80l-14 34z', '#b4413c'),
      // 5 gulls
      s('M118 52q6-6 12 0q6-6 12 0M150 40q5-5 10 0q5-5 10 0M132 70q4-4 8 0q4-4 8 0', 1.8),
      // 6 houses on the cliff
      f('M240 112v-24h20v24zM262 112v-30h22v30z', '#fffaf0') + f('M238 88l12-10 12 10zM260 82l13-11 13 11z', '#4f6d8c') + s('M248 98h4v6h-4zM270 92h5v7h-5z', 1.4),
      // 7 clouds
      f('M30 34q2-10 14-8q6-8 16 0q12-2 12 8z', '#fffaf0', 1.6) + f('M150 20q2-8 12-6q5-7 13 0q10-2 10 6z', '#fffaf0', 1.6),
      // 8 umbrella
      s('M110 186v-34') + f('M84 154q26-26 52 0q-6-5-13 0q-6-5-13 0q-6-5-13 0q-7-5-13 0z', '#b4413c'),
      // 9 bunting
      s('M0 8q75 22 150 8t150 8', 1.4) + [20, 60, 100, 140, 180, 220, 260].map((x, i) => f(`M${x} ${12 + (i % 3)}l8 0l-4 9z`, ['#b4413c', '#f0b64a', '#4f6d8c'][i % 3], 1.2)).join(''),
    ],
    kitchen: [
      wash('M0 0h300v200H0z', '#efe2c4', 0.6) + f('M30 24h80v62H30z', '#cfe1ea') + s('M70 24v62M30 55h80'),
      f('M150 60h130v6H150z', '#a8794a'),
      f('M170 60v-12q0-12 16-12h8q16 0 16 12v12z', '#4f6d8c') + s('M210 46q12 0 8 12M170 50q-8-2-10-10', 1.8),
      f('M232 60V38h14v22zM252 60V32h16v28z', '#fffaf0') + f('M232 38h14v-4h-14zM252 32h16v-4h-16z', '#b4413c'),
      f('M10 140h280v10H10z', '#a8794a') + s('M30 150v50M270 150v50'),
      f('M40 140q0-20 30-20t30 20z', '#d9a05b') + s('M54 128l6 8M68 124l6 9M82 126l5 8', 1.4),
      f('M200 140v-18h50v18z', '#3e3d47') + s('M196 122h58M250 128h14', 2) + s('M212 112q4-6 0-12M226 112q4-6 0-12M240 112q4-6 0-12', 1.4),
      s('M130 10v20M150 10v26M170 10v18') + f('M124 30h12l-6 14zM146 36a4 4 0 1 0 8 0a4 4 0 1 0-8 0M164 28h12v4h-12z', '#fffaf0', 1.6),
      f('M128 140l4-20h20l4 20z', '#b4413c') + f('M134 120q-6-16 6-22q2 12 2 22M146 120q6-18 14-16q-6 8-10 16', '#7a9a5a', 1.6),
      f('M112 172q30-14 60 0z', '#e3b86a') + s('M112 172h60M122 168l8-6M142 164v-5M160 168l-8-6', 1.4),
    ],
    library: [
      wash('M0 0h300v200H0z', '#e8dcc0', 0.6) + f('M10 20h110v160H10z', '#a8794a') + s('M10 70h110M10 120h110'),
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => f(`M${16 + i * 12} 70v-${36 + (i % 3) * 6}h10v${36 + (i % 3) * 6}z`, ['#b4413c', '#4f6d8c', '#6a8f5a', '#d9a05b'][i % 4], 1.4)).join(''),
      [0, 1, 2, 3, 4, 5, 6, 7].map((i) => f(`M${16 + i * 12} 120v-${34 + ((i + 1) % 3) * 6}h10v${34 + ((i + 1) % 3) * 6}z`, ['#4f6d8c', '#d9a05b', '#b4413c', '#6a8f5a'][i % 4], 1.4)).join(''),
      f('M170 100V50q0-30 40-30t40 30v50z', '#cfe1ea') + s('M210 20v80M170 60h80'),
      s('M270 130v-50h-14') + f('M246 80h20l-4-14h-12z', '#f0b64a'),
      f('M140 130h150v8H140z', '#a8794a') + s('M150 138v62M280 138v62'),
      f('M180 130l26-6v6zM232 130l-26-6v6z', '#fffaf0', 1.6) + s('M206 124v6', 1.4),
      f('M150 130v-4a14 14 0 1 1 0.1 0z', '#9cc0cf') + s('M150 98v28M138 112h24', 1.2),
      s('M128 200l-12-150M108 200l-12-150M126 180h-20M122 150h-20M119 120h-20M115 90h-20M112 62h-20', 1.8),
      f('M250 130q-2-12 6-14l2-6 4 6h4l4-6 2 6q8 2 6 14z', '#3e3d47', 1.4) + s('M276 128q10 0 8-10', 1.6),
    ],
    garden: [
      wash('M0 0h300v120H0z', '#d9e8ef', 0.7) + f('M236 40a18 18 0 1 0 36 0a18 18 0 1 0-36 0', '#f0b64a'),
      f('M0 130q60-40 140-20t160-10V200H0z', '#9bb57a'),
      s('M0 150h300M0 166h300', 1.6) + [10, 40, 70, 100, 130, 160, 190, 220, 250, 280].map((x) => s(`M${x} 176v-34l4-6 4 6v34`, 1.6)).join(''),
      f('M40 140v-30h8v30z', '#a8794a') + f('M44 112q-34-4-20-34q6-24 26-18q24-4 20 22q10 26-26 30z', '#6a8f5a'),
      [70, 96, 120, 148, 172].map((x, i) => s(`M${x} 196v-18`, 1.4) + f(`M${x - 5} 178a5 5 0 1 0 10 0a5 5 0 1 0-10 0`, ['#b4413c', '#f0b64a', '#c57ab3', '#b4413c', '#f0b64a'][i], 1.4)).join(''),
      f('M216 140v-30h44v30z', '#c9a46b') + f('M212 112l26-18 26 18z', '#b4413c') + s('M232 140v-16h12v16', 1.6),
      f('M180 200q10-30 30-58l14 0q-14 28-14 58z', '#e3cfa0', 1.4),
      s('M120 70q6-8 10 0q4-8 10 0M128 74v4', 1.4) + f('M150 60q-8-8-2-12q6 2 2 12q8-6 12-2q-4 6-12 2z', '#c57ab3', 1.2),
      s('M286 140v-44') + f('M276 96h20v-14h-20z', '#4f6d8c') + f('M272 84l14-10 14 10z', '#b4413c', 1.6) + f('M284 88a2 2 0 1 0 4 0a2 2 0 1 0-4 0', K, 1),
      f('M10 196v-18h22v18z', '#4f6d8c') + s('M32 182l12-8M10 184q-8-4-2-10', 1.8),
    ],
  };

  function svg(id, done, newIdx = -1, locked = false) {
    const pieces = ART[id] || [];
    let body = '';
    // pieces ink in, in order, one per level won; the rest show as a faint pencil sketch
    const got = locked ? 0 : done.filter(Boolean).length;
    pieces.forEach((p, k) => {
      const on = k < got;
      body += `<g class="piece${on ? ' on' : ''}${k === newIdx ? ' new' : ''}">${p}</g>`;
    });
    const stamp = `<g transform="translate(252 150) rotate(6)"><rect x="0" y="0" width="38" height="44" fill="#fffaf0" stroke="${K}" stroke-width="1.4" stroke-dasharray="3 2"/><text x="19" y="27" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="14" fill="#8c2f39">K</text></g>`;
    const faint = `<rect x="1" y="1" width="298" height="198" fill="none" stroke="${K}" stroke-opacity=".25"/>`;
    const lock = locked ? `<text x="150" y="112" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="800" font-size="40" fill="${K}" opacity=".35">?</text>` : '';
    return `<svg class="pc" viewBox="0 0 300 200" xmlns="http://www.w3.org/2000/svg">${faint}${body}${stamp}${lock}</svg>`;
  }

  const api = { svg, ART };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Postcards = api;
})(typeof window !== 'undefined' ? window : globalThis);
