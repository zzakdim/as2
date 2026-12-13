// Small synthesized sounds: paper taps, a pencil tick, a rubber stamp and a soft chime. No files.
(function (root) {
  let ctx = null;
  const Sound = {
    enabled: true,
    unlock() {
      if (ctx) return;
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    },
    pause() { if (ctx) ctx.suspend(); },
    resume() { if (ctx) ctx.resume(); },
    play(kind) {
      if (!this.enabled) return;
      this.unlock();
      if (!ctx) return;
      const t = ctx.currentTime;
      const tone = (freq, at, dur, type = 'sine', vol = 0.12) => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = type; o.frequency.setValueAtTime(freq, t + at);
        g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(vol, t + at + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + dur);
        o.connect(g).connect(ctx.destination); o.start(t + at); o.stop(t + at + dur + 0.02);
      };
      const noise = (at, dur, freq, vol = 0.18) => {
        const len = Math.floor(ctx.sampleRate * dur), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const src = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
        src.buffer = b; fl.type = 'bandpass'; fl.frequency.value = freq; fl.Q.value = 1.2; g.gain.value = vol;
        src.connect(fl).connect(g).connect(ctx.destination); src.start(t + at);
      };
      switch (kind) {
        case 'place': noise(0, 0.05, 2400, 0.22); break;
        case 'draw': noise(0, 0.07, 3200, 0.16); break;
        case 'file': noise(0, 0.04, 2000, 0.2); tone(660, 0.02, 0.12, 'triangle', 0.06); break;
        case 'stamp': noise(0, 0.09, 300, 0.5); tone(523, 0.08, 0.35, 'sine', 0.08); tone(784, 0.16, 0.45, 'sine', 0.07); break;
        case 'win': [523, 659, 784, 1047].forEach((fq, i) => tone(fq, i * 0.11, 0.6, 'sine', 0.08)); break;
        case 'nope': tone(180, 0, 0.12, 'triangle', 0.08); break;
        case 'undo': noise(0, 0.05, 1600, 0.15); break;
      }
    },
  };
  root.Sound = Sound;
})(typeof window !== 'undefined' ? window : globalThis);
