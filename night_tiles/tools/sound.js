/* node tools/sound.js: writes game/sounds.js, every sound and tune in the game. "Late tea house", picked by Lin on 2026-12-24:
   plucked strings, bamboo tiles, old brass coins and small temple bells, rain outside. All in D F G A C, so anything can play over
   anything. Instruments come from shipping-kit/sound/synth.js. Needs ffmpeg. */
'use strict';
const S = require('../../shipping-kit/sound/synth.js'), { I, D, Piece, shot, modal, burst, swell, thump, cat, buf, mixIn, hz, rnd, nz } = S, fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const tile = (f = 1900) => cat([modal(f, [[1, 1, 0.07], [1.67, 0.7, 0.05], [2.9, 0.4, 0.03]], { click: 0.9, clickF: 3600 }), 0], [modal(330, [[1, 1, 0.09], [1.8, 0.4, 0.05]]), 0, 0.5]);
const slap = () => cat([tile(1800), 0, 0.8], [thump(170, 80, 0.12), 0, 0.5]);
const coin = f => { const m = g => modal(f * g, [[1, 0.5, 0.16], [1.62, 1, 0.26], [2.41, 0.8, 0.22], [3.29, 0.5, 0.15], [4.27, 0.25, 0.1]], { click: 0.15, clickF: 7000 }); return cat([m(1), 0, 0.5], [m(1.01), 0.022 + rnd() * 0.01, 0.28], [m(1.02), 0.055 + rnd() * 0.01, 0.12]); };
const match = () => cat([burst(0.16, 3400, 0.8, 0.05, { a: 0.03 }), 0, 0.7], [burst(0.5, 1300, 0.5, 0.13, { a: 0.03, f2: 500 }), 0.13, 0.8], [burst(0.3, 6000, 0.7, 0.06), 0.13, 0.3]);
const gong = f => modal(f, [[1, 1, 3], [1.51, 0.7, 2.6], [2.07, 0.6, 2.2], [2.76, 0.45, 1.6], [3.9, 0.35, 1.1], [5.3, 0.25, 0.7]], { click: 0.1, clickF: 700 });
const notes = (inst, l, at, gap, g, d = 1, wide = 0, send = 0.4) => l.map((n, i) => [I[inst](hz(n), d), at + i * gap, g, (i / l.length - 0.5) * wide, send]);
const rain = (P, lv) => { const r = buf(P.t.len), F = S.biquad('bp', 2400, 0.4); for (let i = 0; i < r.length; i++) r[i] = F(nz()); P.auto(() => P.t.add(r, 0, 0.006, 0, 0), lv); };
const one = (b, o) => shot([[b, 0, 0.5, 0, 0.12]], o);

/* name: [recipe, loudness]. "coin~2" is another take of "coin". Notes named d4, d5 and bell are pitched along the scale by the game. */
const FX = {
  'tile': [() => one(tile(1750)), -24], 'tile~2': [() => one(tile(1900)), -24], 'tile~3': [() => one(tile(2050)), -24], 'tile~4': [() => one(tile(2250)), -24],
  'coin': [() => one(coin(2250)), -25], 'coin~2': [() => one(coin(2420)), -25], 'coin~3': [() => one(coin(2600)), -25], 'coin~4': [() => one(coin(2850)), -25],
  d4: [() => shot([[I.guzheng(hz('D4'), 0.4), 0, 0.4, 0, 0.35]]), -21], d5: [() => shot([[I.guzheng(hz('D5'), 0.4), 0, 0.4, 0, 0.35]]), -21], bell: [() => shot([[I.bell(hz('D5')), 0, 0.3, 0, 0.45]], { room: 0.7 }), -22],
  ui: [() => shot([[I.block(620), 0, 0.3]]), -29], no: [() => shot([[I.guzheng(hz('D3'), 0.08), 0, 0.3], [I.block(300), 0, 0.3]], { tail: 0.4 }), -23],
  grab: [() => shot([[slap(), 0, 0.7, -0.2], [tile(2000), 0.08, 0.6], [tile(2250), 0.15, 0.6, 0.2], ...notes('guzheng', ['D4', 'A4', 'D5'], 0.17, 0.04, 0.28, 0.4)]), -19],
  four: [() => shot([...[0, 1, 2, 3].map(i => [i ? tile(1700 + i * 180) : slap(), i * 0.07, 0.6, i * 0.25 - 0.4]), ...notes('guzheng', ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0.28, 0.035, 0.24, 0.7), [thump(120, 60, 0.3), 0.28, 0.5]]), -18],
  charm: [() => shot([[match(), 0, 0.45], [I.bell(hz('A5')), 0.14, 0.12, 0, 0.5]], { room: 0.6 }), -24], match: [() => one(match()), -24], box: [() => shot([[swell(0.18, 900, 1900, 0.8, 0.7), 0, 0.5], [tile(1500), 0.17, 0.4]]), -23],
  mult: [() => shot([[thump(120, 46, 0.4), 0, 0.9], [match(), 0, 0.4]]), -18], stamp: [() => shot([[thump(140, 55, 0.2), 0, 0.9], [burst(0.06, 600, 0.6, 0.014), 0, 0.7]]), -17],
  slam: [() => shot([[thump(125, 46, 0.45), 0, 0.9], ...notes('guzheng', ['D3', 'A3', 'D4', 'A4', 'D5'], 0, 0.012, 0.22, 1)]), -16.5],
  end: [() => shot([...notes('guzheng', ['D3', 'A3', 'D4', 'F4', 'A4'], 0, 0.028, 0.24, 1.4, 1), ...notes('bell', ['D5', 'A5'], 0.02, 0.05, 0.15)], { room: 0.8 }), -17],
  jackpot: [() => shot([...notes('guzheng', ['D3', 'A3', 'D4', 'F4', 'A4', 'D5'], 0, 0.03, 0.24, 1.8, 1.4), [gong(73.4), 0, 0.22, 0, 0.4], ...notes('bell', ['D5', 'A5', 'D6'], 0.02, 0.05, 0.15)], { room: 0.85, tail: 2.4 }), -15],
  gong: [() => shot([[gong(73.4), 0, 0.5, 0, 0.4]], { room: 0.85, tail: 1.5 }), -20],
  boss: [() => shot([[gong(65.4), 0, 0.5, 0, 0.4], ...[0.5, 0.78].map(t => [D.taiko(), t, 0.5]), ...notes('guzheng', ['D3', 'Eb3'], 0.95, 0.12, 0.4, 1)], { room: 0.85, tail: 2.2 }), -17],
  win: [() => shot([...notes('guzheng', ['D4', 'F4', 'G4', 'A4', 'C5', 'D5', 'F5', 'A5'], 0, 0.075, 0.24, 1, 1.2), ...notes('bell', ['D5', 'A5', 'D6'], 0.6, 0.12, 0.16), [I.bowl(hz('D4')), 0.6, 0.18, 0, 0.5]], { room: 0.8, tail: 2 }), -17],
  lose: [() => shot([...notes('guzheng', ['A4', 'G4', 'F4', 'D4'], 0, 0.24, 0.32, 0.6), [swell(0.7, 1800, 300, 0.7, 0.15), 1, 0.2], [I.bowl(hz('D3')), 1, 0.25, 0, 0.5]], { room: 0.85, tail: 1.6 }), -19]
};
const MUSIC = {
  /* the early tables, and the title */
  table() { const P = new Piece({ bpm: 72, bars: 12, room: 0.8, wet: 0.9 });
    P.mel('guzheng', 'D5 - - A4 C5 - - - | A4 - G4 - F4 - - . | G4 - A4 C5 D5 - - F5 | D5 - - - - - . . | F5 - - D5 C5 - A4 - | C5 - - - A4 G4 - . | F4 - G4 - A4 - C5 A4 | D4 - - - - - . . | . . . . A4 - C5 D5 | . . . . . . . . | . . . . G4 - A4 C5 | A4 - - - - - . .', { pan: -0.15, send: 0.4, hum: 0.02 });
    P.mel('guzheng', 'D2 . A2 . D3 . . . | F2 . C3 . F3 . . . | G2 . D3 . G3 . . . | D2 . A2 . D3 . A3 . | F2 . C3 . A3 . . . | C3 . G3 . C4 . . . | G2 . D3 . C4 . . . | D2 . A2 . D3 . . . | D2 . A2 . F3 . . . | C3 . G3 . E4 . . . | G2 . D3 . G3 . . . | D2 . A2 . D3 . . .', { lv: -23, pan: 0.15, send: 0.3, hum: 0.02 });
    P.mel('flute', '. . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | . . . . | F5 - - D5 | C5 - - - | D5 - C5 G4 | A4 - - -', { step: 1, pan: 0.25, send: 0.6, lv: -24 });
    P.auto(() => { [0, 16, 32].forEach((b, i) => P.t.add(I.bowl(hz(['D3', 'F3', 'D3'][i])), P.at(b), 0.1, 0.3 - i * 0.3, 0.5)); }, -25); P.hit('wood2', '............x..o', { pan: 0.45, send: 0.6 }); rain(P, -44); return P; },
  /* the second table of each round: lower, the flute leads */
  late() { const P = new Piece({ bpm: 66, bars: 12, room: 0.85, wet: 0.9 });
    P.mel('flute', 'G4 - A4 - | C5 - - A4 | G4 - F4 - | D4 - - - | . . F4 G4 | A4 - - C5 | D5 - C5 A4 | G4 - - - | . . . . | . . . . | C5 - A4 F4 | G4 - - -', { step: 1, lv: -21, pan: 0.1, send: 0.55 });
    P.mel('guzheng', 'G2 . D3 . G3 . A3 . | F2 . C3 . F3 . A3 . | C3 . G3 . C4 . G3 . | D2 . A2 . D3 . F3 . | D2 . A2 . D3 . A3 . | F2 . C3 . F3 . C4 . | G2 . D3 . G3 . D4 . | C3 . G3 . C4 . . . | G2 . D3 . G3 . A3 . | F2 . C3 . F3 . A3 . | F2 . C3 . A3 . F3 . | G2 . D3 . G3 . . .', { lv: -21.5, pan: -0.15, send: 0.35, hum: 0.02 });
    P.mel('guzheng', '. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . A4 C5 D5 - | . . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . D5 - C5 A4 | G4 - - A4 C5 - D5 - | F5 - - D5 C5 - A4 - | . . . . . . . . | . . . . D5 A4 G4 -', { lv: -22, pan: 0.25, send: 0.45, hum: 0.02 });
    P.auto(() => { [0, 16, 32].forEach((b, i) => P.t.add(I.bowl(hz(['G3', 'D3', 'G3'][i])), P.at(b), 0.1, 0.3 - i * 0.3, 0.5)); }, -26); rain(P, -42); return P; },
  /* the night market: the same notes heard from F, so it turns sunny */
  market() { const P = new Piece({ bpm: 96, bars: 16, swing: 0.12, room: 0.5, wet: 0.7 }), no = '. . . . . . . . ';
    P.mel('lute', 'C5 . D5 C5 A4 - G4 A4 | C5 - - A4 C5 - . . | D5 . F5 D5 C5 - A4 C5 | G4 - - - . . G4 A4 | C5 . D5 F5 G5 - F5 D5 | C5 - A4 C5 D5 - . . | F5 - D5 C5 A4 - G4 A4 | F4 - - - - - . . | . . F4 A4 . . C5 A4 | . . D4 F4 . . A4 F4 | . . G4 C5 . . D5 C5 | . . C4 G4 . . C5 G4 | . . F4 A4 . . C5 A4 | . . D4 A4 . . D5 A4 | G4 . A4 C5 D5 - C5 A4 | F4 - - - . . . .', { lv: -20, pan: -0.12, send: 0.25 });
    P.mel('flute', no.repeat(8) + 'C5 - - D5 F5 - D5 - | A4 - - - - - C5 D5 | G4 - - A4 C5 - A4 - | G4 - - - - - . . | C5 - - D5 F5 - G5 - | A5 - - G5 F5 - D5 - | . . . . . . . . | . . . . . . . .', { lv: -21.5, pan: 0.2, send: 0.4 });
    P.mel('pizz', 'F2 . C3 . F2 . C3 . | F2 . C3 . A2 . C3 . | D2 . A2 . D2 . A2 . | C2 . G2 . C3 . G2 . | '.repeat(4).replace(/\|/g, ''), { lv: -23, send: 0.1 }); P.hit('frame', 'x..o..x.', { lv: -27 }); P.hit('wood', '..x...xo', { lv: -32, pan: 0.4, send: 0.3 }); P.hit('shaker', 'oxoxoxox', { lv: -36, pan: -0.4 }); return P; },
  /* the landlord is at the table */
  landlord() { const P = new Piece({ bpm: 84, bars: 12, room: 0.7, wet: 0.8 });
    P.mel('guzheng', 'D3 . D3 F3 . D3 G3 F3 | D3 . D3 F3 . A3 G3 . | D3 . D3 F3 . D3 G3 F3 | D3 . C3 D3 . . Eb3 . | '.repeat(3).replace(/\|/g, ''), { lv: -21, pan: -0.15, send: 0.25, hum: 0.01 });
    P.mel('guzheng', '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . D5 - - - C5 - A4 - | F4 - - - G4 - . . | A4 - - - G4 - F4 - | Eb4 - - - D4 - - - | . . . . D5 - F5 - | G5 - - F5 D5 - - - | C5 - A4 - G4 - F4 - | D4 - - - - - . .', { lv: -20, pan: 0.15, send: 0.45, hum: 0.02 });
    P.mel('drone', 'D2 - - - - - - - - - - - - - - - | C2 - - - - - - - D2 - - - - - - - | D2 - - - - - - - C2 - - - D2 - - -', { step: 1, lv: -28, send: 0.2 }); P.hit('taiko', 'X.....o.x..o....', { lv: -21, send: 0.35 }); P.hit('wood2', '..x...x...x..xx.', { lv: -32, pan: 0.4, send: 0.4 }); return P; }
};
const LEVEL = { table: -22, late: -22, market: -22, landlord: -21 };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'nt-')), wavs = process.argv[2];
const mp3 = (st, name, rate, mono) => { const w = path.join(tmp, name + '.wav'), m = path.join(tmp, name + '.mp3'); fs.writeFileSync(w, S.wav(st)); if (wavs) fs.copyFileSync(w, path.join(wavs, name + '.wav')); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', w, ...(mono ? ['-ac', '1'] : []), '-codec:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', m]); return fs.readFileSync(m).toString('base64'); };
const sec = n => +(n / S.SR).toFixed(4), out = { fx: { at: {} }, music: {} }, all = []; let pos = 0;
S.reseed(4242); for (const [name, [make, level]] of Object.entries(FX)) { const s = S.trim(S.master(make(), level), 0.0012); out.fx.at[name] = [sec(pos), sec(s[0].length)]; all.push([s, pos]); pos += s[0].length + 5292; }
const L = new Float32Array(pos), R = new Float32Array(pos); for (const [s, o] of all) { L.set(s[0], o); R.set(s[1], o); } out.fx.len = sec(pos); out.fx.mp3 = mp3([L, R], 'fx', '112k');
for (const [name, make] of Object.entries(MUSIC)) { S.reseed(99 + name.length); const st = S.master(make().out(), LEVEL[name], true); out.music[name] = { len: sec(st[0].length), mp3: mp3(st, name, '80k') }; }
fs.rmSync(tmp, { recursive: true }); const js = `/* Written by tools/sound.js. Change the recipes there. */\nwindow.SOUND_DATA = ${JSON.stringify(out)};\n`; fs.writeFileSync(path.join(__dirname, '../game/sounds.js'), js);
console.log(Object.keys(FX).length, 'sounds', out.fx.len + ' s;', Object.entries(out.music).map(([k, m]) => k + ' ' + m.len + ' s').join(', ') + ';', (js.length / 1048576).toFixed(2) + ' MB');
