/* Age of Crab sound: everything is synthesized. An original lilting 6/8 beach tune on
   marimba and bass that adds parts as the match grows and turns minor under a king tide. */
(function (root) {
'use strict';
let ac = null, master, music, fx, noise, surf, next = 0, beat = 0, timer = 0, on = true, mood = { level: 0, king: false, play: false };
const f = n => 440 * Math.pow(2, (n - 69) / 12);
// chord roots with their tones, two bars each half
const DAY = [[50, 62, 66, 69], [47, 59, 62, 66], [43, 59, 62, 67], [45, 61, 64, 69], [50, 62, 66, 69], [52, 59, 64, 67], [43, 59, 62, 67], [45, 57, 61, 64]];
const KING = [[47, 59, 62, 66], [43, 59, 62, 67], [40, 59, 64, 67], [42, 58, 61, 66]];
const TUNE = [ // eighth notes, 0 = rest; twelve per chord
  78, 0, 76, 74, 0, 69, 71, 0, 74, 0, 0, 0,  66, 0, 69, 71, 0, 74, 73, 0, 71, 0, 0, 0,
  71, 0, 74, 79, 0, 78, 76, 0, 74, 0, 71, 0,  73, 0, 0, 76, 0, 73, 69, 0, 0, 0, 0, 0,
  78, 0, 81, 78, 0, 74, 76, 0, 74, 0, 69, 0,  67, 0, 71, 76, 0, 71, 74, 0, 0, 71, 0, 0,
  74, 0, 71, 67, 0, 71, 74, 0, 76, 0, 78, 0,  76, 0, 73, 69, 0, 73, 74, 0, 0, 0, 0, 0];

function boot() {
  if (ac) { ac.resume(); return; }
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  ac = new C(); master = ac.createGain(); master.gain.value = on ? 0.8 : 0; master.connect(ac.destination);
  music = ac.createGain(); music.gain.value = 0.5; music.connect(master);
  fx = ac.createGain(); fx.gain.value = 0.7; fx.connect(master);
  noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = noise; src.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500;
  const g = ac.createGain(); g.gain.value = 0.02; src.connect(lp); lp.connect(g); g.connect(master); src.start(); surf = { lp, g };
  next = ac.currentTime + 0.1; timer = setInterval(schedule, 60);
}
function tone(t, freq, len, vol, type, out, slide) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}
function hiss(t, len, vol, freq, q, out, type) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = type || 'bandpass'; b.frequency.value = freq; b.Q.value = q || 1;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + len);
}
const marimba = (t, n, v) => { tone(t, f(n), 0.42, v, 'sine', music); tone(t, f(n) * 3.93, 0.07, v * 0.35, 'sine', music); };
function schedule() {
  if (!ac || ac.state !== 'running') return;
  if (next < ac.currentTime - 0.3) next = ac.currentTime + 0.05;
  while (next < ac.currentTime + 0.18) {
    const step = 60 / (mood.king ? 128 : 104) / 2 * 0.98, set = mood.king ? KING : DAY, ch = set[Math.floor(beat / 12) % set.length], p = beat % 12, six = p % 6;
    if (six === 0) tone(next, f(ch[0]), 0.5, 0.3, 'triangle', music); if (six === 3 && mood.level > 0) tone(next, f(ch[0] + (p > 6 ? 7 : 12)), 0.25, 0.18, 'triangle', music);
    const arp = [1, 2, 3, 2, 3, 2][six]; if (mood.play || six % 3 === 0) marimba(next, ch[arp], six % 3 ? 0.07 : 0.12);
    if (!mood.king) { const m = TUNE[beat % TUNE.length], pass = Math.floor(beat / TUNE.length) % 2; if (m && (pass === 0 || mood.level > 1)) { marimba(next, m, 0.17); if (mood.level > 2) tone(next, f(m - 12), 0.3, 0.05, 'triangle', music); } }
    else if (six % 2 === 0) marimba(next, ch[1 + (beat / 2 | 0) % 3] + 12, 0.13);
    if (mood.play) { hiss(next, 0.05, six % 3 ? 0.03 : 0.07, 6500, 1, music); if (mood.level > 1 || mood.king) { if (six === 0) tone(next, 130, 0.16, 0.4, 'sine', music, 55); if (six === 3) hiss(next, 0.09, 0.12, 1800, 0.8, music); } }
    next += step; beat++;
  }
}
const last = {};
const SFX = {
  tap: t => tone(t, 620, 0.06, 0.18, 'triangle', fx, 880),
  no: t => tone(t, 190, 0.12, 0.16, 'square', fx, 150),
  send: t => { hiss(t, 0.09, 0.2, 1200, 1, fx); tone(t, 300, 0.1, 0.2, 'triangle', fx, 520); },
  wood: t => { for (let i = 0; i < 3; i++) { tone(t + i * 0.08, 210 - i * 20, 0.09, 0.32, 'triangle', fx, 120); hiss(t + i * 0.08, 0.05, 0.2, 900, 2, fx); } },
  hit: t => { hiss(t, 0.05, 0.13, 1600 + Math.random() * 900, 2, fx); tone(t, 240, 0.05, 0.1, 'triangle', fx, 130); },
  drop: t => tone(t, 900, 0.07, 0.07, 'sine', fx, 380),
  boom: t => { hiss(t, 0.22, 0.3, 420, 0.7, fx, 'lowpass'); tone(t, 150, 0.2, 0.35, 'sine', fx, 50); },
  wall: t => { hiss(t, 0.16, 0.22, 700, 0.6, fx, 'lowpass'); },
  die: t => tone(t, 520, 0.16, 0.13, 'triangle', fx, 160),
  pick: t => { tone(t, 1320, 0.07, 0.1, 'sine', fx); tone(t + 0.05, 1760, 0.12, 0.1, 'sine', fx); },
  swept: t => { hiss(t, 0.35, 0.2, 800, 0.7, fx); tone(t, 700, 0.3, 0.07, 'sine', fx, 260); },
  tell: t => { for (let i = 0; i < 2; i++) tone(t + i * 0.2, 196, 0.18, 0.28, 'sawtooth', fx, 233); },
  gust: t => { hiss(t, 1.3, 0.35, 900, 0.6, fx); },
  mud: t => { hiss(t, 0.5, 0.4, 260, 0.7, fx, 'lowpass'); tone(t, 110, 0.4, 0.3, 'sine', fx, 45); },
  throw: t => { hiss(t, 0.16, 0.12, 900, 1, fx); tone(t, 260, 0.3, 0.14, 'triangle', fx, 620); },
  soak: t => { hiss(t, 0.4, 0.4, 1100, 0.6, fx); hiss(t, 0.12, 0.3, 380, 0.7, fx, 'lowpass'); tone(t, 420, 0.18, 0.14, 'sine', fx, 120); },
  whistle: t => { for (const [a, d] of [[0, 0.1], [0.14, 0.34]]) { tone(t + a, 2100, d, 0.16, 'square', fx, 2250); tone(t + a, 2240, d, 0.1, 'sine', fx, 2100); hiss(t + a, d, 0.07, 5000, 2, fx); } },
  roll: t => { tone(t, 120, 0.9, 0.3, 'sine', fx, 210); for (let i = 0; i < 6; i++) hiss(t + i * 0.13, 0.08, 0.16, 500, 1, fx, 'lowpass'); },
  treat: t => [81, 78, 81, 85].forEach((n, i) => tone(t + i * 0.09, f(n), 0.16, 0.13, 'sine', fx)),
  zap: t => { hiss(t, 0.12, 0.3, 3800, 1, fx); tone(t, 1400, 0.12, 0.12, 'sawtooth', fx, 180); },
  gull: t => { for (let i = 0; i < 3; i++) tone(t + i * 0.17, 1500 - i * 90, 0.14, 0.1, 'sawtooth', fx, 950); },
  snatch: t => { hiss(t, 0.18, 0.25, 2200, 1, fx); tone(t, 900, 0.25, 0.12, 'triangle', fx, 1700); },
  heal: t => tone(t, 988, 0.16, 0.05, 'sine', fx, 1319),
  crack: t => { hiss(t, 0.08, 0.3, 2600, 2, fx); tone(t, 700, 0.08, 0.2, 'square', fx, 300); },
  rise: t => { tone(t, 220, 0.7, 0.22, 'triangle', fx, 330); tone(t, 330, 0.7, 0.14, 'triangle', fx, 494); },
  king: t => { for (let i = 0; i < 3; i++) tone(t + i * 0.28, 147, 0.26, 0.3, 'sawtooth', fx, 139); },
  grow: t => [62, 66, 69, 74].forEach((n, i) => tone(t + i * 0.08, f(n), 0.3, 0.2, 'triangle', fx)),
  win: t => [62, 66, 69, 74, 78, 81].forEach((n, i) => { tone(t + i * 0.12, f(n), 0.5, 0.2, 'triangle', fx); tone(t + i * 0.12, f(n + 12), 0.3, 0.07, 'sine', fx); }),
  lose: t => [69, 66, 62, 59].forEach((n, i) => tone(t + i * 0.22, f(n), 0.5, 0.2, 'triangle', fx))
};
root.Sound = {
  boot, get on() { return on; },
  toggle(v) { on = v === undefined ? !on : v; if (master) master.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.03); return on; },
  mood(m) { Object.assign(mood, m); },
  surf(level) { if (surf) { const k = Math.max(0, level + 10) / 128; surf.g.gain.setTargetAtTime(0.018 + k * 0.17, ac.currentTime, 0.2); surf.lp.frequency.setTargetAtTime(450 + k * 1500, ac.currentTime, 0.2); } },
  hush(quiet) { if (ac) quiet ? ac.suspend() : ac.resume(); },
  play(name) { if (!ac || !on || ac.state !== 'running') return; const t = ac.currentTime; if (last[name] && t - last[name] < 0.055) return; last[name] = t; SFX[name](t + 0.005); }
};
})(window);
