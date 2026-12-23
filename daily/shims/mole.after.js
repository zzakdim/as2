{
  const $ = (id) => document.getElementById(id);
  let started = false;
  Today.open = (mode) => { started = false; $(mode === 'learn' ? 'play' : 'daily').click(); started = true; };
  // the clock stands still behind an ad, so an empty one stops it while the garden is out of sight
  Today.hidden = () => { $('ad').hidden = false; };
  Today.shown = () => { $('ad').hidden = true; };
  $('toLevels').addEventListener('click', (e) => { e.stopImmediatePropagation(); Today.exit(); }, true);
  const label = () => { if ($('toLevels').textContent !== '‹ Today') $('toLevels').textContent = '‹ Today'; }; // each new garden writes its own
  new MutationObserver(label).observe($('toLevels'), { childList: true, characterData: true, subtree: true });
  label();
  // leaving the garden any other way (the win card) goes back to the page
  new MutationObserver(() => { if (started && document.body.dataset.view !== 'game') Today.exit(true); }).observe(document.body, { attributes: true, attributeFilter: ['data-view'] });
  const playToday = () => { $('overlay').hidden = true; Today.mode = 'play'; Today.open('play'); };
  new MutationObserver(() => {
    if ($('overlay').hidden) return;
    const by = (t) => [...$('ovBtns').children].find((b) => b.textContent === t);
    by('Share')?.remove(); // one result for all four games, on the hub
    const home = by('Home'); if (home) { home.textContent = 'Back to today’s four'; home.classList.remove('ghost'); }
    const levels = by('Levels'); // only after a practice level
    if (levels) {
      levels.textContent = 'Play today’s garden'; levels.onclick = playToday;
      let two = false; try { two = JSON.parse(localStorage.getItem('molepatch.progress.v1')).best[2] > 0; } catch (e) { /* no storage */ }
      if (two) { by('Next level')?.remove(); levels.classList.remove('ghost'); }
    }
  }).observe($('ovBtns'), { childList: true });
  document.querySelectorAll('.howto p').forEach((p) => { if (/Weekly Hard Garden|short ad/.test(p.textContent)) p.remove(); });
  Today.open(Today.mode);
}
