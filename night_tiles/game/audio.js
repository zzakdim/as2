/* Night Tiles sound, all synthesized: tile clacks, a rising count, and a slow plucked tune in a pentatonic scale. */
(function (root) {
'use strict';
let ac = null, master, music, fx, noise, next = 0, beat = 0, on = true, tense = false;
try { on = localStorage.getItem('nighttiles.mute') !== '1'; } catch { /* private mode */ }
const f = n => 440 * Math.pow(2, (n - 69) / 12), SCALE = [0, 2, 4, 7, 9], deg = d => 57 + SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5);
/* sixteen eighth notes a line, null rests. A bass note opens each half. */
const TUNE = [[[0, -5], [null], [4], [5], [7], [null], [5], [null], [4, -2], [null], [2], [4], [5], [null], [null], [null]], [[7, -3], [null], [9], [7], [5], [null], [4], [2], [4, -5], [null], [null], [null], [2], [4], [null], [null]],
  [[5, -1], [null], [7], [null], [9], [10], [9], [7], [5, -3], [null], [4], [null], [5], [null], [null], [null]], [[2, -4], [4], [5], [null], [4], [null], [2], [null], [0, -5], [null], [null], [null], [null], [null], [null], [null]]];
function boot() {
  if (ac) { if (ac.state !== 'running') ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
  music = ac.createGain(); music.gain.value = 0.34; const echo = ac.createDelay(1), back = ac.createGain(), wet = ac.createGain(); echo.delayTime.value = 0.36; back.gain.value = 0.32; wet.gain.value = 0.3; music.connect(master); music.connect(echo); echo.connect(back); back.connect(echo); echo.connect(wet); wet.connect(master);
  fx = ac.createGain(); fx.gain.value = 0.75; fx.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  next = ac.currentTime + 0.4; setInterval(schedule, 80);
}
function tone(t, freq, len, vol, type, out, slide) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(out || fx); o.start(t); o.stop(t + len + 0.02); }
function hiss(t, len, vol, freq, q, type) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type || 'bandpass'; b.frequency.value = freq; b.Q.value = q || 1; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(fx); s.start(t, Math.random() * 0.5); s.stop(t + len); }
const pluck = (t, n, v) => { tone(t, f(n) * 1.008, 0.9, v, 'triangle', music, f(n)); tone(t, f(n) * 2, 0.35, v * 0.3, 'sine', music); tone(t, f(n) * 5.02, 0.05, v * 0.25, 'sine', music); };
function schedule() {
  if (ac.state !== 'running') return; if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.25) { const step = 60 / (tense ? 92 : 74) / 2, line = TUNE[Math.floor(beat / 16) % 8 % 4], q = line[beat % 16], up = Math.floor(beat / 64) % 3 === 2 ? 5 : 0, low = tense ? -3 : 0; if (q[0] !== null) pluck(next + Math.random() * 0.012, deg(q[0] + up) + low, 0.2); if (q.length > 1) { tone(next, f(deg(q[1]) + low), 1.6, 0.24, 'sine', music); pluck(next, deg(q[1] + 5) + low, 0.09); } if (tense && beat % 4 === 0) tone(next, 82, 0.16, 0.3, 'sine', music, 48); next += step; beat++; }
}
const clack = (t, v) => { hiss(t, 0.03, 0.5 * v, 3200 + Math.random() * 900, 3); tone(t, 1150 + Math.random() * 260, 0.045, 0.22 * v, 'triangle', fx, 640); };
const SFX = {
  tap: t => clack(t, 0.45), untap: t => tone(t, 520, 0.05, 0.12, 'triangle', fx, 380), ui: t => tone(t, 660, 0.06, 0.14, 'triangle', fx, 880), no: t => { tone(t, 180, 0.13, 0.14, 'square', fx, 140); },
  throw: (t, n) => { for (let i = 0; i < Math.min(7, n || 1); i++) clack(t + i * 0.045, 0.8); }, deal: (t, n) => { for (let i = 0; i < Math.min(14, n || 4); i++) clack(t + i * 0.05, 0.5); },
  guest: (t, n) => clack(t + (n || 0) * 0.02, 0.7), grab: t => { clack(t, 1); clack(t + 0.07, 1); [0, 2, 4].forEach((d, i) => tone(t + 0.1 + i * 0.06, f(deg(d + 5)), 0.2, 0.17, 'triangle')); },
  four: t => { for (let i = 0; i < 4; i++) clack(t + i * 0.08, 1); tone(t + 0.34, f(69), 0.4, 0.2, 'triangle'); },
  step: (t, n) => { tone(t, f(deg(Math.min(17, n || 0) + 3)), 0.16, 0.2, 'triangle'); hiss(t, 0.02, 0.18, 4200, 2); }, charm: (t, n) => { tone(t, f(deg(Math.min(17, n || 0) + 5)), 0.22, 0.16, 'sine'); tone(t + 0.03, f(deg(Math.min(17, n || 0) + 8)), 0.18, 0.11, 'sine'); },
  mult: (t, n) => { tone(t, 110, 0.3, 0.4, 'sine', fx, 55); hiss(t, 0.15, 0.3, 600, 0.7, 'lowpass'); tone(t, f(deg(Math.min(17, n || 0) + 5)), 0.35, 0.18, 'sawtooth', fx, f(deg(Math.min(17, n || 0) + 10))); },
  slam: t => { hiss(t, 0.3, 0.45, 380, 0.6, 'lowpass'); tone(t, 130, 0.35, 0.5, 'sine', fx, 45); [0, 2, 4, 7].forEach(d => tone(t, f(deg(d + 5)), 0.6, 0.09, 'triangle')); },
  coin: t => { tone(t, 1320, 0.06, 0.12, 'square', fx); tone(t + 0.06, 1760, 0.18, 0.11, 'square', fx); }, buy: t => { tone(t, 880, 0.06, 0.13, 'square', fx); tone(t + 0.06, 1175, 0.06, 0.12, 'square', fx); tone(t + 0.12, 1568, 0.16, 0.11, 'square', fx); },
  win: t => [0, 2, 4, 5, 7, 9, 10].forEach((d, i) => tone(t + i * 0.09, f(deg(d + 5)), 0.45, 0.17, 'triangle')), lose: t => [7, 5, 4, 2, 0].forEach((d, i) => tone(t + i * 0.2, f(deg(d) - 3), 0.5, 0.18, 'triangle')),
  match: t => { hiss(t, 0.1, 0.5, 2600, 1.2); hiss(t + 0.09, 0.45, 0.3, 900, 0.5, 'lowpass'); tone(t + 0.08, 210, 0.3, 0.1, 'sawtooth', fx, 90); }, stamp: t => { hiss(t, 0.09, 0.6, 260, 0.6, 'lowpass'); tone(t, 105, 0.16, 0.55, 'sine', fx, 50); }, box: t => { hiss(t, 0.16, 0.24, 1500, 0.8); clack(t + 0.15, 0.7); },
  boss: t => { for (let i = 0; i < 3; i++) { tone(t + i * 0.3, 98, 0.28, 0.4, 'sawtooth', fx, 82); hiss(t + i * 0.3, 0.2, 0.3, 300, 0.7, 'lowpass'); } }, gong: t => { [110, 167, 221, 293].forEach(q => tone(t, q, 1.6, 0.14, 'sine')); }
};
root.Sound = { boot, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('nighttiles.mute', on ? '0' : '1'); } catch { /* fine */ } if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.03); return on; },
  tense(v) { tense = !!v; }, hush(q) { if (ac) q ? ac.suspend() : ac.resume(); }, play(name, n) { if (!ac || !on || ac.state !== 'running') return; SFX[name](ac.currentTime + 0.005, n); } };
})(window);
