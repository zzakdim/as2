// Faces: units.js came out of art.py with one shared eye helper, so every soldier had the same
// shiny bead eyes and brows. This pass swaps each unit's eyes for its own expression and gives
// each warband its own skin tone. Loaded after units.js and units_more.js, before mounts.js.
(function () {
  const S = typeof SPR !== 'undefined' ? SPR : window.SPR;
  const K = '#2b1b14';
  const ln = (d, w = 2.4, c = K) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const fl = (d, f, w = 1.8) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const dot = (x, y, r, c = K) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="none"/>`;
  const f = n => +n.toFixed(1);

  // Each face gets the left eye x, right eye x and eye line y from the old art. sk = skin shade.
  const FACES = {
    // Huscarl: face lost in the helm's shadow, only a cold glint of eyes.
    huscarl: (a, b, y) =>
      `<path d="M${a - 9},${y - 2} L${b + 9},${y - 2} L${b + 8},${y + 5} Q0,${y + 7} ${a - 8},${y + 5} Z" fill="${K}" opacity="0.5" stroke="none"/>` +
      fl(`M${a - 4.5},${y + 0.6} L${a + 4},${y + 2.2} L${a - 2.6},${y + 4} Z`, '#f3e9c8', 0.6) + fl(`M${b + 4.5},${y + 0.6} L${b - 4},${y + 2.2} L${b + 2.6},${y + 4} Z`, '#f3e9c8', 0.6),
    // Jarl: old and unimpressed. Hooded lids slanting down, a scar through the right eye.
    jarl: (a, b, y, sk) => (y += 3.4,
      [a, b].map((x, i) => { const o = i ? -1 : 1; return dot(x, y + 0.8, 2.4) +
        `<path d="M${x - 4.6},${y + 0.6 - o * 1.4} L${x + 4.6},${y + 0.6 + o * 1.4} L${x + 4.6},${y - 4} L${x - 4.6},${y - 4} Z" fill="${sk}" stroke="none"/>` +
        ln(`M${x - 4.6},${y + 0.6 - o * 1.4} L${x + 4.6},${y + 0.6 + o * 1.4}`, 2.4); }).join('') +
      ln(`M${b + 3},${y - 3} L${b - 1},${y + 6}`, 1.8, '#9b4a3c')),
    // Privateer: a wink and a sideways look, one brow cocked.
    privateer: (a, b, y) =>
      ln(`M${a - 4},${y + 1} Q${a},${y - 3} ${a + 4},${y + 1}`, 2.6) +
      `<ellipse cx="${b}" cy="${y}" rx="3.6" ry="4" fill="#fbf3e0" stroke="${K}" stroke-width="1.8"/>` + dot(b + 1.6, y + 0.6, 1.9) +
      ln(`M${a - 5},${y - 5} L${a + 4},${y - 4}`, 2.4) + ln(`M${b - 4},${y - 9} Q${b + 1},${y - 12} ${b + 6},${y - 8}`, 2.4),
    // Norman: stern almond eyes in the shadow of the nasal helm.
    norman: (a, b, y) =>
      `<path d="M${a - 9},${y - 6} L${b + 9},${y - 6} L${b + 8},${y + 2} Q0,${y + 5} ${a - 8},${y + 2} Z" fill="${K}" opacity="0.22" stroke="none"/>` +
      [a, b].map(x => fl(`M${x - 3.8},${y} Q${x},${y - 3.4} ${x + 3.8},${y} Q${x},${y + 2.6} ${x - 3.8},${y} Z`, '#fbf3e0', 1.4) + dot(x, y - 0.2, 1.5)).join('') +
      ln(`M${a - 5},${y - 4} L${a + 4},${y - 3}`, 2.8) + ln(`M${b + 5},${y - 4} L${b - 4},${y - 3}`, 2.8),
    // Landsknecht: wide, slightly wild eyes, high brows, red cheeks.
    landsknecht: (a, b, y) =>
      `<g opacity="0.55">${dot(a - 2, y + 7, 3.4, '#d9664e')}${dot(b + 2, y + 7, 3.4, '#d9664e')}</g>` +
      [a, b].map((x, i) => `<circle cx="${x}" cy="${y}" r="4.3" fill="#fbf3e0" stroke="${K}" stroke-width="1.8"/>` + dot(x + (i ? -0.8 : 1.2), y + 0.4, 1.4)).join('') +
      ln(`M${a - 5},${y - 8} Q${a},${y - 12} ${a + 4},${y - 9}`, 2.4) + ln(`M${b + 5},${y - 8} Q${b},${y - 12} ${b - 4},${y - 9}`, 2.4),
    // Longbowman: aiming. Left eye shut, right eye narrowed down the shaft.
    longbow: (a, b, y) =>
      ln(`M${a - 4},${y} Q${a},${y + 2.6} ${a + 4},${y}`, 2.4) +
      fl(`M${b - 4},${y - 1} L${b + 4},${y - 1} Q${b + 3},${y + 3} ${b},${y + 3} Q${b - 3},${y + 3} ${b - 4},${y - 1} Z`, K, 1.4) + ln(`M${b - 5},${y - 1.4} L${b + 5},${y - 1.4}`, 2.4) +
      ln(`M${a - 5},${y - 6} Q${a},${y - 8} ${a + 4},${y - 6}`, 2.2) + ln(`M${b - 5},${y - 5} L${b + 5},${y - 4}`, 2.6),
    // Peasant: big worried eyes, brows tilted up in the middle, a bead of sweat.
    peasant: (a, b, y) => (y += 1,
      `<ellipse cx="${a}" cy="${y}" rx="2.4" ry="3.6" fill="${K}" stroke="none"/><ellipse cx="${b}" cy="${y}" rx="2.4" ry="3.6" fill="${K}" stroke="none"/>` +
      ln(`M${a - 4.5},${y - 4.5} L${a + 3.5},${y - 7.5}`, 2.2) + ln(`M${b + 4.5},${y - 4.5} L${b - 3.5},${y - 7.5}`, 2.2) +
      fl(`M${a - 10},${y - 6} Q${a - 7},${y - 1} ${a - 10},${y + 0.5} Q${a - 13},${y - 1} ${a - 10},${y - 6} Z`, '#cfe8f2', 1.3)),
    // Militia: tired watchman. Heavy lids, bags under the eyes.
    militia: (a, b, y, sk) =>
      [a, b].map(x => `<ellipse cx="${x}" cy="${y + 0.6}" rx="3.2" ry="3.4" fill="${K}" stroke="none"/>` +
        `<path d="M${x - 4.4},${y + 0.8} Q${x},${y - 5} ${x + 4.4},${y + 0.8} Z" fill="${sk}" stroke="none"/>` + ln(`M${x - 4.4},${y + 0.8} L${x + 4.4},${y + 0.8}`, 2.2) +
        ln(`M${x - 3},${y + 5.4} Q${x},${y + 7} ${x + 3},${y + 5.4}`, 1.3)).join(''),
    // Jaguar warrior: black paint band, slanted white eyes, hard stare.
    jaguar: (a, b, y) =>
      `<path d="M${a - 9},${y - 4} L${b + 9},${y - 4} L${b + 8},${y + 4} L${a - 8},${y + 4} Z" fill="${K}" stroke="none"/>` +
      fl(`M${a - 4},${y - 1} L${a + 4},${y + 1} L${a - 2},${y + 2.4} Z`, '#fbf3e0', 0.8) + fl(`M${b + 4},${y - 1} L${b - 4},${y + 1} L${b + 2},${y + 2.4} Z`, '#fbf3e0', 0.8),
    // Eagle warrior: sharp wedge eyes looking ahead, raptor brows.
    eagle: (a, b, y) =>
      fl(`M${a - 4},${y - 2} L${a + 4},${y} L${a - 3},${y + 3} Z`, K, 1) + fl(`M${b + 4},${y - 2} L${b - 4},${y} L${b + 3},${y + 3} Z`, K, 1) +
      dot(f(a - 1.6), y - 0.4, 0.9, '#fbf3e0') + dot(f(b + 1.6), y - 0.4, 0.9, '#fbf3e0') +
      ln(`M${a - 5},${y - 7} L${a + 4},${y - 3.5}`, 2.8) + ln(`M${b + 5},${y - 7} L${b - 4},${y - 3.5}`, 2.8),
    // Comanche lancer: calm and steady. Small eyes under a long upper lid line, no frown.
    comanche: (a, b, y) =>
      [a, b].map((x, i) => { const o = i ? 1 : -1; return dot(x, y + 0.6, 2.3) + ln(`M${x - 4 * o},${y - 1.6} Q${x},${y - 3.2} ${x + 4.6 * o},${y - 0.6}`, 1.8) + ln(`M${x - 2.5},${y + 4.6} Q${x},${y + 5.6} ${x + 2.5},${y + 4.6}`, 1.1); }).join(''),
    // Immortal: kohl-lined almond eyes with a long outer wing.
    immortal: (a, b, y) =>
      [a, b].map((x, i) => { const o = i ? 1 : -1; return fl(`M${x - 4},${y} Q${x},${y - 3.6} ${x + 4},${y} Q${x},${y + 3} ${x - 4},${y} Z`, '#fbf3e0', 1.2) + dot(x - o * 0.6, y, 1.7) +
        ln(`M${x - 4.4 * -o},${y + 0.4} Q${x},${y - 4.6} ${x + 4.4 * -o},${y - 0.4} L${x + 7 * -o},${y - 2.4}`, 2.4); }).join('') +
      ln(`M${a - 5},${y - 7} Q${a},${y - 9} ${a + 4},${y - 7}`, 2.2) + ln(`M${b + 5},${y - 7} Q${b},${y - 9} ${b - 4},${y - 7}`, 2.2),
    // Varangian: a hard glare, lids pressed down flat.
    varangian: (a, b, y) => (y += 3.5,
      [a, b].map(x => fl(`M${x - 4},${y - 1} L${x + 4},${y - 1} Q${x + 3.4},${y + 3.6} ${x},${y + 3.6} Q${x - 3.4},${y + 3.6} ${x - 4},${y - 1} Z`, K, 1)).join('') +
      ln(`M${a - 6},${y - 6} L${a + 4},${y - 2}`, 3.2) + ln(`M${b + 6},${y - 6} L${b - 4},${y - 2}`, 3.2)),
    // Legionary: drilled and blank. Small dot eyes, dead-level brows.
    legionary: (a, b, y) =>
      dot(a, y + 0.5, 2.2) + dot(b, y + 0.5, 2.2) + ln(`M${a - 4.5},${y - 5} L${a + 4},${y - 5}`, 2.6) + ln(`M${b - 4},${y - 5} L${b + 4.5},${y - 5}`, 2.6),
    // Centurion: an old soldier. One brow raised, crow's feet.
    centurion: (a, b, y) =>
      dot(a, y + 0.5, 2.2) + dot(b, y + 0.2, 2.6) + ln(`M${a - 4.5},${y - 4} L${a + 4},${y - 5}`, 2.6) + ln(`M${b - 4},${y - 8} Q${b + 1},${y - 10} ${b + 5},${y - 7}`, 2.6) +
      ln(`M${a - 6},${y + 1} l-2.5,-1.5 M${a - 6},${y + 3} l-2.5,1`, 1.2) + ln(`M${b + 6},${y + 1} l2.5,-1.5 M${b + 6},${y + 3} l2.5,1`, 1.2),
    // Samurai: wide, fierce eyes above the mask, sharp brows.
    samurai: (a, b, y) => (y += 2.5,
      [a, b].map((x, i) => { const o = i ? 1 : -1; return fl(`M${x - 4.2},${y + 1 - o * 1.2} L${x + 4.2},${y + 1 + o * 1.2} Q${x},${y - 4} ${x - 4.2},${y + 1 - o * 1.2} Z`, '#fbf3e0', 1.4) + dot(x, y - 0.2, 1.4); }).join('') +
      ln(`M${a - 6},${y - 9} L${a + 5},${y - 4}`, 3) + ln(`M${b + 6},${y - 9} L${b - 5},${y - 4}`, 3)),
    // Crossbowman: a bored hireling. Half lids, eyes slid to the side.
    crossbow: (a, b, y, sk) =>
      [a, b].map(x => `<ellipse cx="${x}" cy="${y + 0.6}" rx="3.4" ry="3.4" fill="#fbf3e0" stroke="${K}" stroke-width="1.4"/>` + dot(x - 1.6, y + 1.6, 1.6) +
        `<path d="M${x - 4.6},${y + 0.4} Q${x},${y - 5} ${x + 4.6},${y + 0.4} Z" fill="${sk}" stroke="none"/>` + ln(`M${x - 4.4},${y + 0.4} L${x + 4.4},${y + 0.4}`, 2)).join(''),
    // Shieldmaiden: bright, sure of herself. Lashes flick out at the corners.
    shieldmaiden: (a, b, y) =>
      [a, b].map((x, i) => { const o = i ? 1 : -1; return `<ellipse cx="${x}" cy="${y + 0.4}" rx="2.6" ry="3.4" fill="${K}" stroke="none"/>` + dot(x + 0.8, y - 1, 0.9, '#fbf3e0') +
        ln(`M${x - 3},${y - 3.2} Q${x},${y - 4.6} ${x + 3},${y - 3.2} M${x + 3.4 * o},${y - 3} l${2.4 * o},-1.6`, 1.6); }).join('') +
      ln(`M${a - 4.5},${y - 7.5} Q${a},${y - 9.5} ${a + 4},${y - 8}`, 2) + ln(`M${b + 4.5},${y - 7.5} Q${b},${y - 9.5} ${b - 4},${y - 8}`, 2),
    // Chieftain: fierce and steady. Narrowed eyes under low, straight brows.
    chieftain: (a, b, y) =>
      [a, b].map(x => `<ellipse cx="${x}" cy="${y + 1}" rx="2.8" ry="2.6" fill="${K}" stroke="none"/>` + dot(x + 0.8, y, 0.8, '#fbf3e0')).join('') +
      ln(`M${a - 5},${y - 4.5} L${a + 4},${y - 3}`, 2.6) + ln(`M${b + 5},${y - 4.5} L${b - 4},${y - 3}`, 2.6),
  };

  // Skin per warband, [fill, shade]. The old art used one tone for all of Europe.
  const SKIN = {
    huscarl: ['#ebbf9c', '#c9926f'], jarl: ['#e6b393', '#c28a68'], privateer: ['#c58554', '#a06535'],
    landsknecht: ['#e8ad86', '#c4825d'], longbow: ['#e2b28b', '#bf8a62'], peasant: ['#cc915e', '#a8703e'],
    militia: ['#a8714b', '#86552f'], comanche: ['#a96d45', '#88522d'], norman: ['#dcaa7a', '#b98557'],
    immortal: ['#c08756', '#9c6636'], samurai: ['#e2b48c', '#c08f68'], legionary: ['#d0a070', '#ad7c4e'],
    centurion: ['#c99466', '#a67146'], crossbow: ['#dca476', '#b98054'], yeoman: ['#d9a87e', '#b5835a'],
  };
  // Sprites that share another unit's face.
  FACES.yeoman = FACES.longbow; FACES.varangian_gold = FACES.varangian;

  const EYE = /<ellipse cx="(-?[\d.]+)" cy="(-?[\d.]+)" rx="3(?:\.4|\.0)?" ry="[\d.]+" fill="#2b1b14" stroke="none"\/><circle [^>]*fill="#fff" stroke="none"\/><path [^>]*\/>/g;
  for (const k in FACES) {
    const u = S[k]; if (!u) continue;
    const sk = SKIN[k] || ['#d6a06c', '#b57f50'];
    u.layers = u.layers.map(([part, svg]) => {
      svg = svg.replace(/#d6a06c/g, sk[0]).replace(/#b57f50/g, sk[1]);
      const m = [...svg.matchAll(EYE)];
      if (m.length === 2) {
        const xs = m.map(e => +e[1]).sort((p, q) => p - q), y = +m[0][2];
        let n = 0;
        svg = svg.replace(EYE, () => n++ ? '' : FACES[k](xs[0], xs[1], y, sk[0]));
      }
      return [part, svg];
    });
  }
})();
