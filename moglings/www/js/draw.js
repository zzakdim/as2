// Moglings renderer: a mogling's looks (from Genes.phen) as an SVG string. Big head, stubby body, made-up colors.
// Every graded trait is visible: jaw width, clavicle span, eye tilt, height, hair. Gear draws on top.
(function (root) {
  'use strict';
  const f = (n) => Math.round(n * 10) / 10;

  // opts: { gear: { shades, pads, lifts, mew }, mood: 'smug' | 'mogged' | 'win', id }
  function mogling(ph, opts) {
    const o = opts || {}, gear = o.gear || {}, mood = o.mood || 'smug';
    const C = root.MG.Genes.COLORS[ph.color];
    const cx = 70, ground = 172;
    const legH = 9 + (gear.lifts ? 7 : 0);
    const torsoH = 22 + ph.height * 5;
    const bottom = ground - legH, top = bottom - torsoH;
    const sw = 14 + ph.clav * 4.5 + (gear.pads ? 6 : 0);
    const R = 34, cy = top - 28, chinY = cy + 31 + ph.jaw * 0.9;
    const jw = 5 + Math.min(8, ph.jaw + (gear.mew ? 1 : 0)) * 3.6;
    const tilt = (ph.eyes - 2) * 9;
    const out = [];
    const hair = C.hair;

    // Aura: soft glow and sparkles behind everything.
    if (ph.aura) {
      out.push(`<circle cx="${cx}" cy="${cy + 20}" r="66" fill="#ffd04a" opacity=".12"/><circle cx="${cx}" cy="${cy + 20}" r="52" fill="#ffd04a" opacity=".14"/>`);
      [[18, cy - 20, 6], [124, cy + 4, 5], [22, cy + 60, 4], [118, cy + 70, 6]].forEach(([x, y, s]) => out.push(star(x, y, s, '#fff3c4')));
    }
    out.push(`<ellipse cx="${cx}" cy="${ground + 2}" rx="${f(18 + sw * 0.4)}" ry="4" fill="#000" opacity=".25"/>`);

    // Mullet hangs behind the head, down the back of the neck.
    if (ph.mullet) out.push(`<path d="M${cx - 30} ${cy + 6} Q${cx - 34} ${top + 18} ${cx - 20} ${top + 22} L${cx + 20} ${top + 22} Q${cx + 34} ${top + 18} ${cx + 30} ${cy + 6} Z" fill="${hair}"/>`);

    // Legs and feet (lifts are chunky platform soles).
    for (const s of [-1, 1]) {
      const x = cx + s * 8;
      out.push(`<rect x="${x - 4}" y="${bottom - 2}" width="8" height="${legH - (gear.lifts ? 5 : 0)}" rx="4" fill="${C.shade}"/>`);
      if (gear.lifts) out.push(`<rect x="${x - 8 + s * 2}" y="${ground - 9}" width="16" height="9" rx="3" fill="#2b2b3a"/><rect x="${x - 8 + s * 2}" y="${ground - 9}" width="16" height="3" rx="1.5" fill="#ff8fab"/>`);
      else out.push(`<ellipse cx="${x + s * 2}" cy="${ground - 2}" rx="7" ry="4" fill="${C.shade}"/>`);
    }
    // Arms hang from the shoulders, so wide clavs push them out.
    for (const s of [-1, 1]) out.push(`<path d="M${f(cx + s * (sw - 3))} ${top + 5} Q${f(cx + s * (sw + 3))} ${f(top + torsoH * 0.35)} ${f(cx + s * (sw + 1))} ${f(top + torsoH * 0.7)}" stroke="${C.skin}" stroke-width="7" stroke-linecap="round" fill="none"/>`);
    // Torso in a gym tank. Shoulders get their width from the clavicles.
    out.push(`<path d="M${f(cx - sw)} ${top + 7} Q${f(cx - sw)} ${top} ${f(cx - sw + 7)} ${top} L${f(cx + sw - 7)} ${top} Q${f(cx + sw)} ${top} ${f(cx + sw)} ${top + 7} L${cx + 13} ${bottom} L${cx - 13} ${bottom} Z" fill="${C.skin}"/>`);
    out.push(`<path d="M${f(cx - Math.min(sw, 16) + 2)} ${top + 4} L${f(cx - 11)} ${bottom} L${cx + 11} ${bottom} L${f(cx + Math.min(sw, 16) - 2)} ${top + 4} Q${cx} ${top + 16} ${f(cx - Math.min(sw, 16) + 2)} ${top + 4} Z" fill="#f4f0ff"/>`);
    if (gear.pads) for (const s of [-1, 1]) out.push(`<ellipse cx="${f(cx + s * (sw - 6))}" cy="${top + 3}" rx="10" ry="6" fill="#ff8fab" stroke="#c94f74" stroke-width="1.5"/>`);
    // Clavicle lines: the whole point.
    if (ph.clav >= 2) for (const s of [-1, 1]) out.push(`<path d="M${cx + s * 4} ${top + 4} Q${f(cx + s * (sw * 0.5))} ${top + 1} ${f(cx + s * (sw - 4))} ${top + 4}" stroke="${C.shade}" stroke-width="${ph.clav >= 5 ? 2.2 : 1.4}" fill="none" stroke-linecap="round"/>`);

    // Goblin ears say "not a person".
    for (const s of [-1, 1]) out.push(`<path d="M${cx + s * (R - 4)} ${cy - 2} L${cx + s * (R + 12)} ${cy - 10} L${cx + s * (R - 2)} ${cy + 14} Z" fill="${C.skin}" stroke="${C.shade}" stroke-width="1.5" stroke-linejoin="round"/>`);
    // The head: round dome on top, cheeks that narrow into a pointy chin or square off into a brick.
    const c0 = Math.max(0, jw - 7);
    out.push(`<path d="M${cx - R} ${cy} A${R} ${R} 0 0 1 ${cx + R} ${cy} C${cx + R} ${cy + 18} ${f(cx + jw + 4)} ${cy + 26} ${f(cx + jw)} ${cy + 31} Q${f(cx + jw)} ${chinY} ${f(cx + c0)} ${chinY} L${f(cx - c0)} ${chinY} Q${f(cx - jw)} ${chinY} ${f(cx - jw)} ${cy + 31} C${f(cx - jw - 4)} ${cy + 26} ${cx - R} ${cy + 18} ${cx - R} ${cy} Z" fill="${C.skin}" stroke="${C.shade}" stroke-width="2"/>`);
    // Jaw definition for the chiseled.
    if (ph.jaw >= 5) for (const s of [-1, 1]) out.push(`<path d="M${f(cx + s * (jw + 2))} ${cy + 22} L${f(cx + s * jw)} ${cy + 31}" stroke="${C.shade}" stroke-width="2" stroke-linecap="round"/>`);
    if (ph.jaw >= 7) out.push(`<path d="M${cx - 3} ${chinY - 4} L${cx} ${chinY - 1} L${cx + 3} ${chinY - 4}" stroke="${C.shade}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
    out.push(`<ellipse cx="${cx - 20}" cy="${cy + 14}" rx="6" ry="3.5" fill="#ff6b9a" opacity=".35"/><ellipse cx="${cx + 20}" cy="${cy + 14}" rx="6" ry="3.5" fill="#ff6b9a" opacity=".35"/>`);

    // Eyes: tilt follows the Eyes grade (hunter = outer corners up, hooded). Prey eyes are big and round.
    const ery = f(7 - ph.eyes * 0.9), sad = mood === 'mogged';
    for (const s of [-1, 1]) {
      const ex = cx + s * 13, ey = cy + 2, rot = sad ? s * 12 : -s * tilt;
      out.push(`<g transform="rotate(${f(rot)} ${ex} ${ey})"><ellipse cx="${ex}" cy="${ey}" rx="8" ry="${ery}" fill="#fff"/><ellipse cx="${ex + s * 0.5}" cy="${ey + 0.5}" rx="3.4" ry="${f(Math.min(3.4, ery - 0.4))}" fill="#1d1530"/><circle cx="${ex + s * 0.5 + 1.3}" cy="${ey - 0.8}" r="1.1" fill="#fff"/></g>`);
      // Brows sit low and flat on hunters, high and worried on prey.
      const by = cy - 8 - (4 - ph.eyes) * 1.6 - (sad ? 3 : 0);
      const inner = sad ? by - 3 : by + (ph.eyes >= 3 ? 2 : -1);
      out.push(`<path d="M${cx + s * 5} ${f(inner)} L${cx + s * 21} ${f(by - (ph.eyes >= 3 ? 1 : 2))}" stroke="${hair}" stroke-width="${ph.eyes >= 3 ? 4 : 3}" stroke-linecap="round"/>`);
    }
    if (gear.shades) out.push(`<path d="M${cx - 23} ${cy - 4} L${cx - 3} ${cy - 4} L${cx - 5} ${cy + 7} Q${cx - 13} ${cy + 10} ${cx - 21} ${cy + 6} Z M${cx + 23} ${cy - 4} L${cx + 3} ${cy - 4} L${cx + 5} ${cy + 7} Q${cx + 13} ${cy + 10} ${cx + 21} ${cy + 6} Z" fill="#14101f"/><path d="M${cx - 3} ${cy - 3} L${cx + 3} ${cy - 3}" stroke="#14101f" stroke-width="2.5"/><path d="M${cx - 19} ${cy - 2} L${cx - 13} ${cy - 2}" stroke="#fff" stroke-width="1.5" opacity=".6"/>`);
    // Nose and mouth.
    out.push(`<path d="M${cx - 1} ${cy + 10} Q${cx + 3} ${cy + 14} ${cx - 1} ${cy + 16}" stroke="${C.shade}" stroke-width="2" fill="none" stroke-linecap="round"/>`);
    const my = Math.min(chinY - 7, cy + 23);
    if (sad) out.push(`<path d="M${cx - 7} ${my + 3} Q${cx} ${my - 3} ${cx + 7} ${my + 3}" stroke="#3a1d2b" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M${cx + 28} ${cy - 14} q3 6 0 8 q-3 -2 0 -8" fill="#8fd4ff"/>`);
    else if (gear.mew) out.push(`<path d="M${cx - 6} ${my} L${cx + 6} ${my}" stroke="#3a1d2b" stroke-width="2.4" stroke-linecap="round"/>`);
    else if (mood === 'win') out.push(`<path d="M${cx - 8} ${my - 1} Q${cx} ${my + 7} ${cx + 8} ${my - 2}" stroke="#3a1d2b" stroke-width="2.4" fill="#fff" stroke-linecap="round"/>`);
    else out.push(`<path d="M${cx - 6} ${my + 1} Q${cx + 1} ${my + 4} ${cx + 8} ${my - 2}" stroke="#3a1d2b" stroke-width="2.4" fill="none" stroke-linecap="round"/>`);

    // Hair on top: swoop (one big wave) or curtains (middle part hanging down both sides).
    if (ph.curtains) {
      out.push(`<path d="M${cx - R - 2} ${cy + 4} C${cx - R - 4} ${cy - 40} ${cx + R + 4} ${cy - 40} ${cx + R + 2} ${cy + 4} Q${cx + 24} ${cy - 18} ${cx + 2} ${cy - 22} L${cx} ${cy - 16} L${cx - 2} ${cy - 22} Q${cx - 24} ${cy - 18} ${cx - R - 2} ${cy + 4} Z" fill="${hair}"/>`);
      out.push(`<path d="M${cx - 2} ${cy - 22} Q${cx - 18} ${cy - 10} ${cx - 26} ${cy + 2} M${cx + 2} ${cy - 22} Q${cx + 18} ${cy - 10} ${cx + 26} ${cy + 2}" stroke="#fff" stroke-width="1.5" opacity=".2" fill="none"/>`);
    } else {
      out.push(`<path d="M${cx - R - 1} ${cy + 2} C${cx - R - 2} ${cy - 30} ${cx - 10} ${cy - 46} ${cx + 16} ${cy - 44} C${cx + 34} ${cy - 43} ${cx + 44} ${cy - 30} ${cx + 30} ${cy - 22} C${cx + 34} ${cy - 30} ${cx + 18} ${cy - 30} ${cx + 8} ${cy - 22} C${cx - 4} ${cy - 14} ${cx - 22} ${cy - 18} ${cx - R - 1} ${cy + 2} Z" fill="${hair}"/>`);
      out.push(`<path d="M${cx - 18} ${cy - 30} Q${cx + 4} ${cy - 42} ${cx + 28} ${cy - 34}" stroke="#fff" stroke-width="2" opacity=".2" fill="none"/>`);
      out.push(`<path d="M${cx + R} ${cy} C${cx + R + 2} ${cy - 16} ${cx + R - 4} ${cy - 26} ${cx + 24} ${cy - 30}" stroke="${hair}" stroke-width="6" fill="none" stroke-linecap="round"/>`);
    }
    const title = o.title ? `<title>${o.title}</title>` : '';
    return `<svg class="mog" viewBox="0 0 140 180" role="img"${o.title ? '' : ' aria-hidden="true"'}>${title}${out.join('')}</svg>`;
  }

  function star(x, y, s, fill) {
    return `<path d="M${x} ${y - s} L${f(x + s * 0.3)} ${f(y - s * 0.3)} L${x + s} ${y} L${f(x + s * 0.3)} ${f(y + s * 0.3)} L${x} ${y + s} L${f(x - s * 0.3)} ${f(y + s * 0.3)} L${x - s} ${y} L${f(x - s * 0.3)} ${f(y - s * 0.3)} Z" fill="${fill}"/>`;
  }

  // An egg in the parents' two colors, speckled. crack: 0 to 2 for the hatching wobble.
  function egg(colorA, colorB, crack) {
    const A = root.MG.Genes.COLORS[colorA], B = root.MG.Genes.COLORS[colorB];
    const spots = [[52, 92, 6], [84, 78, 5], [66, 120, 7], [90, 112, 4], [48, 128, 4], [74, 60, 4]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${B.skin}"/>`).join('');
    const cracks = crack ? `<path d="M48 96 L58 102 L54 108 L66 112 L62 118${crack > 1 ? ' L74 120 L70 128 L84 126' : ''}" stroke="#2b1d3a" stroke-width="2.5" fill="none" stroke-linejoin="round"/>` : '';
    return `<svg class="mog egg" viewBox="0 0 140 180" aria-hidden="true"><ellipse cx="70" cy="172" rx="26" ry="4" fill="#000" opacity=".25"/><path d="M70 44 C100 44 112 100 112 124 C112 152 94 170 70 170 C46 170 28 152 28 124 C28 100 40 44 70 44 Z" fill="${A.skin}" stroke="${A.shade}" stroke-width="3"/>${spots}<path d="M50 70 Q56 58 66 54" stroke="#fff" stroke-width="5" opacity=".45" fill="none" stroke-linecap="round"/>${cracks}</svg>`;
  }

  root.MG = root.MG || {};
  root.MG.Draw = { mogling, egg, star };
})(typeof window !== 'undefined' ? window : globalThis);
