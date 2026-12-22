// The full sound set each game ships with: fx name -> [recipe, loudness in LUFS], music name -> [recipe, loudness].
// Names match what the game code plays. "hit~2" is another take of "hit"; the player picks one at random.
const S = require('./synth.js'), { I, D, Piece, shot, run, hz, burst, swell, thump, glide, yip, modal, pluck, rnd } = S;
const d1 = require('./directions-1.js'), d2 = require('./directions-2.js'), { chirp, soil, paper, strum, squeak, bub } = d1, { arrowS, sword, s808, cow, hdr, tile, shuffle, crowd } = d2;
const of = (id, k) => [...d1, ...d2].find(g => g.id === id)[k];
const pup = of('pup', 'a'), mole = of('mole', 'a'), kin = of('kindred', 'a'), mus = of('muster', 'a'), mog = of('mogglets', 'a'), tea = of('mahjong', 'a'), lounge = of('mahjong', 'b'), boba = of('boba', 'a');
const chord = (inst, notes, t = 0, g = 0.35, d = 0.7, gap = 0.012, pan = -0.2) => notes.map((n, i) => [I[inst](hz(n), d), t + i * gap, g, pan, 0.25]);
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));

// Bath bubbles: a few pops at random pitches.
const bubs = (n, gap, f = 500, g = 0.5) => seq(n, i => [bub(f * (1 + rnd() * 0.9), 0.06 + rnd() * 0.03), i * gap + rnd() * gap * 0.5, g, rnd() * 1.2 - 0.6]);
// Many small clicking legs.
const chitter = (n, gap, f = 1500) => seq(n, i => [burst(0.025, f + rnd() * 1400, 3, 0.006), i * gap + rnd() * gap * 0.6, 0.35 + rnd() * 0.4, rnd() * 1.2 - 0.6]);

module.exports = {
  // ---- Pup Blast: Backyard band, G major. Single notes are pitched up the G pentatonic scale by the game. ----
  pup: {
    fx: {
      tap: [() => shot([[I.block(980), 0, 0.4]]), -28], pick: [pup.sfx[0], -25], place: [pup.sfx[1], -21],
      nope: [() => shot([[I.uke(hz('F#4'), 0.06), 0, 0.4], [I.uke(hz('F4'), 0.06), 0.09, 0.4], [I.block(300), 0, 0.3]]), -23],
      note: [() => shot(run('xylo', ['G4'], 0, 0.4)), -20], bell: [() => shot(run('glock', ['G5'], 0, 0.3)), -23],
      tamb: [() => shot([[D.tamb(), 0, 0.4]]), -28], strum: [() => shot([...chord('uke', ['G4', 'B4', 'D5', 'G5'], 0, 0.4), [D.clap(), 0, 0.35], [D.clap(), 0.17, 0.3]]), -18],
      woof: [() => shot([[yip(560, 0.13), 0, 0.6, -0.1], [yip(620, 0.12), 0.21, 0.6, 0.1]]), -19], 'woof~2': [() => shot([[yip(690, 0.1), 0, 0.6, 0.1], [yip(640, 0.13), 0.18, 0.6, -0.1]]), -19], 'woof~3': [() => shot([[yip(590, 0.15), 0, 0.6]]), -19],
      coin: [pup.sfx[4], -21], rattle: [() => shot(seq(7, i => [D.shaker(), i * 0.065, 0.5, i % 2 ? 0.4 : -0.4]).concat(seq(7, i => [I.block(500 + (i % 3) * 130), i * 0.065, 0.2, i % 2 ? 0.3 : -0.3]))), -23],
      dig: [() => shot([[soil(0.2), 0, 0.7], [soil(0.14), 0.09, 0.4, 0.2]]), -20], sniff: [() => shot([0, 0.1, 0.2].map((t, i) => [swell(0.08, 1600 + i * 400, 2500 + i * 400, 2, 0.4), t, 0.6])), -24],
      digHit: [() => shot([[soil(0.22), 0, 0.8], [I.block(260), 0, 0.5], [thump(130, 55, 0.2), 0, 0.6]]), -18],
      riser: [() => shot(seq(34, i => [D.march(), 2 * (1 - Math.pow(1 - i / 34, 1.5)), 0.05 + i * 0.012]).concat([[swell(2.05, 400, 4200, 0.8, 0.97), 0, 0.25]]), { tail: 0.1 }), -21],
      heart: [() => shot([[thump(80, 48, 0.2), 0, 0.9], [thump(72, 44, 0.18), 0.2, 0.7]]), -20], whoosh: [() => shot([[swell(0.4, 500, 4500, 0.9, 0.5), 0, 0.6]]), -23],
      boom: [() => shot([[thump(120, 45, 0.5, { k: 2 }), 0, 0.8], [burst(0.4, 900, 0.5, 0.09), 0, 0.4], ...chord('uke', ['G3', 'D4', 'G4', 'B4'], 0.03, 0.35, 0.8), ...run('glock', ['G5', 'B5', 'D6', 'G6'], 0.05, 0.16, 0.05, { wide: 0.8 })]), -16],
      tick: [() => shot([[I.block(1350), 0, 0.3]]), -30], thunk: [() => shot([[I.block(240), 0, 0.8], [thump(150, 65, 0.18), 0, 0.7]]), -20],
      upgrade: [() => shot([...run('marimba', ['G4', 'D5'], 0.06, 0.4), [swell(0.18, 900, 3000, 1), 0, 0.15]]), -20], pop: [() => shot([[glide(300, 950, 0.09, { h: [1, 0.3] }), 0, 0.5], [burst(0.03, 1900, 0.8, 0.006), 0, 0.5], ...run('glock', ['G6'], 0, 0.12, 0.05)]), -20],
      ding: [() => shot(run('glock', ['G5'], 0, 0.35)), -22], stamp: [() => shot([[I.block(210), 0, 0.8], [thump(120, 55, 0.18), 0, 0.8]]), -19],
      fanfare: [() => shot([[I.whistle(hz('D5'), 0.13), 0, 0.25], [I.whistle(hz('G5'), 0.13), 0.15, 0.25], [I.whistle(hz('B5'), 0.55), 0.3, 0.25], ...chord('uke', ['G4', 'B4', 'D5', 'G5'], 0, 0.35), ...chord('uke', ['G4', 'B4', 'D5', 'G5'], 0.3, 0.42, 0.9), [D.tamb(), 0.3, 0.35], [D.kick(), 0.3, 0.4]]), -16],
      gameOver: [pup.sfx[7], -18],
      sudsPop: [() => shot([[bub(620, 0.07), 0, 0.5], [burst(0.025, 3200, 1, 0.005), 0.05, 0.5]]), -21], 'sudsPop~2': [() => shot([[bub(780, 0.06), 0, 0.5], [burst(0.025, 3800, 1, 0.005), 0.045, 0.5]]), -21],
      sudsGrow: [() => shot([...bubs(7, 0.06, 260, 0.5), [swell(0.45, 500, 1300, 1, 0.7), 0, 0.12]]), -24],
      sudsClean: [() => shot([[squeak(820, 0.12), 0, 0.4, -0.2], [squeak(1050, 0.14), 0.16, 0.4, 0.2], ...run('glock', ['G5', 'B5', 'D6', 'G6'], 0.06, 0.22, 0.32, { wide: 0.8, send: 0.4 }), ...bubs(4, 0.07, 700, 0.2).map(([b, t, g, p]) => [b, t + 0.35, g, p])]), -18]
    },
    music: {
      main: [pup.music, -20],
      beach: [() => { const P = new Piece({ bpm: 96, bars: 16, swing: 0.16, room: 0.4, wet: 0.6 }), c = { C: 'G4+C5+E5', F: 'A4+C5+F5', G: 'G4+B4+D5', Am: 'A4+C5+E5' }, cs = 'C F G C Am F G C F C G Am F C G C'.split(' '), r = { C: ['C3', 'G2'], F: ['F2', 'C3'], G: ['G2', 'D3'], Am: ['A2', 'E2'] };
        strum(P, cs.map(x => c[x]), '..U...U.', {}); P.mel('ubass', cs.map(x => `${r[x][0]} - . ${r[x][0]} ${r[x][1]} - . .`).join(' '), { send: 0.03 });
        P.mel('marimba', 'E5 . G5 . E5 D5 C5 . | A4 . C5 . F5 - E5 . | D5 . B4 . D5 G5 . F5 | E5 - - . . . . . | C5 . E5 . A5 . G5 E5 | F5 . A5 . F5 - C5 . | D5 . F5 E5 D5 . B4 . | C5 - - . . . G4 A4', { lv: -19, pan: 0.15, send: 0.25 });
        P.mel('whistle', 'A5 - - G5 F5 - . . | G5 - - E5 C5 - . . | D5 - E5 - F5 - D5 - | E5 - - - - - . . | A5 - - G5 F5 - A5 - | G5 - E5 - C5 - E5 - | D5 - - E5 D5 - B4 - | C5 - - - - - . .', { from: 32, send: 0.35 });
        P.hit('shaker', 'xoxoxoxo', { pan: 0.4 }); P.hit('kick', 'x...x..x'); P.hit('wood', '...x..x.', { pan: -0.4 }); P.hit('clap', '......x.', { from: 32 }); return P.out(); }, -20],
      cozy: [() => { const P = new Piece({ bpm: 80, bars: 16, meter: 3, room: 0.65, wet: 0.8 }), ch = 'Em C G D Em C D D C G Am Em C D G D'.split(' '), v = { Em: ['E3', 'B3', 'G4', 'B4'], C: ['C3', 'G3', 'E4', 'G4'], G: ['G2', 'D3', 'B3', 'G4'], D: ['D3', 'A3', 'F#4', 'A4'], Am: ['A2', 'E3', 'C4', 'E4'] };
        P.mel('nylon', ch.map(c => { const [a, b, x, y] = v[c]; return `${a} ${b} ${x} ${y} ${x} ${b}`; }).join(' '), { lv: -22, pan: -0.2, send: 0.3, hum: 0.012 });
        P.mel('glock', 'B5 - - - G5 - | E5 - - - G5 - | D5 - G5 - B5 - | A5 - - - - - | B5 - - - G5 - | E5 - G5 - C6 - | A5 - F#5 - D5 - | F#5 - - - - - | G5 - E5 - G5 - | B5 - G5 - D5 - | C5 - E5 - A5 - | G5 - - - - - | E5 - G5 - C6 - | B5 - A5 - F#5 - | G5 - - - - - | . . . . . .', { lv: -20, pan: 0.25, send: 0.45 });
        P.mel('whistle', 'E5 - - | D5 - B4 | C5 - E5 | G5 - - | E5 - C5 | D5 - F#5 | G5 - - | - - .', { from: 24, step: 1, lv: -22, send: 0.5 }); P.hit('brush', 'x.o', { step: 1 }); P.hit('tamb', '..x', { step: 1, lv: -34 }); return P.out(); }, -22],
      // World 6, Bath Time: a sleepy soft-shoe shuffle with bubbles popping in the gaps.
      bath: [() => { const P = new Piece({ bpm: 92, bars: 16, swing: 0.3, room: 0.6, wet: 0.75 }), c = { G: 'G4+B4+D5', Em: 'G4+B4+E5', C: 'G4+C5+E5', D: 'F#4+A4+D5', B7: 'F#4+A4+D#5', Cm: 'G4+C5+Eb5', Am: 'A4+C5+E5', E7: 'G#4+B4+D5', D7: 'F#4+C5+D5' };
        const cs = 'G Em C D G B7 C Cm G Em Am D G E7 D7 G'.split(' '), r = { G: ['G2', 'D3'], Em: ['E2', 'B2'], C: ['C3', 'G2'], D: ['D2', 'A2'], B7: ['B2', 'F#2'], Cm: ['C3', 'G2'], Am: ['A2', 'E2'], E7: ['E2', 'G#2'], D7: ['D2', 'F#2'] };
        strum(P, cs.map(x => c[x]), '..U...UD', { gain: 0.12 }); P.mel('ubass', cs.map(x => `${r[x][0]} - . . ${r[x][1]} - . ${r[x][1]}`).join(' '), { send: 0.04 });
        P.mel('marimba', 'B4 . D5 . G5 - D5 . | B4 . E5 . G5 - . . | C5 . E5 . G5 . E5 C5 | D5 - A4 - . . . . | B4 . D5 . G5 - A5 . | B5 - A5 F#5 D#5 - . . | E5 . G5 . C6 - G5 . | Eb5 . G5 . C5 - . .', { lv: -19, pan: 0.15, send: 0.35 });
        P.mel('whistle', 'D5 - - B4 D5 - G5 - | E5 - - - B4 - . . | C5 - - A4 C5 - E5 - | D5 - - - - - . . | D5 - - B4 D5 - B5 - | G#5 - - - E5 - . . | A5 - F#5 E5 D5 - F#5 - | G5 - - - - - . .', { from: 32, lv: -20, send: 0.45 });
        P.mel('glock', '. . . . . . B5 D6 | . . . . . . G5 B5 | . . . . . . C6 E6 | . . . . A5 . D6 . | . . . . . . D6 G6 | . . . . . . B5 E6 | . . . . . . C6 A5 | . . B5 . D6 . G6 .', { from: 32, lv: -26, pan: 0.35, send: 0.5 });
        P.hit(() => bub(420 + rnd() * 700, 0.07), '...x.....x.xx......x..x.....x.x.', { lv: -29, pan: -0.45, send: 0.4 }); P.hit(() => bub(900 + rnd() * 500, 0.05), '.......x..........x......x......', { lv: -33, pan: 0.55, send: 0.5 });
        P.hit('brush', 'x.ox.xo.', { lv: -32, pan: 0.25 }); P.hit('kick', 'x...x...', { lv: -26 }); P.hit('snap', '..x...x.', { lv: -29, pan: -0.15, send: 0.25 }); return P.out(); }, -21]
    }
  },
  // ---- Mole Patch: Garden morning, D major ----
  mole: {
    fx: { ui: [() => shot([[I.kalimba(hz('D5')), 0, 0.2], [burst(0.03, 2200, 1, 0.006), 0, 0.2]]), -29], mark: [mole.sfx[0], -27], 'mark~2': [() => shot([[burst(0.05, 2400, 1.2, 0.01), 0, 0.3], [I.kalimba(hz('F#5')), 0, 0.12]]), -27], unmark: [mole.sfx[1], -28], dig: [mole.sfx[2], -18], wrong: [mole.sfx[3], -20], hint: [mole.sfx[5], -21], sniff: [mole.sfx[4], -21],
      undo: [() => shot([[swell(0.16, 2800, 900, 1.2), 0, 0.4], [I.nylon(hz('A3'), 0.12), 0.05, 0.2]]), -26], start: [() => shot([[swell(0.5, 700, 2600, 0.7), 0, 0.3], ...chord('nylon', ['D3', 'A3', 'F#4'], 0.1, 0.25, 1, 0.05)]), -23],
      win: [mole.sfx[6], -16], heart: [() => shot([[I.kalimba(hz('A5')), 0, 0.4, 0, 0.5]]), -21], lose: [mole.sfx[7], -19], toggle: [() => shot([[I.block(1100), 0, 0.3], [I.kalimba(hz('A4')), 0, 0.15]]), -28] },
    music: { main: [mole.music, -23] }
  },
  // ---- Kindred: Writing desk, C major ----
  kindred: {
    fx: { draw: [kin.sfx[0], -25], 'draw~2': [() => shot([[paper(3400, 0.1), 0, 0.5, 0, 0.1]]), -25], place: [kin.sfx[1], -24], file: [kin.sfx[2], -20], nope: [kin.sfx[3], -22], stamp: [kin.sfx[4], -17], undo: [kin.sfx[5], -26], win: [kin.sfx[6], -16], daily: [() => shot([...['C3', 'G3', 'E4', 'G4', 'C5', 'E5'].map((n, i) => [I.felt(hz(n), 1.8), i * 0.09, 0.4, 0, 0.45]), ...run('celesta', ['G5', 'C6', 'E6'], 0.13, 0.2, 0.62, { send: 0.5 })], { room: 0.8 }), -16], tap: [() => shot([[burst(0.03, 2600, 1, 0.006), 0, 0.5]]), -29] },
    music: { main: [kin.music, -24] }
  },
  // ---- Muster: War camp, D minor ----
  muster: {
    fx: { tap: [() => shot([[I.block(520), 0, 0.4], [burst(0.03, 1500, 0.9, 0.006), 0, 0.3]]), -27],
      hit: [() => shot([[sword(1500), 0, 0.35], [burst(0.07, 500, 0.8, 0.018), 0, 0.5]], { tail: 0.4 }), -25], 'hit~2': [() => shot([[sword(1850), 0, 0.3], [burst(0.07, 600, 0.8, 0.018), 0, 0.5]], { tail: 0.4 }), -25], 'hit~3': [() => shot([[I.block(340), 0, 0.5], [burst(0.08, 420, 0.8, 0.02), 0, 0.5]], { tail: 0.4 }), -25],
      heavy: [() => shot([[thump(120, 52, 0.24, { k: 1.5 }), 0, 0.8], [burst(0.12, 700, 0.7, 0.03), 0, 0.6], [sword(1100), 0.01, 0.2]]), -21], arrow: [() => shot([[arrowS(), 0, 0.6]], { tail: 0.3 }), -27], 'arrow~2': [() => shot([[swell(0.16, 4600, 1700, 1.6, 0.25), 0, 0.7], [burst(0.04, 800, 0.8, 0.009), 0.15, 0.6]], { tail: 0.3 }), -27],
      kill: [mus.sfx[3], -24], coin: [() => shot([0, 0.05, 0.11].map((t, i) => [modal(2500 + i * 260, [[1, 1, 0.2], [1.48, 0.6, 0.13], [2.3, 0.3, 0.08]], { click: 0.3, clickF: 5000 }), t, 0.3, i * 0.3 - 0.3])), -24],
      build: [mus.sfx[0], -19], upgrade: [mus.sfx[4], -18], sell: [() => shot([[I.block(280), 0, 0.5], [swell(0.25, 1400, 600, 0.8), 0.03, 0.3], ...[0.08, 0.15, 0.2].map((t, i) => [modal(2300 + i * 250, [[1, 1, 0.18], [1.5, 0.6, 0.12]], { click: 0.3 }), t, 0.25])]), -22],
      wave: [mus.sfx[5], -17], leak: [() => shot([[I.horn(hz('Bb2'), 0.16), 0, 0.4], [I.horn(hz('A2'), 0.35), 0.17, 0.4], [D.taiko(), 0, 0.5]]), -20], slam: [mus.sfx[6], -17], volley: [mus.sfx[1], -20],
      power: [() => shot([[I.horn(hz('A3'), 0.1), 0, 0.35], [I.horn(hz('D4'), 0.35), 0.11, 0.35], [D.frame(), 0.11, 0.5], [swell(0.3, 700, 2600, 0.9), 0, 0.2]]), -20], fall: [() => shot([[burst(0.12, 380, 0.7, 0.03), 0, 0.6], [thump(100, 50, 0.22), 0.03, 0.5], [sword(1200), 0.09, 0.12]]), -25],
      win: [mus.sfx[7], -15], lose: [() => shot([...['D3', 'C3', 'Bb2', 'A2'].map((n, i) => [I.horn(hz(n), i === 3 ? 1.4 : 0.38), i * 0.42, 0.4, 0, 0.5]), [D.taiko(), 0, 0.5], [D.taiko(), 1.26, 0.6], ...['D3', 'A3'].map(n => [I.choir(hz(n), 1.2), 1.2, 0.25, 0, 0.5])], { room: 0.9 }), -18],
      chest: [() => shot([[I.block(200), 0, 0.7], [modal(900, [[1, 0.6, 0.12], [1.7, 0.5, 0.1], [2.6, 0.3, 0.07]], { click: 0.8 }), 0.06, 0.4], ...['D4', 'F#4', 'A4', 'D5', 'F#5'].map((n, i) => [I.lute(hz(n), 0.8), 0.2 + i * 0.06, 0.35, 0, 0.35]), ...run('glock', ['A5', 'D6'], 0.09, 0.12, 0.5)]), -18],
      rally: [() => shot([[D.frame(), 0, 0.5], [D.frame(), 0.1, 0.6], [I.lute(hz('A3'), 0.2), 0.1, 0.3]]), -23], heal: [() => shot([...['A4', 'D5', 'E5'].map((n, i) => [I.harp(hz(n), 0.8), i * 0.07, 0.3, 0, 0.5])]), -24],
      herolv: [() => shot([...[['D3', 'A3'], ['F3', 'C4'], ['A3', 'D4', 'F#4']].flatMap((c, i) => c.map(n => [I.horn(hz(n), i === 2 ? 0.8 : 0.13), i * 0.17, 0.3, 0, 0.4])), [D.taiko(), 0.34, 0.6]]), -18], throw: [() => shot([[swell(0.32, 900, 350, 1.4, 0.4), 0, 0.7], [I.block(230), 0, 0.3]]), -24],
      summon: [() => shot([[I.horn(hz('D2'), 0.9), 0, 0.5, 0, 0.5], [I.horn(hz('Eb2'), 0.9), 0.05, 0.35, 0, 0.5], [D.taiko(), 0, 0.6], [D.taiko(), 0.4, 0.5]], { room: 0.9 }), -19],
      burrow: [() => shot([[soil(0.3), 0, 0.7], [soil(0.2), 0.12, 0.5, 0.2], [swell(0.5, 420, 160, 0.8, 0.3), 0.05, 0.6], ...chitter(5, 0.04, 1100)], { tail: 0.4 }), -23], surface: [() => shot([[swell(0.16, 200, 600, 0.8, 0.8), 0, 0.5], [soil(0.24), 0.14, 0.8], [thump(120, 60, 0.2), 0.14, 0.6], ...chitter(7, 0.035, 1500).map(([b, t, g, p]) => [b, t + 0.2, g, p])], { tail: 0.4 }), -22],
      hatch: [() => shot([[thump(90, 45, 0.4), 0, 0.6], [burst(0.12, 900, 0.8, 0.03), 0.02, 0.5], ...chitter(26, 0.032, 1300), ...chitter(12, 0.05, 2300).map(([b, t, g, p]) => [b, t + 0.15, g * 0.6, p])], { room: 0.7 }), -20],
      boss: [() => shot([...seq(12, i => [D.taiko(), i * 0.075, 0.12 + i * 0.03, i % 2 ? 0.3 : -0.3]), [hdr(1.8), 0.95, 0.6], [D.taiko(), 0.95, 0.7], ...[['D2', 'A2'], ['Eb2', 'Bb2'], ['D2', 'A2', 'D3']].flatMap((c, i) => c.map(n => [I.horn(hz(n), [0.5, 0.45, 1.1][i]), 0.95 + [0, 0.55, 1.05][i], 0.4, 0, 0.45])), ...['D3', 'Eb3'].map(n => [I.choir(hz(n), 1.6), 1, 0.16, 0, 0.5])], { room: 0.9 }), -16],
      stand: [() => shot([[D.taiko(), 0, 0.6], [D.taiko(), 0.18, 0.5], [D.taiko(), 0.36, 0.7], ...[['D3', 'A3'], ['F3', 'C4'], ['G3', 'D4'], ['A3', 'D4', 'F#4']].flatMap((c, i) => c.map(n => [I.horn(hz(n), i === 3 ? 1.3 : 0.16), 0.36 + i * 0.2, 0.3, 0, 0.45])), ...['D4', 'F#4', 'A4', 'D5'].map((n, i) => [I.lute(hz(n), 1), 0.98 + i * 0.03, 0.3, 0.2, 0.4])], { room: 0.85 }), -16],
      sail: [() => shot([[I.bell(hz('D5')), 0, 0.25, 0.2, 0.5], [I.bell(hz('D5')), 0.22, 0.2, 0.2, 0.5], [swell(1.5, 380, 1100, 0.6, 0.45), 0.1, 0.4, -0.2], [I.block(180), 0.5, 0.25, -0.3]], { room: 0.7 }), -21] },
    music: { battle: [mus.music, -22],
      camp: [() => { const P = new Piece({ bpm: 84, bars: 12, room: 0.7, wet: 0.8 });
        P.mel('lute', 'D3 A3 D4 F4 A4 F4 D4 A3 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 D4 Bb3 F3 | A2 E3 A3 D4 E4 C#4 A3 E3 | D3 A3 D4 F4 A4 F4 D4 A3 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 E4 D4 C4 | A2 E3 A3 C#4 E4 - - . | F3 C4 F4 A4 C5 A4 F4 C4 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 D4 G4 F4 | A2 E3 A3 D4 C#4 - - .', { lv: -20, pan: -0.15, send: 0.3, hum: 0.012 });
        P.mel('drone', 'D2+A2 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - - D2+A2 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - - F2+C3 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - -', { step: 1, lv: -27 });
        P.mel('recorder', 'A4 - - D5 | C5 - - G4 | Bb4 - A4 G4 | A4 - - . | F5 - E5 D5 | E5 - - C5 | D5 - C5 Bb4 | A4 - - -', { from: 16, step: 1, lv: -20, pan: 0.15, send: 0.45 }); P.hit('frame', 'x..o..x.', { lv: -29 }); P.hit('tick', '.o.o.o.o', { lv: -38 }); return P.out(); }, -23],
      // Act III, south of the Ember Sea: the same camp drums with a desert scale (D Eb F# G A Bb C).
      desert: [() => { const P = new Piece({ bpm: 108, bars: 16, room: 0.65, wet: 0.75 });
        P.hit('taiko', 'X...x...X...x.x.', { send: 0.25 }); P.hit('frame', '.x.x..x..x.x..xx', { pan: 0.35, send: 0.2 }); P.hit('tamb', '..x...x.', { lv: -34, pan: -0.35 }); P.hit('tick', 'xooxooxoxooxooxo', { step: 0.25, lv: -35, pan: -0.45 }); P.hit('frame', '............xxxx', { from: 32, step: 0.25, lv: -28, pan: -0.3 });
        P.mel('drone', 'D2+A2 - - - - - - - G2+D3 - - - D2+A2 - - - D2+A2 - - - Eb2+Bb2 - - - C2+G2 - - - D2+A2 - - - D2+A2 - - - - - - - G2+D3 - - - - - - - Eb2+Bb2 - - - C2+G2 - - - D2+A2 - - - - - - -', { step: 1, send: 0.2 });
        const a = 'D3 . A3 D4 Eb4 D4 A3 . | D3 A3 D4 Eb4 F#4 Eb4 D4 A3 | G3 . Bb3 D4 G4 D4 Bb3 . | A3 Bb3 A3 G3 F#3 - Eb3 D3 | D3 . A3 D4 F#4 G4 F#4 Eb4 | Eb3 Bb3 Eb4 G4 Bb4 G4 Eb4 Bb3 | C3 G3 C4 Eb4 G4 Eb4 C4 G3 | D4 - A3 - D3 . . .';
        const b = 'D3 A3 D4 F#4 A4 F#4 D4 A3 | D3 A3 Eb4 F#4 G4 F#4 Eb4 D4 | G3 D4 G4 A4 Bb4 A4 G4 D4 | G3 D4 G4 Bb4 A4 G4 D4 Bb3 | Eb3 Bb3 Eb4 G4 Bb4 G4 Eb4 Bb3 | C3 G3 C4 Eb4 G4 Eb4 C4 G3 | D3 A3 D4 Eb4 F#4 G4 F#4 Eb4 | D4 - A3 - D3 . . .';
        P.mel('lute', a + ' ' + b, { pan: -0.25, send: 0.25 });
        P.mel('recorder', 'A4 - - Bb4 A4 G4 F#4 - | G4 - F#4 Eb4 D4 - - . | D4 - Eb4 F#4 G4 - A4 - | F#4 - - - - - . . | A4 - Bb4 C5 D5 - - C5 | Bb4 - A4 G4 Bb4 - - - | G4 - A4 Bb4 A4 G4 F#4 Eb4 | D4 - - - - - . .', { from: 0, lv: -20, pan: 0.15, send: 0.45, tr: 12 });
        P.mel('horn', 'D3 - - - | A3 - Bb3 A3 | G3 - - - | D3 - G3 - | Bb3 - - G3 | G3 - - Eb3 | D3 - - - | - - . .', { step: 1, from: 32, pan: 0.15, send: 0.45 });
        P.mel('choir', 'D3+A3+D4 - - - | - - - - | G3+Bb3+D4 - - - | - - - - | Eb3+G3+Bb3 - - - | C3+G3+C4 - - - | D3+F#3+A3 - - - | - - . .', { step: 1, from: 32, lv: -25, send: 0.5 }); return P.out(); }, -22] }
  },
  // ---- Mogglets: Phonk edit, F# minor ----
  mogglets: {
    fx: { tap: [mog.sfx[0], -26], pick: [() => shot([[cow(hz('C#5'), 0.05), 0, 0.3], [cow(hz('F#5'), 0.07), 0.06, 0.3]]), -23], nope: [() => shot([[cow(hz('F4'), 0.1), 0, 0.4], [cow(hz('E4'), 0.16), 0.1, 0.4]]), -22], coin: [() => shot([[modal(2500, [[1, 1, 0.2], [1.5, 0.6, 0.12]], { click: 0.4 }), 0, 0.3], [cow(hz('A5'), 0.07), 0.05, 0.25], [cow(hz('C#6'), 0.12), 0.11, 0.25]]), -21],
      lay: [() => shot([[glide(240, 560, 0.11, { h: [1, 0.3] }), 0, 0.6], [burst(0.04, 1400, 0.8, 0.008), 0.05, 0.4]]), -22], crack: [() => shot([[burst(0.03, 2600, 1, 0.006), 0, 0.6], [burst(0.05, 2000, 1, 0.01), 0.045, 0.7]]), -22],
      win: [mog.sfx[3], -19], lose: [() => shot([[cow(hz('E4'), 0.12), 0, 0.35], [s808(hz('E1'), 0.4), 0, 0.4]]), -20], tie: [() => shot([[cow(hz('F#4'), 0.08), 0, 0.35], [D.clap(), 0, 0.25]]), -21],
      boom: [mog.sfx[4], -15], sparkle: [mog.sfx[6], -19], fanfare: [mog.sfx[7], -14], page: [() => shot([[swell(0.16, 700, 2600, 0.9), 0, 0.4], [D.hat(), 0.14, 0.4]]), -26], scan: [() => shot([...seq(6, i => [cow(hz(66 + i * 3), 0.04), i * 0.06, 0.2, i / 3 - 0.8]), [cow(hz('F#6'), 0.15), 0.38, 0.25]]), -22],
      bill: [() => shot([[cow(hz('A4'), 0.07), 0, 0.3], [cow(hz('F#4'), 0.12), 0.09, 0.3]]), -23], sad: [mog.sfx[5], -17],
      // The Club: the rizz meter sweeps for 2.2 seconds and settles, then it lands or it doesn't.
      rizz: [() => shot([...seq(15, i => [cow(hz(66 + [0, 1, 3, 1][i % 4] + Math.floor(i / 4) * 2), 0.05), 2.1 * (1 - Math.pow(1 - i / 15, 0.62)), 0.13 + i * 0.012, i % 2 ? 0.4 : -0.4]), ...[0, 0.6, 1.2, 1.75].map(t => [s808(hz('F#1'), 0.22), t, 0.35]), [swell(2.15, 300, 3600, 0.8, 0.96), 0, 0.2]], { tail: 0.15 }), -20],
      rizzed: [() => shot([[s808(hz('F#1'), 0.6), 0, 0.5], [D.clap(), 0, 0.35], ...['F#5', 'A5', 'C#6', 'F#6'].map((n, i) => [cow(hz(n), i === 3 ? 0.3 : 0.06), i * 0.075, 0.28]), [crowd(true, 0.8, 10), 0.12, 0.45], ...run('glock', ['C#6', 'F#6'], 0.08, 0.14, 0.32)]), -16],
      curved: [() => shot([[swell(0.12, 3000, 700, 2.5, 0.4), 0, 0.7], [swell(0.14, 600, 2600, 2.5, 0.6), 0.11, 0.6], ...['A4', 'G#4', 'G4', 'F#4'].map((n, i) => [cow(hz(n), i === 3 ? 0.35 : 0.1), 0.34 + i * 0.16, 0.3]), [s808(hz('F#1') * 0.94, 0.5), 0.82, 0.4]]), -18],
      aura: [() => shot([[swell(0.35, 700, 4200, 0.9, 0.85), 0, 0.25], ...['F#5', 'A5', 'B5', 'C#6', 'E6', 'F#6'].map((n, i) => [I.glock(hz(n), 0.4), 0.1 + i * 0.05, 0.22, i / 5 - 0.5, 0.4]), ...['F#3', 'C#4', 'F#4'].map(n => [I.choir(hz(n), 0.6), 0.2, 0.2, 0, 0.45])], { room: 0.7 }), -19],
      event: [() => shot([[cow(hz('C#6'), 0.06), 0, 0.25], [cow(hz('F#6'), 0.2), 0.1, 0.28], [D.clap(), 0.1, 0.2], [s808(hz('F#1'), 0.25), 0.1, 0.35]]), -21],
      ascend: [() => shot([[swell(0.7, 250, 3800, 0.8, 0.95), 0, 0.35], ...['F#3', 'A3', 'C#4', 'F#4'].map(n => [I.choir(hz(n), 1.8), 0.15, 0.3, 0, 0.5]), [s808(hz('F#1'), 1.1), 0.7, 0.6], [D.crash(), 0.7, 0.15], ...['F#5', 'C#6', 'F#6'].map((n, i) => [cow(hz(n), i === 2 ? 0.4 : 0.08), 0.7 + i * 0.12, 0.25])], { room: 0.9 }), -15] },
    music: { main: [mog.music, -21],
      // The Club: a house beat at the same tempo and key, with the cowbell held back.
      club: [() => { const P = new Piece({ bpm: 130, bars: 16, room: 0.45, wet: 0.55 }), v = { 'F#': 'F#3+A3+C#4+E4', D: 'F#3+A3+C#4+D4', A: 'E3+A3+C#4+E4', E: 'E3+G#3+B3+D4', Bm: 'F#3+B3+D4+A4' }, cs = 'F# F# D E F# F# A E D D F# F# Bm Bm D E'.split(' '), rt = { 'F#': 'F#1', D: 'D1', A: 'A1', E: 'E1', Bm: 'B1' };
        P.hit('hkick', 'x.x.x.x.'); P.hit('ohat', '.x', { lv: -29, pan: 0.2 }); P.hit('hat', 'xoxo', { step: 0.25, lv: -35, pan: -0.25 }); P.hit('clap', '..x...x.', { send: 0.2 });
        P.mel('hbass', cs.map(c => `. . ${rt[c]} . . . ${rt[c]} ${rt[c]} . . ${rt[c]} . . ${rt[c]} . ${rt[c]}`).join(' '), { step: 0.25, tr: 12, send: 0.02 });
        P.mel('stab', cs.map(c => `${v[c]} . . ${v[c]} . . ${v[c]} . . . ${v[c]} . . . . .`).join(' '), { step: 0.25, lv: -23, pan: -0.15, send: 0.35 });
        P.mel(cow, '. . . . . . . . . . . . F#5 . A5 . | . . . . . . . . . . . . C#6 . A5 . | . . . . . . . . . . . . F#5 . E5 . | . . . . . . . . E5 . G#5 . B5 . G#5 .', { step: 0.25, lv: -24, send: 0.4, pan: 0.25 });
        P.mel(cow, 'F#5 . . F#5 . . A5 . . . B5 . A5 . F#5 . | A5 . . A5 . . F#5 . . . E5 . D5 . . . | C#5 . . C#5 . . F#5 . . . A5 . F#5 . . . | . . . . . . . . C#6 . B5 . A5 . F#5 . | D5 . . D5 . . F#5 . . . B5 . F#5 . . . | B5 . . B5 . . A5 . . . F#5 . D5 . . . | A5 . . A5 . . F#5 . . . D5 . F#5 . . . | G#5 . . G#5 . . B5 . . . G#5 . E5 . . .', { step: 0.25, from: 32, lv: -20, send: 0.3 });
        P.mel('choir', 'D3+F#3+A3 - - - - - - - | F#3+A3+C#4 - - - - - - - | F#3+B3+D4 - - - - - - - | D3+F#3+A3 - - - E3+G#3+B3 - - .', { step: 1, from: 32, lv: -28, send: 0.5 }); return P.out(); }, -22] }
  },
  // ---- Mahjong Night: tea house sounds (G pentatonic) over the lounge music (C major) ----
  mahjong: {
    fx: { pick: [tea.sfx[0], -24], throw: [tea.sfx[1], -20], 'throw~2': [() => shot([[tile(1700), 0, 0.7, 0, 0.12], [tile(2350), 0.04, 0.15]]), -20], 'throw~3': [() => shot([[tile(1950), 0, 0.7, 0, 0.12], [tile(2600), 0.03, 0.2]]), -20], draw: [() => shot([[swell(0.1, 1500, 2400, 1), 0, 0.2], [tile(2050), 0.07, 0.25]]), -27], turn: [tea.sfx[2], -24], call: [tea.sfx[3], -18], kong: [tea.sfx[4], -16], ready: [tea.sfx[5], -19], shuffle: [tea.sfx[6], -20], win: [tea.sfx[7], -15],
      otherwin: [() => shot([...['G4', 'E4', 'D4', 'G3'].map((n, i) => [I.guzheng(hz(n), 0.8), i * 0.16, 0.3, 0, 0.4]), [I.bowl(hz('G4')), 0.48, 0.15, 0, 0.5]], { room: 0.75 }), -20], seat: [() => shot([[I.block(420), 0, 0.5], [I.bowl(hz('D5')), 0.03, 0.08, 0, 0.4]]), -24], tap: [() => shot([[I.block(760), 0, 0.4]]), -28] },
    music: { main: [lounge.music, -22] }
  },
  // ---- Magic Boba keeps its own music and pours; these Lo-fi café effects (F major) replace the thinner ones ----
  boba: { fx: { complete: [boba.sfx[3], -18], serve: [boba.sfx[4], -16], wrong: [boba.sfx[5], -21], tips: [boba.sfx[6], -20], win: [boba.sfx[7], -15] }, music: {} }
};
