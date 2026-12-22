// The full sound set each game ships with: fx name -> [recipe, loudness in LUFS], music name -> [recipe, loudness].
// Names match what the game code plays. "hit~2" is another take of "hit"; the player picks one at random.
const S = require('./synth.js'), { I, D, Piece, shot, run, hz, burst, swell, thump, glide, yip, modal, pluck, rnd } = S;
const d1 = require('./directions-1.js'), d2 = require('./directions-2.js'), { chirp, soil, paper, strum } = d1, { arrowS, sword, s808, cow, hdr, tile, shuffle } = d2;
const of = (id, k) => [...d1, ...d2].find(g => g.id === id)[k];
const pup = of('pup', 'a'), mole = of('mole', 'a'), kin = of('kindred', 'a'), mus = of('muster', 'a'), mog = of('mogglets', 'a'), tea = of('mahjong', 'a'), lounge = of('mahjong', 'b'), boba = of('boba', 'a');
const chord = (inst, notes, t = 0, g = 0.35, d = 0.7, gap = 0.012, pan = -0.2) => notes.map((n, i) => [I[inst](hz(n), d), t + i * gap, g, pan, 0.25]);
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i));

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
      gameOver: [pup.sfx[7], -18]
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
        P.mel('whistle', 'E5 - - | D5 - B4 | C5 - E5 | G5 - - | E5 - C5 | D5 - F#5 | G5 - - | - - .', { from: 24, step: 1, lv: -22, send: 0.5 }); P.hit('brush', 'x.o', { step: 1 }); P.hit('tamb', '..x', { step: 1, lv: -34 }); return P.out(); }, -22]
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
      summon: [() => shot([[I.horn(hz('D2'), 0.9), 0, 0.5, 0, 0.5], [I.horn(hz('Eb2'), 0.9), 0.05, 0.35, 0, 0.5], [D.taiko(), 0, 0.6], [D.taiko(), 0.4, 0.5]], { room: 0.9 }), -19] },
    music: { battle: [mus.music, -22],
      camp: [() => { const P = new Piece({ bpm: 84, bars: 12, room: 0.7, wet: 0.8 });
        P.mel('lute', 'D3 A3 D4 F4 A4 F4 D4 A3 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 D4 Bb3 F3 | A2 E3 A3 D4 E4 C#4 A3 E3 | D3 A3 D4 F4 A4 F4 D4 A3 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 E4 D4 C4 | A2 E3 A3 C#4 E4 - - . | F3 C4 F4 A4 C5 A4 F4 C4 | C3 G3 C4 E4 G4 E4 C4 G3 | Bb2 F3 Bb3 D4 F4 D4 G4 F4 | A2 E3 A3 D4 C#4 - - .', { lv: -20, pan: -0.15, send: 0.3, hum: 0.012 });
        P.mel('drone', 'D2+A2 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - - D2+A2 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - - F2+C3 - - - C2+G2 - - - Bb1+F2 - - - A1+E2 - - -', { step: 1, lv: -27 });
        P.mel('recorder', 'A4 - - D5 | C5 - - G4 | Bb4 - A4 G4 | A4 - - . | F5 - E5 D5 | E5 - - C5 | D5 - C5 Bb4 | A4 - - -', { from: 16, step: 1, lv: -20, pan: 0.15, send: 0.45 }); P.hit('frame', 'x..o..x.', { lv: -29 }); P.hit('tick', '.o.o.o.o', { lv: -38 }); return P.out(); }, -23] }
  },
  // ---- Mogglets: Phonk edit, F# minor ----
  mogglets: {
    fx: { tap: [mog.sfx[0], -26], pick: [() => shot([[cow(hz('C#5'), 0.05), 0, 0.3], [cow(hz('F#5'), 0.07), 0.06, 0.3]]), -23], nope: [() => shot([[cow(hz('F4'), 0.1), 0, 0.4], [cow(hz('E4'), 0.16), 0.1, 0.4]]), -22], coin: [() => shot([[modal(2500, [[1, 1, 0.2], [1.5, 0.6, 0.12]], { click: 0.4 }), 0, 0.3], [cow(hz('A5'), 0.07), 0.05, 0.25], [cow(hz('C#6'), 0.12), 0.11, 0.25]]), -21],
      lay: [() => shot([[glide(240, 560, 0.11, { h: [1, 0.3] }), 0, 0.6], [burst(0.04, 1400, 0.8, 0.008), 0.05, 0.4]]), -22], crack: [() => shot([[burst(0.03, 2600, 1, 0.006), 0, 0.6], [burst(0.05, 2000, 1, 0.01), 0.045, 0.7]]), -22],
      win: [mog.sfx[3], -19], lose: [() => shot([[cow(hz('E4'), 0.12), 0, 0.35], [s808(hz('E1'), 0.4), 0, 0.4]]), -20], tie: [() => shot([[cow(hz('F#4'), 0.08), 0, 0.35], [D.clap(), 0, 0.25]]), -21],
      boom: [mog.sfx[4], -15], sparkle: [mog.sfx[6], -19], fanfare: [mog.sfx[7], -14], page: [() => shot([[swell(0.16, 700, 2600, 0.9), 0, 0.4], [D.hat(), 0.14, 0.4]]), -26], scan: [() => shot([...seq(6, i => [cow(hz(66 + i * 3), 0.04), i * 0.06, 0.2, i / 3 - 0.8]), [cow(hz('F#6'), 0.15), 0.38, 0.25]]), -22],
      bill: [() => shot([[cow(hz('A4'), 0.07), 0, 0.3], [cow(hz('F#4'), 0.12), 0.09, 0.3]]), -23], sad: [mog.sfx[5], -17] },
    music: { main: [mog.music, -21] }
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
