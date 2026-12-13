// Puts the Comanche lancer on a paint horse: the rider's layers are lifted onto a horse whose
// front and back legs reuse the walk animation of legL / legR.
/* global SPR */
(function () {
  'use strict';
  const C = SPR.comanche; if (!C || C.mounted) return;
  const LIFT = 50, HS = 1.45; // rider lift, horse scale
  const big = s => `<g transform="translate(-10,0) scale(${HS})">${s}</g>`;
  const up = s => `<g transform="translate(4,${-LIFT})">${s}</g>`;
  const hoof = (x) => `<path d="M${x - 4},-30 L${x - 5},-4 L${x + 3},-4 L${x + 4},-30 Z" fill="#efe6d2"/><path d="M${x - 6},-5 L${x + 4},-5 L${x + 4},0 L${x - 6},0 Z" fill="#3a2a1e" stroke-width="2"/>`;
  const legsFront = hoof(-24) + hoof(-12);
  const legsBack = hoof(20) + hoof(32);
  const horse =
    // tail
    '<path d="M40,-46 Q58,-44 56,-20 Q50,-30 42,-36 Z" fill="#5d3a22"/>' +
    // body with paint patches
    '<path d="M-30,-48 Q-30,-62 -6,-62 L28,-62 Q46,-60 44,-42 Q42,-26 26,-26 L-20,-26 Q-32,-28 -30,-48 Z" fill="#efe6d2"/>' +
    '<path d="M2,-61 Q18,-64 30,-58 Q34,-46 22,-42 Q8,-46 2,-61 Z" fill="#8b5a2b" stroke="none"/>' +
    '<path d="M-24,-40 Q-18,-30 -8,-34 Q-10,-44 -20,-46 Z" fill="#8b5a2b" stroke="none"/>' +
    '<path d="M-30,-48 Q-30,-62 -6,-62 L28,-62 Q46,-60 44,-42 Q42,-26 26,-26 L-20,-26 Q-32,-28 -30,-48 Z" fill="none"/>' +
    // neck and head (facing -x)
    '<path d="M-22,-56 Q-30,-78 -40,-86 L-56,-80 Q-60,-74 -54,-70 L-42,-68 Q-34,-58 -30,-46 Z" fill="#efe6d2"/>' +
    '<path d="M-40,-86 Q-46,-90 -44,-96 Q-38,-92 -36,-86 Z" fill="#efe6d2" stroke-width="2"/>' +
    '<path d="M-56,-80 Q-60,-74 -54,-70 L-48,-71 Q-52,-76 -50,-81 Z" fill="#8b5a2b" stroke="none"/>' +
    '<circle cx="-44" cy="-80" r="2" fill="#2b1b14" stroke="none"/>' +
    // mane, blanket, bridle
    '<path d="M-38,-86 Q-30,-74 -22,-62 L-18,-64 Q-26,-76 -34,-88 Z" fill="#3a2418" stroke-width="1.6"/>' +
    '<path d="M-8,-64 L18,-64 L16,-46 L-6,-46 Z" fill="#b8342c" stroke-width="2.4"/><path d="M-6,-52 L16,-52" fill="none" stroke="#2f63ad" stroke-width="2.4"/>' +
    '<path d="M-52,-74 Q-40,-66 -22,-60" fill="none" stroke="#6b4320" stroke-width="1.6"/>';
  const out = [];
  for (const [part, svg] of C.layers) {
    if (part === 'shadow') out.push([part, '<ellipse cx="-4" cy="1" rx="58" ry="10" fill="#000" opacity="0.22" stroke="none"/>']);
    else if (part === 'legL') out.push(['legL', big(legsFront)]);
    else if (part === 'legR') out.push(['legR', big(legsBack)]);
    else if (part === 'body') {
      out.push(['body', big(horse)]);
      // rider sits on the blanket: one leg hangs down the horse's side
      out.push(['body', up(svg) + `<path d="M2,-48 L0,-30 L8,-30 L10,-48 Z" fill="#a8834e"/><ellipse cx="4" cy="-29" rx="6" ry="3.5" fill="#8a5a36"/>`]);
    } else out.push([part, up(svg)]);
  }
  C.layers = out; C.pivot = [C.pivot[0] + 4, C.pivot[1] - LIFT]; C.mounted = true;
})();
