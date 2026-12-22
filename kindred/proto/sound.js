// The "Writing desk" set: paper, pencil, a rubber stamp and a felt piano. Sounds are in sounds.js, played by soundbox.js.
(function (root) {
  const box = root.SoundBox && root.SOUND_DATA ? root.SoundBox(root.SOUND_DATA, { music: 0.7 }) : null;
  const DUCK = { win: 2, daily: 2, stamp: 0.5 };
  if (box) box.track('main');
  root.Sound = {
    set enabled(on) { if (box) box.setFx(on); },
    set music(on) { if (box) box.setMusic(on); },
    unlock() { if (box) box.unlock(); },
    pause(why) { if (box) box.pause(why || 'app'); },
    resume(why) { if (box) box.resume(why || 'app'); },
    play(kind) { if (box) box.play(kind, { duck: DUCK[kind] || 0 }); },
    get state() { return box && box.state; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
