// Fan lessons: one short hands-on lesson per Hong Kong scoring hand, opened from the hands sheet.
// Tile lessons give a ready hand and three tiles; the engine decides which tile makes the pattern,
// so a lesson can't teach something the real scoring doesn't do. Situation lessons ask a question.
(function (root) {
  'use strict';
  const D = (n) => n - 1, B = (n) => 8 + n, C = (n) => 17 + n;
  const E = 27, S = 28, W = 29, N = 30, RED = 31, GRN = 32, WHT = 33;
  const rep = (k, n) => Array(n).fill(k);

  // seat: you sit East (dealer). round: 0 = East round unless given.
  const LESSONS = {
    'Self-drawn': { fan: 1, text: 'Draw your winning tile from the wall yourself, instead of winning on someone\u2019s throw.',
      eg: [[D(2), D(3), D(4)], [B(5), B(6), B(7)], [C(3), C(3), C(3)], [RED, RED, RED], [D(9), D(9)]],
      ask: 'Your hand is one tile from winning, and you draw that tile from the wall. What does it add?',
      opts: ['1 fan for Self-drawn', 'Nothing extra', 'You can only win on a throw'], right: 0,
      why: 'Self-drawn is worth 1 fan. At Hong Kong it\u2019s often the fan that lets a plain hand win.' },
    'Concealed Hand': { fan: 1, text: 'Win on a discard without having grabbed any tile (no Pong, Chow or open Kong) all round.',
      eg: [[D(1), D(2), D(3)], [B(4), B(5), B(6)], [C(7), C(8), C(9)], [D(5), D(5), D(5)], [E, E]],
      ask: 'You never grabbed a tile, and you win on someone\u2019s throw. What do you score?',
      opts: ['1 fan for Concealed Hand', 'Nothing extra', '2 fan for Self-drawn'], right: 0,
      why: 'Keeping every tile hidden is worth 1 fan. If you draw the winner yourself you get Self-drawn instead.' },
    'All Runs': { fan: 1, text: 'Every set is a run, and the pair is not a wind or dragon.',
      eg: [[D(1), D(2), D(3)], [B(4), B(5), B(6)], [C(6), C(7), C(8)], [D(6), D(7), D(8)], [B(9), B(9)]],
      hand: [D(1), D(2), D(3), B(4), B(5), B(6), C(6), C(7), C(8), D(5), D(5), D(6), D(7)] },
    'Dragon set': { fan: 1, text: 'Three of one dragon (Red, Green or White). Each dragon set is 1 fan.',
      eg: [[RED, RED, RED], [D(2), D(3), D(4)], [B(6), B(7), B(8)], [C(1), C(2), C(3)], [D(9), D(9)]],
      hand: [D(2), D(3), D(4), B(6), B(7), B(8), C(1), C(2), C(3), RED, RED, D(9), D(9)] },
    'Your Seat Wind': { fan: 1, text: 'Three of the wind you sit at. Here you sit East.', round: 1,
      eg: [[E, E, E], [D(2), D(3), D(4)], [B(6), B(7), B(8)], [C(1), C(2), C(3)], [D(9), D(9)]],
      hand: [D(2), D(3), D(4), B(6), B(7), B(8), C(1), C(2), C(3), E, E, N, N] },
    'Round Wind': { fan: 1, text: 'Three of the round\u2019s wind. Here it\u2019s the South round (the table shows it in the middle).', round: 1,
      eg: [[S, S, S], [D(2), D(3), D(4)], [B(6), B(7), B(8)], [C(1), C(2), C(3)], [D(9), D(9)]],
      hand: [D(2), D(3), D(4), B(6), B(7), B(8), C(1), C(2), C(3), S, S, N, N] },
    'No Flowers': { fan: 1, text: 'Win without having drawn a single flower or season.',
      eg: [[D(2), D(3), D(4)], [B(5), B(6), B(7)], [C(3), C(3), C(3)], [W, W, W], [D(9), D(9)]],
      ask: 'You win, and no flower or season came your way all round. What do you get?',
      opts: ['1 fan for No Flowers', 'Nothing', 'You must hold a flower to win'], right: 0,
      why: 'No Flowers is a small consolation fan worth 1.' },
    'Your Flower': { fan: 1, text: 'Hold the flower or season that matches your seat. East is 1, South 2, West 3, North 4.',
      eg: [[34], [38]], pick: { ask: 'You sit East. Which of these is your flower?', tiles: [34, 36, 39], right: 0,
        why: 'East matches the tiles numbered 1: Plum (flower 1) and Spring (season 1).' } },
    'All Sets of a Kind': { fan: 3, text: 'No runs at all: every set is three (or four) of a kind.',
      eg: [[D(2), D(2), D(2)], [B(5), B(5), B(5)], [W, W, W], [C(7), C(7), C(7)], [C(8), C(8)]],
      hand: [D(2), D(2), D(2), B(5), B(5), B(5), W, W, W, C(7), C(7), C(8), C(8)] },
    'Mixed One Suit': { fan: 3, text: 'Just one suit, plus winds and dragons.',
      eg: [[B(1), B(2), B(3)], [B(5), B(5), B(5)], [B(7), B(8), B(9)], [E, E, E], [RED, RED]],
      hand: [B(1), B(2), B(3), B(5), B(5), B(5), B(7), B(8), E, E, E, RED, RED] },
    'Win on Kong Tile': { fan: 1, text: 'Make a Kong, draw the extra tile you get for it, and that tile wins.',
      eg: [[C(4), C(4), C(4), C(4)], [D(2), D(3), D(4)], [B(6), B(7), B(8)], [N, N, N], [D(9), D(9)]],
      ask: 'You make a Kong, draw your extra tile, and it completes your hand. What does that add?',
      opts: ['1 fan for Win on Kong Tile (plus Self-drawn)', 'Nothing extra', 'The Kong doesn\u2019t count'], right: 0,
      why: 'It\u2019s 1 fan, and since you drew it yourself, Self-drawn counts too.' },
    'Last Tile': { fan: 1, text: 'Win on the very last tile of the wall, or the last throw.',
      eg: [[D(1), D(2), D(3)], [B(4), B(5), B(6)], [C(7), C(8), C(9)], [S, S, S], [WHT, WHT]],
      ask: 'The wall shows 0 tiles left and your last draw wins. What do you get?',
      opts: ['1 fan for Last Tile', 'Nothing, the round is over', 'Everyone shares the win'], right: 0,
      why: 'Winning on the final tile is worth 1 fan, so it pays to stay ready to the end.' },
    'Full Flower Set': { fan: 2, text: 'All four flowers (1 to 4), or all four seasons.',
      eg: [[34, 35, 36, 37], [38, 39, 40, 41]], pick: { ask: 'You hold flowers 1, 2 and 3. Which tile completes a full set?', tiles: [37, 38, 41], right: 0,
        why: 'Flower 4 finishes the flowers. Seasons are a separate set of four.' }, have: [34, 35, 36] },
    'Small Three Dragons': { fan: 5, text: 'Two dragon sets, and a pair of the third dragon.',
      eg: [[RED, RED, RED], [GRN, GRN, GRN], [D(2), D(3), D(4)], [B(6), B(7), B(8)], [WHT, WHT]],
      hand: [RED, RED, RED, GRN, GRN, GRN, WHT, WHT, D(2), D(3), D(4), B(7), B(8)] },
    'Pure One Suit': { fan: 7, text: 'Every tile from one suit. No winds or dragons.',
      eg: [[C(1), C(2), C(3)], [C(4), C(5), C(6)], [C(7), C(8), C(9)], [C(5), C(6), C(7)], [C(2), C(2)]],
      hand: [C(1), C(2), C(3), C(4), C(5), C(6), C(7), C(8), C(9), C(2), C(2), C(5), C(6)] },
    'Big Three Dragons': { fan: 8, text: 'All three dragon sets.',
      eg: [[RED, RED, RED], [GRN, GRN, GRN], [WHT, WHT, WHT], [D(2), D(3), D(4)], [B(7), B(7)]],
      hand: [RED, RED, RED, GRN, GRN, GRN, WHT, WHT, D(2), D(3), D(4), B(7), B(7)] },
    'Small Four Winds': { fan: 6, text: 'Three wind sets, and a pair of the fourth wind.',
      eg: [[E, E, E], [S, S, S], [W, W, W], [D(2), D(3), D(4)], [N, N]],
      hand: [E, E, E, S, S, S, W, W, W, D(2), D(3), D(4), N] },
    'All Terminals': { fan: 10, text: 'Only 1s and 9s, all in sets of three of a kind.',
      eg: [[D(1), D(1), D(1)], [D(9), D(9), D(9)], [B(1), B(1), B(1)], [C(9), C(9), C(9)], [B(9), B(9)]],
      hand: [D(1), D(1), D(1), D(9), D(9), D(9), B(1), B(1), B(1), C(9), C(9), B(9), B(9)] },
    'All Honors': { fan: 10, text: 'Only winds and dragons.',
      eg: [[E, E, E], [S, S, S], [RED, RED, RED], [GRN, GRN, GRN], [N, N]],
      hand: [E, E, E, S, S, S, RED, RED, RED, GRN, GRN, N, N] },
    'Big Four Winds': { fan: 13, text: 'All four wind sets. The biggest hand there is.',
      eg: [[E, E, E], [S, S, S], [W, W, W], [N, N, N], [D(5), D(5)]],
      hand: [E, E, E, S, S, S, W, W, W, N, N, D(5), D(5)] },
    'Thirteen Orphans': { fan: 13, text: 'One of every 1, 9, wind and dragon, plus a pair of any of them. It needs no sets at all.',
      eg: [[D(1), D(9), B(1), B(9), C(1), C(9)], [E, S, W, N], [RED, GRN, WHT, WHT]],
      hand: [D(1), D(9), B(1), B(9), C(1), C(9), E, S, W, N, RED, GRN, GRN] },
  };

  // For a tile lesson: which tiles make the hand, which win without it, which don't win.
  function analyze(MJ, name, L) {
    const s = { step: 5, dealer: 0, roundWind: L.round || 0, hands: [L.hand.slice(), [], [], []], melds: [[], [], [], []], discards: [[], [], [], []], flowers: [[39], [], [], []] };
    const out = { makes: [], plain: [], miss: [] };
    for (let k = 0; k < 34; k++) {
      if (L.hand.filter((x) => x === k).length >= 4) continue;
      const w = MJ.evaluateWin(s, 0, k, { selfDraw: false });
      if (!w) out.miss.push(k);
      else if (w.items.some(([n]) => n === name || (name === 'Dragon set' && / Dragon set$/.test(n)))) out.makes.push({ k, w });
      else out.plain.push({ k, w });
    }
    return out;
  }
  // Three choices: one right, one that wins without the pattern if there is one, the rest near misses.
  function quiz(MJ, name, L) {
    const a = analyze(MJ, name, L);
    if (!a.makes.length) return null;
    const right = a.makes[0];
    const near = (k) => a.miss.filter((x) => x !== k).sort((x, y) => Math.abs(x - k) - Math.abs(y - k));
    const wrong = [];
    if (a.plain.length) wrong.push({ k: a.plain[0].k, w: a.plain[0].w });
    for (const k of near(right.k)) { if (wrong.length >= 2) break; if (!L.hand.includes(k) || wrong.length) wrong.push({ k, w: null }); }
    const opts = [right].concat(wrong.slice(0, 2));
    // a fixed shuffle per lesson so the right answer isn't always first
    const h = [...name].reduce((x, c) => x + c.charCodeAt(0), 0) % 3;
    const order = [[0, 1, 2], [1, 0, 2], [1, 2, 0]][h];
    return { opts: order.map((i) => opts[i]), right: order.indexOf(0) };
  }

  const api = { LESSONS, analyze, quiz };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MJLessons = api;
})(typeof window !== 'undefined' ? window : globalThis);
