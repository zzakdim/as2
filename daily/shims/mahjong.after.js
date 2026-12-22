{
  // The app's Daily Deal turns over at midnight UTC. On this page all four games turn over together, at the player's own midnight.
  const pad = (n) => String(n).padStart(2, '0');
  Daily.key = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  Daily.no = (d = new Date()) => Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - DAILY0) / 864e5) + 1;
  Daily.untilNext = () => { const d = new Date(), m = Math.max(1, Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) - d) / 60000)); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };

  let toDaily = false;
  goMenu = () => { if (!toDaily) Today.exit(true); };
  const gameFind = findTable;
  findTable = (step) => { if (step > FIRST) { toDaily = false; Today.mode = 'play'; Today.open('play'); } else gameFind(step); };
  Today.open = (mode) => { if (mode === 'learn') { if (Save.get().introDone) gameFind(FIRST); else Intro.open(0); } else Daily.start(); };
  // leaving a hand keeps it on the table, so a stray tap doesn't use up the day's one try
  $('tableBack').addEventListener('click', (e) => { e.stopImmediatePropagation(); Today.exit(); }, true);
  new MutationObserver(() => {
    if ($('resShare')) { $('resShare').remove(); $('resLeave').className = 'big'; $('resLeave').textContent = 'Back to today’s four'; }
    if ($('resGo') && !$('resGo').dataset.today) { $('resGo').dataset.today = 1; $('resGo').textContent = 'Play today’s deal'; $('resGo').addEventListener('click', () => { toDaily = true; }, true); }
  }).observe($('result'), { childList: true });
  Today.open(Today.mode);
}
