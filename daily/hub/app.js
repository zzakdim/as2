/* The hub: shows today's four games, opens one in a frame, and reads the results back from each game's own save. */
{
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: results last until the tab closes */ } } };
  const two = (n) => String(n).padStart(2, '0'), dateKey = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  const clock = (t) => `${Math.floor(t / 60)}:${two(Math.floor(t % 60))}`;
  const PAGE = 'https://zzakdim.github.io/daily/'; // added to shared results once the page is served from there
  const LOG = 'today4.days'; // { "2026-12-22": ["mole", "kindred"] }, for the streak

  const dayNo = (key) => Math.round(Date.parse(key + 'T00:00:00Z') / 864e5), mod = (a, n) => ((a % n) + n) % n;
  const beds = (key) => { const D = window.MOLE_DAILY, s = D.boards[mod(dayNo(key) - dayNo(D.start), D.boards.length)], n = Math.round((Math.sqrt(1 + 4 * s.length) - 1) / 2); return { n, map: s.slice(0, n * n) }; };
  const trip = (key) => { const C = window.WordDecks.CHAPTERS; return C[mod(dayNo(key), C.length)]; };
  const pic = (src, scale, css) => { const c = el('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c.style.cssText = `width:${src.width * scale}px;${css}`; return c; };
  const BEDS = ['#a8d672', '#f6c453', '#f39a5b', '#f2a7b8', '#b9a6e0', '#7cc6de', '#6fc3a4', '#d8c89c', '#e88579', '#dbe3ec'];

  // result(key): null until there is something to show, else { done, text (for the page), share (for the shared text) }
  const GAMES = [
    { id: 'mole', name: 'Mole Patch', icon: '🌱', app: 'https://apps.apple.com/app/id6840511251',
      about: (key) => `A ${beds(key).n} by ${beds(key).n} garden with a mole in every bed.`,
      how: ['One mole hides in every colored bed, every row and every column.', 'Moles never touch, not even at the corners.', 'Tap a square to rule it out. Double-tap to dig. Three wrong digs and you start again.'],
      learn: 'Practice on two small gardens', learned: () => (store.get('molepatch.progress.v1').best || {})[2] > 0,
      result(key) { const r = (store.get('molepatch.progress.v1').daily || {})[key]; return r ? { done: true, text: `${clock(r.secs)}, ${r.lives} of 3 hearts`, share: `${clock(r.secs)} ${'❤️'.repeat(r.lives)}${'🤍'.repeat(3 - r.lives)}` } : null; },
      art(key) { const { n, map } = beds(key), s = 100 / n;
        const cells = [...map].map((c, i) => `<rect x="${(i % n) * s}" y="${Math.floor(i / n) * s}" width="${s + .3}" height="${s + .3}" fill="${BEDS[c.charCodeAt(0) - 65]}"/>`).join('');
        const lines = Array.from({ length: n - 1 }, (_, i) => `M${(i + 1) * s} 0V100M0 ${(i + 1) * s}H100`).join('');
        return `<svg class="beds" viewBox="0 0 100 100">${cells}<path d="${lines}" stroke="#5a3d24" stroke-opacity=".3" stroke-width=".8"/></svg><svg class="mole" viewBox="0 0 100 100" style="--soil-dark:#5a3d24">${window.MOLE_ART.replace('<symbol id="mole" viewBox="0 0 100 100">', '').replace('</symbol>', '')}</svg>`; } },
    { id: 'kindred', name: 'Kindred', icon: '💌',
      about: (key) => `Sort words that belong together. Trip: ${trip(key).name}.`,
      how: ['Put a category card in an empty tray, then add the words that belong to it.', 'Clear a pile to turn over the card underneath.', 'Undo is free. A word in the wrong tray counts as a slip, and no slips earns the gold stamp.'],
      learn: 'Practice on two easy puzzles', learned: () => !!(store.get('kindred.save.v1').done || {})[2],
      result(key) { const t = (store.get('kindred.save.v1').daily || {})[key]; return t == null ? null : { done: true, text: ['Plain stamp', 'Silver stamp', 'Gold stamp, no slips'][t], share: ['plain stamp', 'silver stamp 🥈', 'gold stamp 🥇'][t] }; },
      art: (key) => window.Postcards.svg(trip(key).id, Array(10).fill(true)).replace('class="pc"', 'class="post"') },
    { id: 'mahjong', name: 'Mahjong Night', icon: '🀄', wide: true, once: true,
      about: () => 'One Hong Kong hand. Same tiles for everyone, and one try.',
      how: ['This is the real game: four sets and a pair, 1 fan to win, against three bots.', 'You get one try a day. Stepping out keeps your seat while this page stays open.', 'New to mahjong? The lesson takes a few minutes and ends with an easy table.'],
      learn: 'Learn to play first', learned: () => false,
      result(key) { const r = (store.get('mjnight.v1').daily || {})[key]; if (!r) return null; if (!r.done) return frames.mahjong ? { done: false, text: 'Your hand is waiting', share: '' } : { done: true, text: 'Left the table early', share: 'left the table early' };
        const t = r.won ? `Won with ${r.fan} fan` : r.draw ? 'Out of tiles, nobody won' : `${r.by || 'A bot'} won this one`; return { done: true, text: t, share: r.won ? `won with ${r.fan} fan 🎉` : r.draw ? 'nobody won' : 'a bot got there first' }; },
      art: () => `<div class="tiles">${[0, 31, 13].map((k) => `<span>${window.MJTiles.svg(k)}</span>`).join('')}</div>` },
    { id: 'wrackline', name: 'Age of Crab', icon: '🌊',
      about(key) { const r = window.Sim.run.daily(key).run, c = window.Run.CAPTAINS[r.captain], w = window.Sim.TWISTS.find((k) => k.id === r.twist); return `${r.name}: four castles with ${c.name}. ${w.name}.`; },
      how: ['Spend shells on sea creatures. They march up the beach and knock down the other sandcastle.', 'The tide sweeps small creatures home and leaves shells behind.', 'Four castles in a row, with a pick after each. Everyone gets the same deck and the same offers, and one try counts.'],
      result(key) { const r = (store.get('wrackline.days') || {})[key]; if (!r || r.c === undefined) return null; const all = r.c === 4; return { done: true, text: all ? `All four castles, ${clock(r.t)}` : `${r.c} of 4 castles`, share: `${'🦀'.repeat(r.c)}${'🌊'.repeat(4 - r.c)} ${clock(r.t)}` }; },
      art(key) { const A = window.Art, r = window.Sim.run.daily(key).run, box = el('div'), foe = A.sprite(r.foes[3].face, 1, 0, true);
        box.append(pic(foe, Math.min(3, 104 / foe.width), 'right:34px;top:20px'), pic(A.sprite(r.hand[1], 0, 0), 2, 'right:120px;bottom:22px'), pic(A.sprite(r.hand[0], 0, 0), 2.5, 'right:62px;bottom:12px')); return box; } },
  ];
  const byId = (id) => GAMES.find((g) => g.id === id);

  /* ---------- the page ---------- */
  let day = dateKey(new Date());
  function doneToday() {
    const ids = GAMES.filter((g) => g.result(day)?.done).map((g) => g.id), log = store.get(LOG);
    if (ids.length && String(log[day]) !== String(ids)) { log[day] = ids; store.set(LOG, log); }
    return ids;
  }
  function streak() { const log = store.get(LOG), d = new Date(day + 'T12:00:00'); let n = 0; if (!log[day]) d.setDate(d.getDate() - 1); while (log[dateKey(d)]) { n++; d.setDate(d.getDate() - 1); } return n; }
  function shareText() {
    const [y, m, d] = day.split('-').map(Number), n = streak();
    return [`Today’s four, ${new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
      ...GAMES.filter((g) => g.result(day)?.done).map((g) => `${g.icon} ${g.name}: ${g.result(day).share}`),
      ...(n > 1 ? [`🔥 ${n} days in a row`] : []), ...(location.href.startsWith(PAGE) ? [PAGE] : [])].join('\n');
  }
  function draw() {
    $('date').textContent = new Date(day + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
    $('games').replaceChildren(...GAMES.map((g) => {
      const r = g.result(day), a = el('a', `game ${g.id}${r?.done ? ' done' : ''}`), box = el('div', 'in'), art = el('div', 'art'); a.href = '#' + g.id; art.setAttribute('aria-hidden', 'true');
      try { const p = g.art(day); if (typeof p === 'string') art.innerHTML = p; else art.append(p); } catch (e) { console.warn(g.id, e); } // a missing picture must not cost the game its button
      let about = ''; try { about = g.about(day); } catch (e) { console.warn(g.id, e); }
      box.append(el('h2', '', g.name), el('p', 'about' + (r ? ' mark' : ''), r ? r.text : about), el('span', 'go', r?.done ? (g.once ? 'New deal at midnight' : 'Play again') : frames[g.id] || r ? 'Keep playing' : 'Play'));
      if (r?.done && g.once) { a.removeAttribute('href'); a.setAttribute('aria-disabled', 'true'); }
      a.append(box, art); return a;
    }));
    const done = doneToday(), n = streak();
    $('dayS').textContent = done.length === 4 ? 'All four done. Lovely work.' : done.length ? `${done.length} of 4 done.${n > 1 ? ` ${n} days in a row.` : ''}` : n ? `Finish any one to keep your ${n}-day streak.` : 'Finish any one and it shows up here.';
    $('tally').replaceChildren(...GAMES.map((g) => { const r = g.result(day), li = el('li'), name = el('b', '', g.name); li.append(name, el('span', r?.done ? '' : 'no', r ? r.text : 'Not yet')); return li; }));
    $('share').disabled = !done.length; $('share').textContent = 'Share today’s results'; $('shareText').hidden = true;
    $('next').replaceChildren(document.createTextNode(`New puzzles in ${untilMidnight()}. `)); const app = GAMES.filter((g) => g.app);
    for (const g of app) { const a = el('a', '', `${g.name} is on the App Store`); a.href = g.app; $('next').append(a, '.'); }
  }
  function untilMidnight() { const n = new Date(), m = Math.max(1, Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; }
  $('share').onclick = async () => {
    const text = shareText();
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ text }); return; } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); $('share').textContent = 'Copied. Paste it anywhere'; }
    catch { $('shareText').textContent = text; $('shareText').hidden = false; $('share').textContent = 'Hold the text to copy it'; }
  };

  /* ---------- opening a game ---------- */
  const frames = {}; // games opened and not finished; hidden, not closed, so nobody loses a puzzle by stepping out
  let open = null;
  const post = (id, msg) => frames[id]?.firstChild.contentWindow?.postMessage(msg, '*');
  function play(id, mode) {
    const g = byId(id); store.set('today4.seen', { ...store.get('today4.seen'), [id]: 1 });
    for (const k in frames) frames[k].hidden = k !== id;
    if (frames[id]) post(id, { today: 'show', mode });
    else { const box = el('div', 'box' + (g.wide ? ' wide' : '')), f = el('iframe'); f.title = g.name; f.allow = 'autoplay'; f.src = `${id}/index.html${mode === 'learn' ? '#learn' : ''}`; box.append(f); $('stage').append(box); frames[id] = box; }
    open = id; $('stage').hidden = false; $('hub').inert = true; document.documentElement.style.overflow = 'hidden'; frames[id].firstChild.focus();
  }
  function close(finished) {
    if (!open) return; const id = open; open = null;
    if (finished) { frames[id].remove(); delete frames[id]; } else post(id, { today: 'hide' });
    $('stage').hidden = true; $('hub').inert = false; document.documentElement.style.overflow = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search);
    newDay(); draw(); $('games').querySelector('.' + id)?.focus({ preventScroll: true });
  }
  function ask(g) {
    $('howT').textContent = g.name; $('howL').replaceChildren(...g.how.map((t) => el('li', '', t))); $('howLearn').hidden = !g.learn; $('howLearn').textContent = g.learn || '';
    const go = (mode) => { $('how').close('go'); play(g.id, mode); };
    $('howPlay').onclick = () => go('play'); $('howLearn').onclick = () => go('learn'); $('how').showModal();
  }
  $('howNo').onclick = () => $('how').close(); $('how').onclose = () => { if ($('how').returnValue !== 'go' && !open) history.replaceState(null, '', location.pathname + location.search); $('how').returnValue = ''; };
  function route() { // the address names the open game, so the phone's back gesture leaves a game
    const g = byId(location.hash.slice(1));
    if (!g) { if ($('how').open) $('how').close(); close(false); return; }
    if (open === g.id || (g.once && g.result(day)?.done)) return;
    if (frames[g.id] || store.get('today4.seen')[g.id] && (!g.learn || g.learned() || g.result(day))) play(g.id, 'play'); else ask(g);
  }
  addEventListener('hashchange', route);
  addEventListener('message', (e) => { if (open && e.data?.today === 'exit' && e.source === frames[open].firstChild.contentWindow) close(e.data.finished); });
  function newDay() { const now = dateKey(new Date()); if (now === day) return false; day = now; for (const k in frames) if (k !== open) { frames[k].remove(); delete frames[k]; } return true; }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !open && newDay()) draw(); });
  draw(); route();
  setInterval(() => { if (!open && !document.hidden && newDay()) draw(); }, 30000);
}
