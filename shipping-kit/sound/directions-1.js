// Pup Blast, Mole Patch, Magic Boba, Kindred
const S = require('./synth.js'); const { I, D, Piece, shot, run, hz, burst, swell, thump, glide, yip, cat, filt, rnd, nz, mixIn, buf, voice, modal, drive } = S;
const strum = (P, chords, pat, { inst = 'uke', gain = 0.16, pan = -0.25, beats = 4 } = {}) => P.auto(() => chords.forEach((c, b) => { const ns = c.split('+'); pat.split('').forEach((x, i) => { if (x === '.') return; const o = x === 'U' ? [...ns].reverse().slice(0, 3) : ns, at = P.at(b * beats + i * 0.5), d = 0.22; o.forEach((n, k) => P.t.add(I[inst](hz(n), d), at + k * 0.011 + rnd() * 0.004, gain * (x === 'D' ? 1 : 0.7) * (0.9 + rnd() * 0.2), pan, 0.12)); }); }), -24);
const chirp = (f, n = 3) => { const parts = []; for (let i = 0; i < n; i++) parts.push([glide(f * (1 + rnd() * 0.1), f * (0.75 + rnd() * 0.5), 0.05 + rnd() * 0.04, { a: 0.01 }), i * (0.09 + rnd() * 0.05), 0.6 + rnd() * 0.4]); return cat(...parts); };
const squeak = (f = 900, d = 0.13) => filt(voice((t, x) => f * (1 + 0.5 * Math.sin(Math.PI * x)), d, 'ee', { a: 0.01, r: 0.03, breath: 0.25, scale: 1.3 }), 'hp', 500);
const soil = (d = 0.2) => cat([burst(d, 700, 0.6, 0.05, { f2: 260 }), 0], [burst(0.05, 1900, 0.8, 0.012), 0.03, 0.35], [burst(0.04, 1500, 0.8, 0.01), 0.075, 0.25], [thump(140, 70, 0.13), 0, 0.7]);
const paper = (f = 3200, d = 0.09) => cat([swell(d, f * 0.7, f, 0.8, 0.3), 0], [burst(0.03, f * 0.6, 1, 0.006), d * 0.75, 0.8]);
const bub = (f, d = 0.07) => glide(f, f * 2.1, d, { a: 0.003 });
const pourN = (d, f1 = 380, f2 = 950) => { const b = buf(d), F = S.biquad('bp', f1, 5), G = S.biquad('bp', f1 * 2.7, 4); let w = 0; for (let i = 0; i < b.length; i++) { const x = i / b.length; if (i % 64 === 0) { w = 0.6 * w + 0.4 * nz(); const f = f1 * Math.pow(f2 / f1, x) * (1 + 0.12 * w); F.set(f); G.set(f * 2.7); } const n = nz(); b[i] = (F(n) * 2.2 + G(n) * 0.7) * Math.min(1, x * 14, (1 - x) * 9); } return b; };

module.exports = [
{ id: 'pup', events: ['Pick up a piece', 'Place a piece', 'Clear a line', 'Big combo', 'Bone treat', 'Pup power', 'New pup', 'Game over'],
  play: [[0.4,0],[1.1,1],[2.0,0],[2.7,1],[2.85,2],[4.2,0],[4.9,1],[5.05,2],[5.7,4],[7.0,0],[7.7,1],[7.85,3],[9.8,5],[11.6,0],[12.3,1],[12.45,3],[14.6,6]],
  a: { music() { const P = new Piece({ bpm: 112, bars: 16, swing: 0.24, room: 0.35, wet: 0.6 });
      const G='G4+C5+E5'.replace(/.*/,'G4+B4+D5+G5'),C='G4+C5+E5+G5',Dd='A4+D5+F#5+A5',Em='G4+B4+E5+G5',A7='G4+C#5+E5+A5';
      strum(P, [G,C,G,Dd,G,C,Dd,G,Em,C,G,Dd,Em,A7,Dd,Dd].map(c => c.split('+').map(n => n.replace(/\d/, d => d - 0)).join('+')), 'D.DU.UDU', { gain: 0.15 });
      P.mel('ubass', 'G2 D2 C2 G2 G2 D2 D2 A2 G2 D2 C2 G2 D2 A2 G2 D2 E2 B2 C2 G2 G2 D2 D2 A2 E2 B2 A2 E2 D2 A2 D2 F#2', { step: 2, gain: 0.5, send: 0.03 });
      P.mel('whistle', 'D5 - B4 D5 G5 - - . | E5 - C5 E5 G5 - - . | D5 - B4 D5 G5 - F#5 E5 | D5 - - - - - . . | D5 - B4 D5 G5 - A5 B5 | A5 - G5 E5 C5 - E5 G5 | F#5 - E5 D5 F#5 - A5 - | G5 - - - . . . .', { gain: 0.13, send: 0.3, pan: 0.1, tr: 0 });
      P.mel('glock', 'B5 - G5 - E5 - G5 - | A5 - G5 - E5 - - . | B5 - G5 - D5 - G5 - | A5 - - - F#5 - D5 - | E5 - G5 - B5 - G5 - | E5 - A5 - C#6 - A5 - | D6 - - C6 A5 - F#5 - | D5 - E5 - F#5 - - .', { from: 32, gain: 0.1, send: 0.35, pan: 0.3 });
      P.mel('marimba', 'E4 G4 B4 G4 | E4 G4 C5 G4 | D4 G4 B4 G4 | D4 F#4 A4 F#4 | E4 G4 B4 G4 | E4 G4 C#5 G4 | D4 F#4 A4 C5 | D4 F#4 A4 D5', { from: 32, step: 1, gain: 0.13, pan: -0.35 });
      P.hit('kick', 'x...x...', { gain: 0.3 }); P.hit('clap', '..x...x.', { gain: 0.1, send: 0.2, pan: 0.15 }); P.hit('shaker', 'oxoxoxox', { gain: 0.07, pan: 0.4 }); P.hit('wood', '...x..x....x.xx.', { gain: 0.06, pan: -0.5, from: 32 }); return P.out(); },
    sfx: [
      () => shot([[I.block(740), 0, 0.4], ...run('marimba', ['D5'], 0, 0.25)]),
      () => shot([[I.block(410), 0, 0.7], [thump(180, 80, 0.14), 0, 0.6], ...run('marimba', ['G4'], 0, 0.35)]),
      () => shot([...run('xylo', ['G4','B4','D5','G5','B5'], 0.055, 0.34, 0, { wide: 0.8, grow: 0.06 }), [D.tamb(), 0.22, 0.15, 0.2]]),
      () => shot([...run('xylo', ['G4','B4','D5','G5','B5','D6','G6'], 0.05, 0.3, 0, { wide: 1, grow: 0.06 }), ...['G4','B4','D5','G5'].map((n, i) => [I.uke(hz(n), 0.5), 0.38 + i * 0.012, 0.35, -0.2]), [D.clap(), 0.38, 0.35], [D.clap(), 0.55, 0.3], [yip(640), 0.58, 0.35, 0.2], ...run('glock', ['G6'], 0, 0.2, 0.38)]),
      () => shot([[I.block(1100), 0, 0.4], [I.block(1400), 0.06, 0.4], ...run('glock', ['B5','G6'], 0.07, 0.22, 0.04)]),
      () => shot([[yip(560, 0.13), 0, 0.6, -0.1], [yip(620, 0.12), 0.21, 0.6, 0.1], [swell(0.35, 700, 3200, 1.2), 0.3, 0.25], ...run('marimba', ['D5','G5','B5','D6'], 0.05, 0.3, 0.42)]),
      () => shot([...Array(9).keys()].map(i => [D.march(), i * 0.055, 0.1 + i * 0.03]).concat(['G4','B4','D5','G5'].map((n, i) => [I.uke(hz(n), 0.9), 0.55 + i * 0.014, 0.4, -0.2]), [[I.whistle(hz('D5'), 0.13), 0.55, 0.25], [I.whistle(hz('G5'), 0.13), 0.7, 0.25], [I.whistle(hz('B5'), 0.5), 0.85, 0.25], [D.tamb(), 0.85, 0.3], [yip(700, 0.11), 1.1, 0.45, 0.3], [yip(760, 0.1), 1.27, 0.4, 0.3]], run('glock', ['G5','B5','D6','G6'], 0.06, 0.16, 0.85))),
      () => shot([[I.whistle(hz('D5'), 0.22), 0, 0.3], [I.whistle(hz('B4'), 0.22), 0.27, 0.3], [glide(hz('G4') * 1.04, hz('G4') * 0.86, 0.6, { h: [1, 0.05], a: 0.03 }), 0.54, 0.3], ...run('ubass', ['D3','B2','G2'], 0.27, 0.5, 0)])] },
  b: { music() { const P = new Piece({ bpm: 126, bars: 16, room: 0.25, wet: 0.5 }); const ch = ['C','Am','F','G','C','Am','F','G','F','G','Em','Am','F','C','G','G'], T = { C: ['C4','E4','G4'], Am: ['A3','C4','E4'], F: ['A3','C4','F4'], G: ['B3','D4','G4'], Em: ['B3','E4','G4'] }, R = { C: 'C', Am: 'A', F: 'F', G: 'G', Em: 'E' };
      ch.forEach((c, b) => { const r = R[c]; P.mel('tri', `${r}2 . ${r}3 . ${r}2 ${r}2 ${r}3 .`, { from: b * 4, gain: 0.34, send: 0 }); const [x, y, z] = T[c]; P.mel('square', `${x} ${y} ${z} ${y} `.repeat(4), { from: b * 4, step: 0.25, lv: -27, pan: b % 2 ? 0.4 : -0.4, send: 0.15, tr: 12 }); });
      P.mel('pulse', 'E5 . G5 . C6 . B5 G5 | A5 . E5 . C5 . E5 . | F5 . A5 . C6 . A5 F5 | G5 - - . D5 E5 F5 . | E5 . G5 . C6 . D6 C6 | B5 A5 . E5 A5 - - . | F5 . A5 . C6 A5 F5 . | G5 - B5 - D6 - - .', { gain: 0.15, send: 0.2 });
      P.mel('pulse', 'A5 . A5 C6 . A5 F5 . | B5 . B5 D6 . B5 G5 . | G5 . B5 . E6 . B5 . | C6 - - B5 A5 - - . | A5 . F5 . A5 . C6 . | G5 . E5 . G5 . C6 . | D6 . B5 . G5 . B5 . | D5 E5 F5 G5 A5 B5 C6 D6', { from: 32, gain: 0.14, send: 0.2 });
      P.hit('kick', 'x..x..x.', { gain: 0.3 }); P.hit('snare', '..x...x.', { gain: 0.14 }); P.hit('hat', 'x.o.x.oo', { step: 0.25, gain: 0.05, pan: 0.2 }); P.hit(() => squeak(1000, 0.08), '...............x', { gain: 0.09, pan: 0.4 }); return P.out(); },
    sfx: [
      () => shot([[I.pulse(hz('E5'), 0.04), 0, 0.3, 0, 0.05], [I.pulse(hz('G5'), 0.05), 0.045, 0.3, 0, 0.05]]),
      () => shot([[I.tri(hz('C4'), 0.05), 0, 0.5, 0, 0.02], [glide(420, 160, 0.09, { h: [1, 0, 0.3] }), 0, 0.5, 0, 0.02], [burst(0.03, 1800, 0.8, 0.007), 0, 0.3]]),
      () => shot([...run('pulse', ['C5','E5','G5','C6','E6'], 0.045, 0.28, 0, { d: 0.09, wide: 0.6 }), [swell(0.25, 1500, 6000, 1), 0, 0.12]]),
      () => shot([...run('pulse', ['C5','E5','G5','C6','E6','G6','C7'], 0.042, 0.24, 0, { d: 0.09, wide: 1 }), [thump(160, 48, 0.4, { k: 2 }), 0.3, 0.5], ...['C5','E5','G5'].map(n => [I.pulse(hz(n), 0.4), 0.3, 0.2]), [squeak(950, 0.12), 0.36, 0.4, -0.3], [squeak(1150, 0.12), 0.52, 0.4, 0.3]]),
      () => shot([[I.pulse(hz('B5'), 0.06), 0, 0.3], [I.pulse(hz('E6'), 0.25), 0.065, 0.3]]),
      () => shot([[squeak(700, 0.12), 0, 0.5], [squeak(880, 0.14), 0.16, 0.5], ...[...Array(10).keys()].map(i => [I.square(hz(72 + i * 2), 0.05), 0.32 + i * 0.03, 0.2, (i / 9 - 0.5)])]),
      () => shot([...[...Array(12).keys()].map(i => [I.square(hz(60 + (i % 3) * 4 + i), 0.04), i * 0.045, 0.12 + i * 0.01]), ...[['C5','E5','G5'],['F5','A5','C6'],['G5','C6','E6']].flatMap((c, i) => c.map(n => [I.pulse(hz(n), i === 2 ? 0.7 : 0.12), 0.58 + [0, 0.15, 0.3][i], 0.2])), [thump(170, 48, 0.4, { k: 2 }), 0.88, 0.5], [D.crash(), 0.88, 0.1], [squeak(1000, 0.1), 1.1, 0.4, 0.3], [squeak(1250, 0.1), 1.24, 0.4, -0.3]]),
      () => shot([...run('pulse', ['G5','E5','C5'], 0.15, 0.28, 0, { d: 0.12 }), [glide(hz('A4'), hz('C3'), 0.5, { h: [1, 0, 0.33, 0, 0.2] }), 0.45, 0.3], [squeak(520, 0.25), 0.62, 0.25]])] } },

{ id: 'mole', events: ['Mark a square', 'Undo', 'Find a mole', 'Wrong dig', 'Sniff out', 'Hint', 'Level clear', 'Out of hearts'],
  play: [[0.6,0],[1.1,0],[1.6,0],[2.8,2],[4.4,0],[4.8,0],[5.5,1],[6.6,2],[8.2,3],[9.8,4],[11.2,2],[12.6,0],[13.0,0],[13.9,2],[14.8,6]],
  a: { music() { const P = new Piece({ bpm: 72, bars: 8, room: 0.7, wet: 0.9 }); const C = ['D3 A3 D4 F#4 A4 F#4 D4 A3','G2 D3 B3 D4 F#4 D4 B3 D3','B2 F#3 D4 F#4 A4 F#4 D4 F#3','A2 E3 A3 D4 E4 D4 A3 E3','F#2 D3 A3 D4 F#4 D4 A3 D3','G2 D3 G3 B3 D4 B3 G3 D3','E2 B2 G3 B3 D4 B3 G3 B2','A2 E3 G3 D4 E4 C#4 G3 E3'];
      P.mel('nylon', C.join(' '), { lv: -22, pan: -0.2, send: 0.25, hum: 0.014 });
      P.mel('kalimba', '. . F#5 . A5 . . . | . . D5 . B4 . D5 . | . . F#5 . D5 . . A4 | B4 . . . A4 . . . | . . A5 . F#5 . D5 . | . . B5 . A5 . F#5 . | . . G5 . F#5 . D5 . | E5 . . . . . . .', { gain: 0.17, pan: 0.25, send: 0.45, hum: 0.014 });
      P.mel('flute', 'A4 - - - B4 - D5 - | E5 - - - - - . . | F#5 - - - E5 - D5 - | E5 - - - - - - .', { from: 16, step: 0.5, gain: 0.05, send: 0.6, pan: 0.05 });
      P.hit(() => chirp(3600 + rnd() * 1200, 2 + Math.floor(rnd() * 4)), '..x.......x..x..........x...x...', { lv: -33, pan: 0.6, send: 0.7 }); P.hit(() => chirp(2700 + rnd() * 500, 2), '.......x...........x............', { lv: -35, pan: -0.6, send: 0.8 });
      const w = buf(P.t.len), lf = S.biquad('bp', 700, 0.4); for (let i = 0; i < w.length; i++) w[i] = lf(nz()) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 2 * i / w.length)); P.auto(() => P.t.add(w, 0, 0.012, 0, 0), -44); return P.out(); },
    sfx: [
      () => shot([[burst(0.05, 2600, 1.2, 0.01), 0, 0.3], [I.kalimba(hz('A5')), 0, 0.12]]),
      () => shot([[swell(0.13, 2600, 1100, 1.2), 0, 0.35], [I.kalimba(hz('D5')), 0.05, 0.1]]),
      () => shot([[soil(), 0, 0.7], [soil(0.14), 0.11, 0.45, 0.2], [glide(260, 620, 0.12, { h: [1, 0.2], a: 0.01 }), 0.16, 0.35], ...run('kalimba', ['D5','F#5','A5'], 0.07, 0.35, 0.22, { wide: 0.5, send: 0.5 })]),
      () => shot([[soil(0.16), 0, 0.5], [I.nylon(hz('D3'), 0.3), 0.04, 0.5], [I.nylon(hz('G#3'), 0.25), 0.05, 0.35], [thump(110, 60, 0.2), 0, 0.6]]),
      () => shot([...[0, 0.12, 0.24].map((t, i) => [swell(0.08, 1500 + i * 500, 2400 + i * 500, 2, 0.4), t, 0.55, (i - 1) * 0.4]), ...run('kalimba', ['A5','D6'], 0.1, 0.26, 0.38, { send: 0.5 })]),
      () => shot([[chirp(3400, 2), 0, 0.18, 0.4, 0.5], ...run('kalimba', ['F#5','B5','D6'], 0.1, 0.26, 0.1, { send: 0.55 })]),
      () => shot([...['D3','A3','D4','F#4','A4','D5'].map((n, i) => [I.nylon(hz(n), 1.4), i * 0.045, 0.32, -0.2, 0.35]), ...run('kalimba', ['D5','F#5','A5','D6','F#6'], 0.1, 0.28, 0.25, { wide: 0.8, send: 0.5 }), [chirp(3900, 5), 0.8, 0.14, 0.5, 0.6], [chirp(3200, 3), 1.2, 0.1, -0.5, 0.6]], { room: 0.7 }),
      () => shot([...['A4','F#4','E4','D4'].map((n, i) => [I.nylon(hz(n), 0.6), i * 0.24, 0.4, 0, 0.35]), [soil(0.2), 0.96, 0.35], [I.nylon(hz('D3'), 1), 0.72, 0.35]], { room: 0.6 })] },
  b: { music() { const P = new Piece({ bpm: 108, bars: 16, swing: 0.3, room: 0.3, wet: 0.55 });
      const walk = 'A2 C3 E3 G3 | D3 C3 A2 F#2 | A2 C3 E3 G3 | E3 D3 B2 G#2 | A2 C3 E3 G3 | D3 F3 E3 D3 | B2 D3 E3 G#2 | A2 E3 A2 .';
      P.mel('ubass', walk + ' ' + 'D3 F3 A3 F3 | D3 C3 B2 A#2 | A2 C3 E3 C3 | A2 B2 C3 C#3 | D3 F3 A3 F3 | B2 D3 F3 D3 | E3 D3 B2 G#2 | E2 F#2 G#2 B2', { step: 1, gain: 0.55, send: 0.04 });
      P.mel('clar', 'A3 . C4 . E4 . D#4 E4 | . . F#4 - E4 . C4 . | A3 . C4 . E4 . G4 . | G#4 - E4 - . . . . | A3 . C4 . E4 . D#4 E4 | . . F4 - A4 . F4 . | E4 . D4 . B3 . G#3 . | A3 - . . . . E4 A4', { gain: 0.17, pan: 0.15, send: 0.2 });
      P.mel('pizz', '. . D5 F5 A5 . F5 . | . . D5 F5 G#5 . F5 . | . . C5 E5 A5 . E5 . | . . C5 E5 G5 . . . | . . D5 F5 A5 . C6 . | B5 . A5 . F5 . D5 . | E5 . G#5 . B5 . D6 . | C6 . B5 . G#5 . E5 .', { from: 32, lv: -18, pan: 0.2, send: 0.25 });
      P.mel('pizz', ('. . C4+E4 . . . C4+E4 . | . . C4+F#4 . . . C4+F#4 . | . . C4+E4 . . . C4+E4 . | . . B3+D4 . . . G#3+D4 . | . . C4+E4 . . . C4+E4 . | . . C4+F4 . . . C4+F4 . | . . B3+D4 . . . G#3+D4 . | . . C4+E4 . . . . . '), { gain: 0.2, pan: -0.35, send: 0.2 });
      P.mel('clar', 'D3 - . . D3 . . . | B2 - . . B2 . . . | C3 - . . C3 . . . | A2 - . . A2 . . . | D3 - . . D3 . . . | B2 - . . B2 . . . | E3 - . . E3 . . . | E3 - . . . . . .', { from: 32, lv: -23, pan: -0.15 });
      P.hit('snap', '..x...x.', { gain: 0.2, send: 0.25, pan: 0.1 }); P.hit('brush', 'x..ox..o', { gain: 0.07, pan: -0.2 }); P.hit('wood2', '...............x.......x.....x.x', { gain: 0.12, pan: 0.45 }); return P.out(); },
    sfx: [
      () => shot([[I.pizz(hz('E5'), 0.1), 0, 0.45], [I.block(1250), 0, 0.12]]),
      () => shot([[I.pizz(hz('E5'), 0.1), 0, 0.35], [I.pizz(hz('C5'), 0.1), 0.07, 0.35]]),
      () => shot([[soil(0.18), 0, 0.5], [glide(180, 760, 0.16, { h: [1, 0.35, 0.12], a: 0.01 }), 0.09, 0.5], [I.block(950), 0.25, 0.4], [I.pizz(hz('A4'), 0.2), 0.27, 0.5], [I.pizz(hz('E5'), 0.2), 0.27, 0.4], [squeak(760, 0.1), 0.36, 0.3]]),
      () => shot([[I.block(300), 0, 0.8], [I.clar(hz('D#3'), 0.12), 0.05, 0.4], [I.clar(hz('D3'), 0.34), 0.2, 0.4]]),
      () => shot([[I.pizz(hz('A4'), .1), 0, 0.4, -0.5], [I.pizz(hz('B4'), .1), 0.1, 0.4, -0.2], [I.pizz(hz('C5'), .1), 0.2, 0.4, 0.2], [I.pizz(hz('D#5'), .1), 0.3, 0.45, 0.5], [swell(0.08, 1700, 2600, 2, 0.4), 0.05, 0.3], [swell(0.08, 2000, 3000, 2, 0.4), 0.2, 0.3], [I.pizz(hz('E5'), .2), 0.46, 0.5]]),
      () => shot([[D.snap(), 0, 0.5], [I.clar(hz('E4'), 0.08), 0.1, 0.25], [I.clar(hz('A4'), 0.25), 0.21, 0.28]]),
      () => shot([...['E4','A4','C5','E5','G#5','A5'].map((n, i) => [I.pizz(hz(n), 0.2), i * 0.09, 0.42, (i - 2.5) * 0.2]), [I.clar(hz('A4'), 0.09), 0.54, 0.25], [I.clar(hz('C5'), 0.4), 0.54, 0.22], [I.clar(hz('E5'), 0.4), 0.54, 0.2], [D.snap(), 0.8, 0.4], [I.ubass(hz('A2'), 0.4), 0.54, 0.6], [I.ubass(hz('A2'), 0.2), 1.05, 0.6], [I.pizz(hz('A5'), 0.2), 1.05, 0.5], [D.snap(), 1.05, 0.4]]),
      () => shot([[I.clar(hz('E4'), 0.2), 0, 0.3], [I.clar(hz('D#4'), 0.2), 0.25, 0.3], [I.clar(hz('D4'), 0.2), 0.5, 0.3], [I.clar(hz('C#4'), 0.7), 0.75, 0.3], [I.ubass(hz('A2'), 0.5), 0.75, 0.6], [I.block(360), 1.5, 0.5]])] } },

{ id: 'boba', events: ['Lift a cup', 'Pour', 'Drop pearls', 'Cup complete', 'Customer served', 'Wrong pour', 'Tips', 'Level win'],
  play: [[0.5,0],[1.0,1],[2.4,0],[2.9,2],[4.1,0],[4.5,5],[5.4,0],[5.9,1],[6.9,3],[8.6,0],[9.1,1],[10.1,3],[10.9,4],[12.1,6],[13.2,7]],
  a: { music() { const P = new Piece({ bpm: 78, bars: 16, swing: 0.18, room: 0.45, wet: 0.7 });
      const c1 = ['A3+C4+E4+G4 - - - - A3+C4+E4 - .','G3+B3+D4 - - . G3+C#4+E4 - - -','F3+A3+C4+E4 - - - - A3+C4+E4 - .','G3+Bb3+D4 - - . A3+Eb4+G4 - - -','A3+C4+D4+F4 - - - - A3+D4+F4 - .','G3+C4+E4 - - . F#3+C4+Eb4 - - -','F3+A3+Bb3+D4 - - - - F3+Bb3+D4 - .','E3+Bb3+D4+A4 - - - . Bb3+E4 - .'].join(' ');
      P.mel('ep', c1 + ' ' + c1, { gain: 0.115, pan: -0.15, send: 0.2, spread: 0.012, hum: 0.014 });
      const b1 = 'F2 - - . . F2 C2 . | E2 - - . A2 - - C#3 | D2 - - . . D2 A2 . | C2 - - . F2 - - A2 | Bb1 - - . . Bb1 F2 . | A1 - - . D2 - - F#2 | G2 - - . . G2 D2 . | C2 - - . C2 - E2 .';
      P.mel('ubass', b1 + ' ' + b1, { gain: 0.55, send: 0.02 });
      P.mel('vibes', '. . C5 . E5 . G5 - | F#5 - E5 . C#5 . . . | . . A4 . C5 . E5 - | D5 - Bb4 . A4 . . . | . . D5 . F5 . A5 - | G5 - E5 . D5 . C5 . | D5 - - . Bb4 . D5 . | E5 - - - . . . .', { from: 32, gain: 0.1, pan: 0.25, send: 0.4, hum: 0.018 });
      P.hit('dkick', 'x..x.x..x....x..', { step: 0.5, gain: 0.42, send: 0.02 }); P.hit('dsnare', '..x...x.', { gain: 0.16 }); P.hit('hat', 'xoxoxoxo', { gain: 0.035, pan: 0.2 }); P.hit('brushTap', '...............o', { gain: 0.1 });
      P.auto(() => { for (let i = 0; i < 260; i++) P.t.add(burst(0.012, 2500 + rnd() * 4500, 1, 0.002), rnd() * P.t.len * 0.995, 0.012 + rnd() * 0.02, rnd() * 1.4 - 0.7, 0); }, -39); return P.out(); },
    sfx: [
      () => shot([[I.glass(hz('C6')), 0, 0.3], [burst(0.04, 3000, 1, 0.008), 0, 0.12]]),
      () => shot([[pourN(0.75), 0, 0.6, 0, 0.08], ...[0.1, 0.24, 0.36, 0.5, 0.6].map((t, i) => [bub(420 + i * 110 + rnd() * 60), t, 0.2, rnd() - 0.5]), ...run('ep', ['F4','A4','C5'], 0.24, 0.16, 0.08, { d: 0.3 })]),
      () => shot([...[...Array(7).keys()].map(i => [glide(260 + rnd() * 90, 120, 0.09, { h: [1, 0.25] }), i * 0.075 + rnd() * 0.02, 0.5, rnd() - 0.5, 0.06]), ...[...Array(7).keys()].map(i => [burst(0.02, 1500, 1, 0.004), i * 0.075, 0.2, rnd() - 0.5])]),
      () => shot([[burst(0.03, 1700, 0.9, 0.006), 0, 0.6], [glide(740, 230, 0.09), 0, 0.5], ...run('vibes', ['F5','A5','C6'], 0.08, 0.3, 0.09, { wide: 0.5, send: 0.4 }), [I.glass(hz('F6')), 0.1, 0.12]]),
      () => shot([[I.glass(hz('C6')), 0, 0.22, 0.3, 0.4], [I.glass(hz('A5')), 0.1, 0.22, 0.3, 0.4], ...['F4','A4','C5','E5'].map((n, i) => [I.ep(hz(n), 0.8), 0.22 + i * 0.02, 0.2, 0, 0.35]), [I.vibes(hz('G5')), 0.36, 0.22, 0.2, 0.4]]),
      () => shot([[thump(170, 90, 0.16), 0, 0.6, 0, 0.03], [thump(140, 75, 0.17), 0.12, 0.5, 0, 0.03], [I.ep(hz('E3'), 0.12), 0, 0.15]]),
      () => shot([...[...Array(6).keys()].map(i => [modal(2300 * (1 + rnd() * 0.25), [[1, 1, 0.16], [1.5, 0.6, 0.12], [2.4, 0.4, 0.08]], { click: 0.4, clickF: 5000 }), i * 0.07 + rnd() * 0.02, 0.22, rnd() - 0.5]), [I.vibes(hz('C6')), 0.42, 0.18]]),
      () => shot([...['F3','C4','E4','G4','A4'].map((n, i) => [I.ep(hz(n), 1.8), i * 0.03, 0.2, -0.15, 0.35]), ...run('vibes', ['A4','C5','E5','G5','C6'], 0.12, 0.26, 0.15, { wide: 0.9, send: 0.45 }), [D.dkick(), 0, 0.5], [D.brush(), 0.6, 0.2], [I.ubass(hz('F2'), 1.2), 0, 0.6], [I.glass(hz('F6')), 0.85, 0.12]], { room: 0.55 })] },
  b: { music() { const P = new Piece({ bpm: 138, bars: 24, meter: 3, room: 0.6, wet: 0.85 });
      const ch = ['D','D','G','A','D','B','E','A','F','C','G','D','B','G','A','A','D','D','G','A','B','E','A','D'], V = { D: ['D3','A3+D4','F4'], G: ['G2','Bb3+D4','G4'], A: ['A2','A3+C#4','G4'], B: ['Bb2','Bb3+D4','F4'], E: ['E3','Bb3+D4','G4'], F: ['F3','A3+C4','F4'], C: ['C3','G3+C4','E4'] };
      P.mel('ubass', ch.map(c => V[c][0] + ' . .').join(' '), { step: 1, gain: 0.45, send: 0.1 }); P.mel('pizz', ch.map(c => `. ${V[c][1]} ${V[c][1]}`).join(' '), { step: 1, gain: 0.24, pan: -0.3, send: 0.3 });
      P.mel('celesta', 'A5 - F5 E5 F5 - | D5 - A4 - - - | Bb4 D5 G5 - F5 E5 | E5 - C#5 - A4 - | A5 - F5 E5 F5 - | D6 - Bb5 - F5 - | G5 F5 E5 - D5 - | C#5 - - - - - | C6 - A5 - F5 A5 | G5 - E5 - C5 - | Bb5 - G5 - D5 G5 | F5 - D5 - A4 - | D5 F5 Bb5 - A5 F5 | G5 - Bb5 - D6 - | C#6 - - - A5 - | E5 - G5 - Bb5 - | A5 - F5 E5 F5 - | D5 - A4 - - - | Bb4 D5 G5 - F5 E5 | E5 - C#5 - A4 - | D6 - Bb5 F5 D5 - | E5 G5 Bb5 - G5 - | A5 - E5 - C#5 - | D5 - - - - -', { gain: 0.15, pan: 0.2, send: 0.45 });
      [[8, 'F4 A4 C5 F5 A5 C6'], [9, 'E4 G4 C5 E5 G5 C6'], [10, 'D4 G4 Bb4 D5 G5 Bb5'], [11, 'D4 F4 A4 D5 F5 A5'], [14, 'A3 C#4 E4 G4 A4 C#5'], [15, 'E5 G5 A5 C#6 E6 G6']].forEach(([b, s]) => P.mel('harp', s, { from: b * 3, gain: 0.2, pan: -0.15, send: 0.45 }));
      P.mel('strings', ['D4+A4', 'D4+Bb4', 'D4+G4', 'C#4+A4'].map(c => c + ' - -').join(' '), { from: 48, step: 1, gain: 0.05, send: 0.5 }); P.mel('clar', 'D3 - . | A2 - . | G2 - . | A2 - . | Bb2 - . | E3 - . | A2 - . | D3 - .', { from: 48, step: 1, lv: -24, pan: 0.1 });
      P.hit('tamb', '..x', { step: 1, gain: 0.05, pan: 0.4, send: 0.3 }); P.hit(() => bub(300 + rnd() * 700, 0.08), '....x.......x...x.....x', { gain: 0.05, pan: -0.5, send: 0.5 }); return P.out(); },
    sfx: [
      () => shot([[I.celesta(hz('A5')), 0, 0.3, 0, 0.4], [I.glass(hz('D6')), 0, 0.12]], { room: 0.6 }),
      () => shot([[pourN(0.8, 300, 1200), 0, 0.45, 0, 0.3], ...[...Array(9).keys()].map(i => [bub(280 + rnd() * 600, 0.09), i * 0.085, 0.24, rnd() * 1.4 - 0.7, 0.4]), ...run('harp', ['D4','F4','A4','D5'], 0.17, 0.2, 0.05, { send: 0.45 })], { room: 0.6 }),
      () => shot([...[...Array(7).keys()].map(i => [I.pizz(hz(['D4','A3','F4','D4','A4','F4','D5'][i]), 0.1), i * 0.075, 0.3, rnd() - 0.5, 0.3]), ...[...Array(7).keys()].map(i => [bub(220 + i * 40, 0.1), i * 0.075 + 0.02, 0.3, rnd() - 0.5, 0.3])], { room: 0.5 }),
      () => shot([[bub(200, 0.16), 0, 0.5], [swell(0.45, 2500, 8000, 0.8, 0.3), 0.05, 0.14, 0, 0.6], ...run('harp', ['D5','F5','A5','D6'], 0.05, 0.28, 0.06, { wide: 0.8, send: 0.5 }), ...run('celesta', ['A5','D6','F6'], 0.08, 0.22, 0.26, { wide: 0.8, send: 0.6 })], { room: 0.7 }),
      () => shot([[I.bell(hz('D5')), 0, 0.22, 0, 0.5], ...run('celesta', ['D5','F5','A5','D6','A5','D6'], 0.085, 0.24, 0.15, { wide: 0.8, send: 0.5 }), [D.tamb(), 0.6, 0.15]], { room: 0.7 }),
      () => shot([[bub(130, 0.22), 0, 0.5], [bub(95, 0.25), 0.13, 0.5], [I.clar(hz('Eb3'), 0.25), 0.02, 0.25], [burst(0.3, 500, 0.6, 0.08), 0.05, 0.2]]),
      () => shot([...run('glock', ['D6','A6','F6','D6','A6','D7'], 0.065, 0.17, 0, { wide: 1.2, send: 0.5 }), [D.tamb(), 0.1, 0.12]], { room: 0.6 }),
      () => shot([...['D3','A3','D4','F#4','A4','D5','F#5','A5','D6','F#6'].map((n, i) => [I.harp(hz(n), 1.6), i * 0.045, 0.24, i / 5 - 1, 0.5]), ...run('celesta', ['F#5','A5','D6','F#6','A6'], 0.1, 0.22, 0.45, { wide: 1, send: 0.6 }), ...['D4','F#4','A4'].map(n => [I.strings(hz(n), 1.2), 0.2, 0.1, 0, 0.5]), [I.bell(hz('D5')), 0.45, 0.15, 0, 0.5], [swell(1, 3000, 9000, 0.7, 0.4), 0.3, 0.08, 0, 0.5]], { room: 0.85 })] } },

{ id: 'kindred', events: ['Turn a card', 'Place a card', 'Right category', 'Wrong category', 'Category stamped', 'Undo', 'Level win', 'Daily streak'],
  play: [[0.6,0],[1.3,1],[2.4,0],[3.0,2],[4.2,2],[5.4,0],[6.1,3],[7.0,5],[8.2,2],[9.2,2],[9.9,4],[11.6,0],[12.3,2],[13.0,4],[14.2,6]],
  a: { music() { const P = new Piece({ bpm: 63, bars: 8, room: 0.75, wet: 0.9 });
      P.mel('felt', 'C3 - G3 - E4 - G3 - | A2 - E3 - C4 - E3 - | F2 - C3 - A3 - C3 - | G2 - D3 - B3 - D3 - | E3 - B3 - G4 - B3 - | A2 - E3 - C4 - E3 - | D3 - A3 - F4 - A3 - | G2 - D3 - F4 - B3 -', { lv: -22.5, pan: -0.1, send: 0.3, hum: 0.02 });
      P.mel('felt', '. . . . G4 - C5 - | B4 - - G4 E4 - - - | . . A4 - C5 - E5 - | D5 - - - - - . . | . . . . B4 - D5 - | C5 - - B4 A4 - E4 - | F4 - A4 - C5 - B4 A4 | G4 - - - - - . .', { gain: 0.36, pan: 0.12, send: 0.4, hum: 0.02 });
      P.mel('strings', 'C4+E4 - - - | A3+E4 - - - | A3+C4 - - - | B3+D4 - - - | B3+E4 - - - | A3+C4 - - - | A3+F4 - - - | B3+F4 - - -', { step: 1, gain: 0.03, send: 0.5 });
      P.hit('tick', 'x.', { step: 0.5, gain: 0.012, pan: 0.5, send: 0.3 }); return P.out(); },
    sfx: [
      () => shot([[paper(3000, 0.12), 0, 0.5, 0, 0.1]]),
      () => shot([[burst(0.05, 1500, 0.7, 0.009), 0, 0.6, 0, 0.08], [thump(150, 90, 0.07), 0, 0.35, 0, 0.05], [burst(0.05, 4500, 0.8, 0.012), 0, 0.15]]),
      () => shot([[burst(0.05, 1700, 0.7, 0.009), 0, 0.45], ...[0.06, 0.12].map(t => [swell(0.05, 4200, 5600, 2, 0.4), t, 0.3, 0.15]), [I.felt(hz('G5'), 0.3), 0.07, 0.32, 0, 0.4]]),
      () => shot([[swell(0.16, 2600, 1300, 1, 0.3), 0, 0.5], [I.felt(hz('D3'), 0.15), 0.04, 0.4], [I.felt(hz('Eb3'), 0.15), 0.04, 0.2]]),
      () => shot([[burst(0.05, 700, 0.6, 0.012), 0, 0.7], [thump(140, 60, 0.2), 0, 0.9, 0, 0.1], [burst(0.06, 2500, 1, 0.012), 0.11, 0.25], ...['C4','G4','E5'].map((n, i) => [I.felt(hz(n), 0.9), 0.14 + i * 0.03, 0.4, 0, 0.45])], { room: 0.6 }),
      () => shot([[paper(2000, 0.14), 0, 0.45, 0, 0.1]]),
      () => shot([...['C3','G3','E4','G4','C5','E5'].map((n, i) => [I.felt(hz(n), 1.8), i * 0.11, 0.42, (i - 2.5) * 0.12, 0.45]), [I.felt(hz('G5'), 1.6), 0.78, 0.4, 0.2, 0.5], ...['C4','E4','G4'].map(n => [I.strings(hz(n), 1.6), 0.1, 0.05, 0, 0.5])], { room: 0.8 }),
      () => shot([[burst(0.05, 700, 0.6, 0.012), 0, 0.6], [thump(140, 60, 0.18), 0, 0.7], ...run('celesta', ['G5','C6'], 0.14, 0.22, 0.15, { send: 0.5 }), [I.felt(hz('C4'), 0.8), 0.15, 0.35, 0, 0.4]], { room: 0.6 })] },
  b: { music() { const P = new Piece({ bpm: 112, bars: 16, swing: 0.22, room: 0.35, wet: 0.6 });
      const Am = 'A3+C4+E4+A4', E7 = 'G#3+B3+D4+G#4', A7 = 'A3+C#4+E4+G4', Dm = 'A3+D4+F4+A4', B7 = 'A3+B3+D#4+F#4', cs = [Am, Am, E7, E7, Dm, Dm, Am, Am, A7, A7, Dm, Dm, Am, B7, E7, Am];
      P.auto(() => cs.forEach((c, b) => [0, 1, 2, 3].forEach(k => c.split('+').forEach((n, i) => P.t.add(I.pompe(hz(n), k % 2 ? 0.05 : 0.13), P.at(b * 4 + k) + i * 0.007, k % 2 ? 0.2 : 0.13, -0.35, 0.08)))), -23);
      P.mel('ubass', 'A2 E2 A2 E2 E2 B2 E2 B2 D2 A2 D2 A2 A2 E2 A2 C#3 A2 E2 A2 C#3 D2 A2 D2 F2 A2 E2 B2 F#2 E2 G#2 A2 E2', { step: 2, gain: 0.5, send: 0.03 });
      P.mel('accord', 'E4 - A4 - C5 - B4 A4 | E5 - - - C5 - A4 - | G#4 - B4 - D5 - C5 B4 | E5 - - - B4 - . . | F5 - - E5 D5 - A4 - | D5 - - - F5 - D5 - | C5 - B4 - A4 - E4 - | A4 - - - . . . . | G4 - C#5 - E5 - G5 - | A5 - G5 - E5 - C#5 - | D5 - F5 - A5 - F5 - | D5 - - - . . D5 E5 | E5 - C5 - A4 - C5 - | D#5 - F#5 - B4 - D#5 - | E5 - D5 - B4 - G#4 - | A4 - - - - - . .', { gain: 0.1, pan: 0.2, send: 0.25 });
      P.hit('brush', 'x.ooX.oo', { gain: 0.06, step: 0.5, pan: 0.1 }); P.hit('brushTap', 'xoxoxoxo', { step: 0.25, gain: 0.022, pan: -0.1 }); return P.out(); },
    sfx: [
      () => shot([[paper(3600, 0.08), 0, 0.5, 0, 0.06], [I.block(1500), 0.06, 0.08]]),
      () => shot([[burst(0.04, 1900, 0.8, 0.008), 0, 0.6, 0, 0.05], [I.block(480), 0, 0.25]]),
      () => shot([[burst(0.012, 3600, 1.5, 0.003), 0, 0.8], [burst(0.02, 2200, 1.5, 0.004), 0.045, 0.7], [modal(1900, [[1, 1, 0.08], [2.3, 0.5, 0.05]]), 0.045, 0.2], [I.nylon(hz('E5'), 0.2), 0.08, 0.3], [I.nylon(hz('A5'), 0.2), 0.14, 0.3]]),
      () => shot([[I.accord(hz('D#4'), 0.09), 0, 0.22], [I.accord(hz('D4'), 0.2), 0.12, 0.22], [I.block(330), 0, 0.3]]),
      () => shot([[burst(0.05, 800, 0.6, 0.012), 0, 0.7], [thump(150, 65, 0.16), 0, 0.8], [I.bell(hz('A5')), 0.12, 0.22, 0.2, 0.35], [I.bell(hz('A5')), 0.3, 0.18, 0.2, 0.35], ...['A3','C4','E4','A4'].map((n, i) => [I.pompe(hz(n), 0.16), 0.12 + i * 0.008, 0.35, -0.2])]),
      () => shot([[paper(2300, 0.1), 0, 0.45, 0, 0.05], [I.nylon(hz('E4'), 0.08), 0.05, 0.2]]),
      () => shot([...[['E4','B4','E5'],['G#4','D5','G#5'],['A4','C#5','E5','A5']].flatMap((c, i) => c.map(n => [I.accord(hz(n), i === 2 ? 0.9 : 0.13), [0, 0.2, 0.4][i], 0.11, 0.15])), ...['A3','E4','A4','C#5'].map((n, i) => [I.nylon(hz(n), 1), 0.4 + i * 0.012, 0.3, -0.3]), [I.ubass(hz('E2'), .2), 0, 0.5], [I.ubass(hz('A2'), .7), 0.4, 0.6], ...[0, 0.32].map(t => [cat(...['F#4','A4','C#5','E5'].map(n => [I.whistle(hz(n), 0.22), 0, 0.3])), 1.15 + t, 0.3, 0.4, 0.6])]),
      () => shot([[I.bell(hz('E5')), 0, 0.2, 0, 0.35], [I.bell(hz('A5')), 0.16, 0.24, 0, 0.35], ...[0, 0.13, 0.26, 0.39].map((t, i) => [D.brush(), 0.3 + t, 0.3 - i * 0.03]), [I.accord(hz('A4'), 0.35), 0.3, 0.14], [I.accord(hz('C#5'), 0.35), 0.3, 0.12]])] } }
];
Object.assign(module.exports, { strum, chirp, squeak, soil, paper, bub });
