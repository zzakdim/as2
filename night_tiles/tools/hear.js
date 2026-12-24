/* node tools/hear.js <out dir> [name...]: writes sounds as the game plays them, as WAV files, and prints how loud they are. Needs Playwright. */
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const dir = process.argv[2] || 'sounds', only = process.argv.slice(3), SHOW = { small: 0.1, good: 0.5, big: 1.2, huge: 3 };
const ALL = [...Object.keys(SHOW), 'count', 'coin', 'buy', 'step', 'charm', 'mult', 'slam', 'match', 'win', 'grab', 'deal', 'stamp', 'gong'];
(async () => {
  fs.mkdirSync(dir, { recursive: true }); const b = await chromium.launch(), p = await b.newPage();
  for (const name of only.length ? only : ALL) {
    await p.goto('about:blank'); await p.evaluate(() => { window.setInterval = () => 0; window.AudioContext = function () { const c = new OfflineAudioContext(2, 44100 * 5, 44100); Object.defineProperty(c, 'state', { get: () => 'running' }); return (window.ctx = c); }; });
    for (const f of ['sounds', 'audio']) await p.addScriptTag({ path: path.join(__dirname, `../game/${f}.js`) });
    const out = await p.evaluate(async ([name, share]) => {
      Sound.boot(); await Sound.ready; let len = 0; if (share) len = Sound.pour(share); else if (name === 'count') Sound.play('step', 6, 0.9); else Sound.play(name, 4, 0.5);
      const r = await ctx.startRendering(), l = r.getChannelData(0), q = r.getChannelData(1), pcm = new Int16Array(l.length * 2); let peak = 0, sum = 0, last = 0; for (let i = 0; i < l.length; i++) { const m = Math.max(Math.abs(l[i]), Math.abs(q[i])); peak = Math.max(peak, m); sum += m * m; if (m > 0.003) last = i; pcm[i * 2] = Math.max(-1, Math.min(1, l[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, q[i])) * 32767; }
      const bytes = new Uint8Array(pcm.buffer); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192)); return { len, peak, rms: Math.sqrt(sum / Math.max(1, last)), secs: last / 44100, data: btoa(s) };
    }, [name, SHOW[name]]);
    const data = Buffer.from(out.data, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
    fs.writeFileSync(path.join(dir, name + '.wav'), Buffer.concat([h, data])); console.log(name.padEnd(8), 'peak', out.peak.toFixed(2), 'loudness', out.rms.toFixed(3), 'lasts', out.secs.toFixed(2) + ' s');
  }
  await b.close();
})();
