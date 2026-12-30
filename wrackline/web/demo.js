/* What only the web demo has: one button to play, a stop after three castles, and the way to the App Store.
   scripts/build-web.mjs adds it after main.js. The game itself is unchanged; this watches its screens and presses its buttons. */
{
const $ = id => document.getElementById(id), LAST = 3, PRE = 'crabweb.', G = window.Wrackline;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const pic = (c, k) => { const e = el('canvas'); e.width = c.width; e.height = c.height; e.getContext('2d').drawImage(c, 0, 0); e.style.width = c.width * k + 'px'; e.setAttribute('aria-hidden', 'true'); return e; };
const read = k => { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch { return null; } }, drop = k => { try { localStorage.removeItem(PRE + k); } catch { /* blocked */ } };
const track = (e, p) => { try { DemoStats.track(e, p || {}); } catch { /* never break the game */ } };
const castles = n => `${n} ${n === 1 ? 'castle' : 'castles'}`;

/* Every way to the App Store counts as a tap from its own place. */
for (const a of document.querySelectorAll('a.store')) a.addEventListener('click', () => { track('store_tap', { place: a.dataset.place, level: G.s.run ? G.s.run.level : 0 }); try { DemoStats.flush(true); } catch { /* offline */ } });
$('vsNo').before($('vsStore')); $('build').after($('pzStore'));

/* ---------- the end: after the third castle, or when yours falls ---------- */
const end = $('end'), under = ['take', 'stall', 'vs', 'over', 'title'];
function finish(won) {
  if (!end.hidden) return; const n = won ? LAST : Math.max(0, (G.s.run ? G.s.run.level : 1) - 1);
  $('endT').textContent = won ? 'Mudge is next!' : 'Your castle washed away';
  $('endP').textContent = won ? `You beat ${castles(LAST)}, and that is the whole demo. Mudge the boss holds level 4 in the full game.` : `${n ? `You beat ${castles(n)}. ` : ''}Every run brings different creatures and opponents.`;
  $('endArt').replaceChildren(pic(Art.sprite(won ? 'bmudge' : 'nipper', won ? 1 : 0, 0, won), 2.67));
  $('endAgain').textContent = won ? 'Play the demo again' : 'Try again'; end.classList.toggle('lost', !won);
  for (const id of under) $(id).inert = true;
  end.hidden = false; end.classList.add('calm'); setTimeout(() => end.classList.remove('calm'), 650); end.focus({ preventScroll: true }); track('demo_end', { won, beaten: n, _value: n });
}
/* A new guided run, through the game's own "Set up a new run" when one is still waiting. */
function again() {
  Sound.boot(); Sound.play('tap'); try { localStorage.setItem(PRE + 'lesson', 'true'); } catch { /* the hints stay off */ } drop('runs');
  for (const id of under) $(id).inert = false; end.hidden = true; track('demo_again');
  if (!$('take').hidden || !$('vs').hidden || !$('stall').hidden) $('vsNo').click(); // back to the title
  if (read('run')) { $('runNew').click(); if (!/^Keep/.test($('runNew').textContent)) $('runNew').click(); }
  $('runGo').click(); drop('runs');
}
$('endAgain').onclick = again;
$('nU').textContent = Run.UNIT_KEYS.length; $('nC').textContent = Run.CHARM_KEYS.length; $('nP').textContent = Object.keys(Run.CAPTAINS).length;
if (!/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) document.body.dataset.phone = 'other';

function look() {
  const s = G.s, up = id => !$(id).hidden; if (!end.hidden || !s || !s.run) return;
  if (up('over')) { if (!$('over').dataset.mid) finish(false); return; }
  if (s.run.level > LAST) { if (up('take') || up('stall') || up('vs')) finish(true); return; }
  if (up('vs') && s.run.level === 1) $('vsGo').click(); // the first opponent needs no introduction
}
const eye = new MutationObserver(look); for (const id of ['take', 'stall', 'vs', 'over']) eye.observe($(id), { attributes: true, attributeFilter: ['hidden', 'data-mid'] });

/* The menu is always the first-time one: a single button. A demo that is already over shows its end again. */
$('toRun').addEventListener('click', e => {
  drop('runs'); const run = read('run'); if (run && run.s && run.s.run && run.s.run.level > LAST) { e.stopImmediatePropagation(); finish(true); }
}, true);
}
