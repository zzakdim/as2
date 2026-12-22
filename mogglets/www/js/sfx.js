// The "Phonk edit" set: cowbell, blown-out bass and a fake-serious choir. Sounds are in sounds.js, played by soundbox.js.
(function (root) {
  'use strict';
  const box = root.SoundBox && root.SOUND_DATA ? root.SoundBox(root.SOUND_DATA, { music: 0.7 }) : null;
  // The one button steps through: everything, effects only, silent.
  let mode = 'all';
  try { const m = root.localStorage.getItem('mg-sound'); mode = m === '0' ? 'off' : m === 'fx' ? 'fx' : 'all'; } catch (e) { /* private mode */ }
  const apply = () => { if (box) { box.setFx(mode !== 'off'); box.setMusic(mode === 'all'); } };
  if (box) box.track('main');
  apply();
  const play = (name, at, o) => { if (box) box.play(name, Object.assign({ at: at || 0 }, o)); };
  const sfx = {
    tap() { play('tap'); }, pick() { play('pick'); }, nope() { play('nope'); }, coin() { play('coin'); }, page() { play('page'); }, bill() { play('bill'); }, scan() { play('scan'); },
    // Egg laying: a wobbly pop per egg.
    lay(n) { for (let i = 0; i < n; i++) play('lay', i * 0.14, { rate: 1 + i * 0.06 }); },
    crack(at) { play('crack', at); },
    // One beat of a mog-off round.
    hit(kind, at) { play(kind === 'win' ? 'win' : kind === 'lose' ? 'lose' : 'tie', at); },
    // The drop when you mog someone.
    boom(at) { play('boom', at, { duck: 1.2 }); },
    sparkle(at) { play('sparkle', at); },
    fanfare(at) { play('fanfare', at, { duck: 1.8 }); },
    // The Club: the meter's sweep (it settles after 2.2 seconds), then a hit or a miss.
    rizz() { play('rizz', 0, { duck: 2.2 }); }, rizzed() { play('rizzed', 0, { duck: 0.9 }); }, curved() { play('curved', 0, { duck: 1 }); },
    aura(at) { play('aura', at); }, event(at) { play('event', at); }, ascend() { play('ascend', 0, { duck: 1.8 }); },
    // 'main', or 'club' while the Club tab is open.
    track(name) { if (box) box.track(name); },
    sad(at) { play('sad', at, { duck: 1 }); },
  };
  function next() {
    mode = mode === 'all' ? 'fx' : mode === 'fx' ? 'off' : 'all';
    try { root.localStorage.setItem('mg-sound', mode === 'off' ? '0' : mode === 'fx' ? 'fx' : '1'); } catch (e) { /* ignore */ }
    apply(); return mode;
  }
  root.MG = root.MG || {};
  root.MG.Sfx = Object.assign({ next, mode: () => mode, isOn: () => mode !== 'off', state: () => box && box.state }, sfx);
})(typeof globalThis !== 'undefined' ? globalThis : this);
