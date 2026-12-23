{
  const gameShow = show, PRACTICE = 2;
  show = (id) => { if (id === 'game') gameShow(id); else Today.exit(true); };
  Today.open = (mode) => { sheet('winBg', false); if (mode === 'learn') Game.start(1); else Game.startDaily(); };
  $('homeBtn').addEventListener('click', (e) => { e.stopImmediatePropagation(); Today.exit(); }, true);
  const next = $('nextBtn'), home = $('winHome');
  new MutationObserver(() => {
    if (!$('winBg').classList.contains('show')) return;
    const practice = !Game.isDaily();
    next.hidden = !practice || Game.level.n >= PRACTICE;
    home.textContent = practice ? 'Play today’s puzzle' : 'Back to today’s four';
    home.classList.toggle('ghost', !next.hidden);
  }).observe($('winBg'), { attributes: true, attributeFilter: ['class'] });
  home.addEventListener('click', (e) => { if (Game.isDaily()) return; e.stopImmediatePropagation(); Today.mode = 'play'; Today.open('play'); }, true);
  Today.open(Today.mode);
}
