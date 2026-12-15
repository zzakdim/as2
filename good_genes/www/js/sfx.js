// Small synthesized sound kit (same style as Pup Blast's audio.js): no audio files to ship.
(function (root) {
  'use strict';
  let ctx = null, bus = null;
  let enabled = true;
  try { enabled = root.localStorage.getItem('gg-sound') !== '0'; } catch (e) { /* private mode */ }

  function unlock() {
    if (ctx) { if (ctx.state !== 'running') ctx.resume().catch(() => {}); return; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -10; limiter.ratio.value = 6;
    limiter.connect(ctx.destination);
    bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(limiter);
  }
  const audible = () => ctx && enabled && ctx.state === 'running';
  function tone(freq, start, dur, type, gain, slideTo) {
    if (!audible()) return;
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain || 0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus);
    osc.start(t); osc.stop(t + dur + 0.02);
  }
  const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319];
  const sfx = {
    tap() { tone(520, 0, 0.045, 'sine', 0.05, 700); },
    pick() { tone(660, 0, 0.06, 'triangle', 0.08); tone(1320, 0, 0.04, 'sine', 0.025); },
    nope() { tone(180, 0, 0.12, 'square', 0.05, 140); },
    coin() { tone(988, 0, 0.06, 'square', 0.05); tone(1319, 0.06, 0.12, 'square', 0.05); },
    woof(at) { tone(420, at || 0, 0.09, 'sawtooth', 0.07, 260); tone(380, (at || 0) + 0.12, 0.11, 'sawtooth', 0.07, 220); },
    // One rising pop per puppy, timed to the cards popping in (gap in seconds).
    litter(n, gap) {
      for (let i = 0; i < n; i++) {
        const t = 0.15 + i * gap;
        tone(300, t, 0.12, 'sawtooth', 0.06, 900);
        tone(NOTES[Math.min(i * 2, NOTES.length - 1)], t + 0.02, 0.18, 'triangle', 0.08);
      }
    },
    sparkle(at) { [0, 4, 7, 12].forEach((s, i) => tone(1047 * Math.pow(2, s / 12), (at || 0) + i * 0.05, 0.2, 'sine', 0.05)); },
    fanfare(at) {
      const t0 = at || 0;
      [523, 659, 784, 1047].forEach((f, i) => { tone(f, t0 + i * 0.11, 0.3, 'triangle', 0.1); tone(f / 2, t0 + i * 0.11, 0.35, 'sine', 0.05); });
      tone(1319, t0 + 0.5, 0.6, 'triangle', 0.08);
    },
    scan() { for (let i = 0; i < 5; i++) tone(700 + i * 160, i * 0.05, 0.06, 'square', 0.03); tone(1400, 0.3, 0.15, 'sine', 0.06); },
    page() { tone(392, 0, 0.1, 'triangle', 0.06); tone(523, 0.08, 0.14, 'triangle', 0.06); },
    bill() { tone(660, 0, 0.08, 'square', 0.04); tone(440, 0.09, 0.14, 'square', 0.04); },
    sad() { [392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.3, 'triangle', 0.08)); },
  };
  function setOn(on) {
    enabled = on;
    try { root.localStorage.setItem('gg-sound', on ? '1' : '0'); } catch (e) { /* ignore */ }
  }
  ['pointerdown', 'keydown'].forEach((ev) => root.addEventListener(ev, unlock, { passive: true }));
  root.GG = root.GG || {};
  root.GG.Sfx = Object.assign({ unlock, setOn, isOn: () => enabled }, sfx);
})(typeof window !== 'undefined' ? window : globalThis);
