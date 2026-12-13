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
    lodge: [
      wash('M0 0h300v130H0z', '#c9cfe3', 0.75) + f('M232 34a14 14 0 1 0 28 0a14 14 0 1 0-28 0', '#f6ecc8', 1.6),
      f('M0 130L60 60l40 40 50-70 60 80 40-40 50 60z', '#8d9ab8'),
      f('M38 82l22-22 22 22-8 2-14-8-12 8zM128 52l22-22 26 32-10 0-12-8-14 6z', '#fffaf0', 1.4),
      wash('M0 130h300v70H0z', '#f4f1ea', 1) + s('M0 130q80-10 150 0t150-4'),
      [20, 44, 260, 282].map((x) => f(`M${x} 160l12-40 12 40z`, '#4f6d5a', 1.6) + s(`M${x + 12} 160v8`, 1.6)).join(''),
      f('M110 170v-34h70v34z', '#a8794a') + f('M102 138l43-30 43 30z', '#6b4a32') + s('M110 148h70M110 158h70', 1),
      f('M132 170v-18h14v18z', '#4a3326') + f('M156 146h16v12h-16z', '#f0b64a', 1.6),
      f('M164 120v-16h8v22z', '#6b4a32') + s('M168 100q-6-8 2-14q8-6 0-14', 1.4),
      [[40, 20], [80, 40], [120, 14], [200, 22], [180, 50], [270, 60], [24, 50]].map(([x, y]) => s(`M${x - 3} ${y}h6M${x} ${y - 3}v6`, 1.4)).join(''),
      s('M200 176l10-44M208 176l10-44', 2) + s('M196 176h18M204 176h18', 1.6) + f('M222 176v-14h10v14z', '#b4413c', 1.4),
    ],
    market: [
      wash('M0 0h300v120H0z', '#e9d9b8', 0.7),
      f('M0 120V50h46v70zM46 120V36h50v84zM204 120V42h50v78zM254 120V56h46v64z', '#e8d2a8') + s('M12 64h10v12H12zM60 52h10v12H60zM218 58h10v12h-10zM266 70h10v12h-10z', 1.4),
      f('M120 120V30h60v90z', '#d9b47a') + f('M120 30l30-22 30 22z', '#6b4a32') + f('M136 44a14 14 0 1 0 28 0a14 14 0 1 0-28 0', '#fffaf0', 1.6) + s('M150 44v-8M150 44l6 4', 1.6),
      wash('M0 120h300v80H0z', '#cdbb98', 0.9) + s('M0 140h300M0 162h300M0 184h300', 1) + [20, 60, 100, 140, 180, 220, 260].map((x, i) => s(`M${x + (i % 2) * 20} 120v20M${x + 10} 140v22M${x} 162v22`, 0.8)).join(''),
      f('M14 128h70v-14H14z', '#fffaf0') + [0, 1, 2, 3, 4].map((k) => f(`M${14 + k * 14} 114h14v-12h-14z`, k % 2 ? '#fffaf0' : '#b4413c', 1.4)).join('') + s('M18 128v36M80 128v36'),
      f('M214 128h70v-14h-70z', '#fffaf0') + [0, 1, 2, 3, 4].map((k) => f(`M${214 + k * 14} 114h14v-12h-14z`, k % 2 ? '#fffaf0' : '#4f6d8c', 1.4)).join('') + s('M218 128v36M280 128v36'),
      f('M24 150h22v14H24zM52 150h22v14H52z', '#c9a46b', 1.4) + [30, 38, 58, 66].map((x, i) => f(`M${x - 4} 148a4 4 0 1 0 8 0a4 4 0 1 0-8 0`, ['#e07b39', '#f0b64a', '#b4413c', '#7a9a5a'][i], 1.2)).join(''),
      s('M0 14q75 18 150 6t150 10', 1.4) + [24, 64, 104, 196, 236, 276].map((x, i) => f(`M${x} ${16 + (i % 3)}l8 0l-4 9z`, ['#b4413c', '#f0b64a', '#4f6d8c'][i % 3], 1.2)).join(''),
      s('M110 196v-60', 2.2) + f('M102 136h16l-3-12h-10z', '#f0b64a', 1.6),
      f('M180 190q-6-8 2-12q8-4 12 4l6-2-4 6q-2 6-10 6z', '#8d8d99', 1.2) + f('M196 176a2 2 0 1 0 4 0a2 2 0 1 0-4 0', K, 1),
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
