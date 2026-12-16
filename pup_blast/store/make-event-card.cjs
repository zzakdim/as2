// Renders the Winter Pups In-App Event art (no text) from the game's pup art.
//   PW=$(npm root -g)/playwright node store/make-event-card.cjs
global.window = global; require('../www/js/pups.js');
const P = window.PB.Pups; const { chromium } = require(process.env.PW || 'playwright');
const pup = (id, o) => P.renderPup(P.BY_ID[id], o);
let flakes = ''; let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let k = 0; k < 90; k++) { const s = 6 + rnd() * 18; flakes += `<i style="left:${rnd() * 100}%;top:${rnd() * 100}%;width:${s}px;height:${s}px;opacity:${0.4 + rnd() * 0.6}"></i>`; }
const page = (w, h, layout) => `<html><body style="margin:0;width:${w}px;height:${h}px;overflow:hidden;position:relative;
background:radial-gradient(60% 50% at 50% 45%, #4b5fc4 0%, #2b2a7a 55%, #16133a 100%)">
<style>i{position:absolute;border-radius:50%;background:radial-gradient(circle,#fff 45%,#fff0 72%)} .p{position:absolute} .p svg{width:100%;height:100%}</style>
<div style="position:absolute;left:-10%;right:-10%;bottom:-${h * 0.06}px;height:${h * 0.28}px;background:radial-gradient(60% 70% at 25% 100%,#eef6ff 60%,transparent 62%),radial-gradient(55% 65% at 80% 100%,#dfeeff 60%,transparent 62%)"></div>
${flakes}${layout}</body></html>`;
const card = page(1920, 1080, `<div class="p" style="left:660px;top:150px;width:780px;height:780px">${pup('flurry')}</div>
<div class="p" style="left:290px;top:500px;width:400px;height:400px">${pup('mochi')}</div>
<div class="p" style="left:1380px;top:520px;width:380px;height:380px">${pup('marshmallow')}</div>`);
const detail = page(1080, 1920, `<div class="p" style="left:90px;top:560px;width:900px;height:900px">${pup('flurry')}</div>
<div class="p" style="left:40px;top:1300px;width:420px;height:420px">${pup('mochi')}</div>
<div class="p" style="left:640px;top:1320px;width:400px;height:400px">${pup('marshmallow')}</div>`);
(async () => {
  const b = await chromium.launch();
  for (const [name, html, w, h] of [['event-card-1920x1080', card, 1920, 1080], ['event-details-1080x1920', detail, 1080, 1920]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.setContent(html); await p.screenshot({ path: require('path').join(__dirname, 'events/winter-2026', name + '.png') }); await p.close();
  }
  await b.close();
})();
