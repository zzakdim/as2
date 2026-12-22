// SoundBox: plays a game's sounds.js (made by shipping-kit/sound/build.js). Same file in every game: edit it in
// shipping-kit/sound and copy it over (npm-free, no fetch, works from file:// inside the iOS shells).
//   const box = SoundBox(SOUND_DATA, { music: 0.5 });
//   box.play('dig', { rate, at, gain, last });  box.track('main');  box.setFx(on);  box.setMusic(on);
//   box.pause('ad'); box.resume('ad');   // any number of reasons; silent until all are gone
(function (root) {
  'use strict';
  const RATE = 44100, HEAD = 1105 / RATE; // samples of silence MP3 adds in front, when the browser leaves them in
  function bytes(b64) { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
  // Decoding needs no tap, so the very first tap already has its sound ready.
  function decode(entry) {
    if (entry.buf) return Promise.resolve(entry);
    if (entry.wait) return entry.wait;
    const O = root.OfflineAudioContext || root.webkitOfflineAudioContext;
    if (!O) return Promise.reject(new Error('no audio'));
    entry.wait = new Promise((ok, no) => { const p = new O(2, 1, RATE).decodeAudioData(bytes(entry.mp3), ok, no); if (p && p.catch) p.catch(no); })
      .then((buf) => { entry.buf = buf; entry.head = buf.duration - entry.len > 0.024 ? HEAD : 0; entry.wait = entry.mp3 = null; return entry; })
      .catch((e) => { entry.wait = null; throw e; });
    return entry.wait;
  }
  // One sound out of the fx file, into any AudioContext. Returns the source node.
  function shot(ctx, dest, fx, name, o) {
    const [start, len] = fx.at[name]; o = o || {};
    const from = o.last ? Math.max(0, len - o.last) : 0, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = fx.buf; src.playbackRate.value = o.rate || 1; g.gain.value = o.gain === undefined ? 1 : o.gain;
    src.connect(g); g.connect(dest); src.start(ctx.currentTime + (o.at || 0), fx.head + start + from, len - from + 0.02);
    return src;
  }
  function SoundBox(data, opts) {
    opts = Object.assign({ music: 0.5, fx: 1, fade: 1.2 }, opts);
    let ctx = null, fxBus, musicBus, duckBus, fxOn = true, musicOn = true, want = null, cur = null, sleep = 0;
    const reasons = new Set(), takes = {}, never = () => {};
    for (const n of Object.keys(data.fx.at)) { const b = n.split('~')[0]; (takes[b] = takes[b] || []).push(n); }
    // iOS: respect the silent switch and let the player's own music keep going
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older iOS */ }
    decode(data.fx).catch(never);
    const live = () => !reasons.size && (fxOn || (musicOn && want));
    function sync() {
      if (!ctx) return;
      clearTimeout(sleep);
      if (live()) { if (ctx.state !== 'running') ctx.resume().catch(never); tune(); }
      // a moment later, so the tap that caused the pause is still heard
      else sleep = setTimeout(() => { if (!live()) ctx.suspend().catch(never); }, reasons.size ? 60 : 500);
      if (reasons.size) master(0); else master(1);
    }
    let out; const master = (v) => out.gain.setTargetAtTime(v, ctx.currentTime, 0.02);
    function unlock() {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
        try { ctx = new AC(); } catch (e) { return; }
        const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.18; lim.connect(ctx.destination);
        out = ctx.createGain(); out.connect(lim); fxBus = ctx.createGain(); fxBus.gain.value = fxOn ? opts.fx : 0; fxBus.connect(out);
        duckBus = ctx.createGain(); duckBus.connect(out); musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? opts.music : 0; musicBus.connect(duckBus);
      }
      if (!live() || ctx.state !== 'running' || (musicOn && want && (!cur || cur.name !== want))) sync();
    }
    function drop(c, secs) { const t = ctx.currentTime; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, secs / 3); try { c.src.stop(t + secs * 1.6); } catch (e) { /* already stopped */ } }
    // start, change or stop the music so that it matches what is wanted
    function tune() {
      if (!ctx) return;
      const name = musicOn && want && data.music[want] ? want : null;
      if (cur && cur.name === name) return;
      if (cur) { drop(cur, name ? opts.fade : 0.4); cur = null; }
      if (!name) return;
      const e = data.music[name];
      if (!e.buf) { decode(e).then(() => { if (!reasons.size) tune(); }, never); return; }
      const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime;
      src.buffer = e.buf; src.loop = true; src.loopStart = e.head; src.loopEnd = Math.min(e.buf.duration, e.head + e.len);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + opts.fade); src.connect(g); g.connect(musicBus); src.start(t, e.head); cur = { name, src, g };
    }
    function play(name, o) {
      if (!fxOn || reasons.size) return false;
      unlock(); const list = takes[name];
      if (!ctx || !data.fx.buf || !list) return false;
      try {
        shot(ctx, fxBus, data.fx, list[Math.floor(Math.random() * list.length)], o);
        if (o && o.duck) { const t = ctx.currentTime + (o.at || 0), p = duckBus.gain; p.cancelScheduledValues(t); p.setTargetAtTime(0.3, t, 0.03); p.setTargetAtTime(1, t + o.duck, 0.35); }
        return true;
      } catch (e) { return false; }
    }
    function pause(why) { reasons.add(why || 'app'); sync(); }
    function resume(why) { reasons.delete(why || 'app'); sync(); }
    if (root.document) {
      const flip = () => (document.hidden ? pause('hidden') : resume('hidden'));
      document.addEventListener('visibilitychange', flip); if (document.hidden) reasons.add('hidden');
      // any touch starts the audio, and wakes it again after a call or Siri
      for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown']) root.addEventListener(ev, unlock, { capture: true, passive: true });
    }
    return {
      play, unlock, pause, resume,
      track(name) { if (want === name) return; want = name; if (name && musicOn && data.music[name]) decode(data.music[name]).catch(never); if (ctx) sync(); },
      setFx(on) { fxOn = !!on; if (ctx) { fxBus.gain.setTargetAtTime(fxOn ? opts.fx : 0, ctx.currentTime, 0.02); sync(); } },
      setMusic(on) { musicOn = !!on; if (ctx) { musicBus.gain.setTargetAtTime(musicOn ? opts.music : 0, ctx.currentTime, 0.1); tune(); sync(); } },
      get state() { return { ctx: ctx && ctx.state, track: cur && cur.name, want, fxOn, musicOn, ready: !!data.fx.buf, paused: [...reasons] }; }, // for tests
    };
  }
  SoundBox.decode = decode; SoundBox.shot = shot;
  root.SoundBox = SoundBox;
})(typeof window !== 'undefined' ? window : globalThis);
