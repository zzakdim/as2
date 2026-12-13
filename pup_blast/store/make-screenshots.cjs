// Renders App Store screenshots (6.9" iPhone, 1320x2868) from the real game, with a caption on top.
//   PW=$(npm root -g)/playwright node store/make-screenshots.cjs
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PW || 'playwright');

const GAME = 'file://' + path.resolve(__dirname, '../www/index.html');
// SHOT_LANG=de (or es, pt, fr, ja, ko, id) plays the game in that language and captions it to match;
// those land in screenshots/<App Store locale>/. Without it: English, in screenshots/.
const LANG = process.env.SHOT_LANG || 'en';
const LOCALE = { en: '', de: 'de-DE', es: 'es-MX', pt: 'pt-BR', fr: 'fr-FR', ja: 'ja', ko: 'ko', id: 'id' }[LANG];
if (LOCALE === undefined) throw new Error(`No captions for SHOT_LANG=${LANG}`);
const OUT = path.join(__dirname, 'screenshots', LOCALE);
fs.mkdirSync(OUT, { recursive: true });

// A save that looks like a player a week in: some pups, stars on the map, bones to spend.
function seed(s) {
  s.tutorial = { step: 5, done: true };
  s.settings.lang = LANG_; s.settings.dev = true; s.settings.devSkipAds = true; s.settings.devStarter = true; // tools for staging (the DEV tab is hidden below); starter-only keeps the seeded pups
  s.bones = 2450;
  const owned = { mochi: [3, 'common', 260], biscuit: [2], pudding: [2], noodle: [1], peanut: [2], waffles: [1], bean: [1], muffin: [2], sprout: [2], clover: [1], domino: [1], scoop: [1], captain: [2], disco: [1], sunny: [1] };
  s.pups = {};
  for (const [id, [lv, , bond]] of Object.entries(owned)) s.pups[id] = { level: lv, dupes: 1, bond: bond || 0 };
  s.buddy = 'mochi';
  const stars = [3, 3, 3, 2, 3, 3, 2, 3, 3, 2, 3, 2, 3, 1, 2, 3, 2, 2, 1, 2, 2, 1, 2, 1];
  s.levels = {};
  stars.forEach((st, k) => { s.levels[`w1-${String(k + 1).padStart(2, '0')}`] = { stars: st, best: 1000 + k * 120 }; });
  s.gifts = { 'w1-20': true };
  return s;
}

// The game's own font files, inlined so the caption page needs no network.
const font = (f) => 'data:font/woff2;base64,' + fs.readFileSync(path.join(__dirname, '../www/fonts', f)).toString('base64');
const FONTS = `@font-face{font-family:Fredoka;font-weight:300 700;src:url(${font('fredoka-latin.woff2')}) format('woff2')}
  @font-face{font-family:Nunito;font-weight:500 800;src:url(${font('nunito-latin.woff2')}) format('woff2')}`;

const FILES = ['1-play', '2-dig', '3-kennel', '4-map', '5-worlds'];
// [title, subtitle] per screenshot, in FILES order.
const CAPTIONS = {
  en: [['Block puzzle with puppies!', 'Clear lines with a cute dog by your side'], ['Collect 27 cute dogs', 'Corgis, pugs, huskies and more'],
    ['Build your pack', 'Level up pups and grow your bond'], ['200 levels, 5 worlds', 'From the Living Room to the Backyard'], ['Squirrels & a Leaf Blower', 'New surprises in every world']],
  de: [['Blockpuzzle mit Welpen!', 'Räum Reihen ab, mit einem süßen Hund an deiner Seite'], ['Sammle 27 süße Hunde', 'Corgis, Möpse, Huskys und mehr'],
    ['Bau dein Rudel auf', 'Level deine Welpen auf und stärke eure Bindung'], ['200 Level, 5 Welten', 'Vom Wohnzimmer bis zum Herbstgarten'], ['Eichhörnchen & Laubbläser', 'Neue Überraschungen in jeder Welt']],
  es: [['¡Puzzle de bloques con perritos!', 'Limpia líneas con un perrito a tu lado'], ['Colecciona 27 perritos', 'Corgis, pugs, huskies y más'],
    ['Arma tu manada', 'Sube de nivel a tus perritos y su vínculo'], ['200 niveles, 5 mundos', 'De la Sala al Patio de Otoño'], ['Ardillas y un Soplador', 'Sorpresas nuevas en cada mundo']],
  pt: [['Quebra-cabeça com cãezinhos!', 'Limpe linhas com um cãozinho ao seu lado'], ['Colecione 27 cãezinhos', 'Corgis, pugs, huskies e mais'],
    ['Monte sua matilha', 'Suba o nível dos cãezinhos e o vínculo'], ['200 fases, 5 mundos', 'Da Sala ao Quintal de Outono'], ['Esquilos e um Soprador', 'Surpresas novas em cada mundo']],
  fr: [['Puzzle de blocs avec des chiots\u00a0!', 'Efface des lignes avec un chien trop mignon'], ['Collectionne 27 chiens', 'Corgis, carlins, huskies et plus'],
    ['Forme ta meute', 'Fais monter tes chiots de niveau'], ['200 niveaux, 5 mondes', 'Du Salon au Jardin d’automne'], ['Écureuils et Souffleur', 'Des surprises dans chaque monde']],
  ja: [['子犬とブロックパズル！', 'かわいいワンちゃんとラインを消そう'], ['かわいい犬を27匹集めよう', 'コーギー、パグ、ハスキーなど'],
    ['自分のチームを作ろう', '子犬をレベルアップして絆を深めよう'], ['200ステージ・5ワールド', 'リビングから秋の裏庭まで'], ['リスとリーフブロワー', 'ワールドごとに新しい驚き']],
  ko: [['강아지 블록 퍼즐!', '귀여운 강아지와 줄을 지워요'], ['귀여운 강아지 27마리 수집', '코기, 퍼그, 허스키 등'],
    ['나만의 무리를 만들어요', '강아지 레벨을 올리고 유대를 키워요'], ['200개 레벨, 5개 월드', '거실부터 가을 뒷마당까지'], ['다람쥐와 낙엽 송풍기', '월드마다 새로운 놀라움']],
  id: [['Puzzle balok dengan anak anjing!', 'Hapus baris bersama anjing lucu'], ['Koleksi 27 anjing lucu', 'Corgi, pug, husky, dan lainnya'],
    ['Bangun kawananmu', 'Naikkan level anak anjing dan ikatanmu'], ['200 level, 5 dunia', 'Dari Ruang Tamu ke Halaman Musim Gugur'], ['Tupai & Peniup Daun', 'Kejutan baru di setiap dunia']],
};
// Japanese and Korean have no Fredoka glyphs: smaller titles that never break mid-word.
const CJK = LANG === 'ja' || LANG === 'ko';
const SHOTS = FILES.map((file, k) => ({ file, title: CAPTIONS[LANG][k][0], sub: CAPTIONS[LANG][k][1] }));

(async () => {
  const browser = await chromium.launch();
  const game = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  const hide = '.dev-btn{display:none!important} .toast{display:none!important}';
  async function boot() {
    await game.goto(GAME);
    await game.evaluate((seedSrc) => {
      const seed = new Function('return ' + seedSrc)();
      const k = 'pupblast.v1';
      localStorage.setItem(k, JSON.stringify(seed(JSON.parse(localStorage.getItem(k)))));
    }, seed.toString().replace('LANG_', JSON.stringify(LANG)));
    await game.reload();
    await game.waitForTimeout(1200);
    // Close the Daily Treats calendar (or any other welcome sheet) so it doesn't cover the screen.
    for (let k = 0; k < 2; k++) {
      await game.evaluate(() => { const m = document.querySelector('#modal'); if (m && !m.hidden) { const b = m.querySelector('button'); if (b) b.click(); } });
      await game.waitForTimeout(900);
    }
    await game.evaluate(() => { const m = document.querySelector('#modal'); if (m) m.hidden = true; });
    await game.addStyleTag({ content: hide });
    await game.waitForTimeout(600);
  }
  const bb = async () => game.locator('#board').boundingBox();
  // Drags tray pieces onto the board, filling from the bottom up, `n` times.
  async function play(n) {
    for (let m = 0; m < n; m++) {
      const box = await bb();
      const pitch = (box.width - 12 + 3) / 8;
      let placed = false;
      const slots = await game.$$('#tray .slot');
      for (let s = 0; s < 3 && !placed; s++) {
        if (!(await slots[s].$('.piece'))) continue;
        const sb = await slots[s].boundingBox();
        for (let r = 7; r >= 0 && !placed; r--) for (let c = 0; c < 8 && !placed; c++) {
          await game.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
          await game.mouse.down();
          const g = await game.evaluate(() => { const el = document.querySelector('.piece.ghost'); if (!el) return null; const r = el.getBoundingClientRect(); return { w: r.width, h: r.height }; });
          if (!g) { await game.mouse.up(); break; }
          const lift = Math.max(pitch * 1.4, 56);
          await game.mouse.move(box.x + 6 + c * pitch + g.w / 2, box.y + 6 + r * pitch + g.h + 3 + lift - pitch / 2);
          placed = await game.evaluate(() => document.querySelectorAll('#board .preview').length > 0);
          await game.mouse.up();
        }
      }
      await game.waitForTimeout(450);
    }
  }
  async function openLevel(world, id) {
    await game.click('#btn-play'); await game.waitForTimeout(300);
    await game.click(`.world-card[data-world="${world}"]`); await game.waitForTimeout(900);
    await game.click(`[data-level="${id}"]`, { force: true }); await game.waitForTimeout(250);
    await game.click('[data-act="play"]'); await game.waitForTimeout(1900); // title card, then the board
    // Step through a first-time mechanic tip (it dims the board) so the shot shows plain play.
    for (let k = 0; k < 4 && await game.isVisible('#coach .coach-next'); k++) { await game.click('#coach .coach-next'); await game.waitForTimeout(500); }
  }
  const raw = {};
  const snap = async (name) => { raw[name] = path.join(OUT, `raw-${name}.png`); await game.waitForTimeout(1400);
    for (let k = 0; k < 4 && await game.isVisible('#coach .coach-next'); k++) { await game.click('#coach .coach-next'); await game.waitForTimeout(700); } await game.screenshot({ path: raw[name] }); };

  // 1. Gameplay: a Living Room level a few moves in.
  // Retry until the tray is full and the "No room!" prompt isn't up: a game in full swing, not a stuck one.
  for (let tries = 0; tries < 6; tries++) {
    await boot(); await openLevel('w1', 'w1-11'); await play(5);
    for (let k = 0; k < 6 && (await game.$$('#tray .piece')).length < 3; k++) await play(1); // a full tray looks better
    const stuck = await game.evaluate(() => document.body.innerText.includes(window.PB.I18N.t('No room!').replace('!', '')));
    if (!stuck && (await game.$$('#tray .piece')).length === 3) break;
  }
  await snap('1-play');
  // 2. A dig: force a legendary reveal.
  // The legendary is random; retry until it's Sunny the golden retriever, who reads as "cute dog" at a glance.
  for (let tries = 0; tries < 8; tries++) {
    await boot(); await game.click('#btn-gacha'); await game.waitForTimeout(300);
    await game.addStyleTag({ content: hide });
    await game.evaluate(() => document.querySelector('#dev-btn').click());
    await game.click('[data-dev="pull-legendary"]');
    await game.waitForTimeout(600);
    for (let i = 0; i < 8; i++) { await game.click('.dig-stage', { force: true }).catch(() => {}); await game.waitForTimeout(260); }
    await game.waitForTimeout(3200);
    if (await game.evaluate(() => document.body.innerText.includes('Sunny'))) break;
  }
  await snap('2-dig');
  // 3. Kennel.
  await boot(); await game.click('#btn-kennel'); await game.waitForTimeout(500); await snap('3-kennel');
  // 4. The worlds.
  await boot(); await game.click('#btn-play'); await game.waitForTimeout(500); await snap('4-map');
  // 5. Autumn Backyard with the Leaf Blower and a squirrel.
  await boot(); await openLevel('w5', 'w5-20'); await play(3); await snap('5-worlds');

  // Compose: caption on top, the game below in a rounded frame.
  const shot = await browser.newPage({ viewport: { width: 440, height: 956 }, deviceScaleFactor: 3 });
  for (const s of SHOTS) {
    const img = 'data:image/png;base64,' + fs.readFileSync(raw[s.file]).toString('base64');
    await shot.setContent(`<!doctype html><html><head>
      <style>${FONTS}</style>
      <style>
        html,body{margin:0;width:440px;height:956px;overflow:hidden;background:radial-gradient(120% 70% at 50% 0%,#4a3fa8 0%,#2c2763 45%,#1f1b45 100%)}
        h1{margin:58px 24px 6px;text-align:center;color:#fff7ec;font:700 34px/1.05 'Fredoka',sans-serif}
        ${CJK ? 'h1{font-size:28px;line-height:1.2;word-break:keep-all} p{word-break:keep-all}' : ''}
        p{margin:0 28px;text-align:center;color:#ffd0dc;font:700 17px/1.3 Nunito,sans-serif}
        .phone{position:absolute;left:50%;top:190px;width:356px;transform:translateX(-50%);border-radius:44px;overflow:hidden;
          box-shadow:0 0 0 7px #120f2c,0 0 0 9px #4a3fa8,0 24px 50px rgba(0,0,0,.45)}
        .phone img{display:block;width:100%}
      </style></head><body><h1>${s.title}</h1><p>${s.sub}</p><div class="phone"><img src="${img}"></div></body></html>`);
    await shot.waitForTimeout(700);
    // English stays PNG; the language sets are JPEG (quality 92) so seven of them don't bloat the repo.
    await shot.screenshot(LOCALE ? { path: path.join(OUT, `${s.file}.jpg`), type: 'jpeg', quality: 92 } : { path: path.join(OUT, `${s.file}.png`) });
    fs.unlinkSync(raw[s.file]);
  }
  await browser.close();
  console.log('wrote', SHOTS.length, 'screenshots to', OUT);
})();
