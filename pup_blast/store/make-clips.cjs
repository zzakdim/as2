// Records short vertical promo clips (1080x1920, 30fps MP4) from the real game, for TikTok, Reels and Shorts.
// Each clip stages a moment through the tester-only PB_DEV hook, plays it with scripted drags and taps,
// adds a caption on top and ends on a "Pup Blast · Free on the App Store" card. No audio: add a sound in the app.
//   PW=$(npm root -g)/playwright node store/make-clips.cjs [clipName]
// With --preview it instead makes one App Store app preview: 886x1920 (the 6.9" iPhone size), the combos,
// max-power and Legendary moments back to back (15-30s), a silent stereo AAC track as Apple requires,
// and no price on the end card.
const path = require('path');
const fs = require('fs');
const { execFileSync } = require('child_process');
const { chromium } = require(process.env.PW || 'playwright');

const ROOT = path.resolve(__dirname, '..');
const GAME = 'file://' + path.join(ROOT, 'www/index.html');
const OUT = path.join(__dirname, 'clips');
const PREVIEW = process.argv.includes('--preview');
// TikTok/Reels/Shorts: 9:16 at 1080x1920. App Store preview: a taller phone, 886x1920.
const [OW, OH] = PREVIEW ? [886, 1920] : [1080, 1920];
const VW = 405, VH = Math.round((VW * OH) / OW), DPR = OW / VW;
const W = (p, ms) => p.waitForTimeout(ms);

// Board helpers run in the page: fill a staged board and tray.
const STAGE = `(spec) => {
  const run = PB_DEV.run(), g = run.game, C = PB.Core, N = C.SIZE;
  const hole = new Set(spec.empty.map(([r, c]) => r * N + c));
  for (let i = 0; i < N * N; i++) { g.board[i] = spec.clear || hole.has(i) ? 0 : 1 + ((i * 5 + Math.floor(i / N) * 3) % 7); g.treats[i] = 0; g.specials[i] = 0; g.buried[i] = 0; g.armor[i] = 0; }
  if (spec.fill) spec.fill.forEach(([r, c, v]) => { g.board[r * N + c] = v; });
  g.tray = spec.tray.map((id) => C.makePiece(g, C.SHAPE_BY_ID[id]));
  g.history = null; g.combo = 0;
  PB_DEV.redraw();
}`;

// The caption sits in a band above the game (the game is pushed down, like under a tall notch). The first
// caption also starts the recording, so every clip opens on the staged moment, not on loading.
const BAND = 92;
async function caption(page, text) {
  if (page.startRecording) { const go = page.startRecording; page.startRecording = null; await go(); }
  await page.evaluate(({ text, BAND }) => {
    let el = document.getElementById('clip-cap');
    if (!el) {
      el = document.createElement('div'); el.id = 'clip-cap';
      el.style.cssText = 'position:fixed;left:14px;right:14px;top:0;height:' + BAND + 'px;z-index:9999;display:grid;place-items:center;text-align:center;pointer-events:none;font:800 26px var(--display);color:#fff;line-height:1.12;text-shadow:0 3px 0 #2a1630,0 0 18px #000a;transition:opacity .25s';
      document.body.appendChild(el);
    }
    el.textContent = text; el.style.opacity = text ? '1' : '0';
  }, { text, BAND });
}
async function endCard(page) {
  await page.evaluate((PREVIEW) => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:10000;display:grid;place-items:center;align-content:center;gap:10px;background:radial-gradient(circle at 50% 40%,#4a3fa8,#1f1b45 70%);opacity:0;transition:opacity .35s';
    el.innerHTML = `<div style="width:190px;height:190px">${PB.Pups.renderPup(PB.Pups.BY_ID.mochi, { plain: true })}</div>
      <div style="font:800 64px var(--logo);line-height:.9;text-align:center;transform:rotate(-4deg)"><span style="color:#ffd9a8;text-shadow:0 5px 0 #b4794a">Pup</span><br><span style="color:#ff8fab;text-shadow:0 6px 0 #c94f74">Blast</span></div>
      ${PREVIEW ? '' : '<div style="font:800 22px var(--display);color:#fff7ec;margin-top:14px">Free on the App Store</div>'}`;
    el.querySelector('svg').setAttribute('width', '100%'); el.querySelector('svg').setAttribute('height', '100%');
    document.body.appendChild(el);
    requestAnimationFrame(() => { el.style.opacity = '1'; });
  }, PREVIEW);
}

// Drags tray slot `s` so the piece lands with its top-left cell at (r, c), with an eased, human-looking path.
async function drag(page, s, r, c) {
  const slot = await page.locator('#tray .slot').nth(s).boundingBox();
  const b = await page.evaluate(() => { const r = document.getElementById('board').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width }; });
  const pitch = (b.w - 12 + 3) / 8, lift = Math.max(pitch * 1.4, 56);
  const sx = slot.x + slot.width / 2, sy = slot.y + slot.height / 2;
  await page.mouse.move(sx, sy); await page.mouse.down(); await W(page, 90);
  const g = await page.evaluate(() => { const el = document.querySelector('.piece.ghost').getBoundingClientRect(); return [el.width, el.height]; });
  const tx = b.x + 6 + c * pitch + g[0] / 2, ty = b.y + 6 + r * pitch + g[1] + 3 + lift - pitch / 2;
  const steps = 22;
  for (let k = 1; k <= steps; k++) {
    const e = 1 - Math.pow(1 - k / steps, 3);
    await page.mouse.move(sx + (tx - sx) * e, sy + (ty - sy) * e - Math.sin((k / steps) * Math.PI) * 30);
    await W(page, 16);
  }
  await W(page, 120); await page.mouse.up();
}

const CLIPS = {
  // Three placements, each a bigger clear: one line, two lines, then two more as the combo climbs.
  // The extra holes keep other rows and columns from completing early (checked against core.js).
  combos: {
    save: (s) => { s.buddy = 'mochi'; },
    async play(page) {
      await page.click('#btn-endless'); await W(page, 1800);
      await page.evaluate(`(${STAGE})(${JSON.stringify({ empty: [[7, 4], [7, 5], [7, 6], [7, 7], [5, 0], [5, 1], [6, 0], [6, 1], [2, 2], [2, 3], [2, 4], [3, 3], [4, 6], [4, 7], [1, 5], [0, 2], [1, 3], [0, 6]], tray: ['i4h', 'o2', 't1'] })})`);
      await caption(page, 'when every piece fits 😮‍💨'); await W(page, 900);
      await drag(page, 0, 7, 4); await W(page, 1100);
      await drag(page, 1, 5, 0); await W(page, 1200);
      await drag(page, 2, 2, 2); await W(page, 1700);
    },
  },
  // Clearing the last blocks on the board: "Squeaky clean! +300".
  fullclear: {
    save: (s) => { s.buddy = 'mochi'; },
    async play(page) {
      await page.click('#btn-endless'); await W(page, 1800);
      const fill = []; for (let c = 0; c < 6; c++) fill.push([4, c, 1 + (c % 7)]);
      for (let c = 0; c < 6; c++) fill.push([5, c, 1 + ((c + 3) % 7)]);
      await page.evaluate(`(${STAGE})(${JSON.stringify({ clear: true, empty: [], fill, tray: ['o2', 'dot', 'i3h'] })})`);
      await caption(page, 'the most satisfying clear ✨'); await W(page, 1000);
      await drag(page, 0, 4, 6); await W(page, 2200);
    },
  },
  // A Legendary dig: the glow, the reveal and the confetti.
  legendary: {
    save: (s) => { s.bones = 5000; },
    async play(page) {
      await page.click('#btn-gacha'); await W(page, 900);
      await caption(page, 'digging for a legendary pup 🐶'); await W(page, 700);
      await page.evaluate(() => PB_DEV.pull('legendary')); await W(page, 900);
      for (let i = 0; i < 4; i++) { await page.click('.dig-stage', { force: true }).catch(() => {}); await W(page, 420); }
      await W(page, 1200); await caption(page, ''); await W(page, 3200);
    },
  },
  // A max-level pup's power: the comic panel and a Cannonball.
  maxpower: {
    save: (s) => { s.pups.captain = { level: 5, dupes: 0, bond: 400 }; s.buddy = 'captain'; },
    async play(page) {
      await page.click('#btn-endless'); await W(page, 1800);
      await page.evaluate(`(${STAGE})(${JSON.stringify({ empty: [[0, 0], [0, 7], [7, 0], [7, 7], [3, 4], [4, 3]], tray: ['i5h', 'b1', 'o3'] })})`);
      await caption(page, 'max level pups go hard'); await W(page, 900);
      await page.evaluate(() => document.getElementById('btn-power').click()); await W(page, 500);
      const cell = await page.locator('#board .cell').nth(3 * 8 + 3).boundingBox();
      await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2); await W(page, 350);
      await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2); await W(page, 3600);
    },
  },
};

async function record(browser, name, clip, last = true) {
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DPR });
  const errs = []; page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(GAME);
  await page.evaluate((src) => {
    const k = 'pupblast.v1', s = JSON.parse(localStorage.getItem(k));
    s.tutorial = { step: 5, done: true }; s.settings.dev = true; s.settings.devSkipAds = true; s.settings.sound = false;
    s.pups = Object.assign({ mochi: { level: 3, dupes: 0, bond: 300 } }, s.pups);
    new Function('s', src)(s);
    localStorage.setItem(k, JSON.stringify(s));
  }, `(${clip.save.toString()})(s)`);
  await page.reload(); await W(page, 1200);
  await page.addStyleTag({ content: `.dev-btn,#dev-btn,.toast{display:none!important} #app{padding-top:${BAND}px!important}` });

  const dir = path.join(OUT, '.frames-' + name);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    const file = path.join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`);
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
    frames.push({ file, t: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  page.startRecording = async () => { await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: OW, maxHeight: OH, everyNthFrame: 1 }); await W(page, 120); };
  await clip.play(page);
  if (last) { await endCard(page); await W(page, 1800); } else await W(page, 200);
  await cdp.send('Page.stopScreencast');
  await page.close();
  if (errs.length) throw new Error(`${name}: page errors ${errs.join('; ')}`);

  // Frames arrive only when the screen changes: hold each for its real duration, then resample to 30fps.
  const list = frames.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, ((frames[i + 1] || { t: f.t + 1 / 30 }).t - f.t)).toFixed(4)}`).join('\n') + `\nfile '${frames[frames.length - 1].file}'\n`;
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  const out = path.join(PREVIEW ? path.join(OUT, '.preview') : OUT, `pupblast-${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
    '-vf', `fps=30,scale=${OW}:${OH}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-movflags', '+faststart', out]);
  fs.rmSync(dir, { recursive: true, force: true });
  return { out, frames: frames.length };
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
  const browser = await chromium.launch();
  if (PREVIEW) {
    const tmp = path.join(OUT, '.preview');
    fs.mkdirSync(tmp, { recursive: true });
    const order = ['combos', 'maxpower', 'legendary'];
    const parts = [];
    for (const [k, name] of order.entries()) parts.push((await record(browser, name, CLIPS[name], k === order.length - 1)).out);
    await browser.close();
    fs.writeFileSync(path.join(tmp, 'parts.txt'), parts.map((f) => `file '${f}'`).join('\n') + '\n');
    const out = path.join(OUT, 'app-preview-6.9in.mp4');
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'parts.txt'),
      '-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000', '-shortest', '-map', '0:v', '-map', '1:a',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-r', '30', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', out]);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(path.relative(ROOT, out));
    return;
  }
  for (const [name, clip] of Object.entries(CLIPS)) {
    if (only && name !== only) continue;
    const r = await record(browser, name, clip);
    console.log(`${path.relative(ROOT, r.out)}  (${r.frames} frames)`);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
