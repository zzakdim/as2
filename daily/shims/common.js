// Loaded in every game on the daily page, before the game's own scripts.
// The hub (daily/hub/app.js) shows each game in a frame. The game opens straight on today's puzzle, or on a short
// practice (#learn), and every way out of the puzzle leads back to the hub instead of the rest of the game.
// Results are not sent anywhere: the hub reads them from each game's own save in this browser.
window.Today = {
  mode: location.hash === '#learn' ? 'learn' : 'play',
  open: null, // (mode) => start; set by the game's shim
  hidden: null, shown: null, // called when the hub hides a game that is still going, and when it brings it back
  seed(key, fill) { // put starting values into a game's save before the game reads it
    try { const d = JSON.parse(localStorage.getItem(key) || '{}') || {}; fill(d); localStorage.setItem(key, JSON.stringify(d)); } catch (e) { /* no storage: the game starts fresh */ }
  },
  exit(finished) { // finished: nothing left to come back to, so the hub can drop the frame
    if (parent !== window) parent.postMessage({ today: 'exit', finished: !!finished }, '*'); else location.href = '../index.html';
  },
};
addEventListener('message', (e) => {
  if (e.source !== parent || !e.data) return;
  if (e.data.today === 'hide' && Today.hidden) Today.hidden();
  if (e.data.today !== 'show') return;
  if (Today.shown) Today.shown();
  if (Today.open && e.data.mode !== Today.mode) { Today.mode = e.data.mode; Today.open(Today.mode); }
});
