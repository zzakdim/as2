/* Films a web game frame by frame on a clock we control, with its own synthesized sound, so a clip is smooth
   however slow the machine is. Used by crab.js and mahjong.js; see README.md. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { spawn, execFileSync } = require('child_process');
const { chromium } = require('playwright');
const FPS = 30, OUT_W = 1080, OUT_H = 1920;

// Runs before any page script: every clock, timer, frame and CSS animation waits for film.step(ms).
function fakeClock({ epoch, audioSecs }) {
  let now = 0, id = 1; const timers = new Map(); let frames = [];
  const RealDate = Date, base = epoch;
  class FilmDate extends RealDate { constructor(...a) { if (a.length) super(...a); else super(base + now); } static now() { return base + now; } }
  window.Date = FilmDate; performance.now = () => now;
  window.requestAnimationFrame = f => { frames.push([id, f]); return id++; };
  window.cancelAnimationFrame = i => { frames = frames.filter(q => q[0] !== i); };
  const add = (f, ms, args, every) => { timers.set(id, { at: now + Math.max(0, +ms || 0), f, args, every: every ? Math.max(4, +ms || 0) : 0 }); return id++; };
  window.setTimeout = (f, ms, ...a) => add(f, ms, a); window.setInterval = (f, ms, ...a) => add(f, ms, a, true);
  window.clearTimeout = window.clearInterval = i => { timers.delete(i); };
  // The sound graph is built offline on the same clock and rendered at the end.
  const Off = window.OfflineAudioContext; let ac = null;
  class FilmAudio extends Off { constructor() { super(2, 44100 * audioSecs, 44100); ac = this; this.t0 = now; } get currentTime() { return (now - this.t0) / 1000; } get state() { return 'running'; } resume() { return Promise.resolve(); } suspend() { return Promise.resolve(); } close() { return Promise.resolve(); } }
  window.AudioContext = window.webkitAudioContext = FilmAudio;
  const seen = new WeakMap();
  window.film = {
    get now() { return now; },
    step(ms) {
      const end = now + ms;
      for (let guard = 0; guard < 20000; guard++) { let k = null, best = null; for (const [i, t] of timers) if (t.at <= end && (!best || t.at < best.at)) { best = t; k = i; } if (!best) break; now = Math.max(now, best.at); if (best.every) best.at += best.every; else timers.delete(k); try { best.f(...best.args); } catch (e) { console.error(e); } }
      now = end; const run = frames; frames = []; for (const [, f] of run) f(now);
      for (const a of document.getAnimations()) { if (!seen.has(a)) { a.pause(); seen.set(a, 0); a.currentTime = 0; continue; } const t = seen.get(a) + ms, stop = a.effect ? a.effect.getComputedTiming().endTime : 0; seen.set(a, t); if (t >= stop) a.finish(); else a.currentTime = t; }
    },
    async wav(from, to) { // 16-bit stereo, base64
      if (!ac) return null; const buf = await ac.startRendering(), a = Math.max(0, Math.round((from - ac.t0) / 1000 * 44100)), n = Math.round((to - from) / 1000 * 44100), pcm = new Int16Array(n * 2);
      for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c); for (let i = 0; i < n; i++) pcm[i * 2 + c] = Math.max(-1, Math.min(1, d[a + i] || 0)) * 32767; }
      const u = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
    }
  };
}

async function open(url, { w = 432, h = 768, store = {}, epoch = Date.UTC(2027, 0, 12, 18), audioSecs = 300, css = '' } = {}) {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: OUT_W / w, hasTouch: true, isMobile: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/ERR_FAILED/.test(m.text()) && errs.push(m.text()));
  await p.route(/^https?:/, r => r.abort()); // the statistics server hears nothing
  await p.addInitScript(fakeClock, { epoch, audioSecs });
  await p.addInitScript(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v); }, store);
  await p.goto(url); await p.evaluate(() => document.fonts.ready);
  if (css) await p.addStyleTag({ content: css });
  await p.evaluate(() => { const c = document.createElement('div'); c.id = 'filmcap'; document.body.append(c); });
  // o.game may be set to a frame inside the page: then it is stepped too, and the clip's sound comes from it
  const tick = ([ms, n]) => { for (let i = 0; i < n; i++) film.step(ms); };
  return { p, b, errs, async step(ms, n = 1) { await p.evaluate(tick, [ms, n]); if (this.game) await this.game.evaluate(tick, [ms, n]); } };
}

/* Records one clip. scene(frame, seconds) may return false to stop; it runs before each frame. */
async function shoot(o, out, secs, scene, { speed = 1 } = {}) {
  const snd = o.game || o.p, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clip-')), from = await snd.evaluate(() => film.now), cdp = await o.p.context().newCDPSession(o.p);
  const mp4 = path.join(dir, 'v.mp4'), ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-vf', `scale=${OUT_W}:${OUT_H}:flags=neighbor,format=yuv420p`, '-c:v', 'libx264', '-crf', '17', '-preset', 'fast', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  let n = 0;
  for (; n < secs * FPS; n++) {
    if (scene && await scene(n, n / FPS) === false) break;
    const k = typeof speed === 'function' ? speed(n / FPS) : speed; for (let i = 0; i < k; i++) await o.step(1000 / FPS);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 96 }); if (!ff.stdin.write(Buffer.from(data, 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  const to = await snd.evaluate(() => film.now), wav = await snd.evaluate(([a, b]) => film.wav(a, b), [from, to]), args = ['-y', '-loglevel', 'error', '-i', mp4];
  if (wav) { fs.writeFileSync(path.join(dir, 'a.pcm'), Buffer.from(wav, 'base64')); args.push('-f', 's16le', '-ar', '44100', '-ac', '2', '-i', path.join(dir, 'a.pcm')); }
  args.push('-c:v', 'copy', ...(wav ? ['-af', `loudnorm=I=-16:TP=-1.5,afade=t=out:st=${Math.max(0, n / FPS - 0.5)}:d=0.5`, '-c:a', 'aac', '-b:a', '160k', '-ar', '44100'] : []), '-t', String(n / FPS), '-movflags', '+faststart', out);
  execFileSync('ffmpeg', args); fs.rmSync(dir, { recursive: true, force: true }); return n / FPS;
}
module.exports = { open, shoot, FPS };
