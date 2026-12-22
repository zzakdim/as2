// The "War camp" set: drums, lute, horn, steel. Sounds are in sounds.js, played by soundbox.js.
(function (root) {
'use strict';
const box = root.SoundBox && root.SOUND_DATA ? root.SoundBox(root.SOUND_DATA, {music: 0.7}) : null;
// a crowded battle must not turn into noise: the least time between two of the same sound
const GAP = {hit: 0.09, arrow: 0.08, kill: 0.07, heavy: 0.11, fall: 0.12, coin: 0.08, slam: 0.15, volley: 0.12, leak: 0.2, heal: 0.4, burrow: 0.25, surface: 0.25};
const VARY = {hit: 0.12, arrow: 0.12, kill: 0.14, heavy: 0.08, fall: 0.1, throw: 0.1, slam: 0.05, burrow: 0.12, surface: 0.12, hatch: 0.08};
const DUCK = {wave: 1.2, win: 2.5, lose: 2.2, slam: 0.4, herolv: 0.8, chest: 0.8, boss: 2.4, stand: 2};
const last = {};
let on = true, music = true;
function play(name) {
  if (!box || !on) return;
  const now = Date.now() / 1000; if (GAP[name] && last[name] && now - last[name] < GAP[name]) return; last[name] = now;
  const v = VARY[name] || 0;
  box.play(name, {rate: 1 + (Math.random() * 2 - 1) * v, duck: DUCK[name] || 0});
}
root.SOUND = {
  play, unlock: () => { if (box) box.unlock(); },
  track: name => { if (box) box.track(name); }, // 'camp' (menus), 'battle', 'desert' (Act III battles) or null
  pause: why => { if (box) box.pause(why); }, resume: why => { if (box) box.resume(why); },
  set on(v) { on = v; if (box) box.setFx(v); }, get on() { return on; },
  set music(v) { music = v; if (box) box.setMusic(v); }, get music() { return music; },
  get state() { return box && box.state; }
};
})(this);
