/* AS1 Softworks intro: the studio logo launch, played once per app launch on top of the game.
   GENERATED from shipping-kit/as1-intro/as1-intro.src.js by build.mjs. Edit the source there, then run
   `node shipping-kit/as1-intro/build.mjs` to refresh every game's copy.

   Load it as the first thing in <body>. It covers the game at once, plays the launch (about 4 s, tap to skip),
   then fades out and removes itself. The game boots underneath as usual.
   Skipped for automated browsers (navigator.webdriver: tests and screenshot tools), with ?nointro in the URL,
   and after a reload in the same session. Reduce Motion shows the still logo instead of the launch.
   Games can wait for it: AS1Intro.done.then(...) or the window event "as1-intro-done". */
(function () {
  var resolveDone;
  var done = new Promise(function (r) { resolveDone = r; });
  window.AS1Intro = { done: done };
  function finishNow() { resolveDone(); try { window.dispatchEvent(new Event('as1-intro-done')); } catch (e) {} }

  var seen = false;
  try { seen = sessionStorage.getItem('as1-intro') === '1'; } catch (e) {}
  var canvas = document.createElement('canvas');
  if (navigator.webdriver || /[?&]nointro\b/.test(location.search) || seen || !canvas.getContext) { finishNow(); return; }
  try { sessionStorage.setItem('as1-intro', '1'); } catch (e) {}

  var SHEET = 'data:image/png;base64,__SHEET__';
  var FW = 140, FH = 250, COLS = 8, N = 56;               // 56 frames of 140x250 art pixels; frame 0 is the logo
  var DUR = [0];                                          // per-frame ms, from the launch GIF
  for (var i = 1; i < N - 1; i++) DUR.push(i === 9 ? 200 : 50);
  DUR.push(0);
  var LAUNCH = DUR.reduce(function (a, b) { return a + b; }, 0);
  var FADE_IN = 350, HOLD = 800, END_HOLD = 250, FADE_OUT = 350, STILL = 1200;
  var reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var total = reduced ? FADE_IN + STILL : FADE_IN + HOLD + LAUNCH + END_HOLD;

  var wrap = document.createElement('div');
  wrap.setAttribute('aria-label', 'AS1 Softworks');
  wrap.setAttribute('role', 'img');
  wrap.style.cssText = 'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;background:#000;' +
    'display:flex;align-items:center;justify-content:center;transition:opacity ' + FADE_OUT + 'ms linear;' +
    'touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent';
  canvas.width = FW; canvas.height = FH;
  canvas.style.cssText = 'image-rendering:pixelated;image-rendering:crisp-edges';
  wrap.appendChild(canvas);
  (document.body || document.documentElement).appendChild(wrap);
  var ctx = canvas.getContext('2d');

  function fit() {  // biggest whole-number pixel scale that fits the screen, so the pixels stay crisp
    var dpr = window.devicePixelRatio || 1;
    var s = Math.max(1, Math.floor(Math.min(innerWidth * 0.85 * dpr / FW, innerHeight * 0.7 * dpr / FH))) / dpr;
    canvas.style.width = (FW * s) + 'px'; canvas.style.height = (FH * s) + 'px';
  }
  fit();
  window.addEventListener('resize', fit);

  function frameAt(t) {
    var a = Math.min(1, t / FADE_IN), f = 0, dx = 0, dy = 0;
    if (!reduced) {
      var u = t - FADE_IN - HOLD;
      if (u > 0) { f = 1; while (f < N - 1 && u >= DUR[f]) { u -= DUR[f]; f++; } }
      if (f >= 9 && f <= 22) { var k = Math.floor(t / 40); dx = (k % 3) - 1; dy = ((k >> 1) % 2) ? 0 : (f < 16 ? 1 : 0); }  // ignition rumble
    }
    return { f: f, dx: dx, dy: dy, a: a };
  }

  var img = new Image(), t0 = null, over = false;
  function draw(st) {
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, FW, FH);
    ctx.globalAlpha = st.a;
    ctx.drawImage(img, (st.f % COLS) * FW, Math.floor(st.f / COLS) * FH, FW, FH, st.dx, st.dy, FW, FH);
  }
  function finish() {
    if (over) return;
    over = true;
    wrap.style.opacity = '0';
    finishNow();
    setTimeout(function () { window.removeEventListener('resize', fit); if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, FADE_OUT + 50);
  }
  function tick() {
    if (over) return;
    var now = performance.now();
    if (t0 === null) t0 = now;
    var t = now - t0;
    draw(frameAt(t));
    if (t >= total) finish(); else requestAnimationFrame(tick);
  }
  // a tap skips; it stops here so it never reaches the game underneath
  function skip(e) { e.preventDefault(); e.stopPropagation(); finish(); }
  wrap.addEventListener('pointerdown', skip);
  wrap.addEventListener('touchstart', skip, { passive: false });
  wrap.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });
  img.onload = function () { requestAnimationFrame(tick); };
  img.onerror = finish;
  img.src = SHEET;
  setTimeout(finish, total + 3000);  // never leave the game covered, even if frames stall
})();
