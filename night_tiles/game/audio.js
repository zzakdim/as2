/* The game's sound: plays sounds.js (made by tools/sound.js). The direction, "Late tea house": plucked strings, bamboo tiles, old brass
   coins, small temple bells. Notes are pitched here along one scale (D F G A C), so a count climbs in tune with the music. */
(function (root) {
'use strict';
const DATA = root.SOUND_DATA, HEAD = 1105 / 44100, MUSIC = 0.5, takes = {}, keep = { all: 'nighttiles.mute', music: 'nighttiles.nomusic' };
let ac = null, out, fx, song, duck, want = null, cur = null, pouring = null, hidden = false, done; const ready = new Promise(r => { done = r; });
const saved = k => { try { return localStorage.getItem(k) !== '1'; } catch { return true; /* private mode */ } }, save = (k, v) => { try { localStorage.setItem(k, v ? '0' : '1'); } catch { /* fine */ } };
let on = saved(keep.all), tunes = saved(keep.music);
for (const n of Object.keys(DATA.fx.at)) (takes[n.split('~')[0]] ||= []).push(n);

function decode(e) {
  return e.wait ||= new Promise((yes, no) => { const s = atob(e.mp3), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); const p = ac.decodeAudioData(a.buffer, yes, no); if (p && p.catch) p.catch(no); })
    .then(buf => { e.head = buf.duration - e.len > 0.024 ? HEAD : 0; return e.buf = buf; }, () => { e.wait = null; });   // some browsers leave in the silence an MP3 starts with
}
function boot() {
  if (ac) { if (ac.state !== 'running' && !hidden) ac.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* older iOS */ }
  ac = new C(); const press = ac.createDynamicsCompressor(); press.threshold.value = -9; press.knee.value = 6; press.ratio.value = 8; press.attack.value = 0.003; press.release.value = 0.18; press.connect(ac.destination);
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; }; out = gain(on ? 1 : 0, press); fx = gain(1, out); duck = gain(1, out); song = gain(tunes ? MUSIC : 0, duck);
  decode(DATA.fx).then(done); tune();
}
/* ---------- music ---------- */
function tune() {
  if (!ac) return; const name = on && tunes ? want : null; if ((cur && cur.name) === name) return; const t = ac.currentTime;
  if (cur) { const c = cur; cur = null; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, 0.3); c.src.stop(t + 1.6); const e = DATA.music[c.name]; e.buf = e.wait = null; }   // a decoded tune is big, so only one is kept
  if (!name) return; const e = DATA.music[name]; if (!e.buf) { decode(e).then(b => { if (b && want === name && on && tunes) tune(); else if (!cur || cur.name !== name) e.buf = e.wait = null; }); return; }
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = e.buf; src.loop = true; src.loopStart = e.head; src.loopEnd = Math.min(e.buf.duration, e.head + e.len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 1.2); src.connect(g); g.connect(song); src.start(t, e.head); cur = { name, src, g };
}
/* ---------- one sound out of the big file ---------- */
function shot(name, at, vol, rate, to, side) {
  const l = takes[name], [start, len] = DATA.fx.at[l[Math.floor(Math.random() * l.length)]], s = ac.createBufferSource(), g = ac.createGain(); s.buffer = DATA.fx.buf; s.playbackRate.value = rate || 1; g.gain.value = vol === undefined ? 1 : vol; s.connect(g); let end = g;
  if (side && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = side; g.connect(end); } end.connect(to || fx); s.start(at, DATA.fx.head + start, len);
}
const any = (a, b) => a + Math.random() * (b - a), SCALE = [0, 3, 5, 7, 10], semi = d => SCALE[((d % 5) + 5) % 5] + 12 * Math.floor(d / 5), up = n => Math.pow(2, n / 12);
const string = (t, d, vol, to) => { const n = semi(d); n < 8 ? shot('d4', t, vol, up(n), to) : shot('d5', t, vol, up(n - 12), to); }, ding = (t, d, vol, to) => shot('bell', t, vol, up(semi(d) - 12), to);
const clink = (t, vol, rate, to) => shot('coin', t, vol * any(0.7, 1), any(0.95, 1.06) * (rate || 1), to, any(-0.5, 0.5)), tap = (t, vol, rate) => shot('tile', t, vol, any(0.96, 1.05) * (rate || 1), fx, any(-0.3, 0.3));
/* a few coins on top of a counting step: the nearer the hand is to the rent, the more of them and the brighter */
const jingle = (t, heat) => { const n = Math.min(5, 1 + Math.floor((heat || 0) * 4)); for (let i = 0; i < n; i++) clink(t + i * any(0.028, 0.05), 0.6, 1 + Math.min(1, heat || 0) * 0.22); };

/* The payout. share is how much of the rent this one hand covers: a few coins, a handful, or the whole purse with bells climbing over
   it. Returns how long it runs in seconds, sound on or off, so that the numbers can roll along with it. */
const sizeOf = share => (share >= 2 ? 3 : share >= 1 ? 2 : share >= 0.3 ? 1 : 0), live = () => ac && on && ac.state === 'running' && DATA.fx.buf;
function pour(share, pace) {
  const z = sizeOf(share), len = [0.4, 0.8, 1.35, 2][z] * (pace || 1); if (!live()) return len; cut();
  const t = ac.currentTime + 0.01, to = ac.createGain(), end = t + len; to.connect(fx); pouring = to;
  const coins = Math.round([5, 14, 30, 50][z] * Math.sqrt(pace || 1)); for (let i = 0; i < coins; i++) { const q = i / coins; clink(t + len * Math.pow(q, 0.8) + any(0, 0.03), 0.55 + 0.35 * q, 0.92 + q * 0.3, to); }
  const steps = [0, 5, 8, 12][z], from = z === 3 ? 0 : 2; for (let i = 0; i < steps; i++) ding(t + len * 0.94 * Math.pow(i / steps, 0.85), from + i, 0.5 + 0.4 * i / steps, to);
  if (z > 1) {
    shot('mult', t, 0.5, 1, to); const m = duck.gain; m.cancelScheduledValues(t); m.setTargetAtTime(0.3, t, 0.06); m.setTargetAtTime(1, end + 0.6, 0.5); shot(z === 3 ? 'jackpot' : 'end', end, 1, 1, to);
    if (z === 3) for (let i = 0; i < 16; i++) clink(end + 0.12 + 0.6 * Math.pow(i / 16, 1.5), 0.7 * (1 - i / 20), 1.25, to);
  }
  return len;
}
/* a tap that hurries the count also ends the coins */
function cut() { if (pouring) { pouring.gain.setTargetAtTime(0, ac.currentTime, 0.05); pouring = null; } }

const n0 = (n, top) => Math.min(top, n || 0), many = (t, n, gap, vol) => { for (let i = 0; i < n; i++) tap(t + i * gap, vol); };
const SFX = {
  tap: t => tap(t, 0.7, 1.05), untap: t => tap(t, 0.5, 0.85), ui: t => shot('ui', t), no: t => shot('no', t), guest: (t, n) => tap(t + n0(n, 9) * 0.02, 0.9),
  throw: (t, n) => many(t, Math.min(7, n || 1), 0.045, 1), deal: (t, n) => many(t, Math.min(14, n || 4), 0.05, 0.65), grab: t => shot('grab', t), four: t => shot('four', t),
  step: (t, n, heat) => { string(t, n0(n, 14), 0.9); jingle(t + 0.02, heat); }, charm: (t, n, heat) => { shot('charm', t, 0.7); ding(t + 0.02, n0(n, 14), 0.6); if (heat !== undefined) jingle(t + 0.03, heat); },
  mult: (t, n, heat) => { shot('mult', t); string(t, n0(n, 12), 0.9); string(t + 0.05, n0(n, 12) + 2, 0.8); jingle(t + 0.06, heat); }, slam: t => shot('slam', t),
  coin: t => { clink(t, 1); clink(t + 0.07, 1, 1.15); ding(t + 0.02, 8, 0.4); }, buy: t => { clink(t, 0.9, 1.1); clink(t + 0.06, 1); clink(t + 0.13, 1, 0.9); tap(t + 0.2, 1); },
  win: t => shot('win', t), lose: t => shot('lose', t), match: t => shot('match', t), stamp: t => shot('stamp', t), box: t => shot('box', t), boss: t => shot('boss', t), gong: t => shot('gong', t)
};
root.Sound = { boot, ready, pour, cut, sizeOf, get on() { return on; }, get music() { return tunes; }, get playing() { return cur && cur.name; },
  toggle() { on = !on; save(keep.all, on); if (ac) { out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, 0.03); tune(); } return on; },
  toggleMusic() { tunes = !tunes; save(keep.music, tunes); if (ac) { song.gain.setTargetAtTime(tunes ? MUSIC : 0, ac.currentTime, 0.1); tune(); } return tunes; },
  track(name) { if (want !== name) { want = name; tune(); } }, hush(q) { hidden = q; if (ac) q ? ac.suspend() : ac.resume(); }, play(name, n, heat) { if (live()) SFX[name](ac.currentTime + 0.005, n, heat); } };
})(window);
