// Builds the 6.9" App Store screenshots (1320 x 2868) from the real game:
//   node kindred/store/make_screenshots.js        (English, into screenshots/)
//   node kindred/store/make_screenshots.js es     (Spanish, into screenshots/es/)
// Each shot: a caption on paper, then the game running at 440 x 956 points underneath.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const GAME = 'file://' + path.join(__dirname, '..', 'proto', 'play.html');
const LANG = process.argv[2] || 'en';
const OUT = path.join(__dirname, 'screenshots', LANG === 'en' ? '' : LANG);
const FONTS = path.join(__dirname, '..', 'ios', 'Kindred', 'Web', 'fonts');

// play the solver's moves until `stop(state)` says so
const playUntil = async (p, n, steps) => p.evaluate(async ([n, steps]) => {
  const { Game, E } = window.__kindred;
  await Game.start(n);
  for (let i = 0; i < steps && !E.isWon(Game.st); i++) {
    const r = E.solve({ ...Game.level, trays: Game.st.trays.length }, 80000, Game.st);
    for (const m of E.realMoves(Game.st, r.path[0])) { if (m[0] === 'draw') Game.draw(); else Game.move(m); }
  }
}, [n, steps]);

const SHOTS = [
  { file: '1-play.png', title: 'Sort the words\nthat belong together', sub: 'A calm word game, played like solitaire',
    setup: async (p) => { await playUntil(p, 23, 7); await p.waitForTimeout(1100); } },
  { file: '2-tricky.png', title: 'Clever categories,\ntricky words', sub: 'Is Jupiter a Greek god? Not quite.',
    setup: async (p) => { await p.evaluate(() => { const sv = window.__kindred.Save.get(); sv.settings.xl = false; document.body.classList.remove('xl'); }); await playUntil(p, 29, 400); await p.waitForTimeout(1400); } },
  { file: '3-daily.png', title: 'A new puzzle\nevery day', sub: 'Keep your streak going',
    setup: async (p) => { await p.evaluate(async () => { const { Game, E, Save } = window.__kindred; const sv = Save.get(); document.getElementById('winBg').classList.remove('show'); sv.daily = {}; const t = new Date(); for (let i = 1; i <= 5; i++) { const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); sv.daily[k] = i % 3 ? 2 : 1; } await Game.startDaily(); }); await p.waitForTimeout(1500); await p.evaluate(async () => { const { Game, E } = window.__kindred; for (let i = 0; i < 400 && !E.isWon(Game.st); i++) { const r = E.solve({ ...Game.level, trays: Game.st.trays.length }, 80000, Game.st); for (const m of E.realMoves(Game.st, r.path[0])) { if (m[0] === 'draw') Game.draw(); else Game.move(m); } } }); await p.waitForTimeout(1600); } },
  { file: '4-trips.png', title: 'Take a trip', sub: 'Every level adds to the postcard',
    setup: async (p) => { await p.evaluate(() => { const sv = window.__kindred.Save.get(); sv.unlocked = 26; for (let n = 1; n <= 25; n++) { sv.done[n] = true; } sv.stamps = {}; for (let n = 1; n <= 25; n++) sv.stamps[n] = n % 4 ? 2 : 1; document.getElementById('winBg').classList.remove('show'); window.__kindred.Game.level = null; document.getElementById('tripsBtn').click(); }); await p.waitForTimeout(300); await p.evaluate(() => { document.getElementById('tripList').scrollTop = 980; }); } },
  { file: '5-bigwords.png', title: 'Big, clear words', sub: 'Easy on the eyes, with an extra large setting',
    setup: async (p) => { await p.evaluate(() => { const sv = window.__kindred.Save.get(); sv.settings.xl = true; }); await p.evaluate(() => document.body.classList.add('xl')); await playUntil(p, 33, 10); } },
  { file: '6-fair.png', title: 'No move limits.\nFree undo.', sub: 'Stuck? Hint shows a good next move',
    setup: async (p) => { await p.evaluate(() => { window.__kindred.Save.get().settings.xl = false; document.body.classList.remove('xl'); }); await playUntil(p, 45, 8); await p.evaluate(() => [...document.querySelectorAll('.tool')][1].click()); await p.waitForTimeout(900); } },
  { file: '7-weekly.png', title: 'A themed trip\nevery week', sub: 'Pizza Night, Movie Night, Pet Show and more',
    setup: async (p) => { await p.evaluate(async () => { const { Game, E } = window.__kindred; document.getElementById('winBg').classList.remove('show'); await Game.start(window.Weekly.level('2027-01-04', 1)); for (let i = 0; i < 9 && !E.isWon(Game.st); i++) { const r = E.solve({ ...Game.level, trays: Game.st.trays.length }, 80000, Game.st); for (const m of E.realMoves(Game.st, r.path[0])) { if (m[0] === 'draw') Game.draw(); else Game.move(m); } } }); await p.waitForTimeout(1200); } },
];
// captions in other languages, by file
const CAPTIONS = {
  es: {
    '1-play.png': ['Agrupa las palabras\nque van juntas', 'Un juego de palabras tranquilo, como un solitario'],
    '2-tricky.png': ['Categorías listas,\npalabras trampa', '¿Júpiter es un dios griego? No exactamente.'],
    '3-daily.png': ['Un reto nuevo\ncada día', 'Mantén tu racha'],
    '4-trips.png': ['Sal de viaje', 'Cada nivel añade un dibujo a la postal'],
    '5-bigwords.png': ['Palabras grandes\ny claras', 'Fáciles de leer, con opción extragrande'],
    '6-fair.png': ['Sin límite de jugadas.\nDeshacer gratis.', '¿Atascado? La pista te muestra una buena jugada'],
    '7-weekly.png': ['Un viaje temático\ncada semana', 'Noche italiana, Noche de cine y mucho más'],
  },
};
for (const s of SHOTS) { const c = (CAPTIONS[LANG] || {})[s.file]; if (c) [s.title, s.sub] = c; }

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
  await p.goto(GAME + '?dev' + (LANG === 'en' ? '' : '&lang=' + LANG));
  await p.evaluate(() => { localStorage.clear(); });
  await p.reload();
  // hide the simulated-ad toast and the AD badge text from test runs
  await p.addStyleTag({ content: '.toast{display:none!important} .tool .ad{display:none!important} #remindBtn{display:none!important}' });
  const raw = [];
  for (const s of SHOTS) {
    await s.setup(p);
    await p.waitForTimeout(700);
    const f = path.join(OUT, '_' + s.file);
    await p.screenshot({ path: f });
    raw.push(f);
  }
  // compose: caption band + the shot, scaled into 1320 x 2868
  const c = await b.newPage({ viewport: { width: 1320, height: 2868 } });
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i];
    const img = 'data:image/png;base64,' + fs.readFileSync(raw[i]).toString('base64');
    await c.setContent(`<html><head><style>
      @font-face{font-family:F;font-weight:400 900;src:url(file://${FONTS}/Fraunces.woff2)}
      @font-face{font-family:L;font-weight:400 800;src:url(file://${FONTS}/Literata.woff2)}
      body{margin:0;width:1320px;height:2868px;background:#e9dcc2;overflow:hidden;font-family:L}
      h1{font-family:F;font-weight:800;font-size:112px;line-height:1.02;color:#23222b;margin:150px 90px 0;white-space:pre-line;letter-spacing:-1px}
      p{font-size:52px;color:#5b5664;margin:34px 90px 0;font-style:italic}
      .ph{position:absolute;left:150px;top:640px;width:1020px;height:2216px;border-radius:72px;overflow:hidden;border:10px solid #23222b;box-shadow:0 30px 60px rgba(35,34,43,.25)}
      .ph img{width:100%;display:block}
      </style></head><body><h1>${s.title}</h1><p>${s.sub}</p><div class="ph"><img src="${img}"></div></body></html>`);
    await c.waitForTimeout(400);
    await c.screenshot({ path: path.join(OUT, s.file.replace('.png', '.jpg')), type: 'jpeg', quality: 90 });
    fs.unlinkSync(raw[i]);
  }
  await b.close();
  console.log('wrote', SHOTS.map((s) => s.file.replace('.png', '.jpg')).join(', '));
})();
