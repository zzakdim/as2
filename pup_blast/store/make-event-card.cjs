// Renders an In-App Event's art (no text) from the game's pup art.
//   PW=$(npm root -g)/playwright node store/make-event-card.cjs [winter|love]
global.window = global; require('../www/js/pups.js');
const P = window.PB.Pups; const { chromium } = require(process.env.PW || 'playwright');
const pup = (id, o) => P.renderPup(P.BY_ID[id], o);
const THEMES = {
  // Winter Pups: Flurry in the snow, with Mochi and Marshmallow.
  winter: { dir: 'winter-2026', star: 'flurry', left: 'mochi', right: 'marshmallow',
    bg: 'radial-gradient(60% 50% at 50% 45%, #4b5fc4 0%, #2b2a7a 55%, #16133a 100%)',
    ground: 'radial-gradient(60% 70% at 25% 100%,#eef6ff 60%,transparent 62%),radial-gradient(55% 65% at 80% 100%,#dfeeff 60%,transparent 62%)',
    bit: (s, o) => `<i style="width:${s}px;height:${s}px;opacity:${o};border-radius:50%;background:radial-gradient(circle,#fff 45%,#fff0 72%)"></i>` },
  // Puppy Love: Cupid among floating hearts, with Mochi and Marshmallow.
  love: { dir: 'love-2027', star: 'cupid', left: 'mochi', right: 'marshmallow',
    bg: 'radial-gradient(60% 50% at 50% 45%, #e0577f 0%, #a8336a 55%, #4a1233 100%)',
    ground: 'radial-gradient(60% 70% at 25% 100%,#ffd3e1 60%,transparent 62%),radial-gradient(55% 65% at 80% 100%,#ffc2d6 60%,transparent 62%)',
    bit: (s, o, k) => `<i style="width:${s * 1.6}px;height:${s * 1.6}px;opacity:${o}"><svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.9 1.3 5.3 3.2 1.4-1.9 3.1-3.2 5.3-3.2 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill="${['#ffffff', '#ffc2d6', '#ff8fb3'][k % 3]}"/></svg></i>` },
};
const th = THEMES[process.argv[2] || 'winter'];
if (!th) throw new Error('theme: winter or love');
let bits = ''; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let k = 0; k < 90; k++) { const s = 6 + rnd() * 18; const x = rnd() * 100, y = rnd() * 100; bits += th.bit(s, 0.4 + rnd() * 0.6, k).replace('<i style="', `<i style="position:absolute;left:${x}%;top:${y}%;`); }
const page = (w, h, layout) => `<html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;position:relative;background:${th.bg}">
<style>.p{position:absolute} .p svg{width:100%;height:100%}</style>
<div style="position:absolute;left:-10%;right:-10%;bottom:-${h * 0.06}px;height:${h * 0.28}px;background:${th.ground}"></div>
${bits}${layout}</body></html>`;
const card = page(1920, 1080, `<div class="p" style="left:660px;top:150px;width:780px;height:780px">${pup(th.star)}</div>
<div class="p" style="left:290px;top:500px;width:400px;height:400px">${pup(th.left)}</div>
<div class="p" style="left:1380px;top:520px;width:380px;height:380px">${pup(th.right)}</div>`);
const detail = page(1080, 1920, `<div class="p" style="left:90px;top:560px;width:900px;height:900px">${pup(th.star)}</div>
<div class="p" style="left:40px;top:1300px;width:420px;height:420px">${pup(th.left)}</div>
<div class="p" style="left:640px;top:1320px;width:400px;height:400px">${pup(th.right)}</div>`);
(async () => {
  const b = await chromium.launch();
  const out = require('path').join(__dirname, 'events', th.dir);
  require('fs').mkdirSync(out, { recursive: true });
  for (const [name, html, w, h] of [['event-card-1920x1080', card, 1920, 1080], ['event-details-1080x1920', detail, 1080, 1920]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.screenshot({ path: require('path').join(out, name + '.png') }); await p.close();
  }
  await b.close();
})();
