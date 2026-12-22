// Sound, music and haptics. The sounds are the "Backyard band" set in sounds.js, played by soundbox.js.
(function (root) {
  'use strict';

  let hapticsOn = true;
  const box = root.SoundBox && root.SOUND_DATA ? root.SoundBox(root.SOUND_DATA, { music: 0.7 }) : null;
  const play = (name, o) => { if (box) box.play(name, o); };
  // Everything is in G, so single notes step up the G pentatonic scale: 0 = G, 5 = the G above.
  const PENTA = [0, 2, 4, 7, 9];
  const step = (n) => Math.pow(2, (PENTA[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

  const sfx = {
    tap() { play('tap'); }, // any button
    pick() { play('pick'); },
    place() { play('place'); },
    nope() { play('nope'); },
    clear(lines, combo) {
      // A rising xylophone run, longer for bigger clears; the band joins in on combos.
      const n = Math.min(2 + lines + combo, 9);
      for (let i = 0; i < n; i++) play('note', { at: i * 0.05, rate: step(i + 1), gain: 0.8 + i * 0.03 });
      play('bell', { at: (n - 1) * 0.05, rate: step(Math.min(n, 5)) });
      if (lines + combo > 1) play('tamb', { at: 0.1 });
      if (lines + combo > 3) play('strum', { at: n * 0.05, duck: 0.4 });
    },
    woof() { play('woof', { rate: 0.94 + Math.random() * 0.14 }); },
    coin() { play('coin'); },
    rattle() { play('rattle'); },
    reveal(rank) { for (let i = 0; i < 3 + rank; i++) play('bell', { at: i * 0.08, rate: step(i) }); },
    // Dig sequence
    dig() { play('dig'); },
    sniff() { play('sniff'); },
    // Each dig tap a little higher and heavier than the last.
    digHit(n) { play('digHit', { rate: 1 + n * 0.08, gain: 1 + n * 0.12 }); play('note', { rate: step(n), gain: 0.4, at: 0.02 }); },
    // A drum roll under the rarity climb; it always ends together with the climb.
    riser(dur) { play('riser', { last: dur }); },
    heart() { play('heart'); },
    whoosh() { play('whoosh'); },
    boom(rank) { play('boom', { rate: Math.pow(2, Math.min(rank, 3) / 24), duck: 0.6 }); },
    // Pull sequence
    tick() { play('tick'); },
    thunk() { play('thunk'); },
    upgrade(n) { play('upgrade', { rate: step(n) }); },
    pop() { play('pop'); },
    ding(i) { play('ding', { rate: step(i) }); },
    stamp() { play('stamp'); },
    fanfare(rank) { play('fanfare', { at: 0.1, duck: 1 }); for (let i = 0; i < rank; i++) play('bell', { at: 0.5 + i * 0.09, rate: step(i + 2) }); },
    // Bath Time suds: pops climb as more go at once; spreading; and the squeak when the last one goes.
    sudsPop(n) { for (let i = 0; i < Math.min(n, 8); i++) play('sudsPop', { at: i * 0.04, rate: step(i), gain: 0.9 }); },
    sudsGrow() { play('sudsGrow'); },
    sudsClean() { play('sudsClean', { duck: 0.6 }); },
    gameOver() { play('gameOver', { duck: 0.8 }); },
  };

  // Haptics through Capacitor (Core Haptics on iPhone); Android browsers fall back to navigator.vibrate.
  const plugin = () => (hapticsOn && root.Capacitor && root.Capacitor.Plugins && root.Capacitor.Plugins.Haptics) || null;
  const buzz = (ms) => { if (hapticsOn && root.navigator && root.navigator.vibrate) root.navigator.vibrate(ms); };
  // One tap: 'LIGHT', 'MEDIUM' or 'HEAVY'.
  function haptic(style) {
    const h = plugin();
    if (h) { h.impact({ style: style || 'LIGHT' }).catch(() => {}); return; }
    buzz(style === 'HEAVY' ? 30 : style === 'MEDIUM' ? 18 : 10);
  }
  // The faint detent iOS uses for pickers: for a dragged piece snapping from spot to spot.
  // Call hapticDrag(true) when a drag starts and hapticDrag(false) when it ends.
  let lastTick = 0;
  function hapticDrag(on) { const h = plugin(); if (h) (on ? h.selectionStart() : h.selectionEnd()).catch(() => {}); }
  function hapticTick() {
    const now = Date.now();
    if (now - lastTick < 35) return; // a fast swipe shouldn't turn into a buzz
    lastTick = now;
    const h = plugin();
    if (h) h.selectionChanged().catch(() => {}); else buzz(4);
  }
  // A continuous rumble, for big moments.
  function rumble(ms) {
    const h = plugin();
    if (h) { h.vibrate({ duration: ms }).catch(() => {}); return; }
    buzz(ms);
  }
  // 'SUCCESS', 'WARNING' or 'ERROR': the system's own two- and three-tap patterns.
  function hapticNotify(type) {
    const h = plugin();
    if (h) { h.notification({ type }).catch(() => {}); return; }
    buzz(type === 'SUCCESS' ? [12, 60, 24] : type === 'ERROR' ? [30, 50, 30, 50, 30] : [16, 60, 16]);
  }
  // Taps in a row: [[delayMs, style], ...].
  function hapticPattern(steps) { steps.forEach(([ms, style]) => (ms ? setTimeout(() => haptic(style), ms) : haptic(style))); }

  // ---- Music: the band on the title and in most places, a beach tune, a slower one for snow and autumn, and a bubbly one for bath time.
  const TRACKS = { home: 'main', w1: 'main', w2: 'main', w3: 'beach', w4: 'cozy', w5: 'cozy', w6: 'bath' };
  if (box) box.track('main');

  root.PB = root.PB || {};
  root.PB.Audio = {
    unlock() { if (box) box.unlock(); }, sfx, haptic, hapticTick, hapticDrag, rumble, hapticNotify, hapticPattern,
    setSound(on) { if (box) box.setFx(on); },
    setMusic(on) { if (box) box.setMusic(on); },
    // Which place the music is for: 'home' or a world id.
    setTheme(name) { if (box) box.track(TRACKS[name] || 'main'); },
    // Two separate reasons ('ad', 'hidden'): coming back to the app mid-ad must not restart the sound.
    setPaused(reason, on) { if (box) { if (on) box.pause(reason); else box.resume(reason); } },
    setHaptics(on) { hapticsOn = on; },
    get state() { return box && box.state; }, // for tests
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
