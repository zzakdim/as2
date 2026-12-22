// Mog-off share cards: draws a picture of a win (the winner glowing up front, the mogged rival behind) and opens the
// phone's share sheet with it. In the iOS app this uses the Share and Filesystem plugins; in a browser it uses the
// Web Share API where there is one. share() never throws and resolves { completed, unavailable }.
(function (root) {
  'use strict';

  const W = 1080, H = 1350; // 4:5 fits Messages, Instagram and most feeds
  const INK = '#fff7ec', MUTED = '#bdb4ec';
  const DISPLAY = "'Fredoka', 'Arial Rounded MT Bold', sans-serif";

  function plugins() {
    const cap = root.Capacitor;
    if (!cap || !cap.isNativePlatform || !cap.isNativePlatform() || !cap.Plugins) return null;
    const { Share, Filesystem } = cap.Plugins;
    return Share ? { Share, Filesystem } : null;
  }

  function svgImage(svg) {
    const src = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    return new Promise((resolve, reject) => {
      const img = new root.Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    });
  }

  // Shrinks the font until the text fits on at most `lines` lines.
  function fit(ctx, text, maxW, size, weight, lines) {
    for (let s = size; s >= size * 0.5; s -= 2) {
      ctx.font = `${weight} ${s}px ${DISPLAY}`;
      const out = []; let line = '';
      for (const w of text.split(/\s+/)) {
        const next = line ? line + ' ' + w : w;
        if (ctx.measureText(next).width <= maxW || !line) line = next; else { out.push(line); line = w; }
      }
      if (line) out.push(line);
      if (out.length <= lines && out.every((l) => ctx.measureText(l).width <= maxW)) return { size: s, lines: out };
    }
    return { size: size * 0.5, lines: [text] };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // opts: { hero (svg), rival (svg, optional), kicker, kickerColor, headline, sub, stamp }
  async function card(opts) {
    const doc = root.document;
    const canvas = doc.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const accent = opts.kickerColor || '#ffd04a';
    try { await Promise.all(['700 80px Fredoka', '600 40px Fredoka'].map((f) => doc.fonts.load(f))); } catch (e) { /* fallbacks */ }

    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#3a2a8a'); bg.addColorStop(0.55, '#1b1640'); bg.addColorStop(1, '#120e2e');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = 560;
    // Sunburst and glow behind the winner.
    ctx.save(); ctx.translate(cx - (opts.rival ? 90 : 0), cy);
    for (let k = 0; k < 18; k++) {
      ctx.rotate((Math.PI * 2) / 18);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-60, -1000); ctx.lineTo(60, -1000); ctx.closePath();
      ctx.fillStyle = k % 2 ? 'rgba(255,208,74,.07)' : 'rgba(255,143,171,.05)'; ctx.fill();
    }
    ctx.restore();
    const glow = ctx.createRadialGradient(cx - (opts.rival ? 90 : 0), cy, 20, cx, cy, 520);
    glow.addColorStop(0, 'rgba(255,208,74,.35)'); glow.addColorStop(1, 'rgba(255,208,74,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

    // The mogged rival stands small and dim at the back; the winner big in front.
    try {
      if (opts.rival) {
        const r = await svgImage(opts.rival);
        ctx.globalAlpha = 0.75;
        ctx.drawImage(r, 600, 330, 420, 540);
        ctx.globalAlpha = 1;
      }
      const h = await svgImage(opts.hero);
      const hw = opts.rival ? 640 : 720;
      ctx.drawImage(h, (opts.rival ? cx - 90 : cx) - hw / 2, 130, hw, hw * 180 / 140);
    } catch (e) { /* the card still works without art */ }

    if (opts.stamp) {
      ctx.save(); ctx.translate(840, 330); ctx.rotate(0.22);
      ctx.font = `700 58px ${DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const sw = ctx.measureText(opts.stamp).width + 50;
      ctx.lineWidth = 7; ctx.strokeStyle = '#ff6b6b'; roundRect(ctx, -sw / 2, -44, sw, 88, 14); ctx.stroke();
      ctx.fillStyle = '#ff6b6b'; ctx.fillText(opts.stamp, 0, 3);
      ctx.restore();
    }

    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Lay the text out from the footer up, so a two-line headline pushes it up instead of into the logo.
    const head = fit(ctx, opts.headline, W - 120, 78, 700, 2);
    const textH = (opts.kicker ? 92 : 0) + head.lines.length * head.size * 1.08 + (opts.sub ? 50 : 0);
    let y = Math.min(1000, H - 150 - textH + 32);
    if (opts.kicker) {
      ctx.font = `700 36px ${DISPLAY}`;
      const kt = opts.kicker.toUpperCase(), kw = ctx.measureText(kt).width + 64;
      ctx.fillStyle = accent; roundRect(ctx, cx - kw / 2, y - 32, kw, 64, 32); ctx.fill();
      ctx.fillStyle = '#1b1640'; ctx.fillText(kt, cx, y + 2);
      y += 92;
    }
    ctx.font = `700 ${head.size}px ${DISPLAY}`;
    head.lines.forEach((l, k) => {
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillText(l, cx, y + k * head.size * 1.08 + 6);
      ctx.fillStyle = INK; ctx.fillText(l, cx, y + k * head.size * 1.08);
    });
    y += head.lines.length * head.size * 1.08;
    if (opts.sub) {
      const sub = fit(ctx, opts.sub, W - 160, 38, 600, 1);
      ctx.font = `600 ${sub.size}px ${DISPLAY}`; ctx.fillStyle = MUTED; ctx.fillText(sub.lines[0], cx, y + 4);
    }

    // Footer: the game's logo.
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fillRect(0, H - 120, W, 120);
    ctx.font = `700 64px ${DISPLAY}`; ctx.textAlign = 'left';
    const a = 'Mog', b = 'glets', aw = ctx.measureText(a).width, tw = aw + ctx.measureText(b).width, x0 = cx - tw / 2;
    ctx.fillStyle = '#8a5a00'; ctx.fillText(a, x0, H - 56); ctx.fillStyle = '#7a2c48'; ctx.fillText(b, x0 + aw, H - 56);
    ctx.fillStyle = '#ffd04a'; ctx.fillText(a, x0, H - 61); ctx.fillStyle = '#ff8fab'; ctx.fillText(b, x0 + aw, H - 61);
    return canvas.toDataURL('image/png');
  }

  // { title, text, image (PNG data URL) }.
  async function share({ title, text, image }) {
    const native = plugins();
    try {
      if (native) {
        const files = [];
        if (image && native.Filesystem) {
          const written = await native.Filesystem.writeFile({ path: 'mogglets-card.png', data: image.split(',')[1], directory: 'CACHE' });
          files.push(written.uri);
        }
        await native.Share.share({ title, text, files: files.length ? files : undefined, dialogTitle: title });
        return { completed: true };
      }
      const nav = root.navigator;
      if (nav && nav.share) {
        const data = { title, text };
        if (image && nav.canShare) {
          const blob = await (await root.fetch(image)).blob();
          const file = new root.File([blob], 'mogglets-card.png', { type: 'image/png' });
          if (nav.canShare({ files: [file] })) data.files = [file];
          else return { completed: false, unavailable: true }; // text-only sharing would lose the card: show it to save
        }
        await nav.share(data);
        return { completed: true };
      }
      return { completed: false, unavailable: true };
    } catch (e) {
      return { completed: false, error: String((e && e.message) || e) };
    }
  }

  root.MG = root.MG || {};
  root.MG.Share = { card, share };
})(typeof globalThis !== 'undefined' ? globalThis : this);
