// Mogglets renderer: a mogglet's looks (from Genes.phen) as an SVG string. Stylized people in realistic-ish skin tones (never judged),
// with small pointed ears. Every graded trait is visible: jaw, clavicle span, eye tilt, height, hair. Gear draws on top.
(function (root) {
  'use strict';
  const f = (n) => Math.round(n * 10) / 10;

  // opts: { gear: { shades, pads, lifts, mew }, mood: 'smug' | 'mogged' | 'win', title }
  function mogglet(ph, opts) {
    const o = opts || {}, gear = o.gear || {}, mood = o.mood || 'smug', fem = ph.sex === 'f';
    const C = root.MG.Genes.COLORS[ph.color];
    const cx = 70, ground = 174;
    const legH = 26 + ph.height * 1.5 + (gear.lifts ? 6 : 0);
    const torsoH = 34 + ph.height * 3;
    const bottom = ground - legH, top = bottom - torsoH;
    const sw = (fem ? 12 + ph.clav * 2.8 : 15 + ph.clav * 3.6) + (gear.pads ? 5 : 0);
    // Looks that may be missing on old data default to the middle.
    const v = (k, d) => (ph[k] == null ? d : ph[k]);
    const wt = v('weight', 1), gon = v('gonial', 2), mid = v('midface', 2), lips = v('lips', 2), hl = v('hairline', 4), skin = v('skin', 4), frame = v('frame', 2);
    // Frame narrows the waist under the shoulders; bodyfat widens it.
    const waist = (fem ? 13 - frame : 16 - frame * 1.5) + Math.max(0, wt - 1) * 2;
    const R = 25, cy = top - 7 - 25;
    const jaw = Math.min(8, ph.jaw + (gear.mew ? 1 : 0));
    const puff = Math.max(0, wt - 2);
    const jw = Math.min(R - 1, (4 + jaw * 2.3) * (fem ? 0.85 : 1) + puff * 2.2);
    // A long midface pushes nose, mouth and chin down (horse face).
    const mf = (4 - mid) * 1.6;
    const chinY = cy + 26 + jaw * (fem ? 0.2 : 0.5) + mf;
    const tilt = (ph.eyes - 2.5) * (fem ? 6 : 5);
    const eyeX = 6.5 + ph.ipd * 1.3;
    const hair = C.hair, out = [];
    const sad = mood === 'mogged';

    if (ph.aura) {
      out.push(`<circle cx="${cx}" cy="${cy + 30}" r="64" fill="#ffd04a" opacity=".1"/><circle cx="${cx}" cy="${cy + 30}" r="48" fill="#ffd04a" opacity=".12"/>`);
      out.push(`<ellipse cx="${cx}" cy="${cy - R - 12}" rx="16" ry="4" fill="none" stroke="#ffe680" stroke-width="3"/>`);
      [[20, cy, 5], [122, cy + 14, 4], [24, cy + 70, 4], [118, cy + 80, 5]].forEach(([x, y, s]) => out.push(star(x, y, s, '#fff3c4')));
    }
    out.push(`<ellipse cx="${cx}" cy="${ground + 1}" rx="${f(16 + sw * 0.3)}" ry="3.5" fill="#000" opacity=".25"/>`);

    // Long hair hangs behind the body: every woman's style, and the men's mullet.
    if (fem) {
      const len = ph.hair === 3 ? 44 : ph.mullet ? 22 : 30;
      const wide = ph.hair === 3 ? 30 : ph.mullet ? 27 : 25;
      const ragged = ph.mullet ? ` L${cx - wide + 8} ${top + len - 6} L${cx - wide + 12} ${top + len + 2}` : '';
      const ragged2 = ph.mullet ? ` L${cx + wide - 8} ${top + len - 6}` : '';
      out.push(`<path d="M${cx - wide} ${cy - 4} Q${cx - wide - 4} ${top + len * 0.6} ${cx - wide + 2} ${top + len}${ragged} L${cx + wide - 12} ${top + len + (ph.mullet ? 2 : 0)}${ragged2} L${cx + wide - 2} ${top + len} Q${cx + wide + 4} ${top + len * 0.6} ${cx + wide} ${cy - 4} Z" fill="${hair}"/>`);
    } else if (ph.mullet) out.push(`<path d="M${cx - 21} ${cy} Q${cx - 24} ${top + 6} ${cx - 16} ${top + 10} L${cx - 10} ${top + 4} L${cx + 10} ${top + 4} L${cx + 16} ${top + 10} Q${cx + 24} ${top + 6} ${cx + 21} ${cy} Z" fill="${hair}"/>`);

    // Legs in shorts, shoes (lifts are chunky soles).
    for (const s of [-1, 1]) {
      const x = cx + s * 7;
      out.push(`<rect x="${x - 4.5}" y="${bottom}" width="9" height="${f(legH - (gear.lifts ? 9 : 4))}" rx="4" fill="${C.skin}"/>`);
      if (gear.lifts) out.push(`<rect x="${x - 7 + s * 2}" y="${ground - 10}" width="14" height="10" rx="3" fill="#2b2b3a"/><rect x="${x - 7 + s * 2}" y="${ground - 10}" width="14" height="3" rx="1.5" fill="#ff8fab"/>`);
      else out.push(`<path d="M${x - 5 + s} ${ground - 5} Q${x + s * 2} ${ground - 9} ${x + 6 + s * 3} ${ground - 3} L${x + 6 + s * 3} ${ground} L${x - 5 + s} ${ground} Z" fill="#2b2b3a"/>`);
    }
    out.push(`<path d="M${cx - waist - 1} ${bottom - 4} L${cx + waist + 1} ${bottom - 4} L${cx + waist + 2} ${bottom + 12} L${cx + 1} ${bottom + 12} L${cx} ${bottom + 6} L${cx - 1} ${bottom + 12} L${cx - waist - 2} ${bottom + 12} Z" fill="${fem ? '#4a3d7a' : '#33305a'}"/>`);
    // Arms hang from the shoulders, so wide clavs push them out.
    for (const s of [-1, 1]) {
      const sx = cx + s * (sw - 3), hx = cx + s * (sw + 1), hy = bottom + 4;
      out.push(`<path d="M${f(sx)} ${top + 4} Q${f(cx + s * (sw + 4))} ${f(top + torsoH * 0.45)} ${f(hx)} ${f(hy)}" stroke="${C.skin}" stroke-width="${fem ? 6 : 7}" stroke-linecap="round" fill="none"/><circle cx="${f(hx)}" cy="${f(hy + 1)}" r="${fem ? 3.6 : 4.2}" fill="${C.skin}"/>`);
    }
    // Torso: shoulders get their width from the clavicles, then a tank top.
    out.push(`<path d="M${f(cx - sw)} ${top + 6} Q${f(cx - sw)} ${top} ${f(cx - sw + 6)} ${top} L${f(cx + sw - 6)} ${top} Q${f(cx + sw)} ${top} ${f(cx + sw)} ${top + 6} L${cx + waist} ${bottom} L${cx - waist} ${bottom} Z" fill="${C.skin}"/>`);
    const strap = Math.min(sw - 4, fem ? 10 : 12);
    out.push(`<path d="M${f(cx - strap)} ${top + 2} L${f(cx - strap + 3)} ${top + 2} Q${cx} ${top + (fem ? 14 : 12)} ${f(cx + strap - 3)} ${top + 2} L${f(cx + strap)} ${top + 2} Q${f(cx + strap + 2)} ${f(top + torsoH * 0.35)} ${cx + waist} ${bottom} L${cx - waist} ${bottom} Q${f(cx - strap - 2)} ${f(top + torsoH * 0.35)} ${f(cx - strap)} ${top + 2} Z" fill="${fem ? '#ffd9e8' : '#f4f0ff'}"/>`);
    if (gear.pads) for (const s of [-1, 1]) out.push(`<ellipse cx="${f(cx + s * (sw - 5))}" cy="${top + 3}" rx="8" ry="5" fill="#ff8fab" stroke="#c94f74" stroke-width="1.5"/>`);
    // Clavicle lines: the whole point.
    if (ph.clav >= 2) for (const s of [-1, 1]) out.push(`<path d="M${cx + s * 3} ${top + 3} Q${f(cx + s * (sw * 0.5))} ${top} ${f(cx + s * (sw - 3))} ${top + 3}" stroke="${C.shade}" stroke-width="${ph.clav >= 5 ? 1.9 : 1.2}" fill="none" stroke-linecap="round"/>`);
    // Neck.
    out.push(`<rect x="${cx - (fem ? 6 : 8)}" y="${cy + 14}" width="${fem ? 12 : 16}" height="${top - cy - 12}" rx="4" fill="${C.skin}"/><path d="M${cx - 6} ${top - 2} Q${cx} ${top + 1} ${cx + 6} ${top - 2}" stroke="${C.shade}" stroke-width="1.2" fill="none" opacity=".6"/>`);

    // Small pointed ears: the one tell that these aren't people.
    for (const s of [-1, 1]) out.push(`<path d="M${cx + s * (R - 3)} ${cy - 2} Q${cx + s * (R + 7)} ${cy - 9} ${cx + s * (R + 5)} ${cy + 2} Q${cx + s * (R + 3)} ${cy + 10} ${cx + s * (R - 2)} ${cy + 10} Z" fill="${C.skin}" stroke="${C.shade}" stroke-width="1.2"/>`);
    // Head: rounded skull, cheeks that taper to a small chin or square off into a jaw.
    // Gonial angle: a Lego jaw turns a square corner low down; a melted jaw slopes from high on the cheek.
    const c0 = Math.max(0, jw - 6 - gon * 1.5), cornerY = chinY - 2 - gon * 2.8, kx = jw - gon * 1.2;
    out.push(`<path d="M${cx - R} ${cy} A${R} ${R + 2} 0 0 1 ${cx + R} ${cy} C${cx + R} ${cy + 12} ${f(cx + jw + 3)} ${f(cornerY - 5)} ${f(cx + jw)} ${f(cornerY)} Q${f(cx + kx)} ${f(chinY)} ${f(cx + c0)} ${f(chinY)} L${f(cx - c0)} ${f(chinY)} Q${f(cx - kx)} ${f(chinY)} ${f(cx - jw)} ${f(cornerY)} C${f(cx - jw - 3)} ${f(cornerY - 5)} ${cx - R} ${cy + 12} ${cx - R} ${cy} Z" fill="${C.skin}" stroke="${C.shade}" stroke-width="1.6"/>`);
    if (wt >= 5) out.push(`<path d="M${cx - 8} ${f(chinY + 2.5)} Q${cx} ${f(chinY + 6)} ${cx + 8} ${f(chinY + 2.5)}" stroke="${C.shade}" stroke-width="1.4" fill="none" stroke-linecap="round"/>`);
    if (wt === 0) for (const s of [-1, 1]) out.push(`<path d="M${cx + s * 15} ${cy + 9} Q${cx + s * 13} ${cy + 15} ${cx + s * 14} ${cy + 20}" stroke="${C.shade}" stroke-width="1.2" fill="none" opacity=".7"/>`);
    // Acne: a few spots for every step short of glass skin.
    [[-14, 13], [13, 15], [-6, -10], [16, 7], [-17, 6], [3, 24], [-10, 19], [9, -7]].slice(0, (4 - skin) * 2)
      .forEach(([x, y]) => out.push(`<circle cx="${cx + x}" cy="${f(cy + y + (y > 15 ? mf : 0))}" r="1.3" fill="#e0405f" opacity=".75"/>`));
    if (!fem && ph.jaw >= 5) for (const s of [-1, 1]) out.push(`<path d="M${f(cx + s * (jw + 2))} ${f(chinY - 13)} L${f(cx + s * jw)} ${f(chinY - 5)}" stroke="${C.shade}" stroke-width="1.6" stroke-linecap="round"/>`);
    if (!fem && ph.jaw >= 7) out.push(`<path d="M${cx - 2.5} ${f(chinY - 3)} L${cx} ${f(chinY - 1)} L${cx + 2.5} ${f(chinY - 3)}" stroke="${C.shade}" stroke-width="1.3" fill="none" stroke-linecap="round"/>`);
    if (fem && ph.jaw >= 4) for (const s of [-1, 1]) out.push(`<path d="M${cx + s * 19} ${cy + 6} Q${cx + s * 15} ${cy + 12} ${cx + s * 10} ${cy + 13}" stroke="#fff" stroke-width="${ph.jaw >= 6 ? 2.4 : 1.6}" opacity=".45" fill="none" stroke-linecap="round"/>`);
    out.push(`<ellipse cx="${cx - 13}" cy="${cy + 11}" rx="4.5" ry="2.6" fill="#ff6b9a" opacity="${fem ? 0.4 : 0.25}"/><ellipse cx="${cx + 13}" cy="${cy + 11}" rx="4.5" ry="2.6" fill="#ff6b9a" opacity="${fem ? 0.4 : 0.25}"/>`);

    // Eyes: tilt follows the Eyes grade (hunter/fox = outer corners up, hooded). Prey/doe eyes are big and round.
    const ery = f(Math.max(2, 5.2 - ph.eyes * 0.5 + (fem ? 0.4 : 0)));
    for (const s of [-1, 1]) {
      const ex = cx + s * eyeX, ey = cy + 3, rot = sad ? s * 10 : -s * tilt;
      const lash = fem ? `<path d="M${ex + s * 5.5} ${ey - 0.5} l${s * 2.6} -2.4" stroke="#1d1530" stroke-width="1.6" stroke-linecap="round"/>` : '';
      out.push(`<g transform="rotate(${f(rot)} ${ex} ${ey})"><ellipse cx="${ex}" cy="${ey}" rx="5.6" ry="${ery}" fill="#fff"/><ellipse cx="${ex + s * 0.4}" cy="${ey + 0.3}" rx="2.6" ry="${f(Math.min(2.6, ery - 0.3))}" fill="#1d1530"/><circle cx="${ex + s * 0.4 + 1}" cy="${ey - 0.6}" r=".8" fill="#fff"/><path d="M${ex - 5.8} ${ey} Q${ex} ${f(ey - ery * 1.25)} ${ex + 5.8} ${ey}" stroke="#1d1530" stroke-width="${fem ? 1.6 : 1.1}" fill="none"/>${lash}</g>`);
      const by = cy - 4 - (6 - ph.eyes) * 0.8 - (sad ? 2 : 0);
      const inner = sad ? by - 2 : by + (ph.eyes >= 4 ? 1.5 : -0.5);
      out.push(`<path d="M${f(cx + s * (eyeX - 5.5))} ${f(inner)} Q${f(cx + s * (eyeX + 0.5))} ${f(by - (fem ? 2.5 : 1.5))} ${f(cx + s * (eyeX + 5.5))} ${f(by - (ph.eyes >= 4 ? 1.5 : 0))}" stroke="${hair}" stroke-width="${fem ? 1.8 : ph.eyes >= 4 ? 3 : 2.4}" stroke-linecap="round" fill="none"/>`);
    }
    if (gear.shades) out.push(`<path d="M${cx - 17} ${cy - 1} L${cx - 2} ${cy - 1} L${cx - 3.5} ${cy + 6} Q${cx - 9} ${cy + 9} ${cx - 15} ${cy + 5} Z M${cx + 17} ${cy - 1} L${cx + 2} ${cy - 1} L${cx + 3.5} ${cy + 6} Q${cx + 9} ${cy + 9} ${cx + 15} ${cy + 5} Z" fill="#14101f"/><path d="M${cx - 2} ${cy} L${cx + 2} ${cy}" stroke="#14101f" stroke-width="2"/><path d="M${cx - 14} ${cy + 1} L${cx - 9} ${cy + 1}" stroke="#fff" stroke-width="1.2" opacity=".6"/>`);
    // Nose and mouth.
    const ny = cy + 8 + mf * 0.6;
    out.push(`<path d="M${cx - 0.5} ${f(ny)} Q${cx + 2.5} ${f(ny + 4)} ${cx - 1} ${f(ny + 5)}" stroke="${C.shade}" stroke-width="1.5" fill="none" stroke-linecap="round"/>`);
    const my = f(Math.min(chinY - 6, cy + 18 + mf));
    // Lips: thin to full. On him past "just enough" it reads as filler.
    const lw = 1.2 + lips * 0.45, lh = 1.4 + lips * 0.8;
    if (sad) out.push(`<path d="M${cx - 5} ${my + 2} Q${cx} ${my - 2} ${cx + 5} ${my + 2}" stroke="#3a1d2b" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M${cx + 20} ${cy - 12} q2.4 5 0 6.4 q-2.4 -1.4 0 -6.4" fill="#8fd4ff"/>`);
    else if (fem) out.push(`<path d="M${cx - 4.5} ${my} Q${cx - 2} ${f(my - lh * 0.6)} ${cx} ${f(my - lh * 0.25)} Q${cx + 2} ${f(my - lh * 0.6)} ${cx + 4.5} ${my} Q${cx} ${f(my + lh + (mood === 'win' ? 1.2 : 0))} ${cx - 4.5} ${my} Z" fill="#d9577a"/>`);
    else if (lips >= 3) out.push(`<path d="M${cx - 4.5} ${my} Q${cx} ${f(my - lh * 0.5)} ${cx + 4.5} ${my} Q${cx} ${f(my + lh * 0.8)} ${cx - 4.5} ${my} Z" fill="#c96a86"/>`);
    else if (gear.mew) out.push(`<path d="M${cx - 4.5} ${my} L${cx + 4.5} ${my}" stroke="#3a1d2b" stroke-width="${f(lw)}" stroke-linecap="round"/>`);
    else if (mood === 'win') out.push(`<path d="M${cx - 6} ${my - 1} Q${cx} ${my + 5} ${cx + 6} ${my - 1.5}" stroke="#3a1d2b" stroke-width="1.8" fill="#fff" stroke-linecap="round"/>`);
    else out.push(`<path d="M${cx - 4.5} ${my + 0.5} Q${cx + 1} ${my + 3} ${cx + 6} ${my - 1.5}" stroke="#3a1d2b" stroke-width="${f(lw)}" fill="none" stroke-linecap="round"/>`);

    // Hair on top. Swoop: one wave. Curtains: middle part. Women's styles frame the face.
    const T = cy - R - 3;
    // A cubic from y=side to y=side with both controls at y=c peaks at 0.25*side + 0.75*c. Solve for c so every
    // hair cap reaches above the crown (the head's top is cy - R - 2); too-low controls left a strip of bald scalp.
    const capC = (side) => f((T - 3 - 0.25 * side) / 0.75);
    const hairStart = out.length;
    if (ph.curtains) {
      const side = cy + (fem ? 14 : 4);
      out.push(`<path d="M${cx - R - 2} ${side} C${cx - R - 4} ${capC(side)} ${cx + R + 4} ${capC(side)} ${cx + R + 2} ${side} Q${cx + 18} ${cy - 10} ${cx + 1.5} ${cy - 16} L${cx} ${cy - 11} L${cx - 1.5} ${cy - 16} Q${cx - 18} ${cy - 10} ${cx - R - 2} ${side} Z" fill="${hair}"/>`);
      out.push(`<path d="M${cx - 1.5} ${cy - 16} Q${cx - 13} ${cy - 8} ${cx - 19} ${cy + 2} M${cx + 1.5} ${cy - 16} Q${cx + 13} ${cy - 8} ${cx + 19} ${cy + 2}" stroke="#fff" stroke-width="1.2" opacity=".2" fill="none"/>`);
    } else if (fem) {
      out.push(`<path d="M${cx - R - 2} ${cy + 16} C${cx - R - 4} ${capC(cy + 16)} ${cx + R + 4} ${capC(cy + 16)} ${cx + R + 2} ${cy + 16} C${cx + R} ${cy} ${cx + 10} ${cy - 12} ${cx - 8} ${cy - 13} Q${cx - 18} ${cy - 10} ${cx - R + 2} ${cy + 2} Z" fill="${hair}"/>`);
      out.push(`<path d="M${cx - 14} ${T + 4} Q${cx + 4} ${T - 2} ${cx + 18} ${T + 8}" stroke="#fff" stroke-width="1.5" opacity=".2" fill="none"/>`);
    } else if (hl < 4) {
      // A receding swoop: the wave is gone and the cap's front edge climbs with recession, leaving hair at the sides;
      // the Norwood mask then clears the crown.
      out.push(`<path d="M${cx - R - 1} ${cy + 4} C${cx - R - 3} ${capC(cy + 4)} ${cx + R + 3} ${capC(cy + 4)} ${cx + R + 1} ${cy + 4} Q${cx} ${f(2 * (T + 8 - (4 - hl) * 2) - (cy + 4))} ${cx - R - 1} ${cy + 4} Z" fill="${hair}"/>`);
    } else {
      out.push(`<path d="M${cx - R - 1} ${cy + 2} C${cx - R - 2} ${T + 2} ${cx - 8} ${T - 8} ${cx + 12} ${T - 7} C${cx + 26} ${T - 6} ${cx + 32} ${T + 4} ${cx + 22} ${T + 10} C${cx + 24} ${T + 4} ${cx + 12} ${T + 4} ${cx + 6} ${T + 10} C${cx - 4} ${T + 16} ${cx - 16} ${T + 14} ${cx - R - 1} ${cy + 2} Z" fill="${hair}"/>`);
      out.push(`<path d="M${cx + R} ${cy} C${cx + R + 1} ${cy - 12} ${cx + R - 3} ${T + 6} ${cx + 18} ${T + 4}" stroke="${hair}" stroke-width="5" fill="none" stroke-linecap="round"/>`);
      out.push(`<path d="M${cx - 12} ${T + 2} Q${cx + 4} ${T - 6} ${cx + 20} ${T}" stroke="#fff" stroke-width="1.6" opacity=".2" fill="none"/>`);
    }
    // Hairline: a receding hairline bares the forehead (Norwood for him, fivehead for her).
    // It's cut out of the hair with a mask, so the scalp shows through and nothing pokes out above the head.
    const rec = 4 - hl;
    if (rec > 0) {
      const ry = rec * (fem ? 1.8 : 2.6), rx = rec * (fem ? 2.6 : 3.4) + (fem ? 2 : 3);
      const id = `mgbald${++uid}`;
      const hairParts = out.splice(hairStart);
      // Him: Norwood eats in from the crown and temples, so the cut runs from the forehead up through the top.
      // Her: a fivehead, so the fringe lifts off the forehead and the hair stays on top.
      const cut = fem
        ? `<ellipse cx="${cx}" cy="${f(T + 15)}" rx="${f(6 + rec * 3)}" ry="${f(3 + rec * 3)}" fill="#000"/>`
        : `<ellipse cx="${cx + 3}" cy="${f(T - 3 + ry)}" rx="${f(rx)}" ry="${f(ry + 3)}" fill="#000"/><rect width="140" height="${f(T + 1)}" fill="#000"/><rect x="${f(cx + 3 - rx)}" y="0" width="${f(rx * 2)}" height="${f(T - 3 + ry)}" fill="#000"/>`;
      out.push(`<mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="180"><rect width="140" height="180" fill="#fff"/>${cut}</mask><g mask="url(#${id})">${hairParts.join('')}</g>`);
      if (!fem && rec >= 3) out.push(`<path d="M${cx - 6} ${f(T + 7)} Q${cx + 3} ${f(T + 3)} ${cx + 12} ${f(T + 7)}" stroke="#fff" stroke-width="1.5" opacity=".3" fill="none"/>`);
    }
    // League bosses wear a small tilted crown.
    if (o.crown) {
      const by = cy - R - 2;
      out.push(`<g transform="rotate(-12 ${cx} ${f(by)})"><path d="M${cx - 13} ${f(by)} L${cx - 15} ${f(by - 12)} L${cx - 6} ${f(by - 5)} L${cx} ${f(by - 15)} L${cx + 6} ${f(by - 5)} L${cx + 15} ${f(by - 12)} L${cx + 13} ${f(by)} Z" fill="#ffd04a" stroke="#a87a00" stroke-width="1.6" stroke-linejoin="round"/><circle cx="${cx}" cy="${f(by - 4)}" r="2.2" fill="#ff6b6b"/><circle cx="${cx - 8}" cy="${f(by - 3)}" r="1.5" fill="#62bdff"/><circle cx="${cx + 8}" cy="${f(by - 3)}" r="1.5" fill="#62bdff"/></g>`);
    }
    const title = o.title ? `<title>${o.title}</title>` : '';
    return `<svg class="mog" viewBox="0 0 140 180" role="img"${o.title ? '' : ' aria-hidden="true"'}>${title}${out.join('')}</svg>`;
  }

  let uid = 0;
  function star(x, y, s, fill) {
    return `<path d="M${x} ${y - s} L${f(x + s * 0.3)} ${f(y - s * 0.3)} L${x + s} ${y} L${f(x + s * 0.3)} ${f(y + s * 0.3)} L${x} ${y + s} L${f(x - s * 0.3)} ${f(y + s * 0.3)} L${x - s} ${y} L${f(x - s * 0.3)} ${f(y - s * 0.3)} Z" fill="${fill}"/>`;
  }

  // An egg in the parents' two colors, speckled. crack: 0 to 2 for the hatching wobble.
  function egg(colorA, colorB, crack) {
    const K = root.MG.Genes.COLORS, A = K[colorA] || K.t2, B = K[colorB] || K.t2;
    const spots = [[52, 92, 6], [84, 78, 5], [66, 120, 7], [90, 112, 4], [48, 128, 4], [74, 60, 4]]
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${B.skin}"/>`).join('');
    const cracks = crack ? `<path d="M48 96 L58 102 L54 108 L66 112 L62 118${crack > 1 ? ' L74 120 L70 128 L84 126' : ''}" stroke="#2b1d3a" stroke-width="2.5" fill="none" stroke-linejoin="round"/>` : '';
    return `<svg class="mog egg" viewBox="0 0 140 180" aria-hidden="true"><ellipse cx="70" cy="172" rx="26" ry="4" fill="#000" opacity=".25"/><path d="M70 44 C100 44 112 100 112 124 C112 152 94 170 70 170 C46 170 28 152 28 124 C28 100 40 44 70 44 Z" fill="${A.skin}" stroke="${A.shade}" stroke-width="3"/>${spots}<path d="M50 70 Q56 58 66 54" stroke="#fff" stroke-width="5" opacity=".45" fill="none" stroke-linecap="round"/>${cracks}</svg>`;
  }

  root.MG = root.MG || {};
  root.MG.Draw = { mogglet, egg, star };
})(typeof window !== 'undefined' ? window : globalThis);
