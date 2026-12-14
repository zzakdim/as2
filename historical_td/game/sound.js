// Tiny synthesised sound effects (no audio files). Unlocks on the first tap.
(function (root) {
'use strict';
let ac = null, master = null, on = true, noiseBuf = null;
const last = {};
function ctx() {
  if (!ac) {
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tone(f, dur, type, vol, at, slide) {
  const a = ac, t = a.currentTime + (at || 0); const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, freq, q, vol, at) {
  const a = ac, t = a.currentTime + (at || 0); const s = a.createBufferSource(); s.buffer = noiseBuf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.02);
}
const FX = {
  tap: () => tone(660, 0.06, 'triangle', 0.15),
  hit: () => { noise(0.07, 1800 + Math.random() * 900, 2, 0.18); },
  heavy: () => { noise(0.14, 700, 1.5, 0.3); tone(120, 0.12, 'sine', 0.2, 0, 60); },
  arrow: () => noise(0.09, 3200, 6, 0.08),
  kill: () => tone(880 + Math.random() * 120, 0.08, 'triangle', 0.08),
  coin: () => { tone(1320, 0.06, 'square', 0.05); tone(1760, 0.08, 'square', 0.05, 0.05); },
  build: () => { noise(0.16, 400, 1, 0.35); tone(220, 0.1, 'triangle', 0.18, 0.02); tone(330, 0.12, 'triangle', 0.16, 0.1); },
  upgrade: () => { [440, 554, 660, 880].forEach((f, i) => tone(f, 0.12, 'triangle', 0.14, i * 0.06)); },
  sell: () => { tone(880, 0.08, 'square', 0.06); tone(660, 0.1, 'square', 0.06, 0.07); },
  wave: () => { tone(146, 0.5, 'sawtooth', 0.12, 0, 150); tone(196, 0.6, 'sawtooth', 0.12, 0.35, 200); },
  leak: () => tone(300, 0.25, 'square', 0.1, 0, 120),
  slam: () => { noise(0.35, 220, 0.8, 0.5); tone(70, 0.3, 'sine', 0.35, 0, 40); },
  volley: () => { for (let i = 0; i < 5; i++) noise(0.08, 2600, 5, 0.12, i * 0.05); },
  power: () => tone(520, 0.15, 'triangle', 0.15, 0, 780),
  fall: () => tone(240, 0.12, 'triangle', 0.08, 0, 160),
  win: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.18, i * 0.13)); },
  lose: () => { [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'sawtooth', 0.1, i * 0.2)); },
  chest: () => { noise(0.2, 900, 1, 0.25); [660, 880, 1100, 1320].forEach((f, i) => tone(f, 0.15, 'triangle', 0.14, 0.1 + i * 0.07)); },
  rally: () => tone(500, 0.08, 'triangle', 0.12, 0, 700),
  heal: () => { tone(988, 0.18, 'sine', 0.06); tone(1319, 0.22, 'sine', 0.05, 0.08); },
  herolv: () => { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.14, 'square', 0.06, i * 0.07)); },
  throw: () => noise(0.25, 500, 2, 0.12),
  summon: () => { tone(110, 0.5, 'sawtooth', 0.12, 0, 90); tone(98, 0.6, 'sawtooth', 0.1, 0.2, 70); }
};
const GAP = {hit: 0.05, arrow: 0.06, kill: 0.05, heavy: 0.08, fall: 0.1, coin: 0.08};
function play(name) {
  if (!on || !FX[name]) return; if (!ctx()) return;
  const now = ac.currentTime; if (GAP[name] && last[name] && now - last[name] < GAP[name]) return; last[name] = now;
  try { FX[name](); } catch (e) { /* audio is optional */ }
}
root.SOUND = {play, unlock: () => { if (on) ctx(); }, set on(v) { on = v; }, get on() { return on; }};
})(this);
