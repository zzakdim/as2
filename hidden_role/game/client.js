// The phone screens. Everything shown comes from the last { t:'room' } message; taps send messages back.
(function () {
  'use strict';
  const R = window.HRRules, T = window.HRTheme, $ = (id) => document.getElementById(id);
  const SERVER = document.querySelector('meta[name=hr-server]').content || new URLSearchParams(location.search).get('server') || '';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const store = (s) => { try { return s === 'l' ? localStorage : sessionStorage; } catch (e) { return null; } };
  const load = (s, k) => { try { return store(s).getItem(k); } catch (e) { return null; } };
  const save = (s, k, v) => { try { if (v == null) store(s).removeItem(k); else store(s).setItem(k, v); } catch (e) { /* private mode */ } };
  const ICON = {
    crown: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M2.5 7.5 7 11.5l5-7.5 5 7.5 4.5-4L19.5 18h-15zM4.5 19.5h15V22h-15z"/></svg>',
    eagle: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5c1.6 0 2.6 1 2.8 2.4l1.5.9-1.6.6c0 .8-.2 1.4-.5 2C17 7.6 20 5.5 22.5 3.5c.2 5.5-2.5 9.8-7 11.5l2.5 6-3.5-1.5L12 22l-2.5-2.5L6 21l2.5-6C4 13.3 1.3 9 1.5 3.5 4 5.5 7 7.6 9.8 8.4c-.4-.7-.6-1.4-.6-2.3C9.2 4 10.3 2.5 12 2.5z"/></svg>',
  };

  let st = null;          // last room message
  let link = null;        // { send, close }
  let ui = { sheet: null, pick: null, burn: null, names: [], accuse: false, home: '', err: '', leftAt: 0 };
  let seenKey = '';

  // ---- connections ----
  function token() { let t = load('s', 'hr.token'); if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join(''); save('s', 'hr.token', t); } return t; }
  const myName = () => (load('l', 'hr.name') || '').trim();
  function practice() {
    const room = new window.HRHub.Room({ seed: (Math.random() * 2 ** 31) | 0, botMs: window.HR_FAST ? [5, 10] : [600, 1700] });
    const sock = { send: (m) => queueMicrotask(() => got(JSON.parse(m))), close() {} };
    const iv = setInterval(() => room.tick(), window.HR_FAST ? 5 : 100);
    link = { send: (m) => room.message(sock, JSON.stringify(m)), close: () => clearInterval(iv), local: true, room };
    room.join(sock, { token: token(), name: myName() || 'You' });
  }
  function online(code) {
    let closed = false, tries = 0, ws = null;
    const open = () => {
      ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/room/' + code);
      ws.onopen = () => { tries = 0; ws.send(JSON.stringify({ token: token(), name: myName() })); };
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.t === 'refused') { closed = true; leave(m.error); } else got(m); };
      ws.onclose = () => {
        if (closed) return;
        if (++tries > 12) { closed = true; return leave('lost'); }
        toast('Connection lost. Trying again.'); setTimeout(open, Math.min(5000, 600 * tries));
      };
    };
    link = { send: (m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close: () => { closed = true; ws.close(); } };
    save('s', 'hr.room', code);
    open();
  }
  function leave(why) {
    if (link) { link.send({ t: 'bye' }); link.close(); }
    link = null; st = null; seenKey = ''; save('s', 'hr.room', null);
    ui = { ...ui, sheet: null, home: '', err: why ? T.errors[why] || 'The connection to the room was lost.' : '' };
    render();
  }
  function got(m) {
    if (m.t === 'error') { toast(T.errors[m.error] || 'That can\'t be done right now.'); return; }
    if (m.t !== 'room' || !link) return;
    st = m; ui.leftAt = m.left == null ? 0 : Date.now() + m.left;
    const g = m.game, key = g ? g.round + g.phase + g.holders.length + g.failed : 'lobby';
    if (key !== seenKey) {
      seenKey = key; ui.pick = null; ui.burn = null; ui.accuse = false;
      if (!g || g.phase === 'over') { ui.sheet = null; ui.names = []; }
      render(); window.scrollTo(0, 0);
    } else render();
  }
  const act = (a) => link.send({ t: 'act', a });
  let toastT;
  function toast(s) { $('toast').innerHTML = `<div class="toast">${esc(s)}</div>`; clearTimeout(toastT); toastT = setTimeout(() => ($('toast').innerHTML = ''), 2600); }

  // ---- screens ----
  function render() {
    const focus = document.activeElement && document.activeElement.id, sc = $('sheet').firstElementChild ? $('sheet').firstElementChild.scrollTop : 0;
    if (focus !== 'name' && focus !== 'code') $('app').innerHTML = !st ? home() : !st.names ? lobby() : st.watching ? watching() : game();
    $('sheet').innerHTML = ui.sheet ? sheet() : '';
    if (ui.sheet && $('sheet').firstElementChild) $('sheet').firstElementChild.scrollTop = sc;
    clock();
  }
  function clock() { const c = $('clock'); if (c) c.textContent = ui.leftAt ? Math.max(0, Math.ceil((ui.leftAt - Date.now()) / 1000)) + ' s' : ''; }
  setInterval(clock, 500);

  function home() {
    const nm = esc(myName());
    return `<div class="grow" style="display:flex;flex-direction:column;justify-content:center;gap:14px"><h1>${T.title}</h1><p class="dim">${T.tagline}</p></div>
    <div class="stack">
      ${ui.err ? `<p class="note" role="alert">${esc(ui.err)}</p>` : ''}
      <div><label for="name">Your name at the table</label><input id="name" maxlength="12" autocomplete="off" value="${nm}"></div>
      ${SERVER ? `<button class="btn main" data-do="create">Open a room</button>
      <div class="row"><input id="code" aria-label="Room code" placeholder="Room code" maxlength="4" autocapitalize="characters" autocomplete="off"><button class="btn" data-do="join">Join</button></div>` : ''}
      <button class="btn ${SERVER ? '' : 'main'}" data-do="practice">Play with bots</button>
      <button class="btn" data-do="how">How to play</button>
    </div>`;
  }
  const canEdit = () => st && st.host && (!st.game || st.game.phase === 'over') && !st.names;
  function lobby() {
    const n = st.size, res = R.resolve(st.rules, n), changed = R.SETTINGS.filter((s) => st.rules[s.key] !== s.def).length;
    return `<div class="top"><h3>${st.code ? 'Room' : 'Practice table'}</h3><button data-do="leave">Leave</button></div>
    ${st.code ? `<div><p class="code" id="roomcode">${esc(st.code)}</p><p class="dim small">Friends open the game and type this code.</p></div>` : ''}
    <div class="seats">${st.people.map((p, i) => `<div class="seat"><b>${esc(p.name)}</b><span>${i === st.me ? 'You' : p.here ? 'Here' : 'Away'}</span></div>`).join('')}
      ${Array(Math.max(0, n - st.people.length)).fill('<div class="seat off"><b>Open seat</b><span>A bot, if nobody joins</span></div>').join('')}</div>
    <div class="set"><span>Players</span>${stepper('size', n, n > Math.max(R.MIN, st.people.length), n < R.MAX)}</div>
    <div class="grow"></div>
    <button class="btn" data-do="sheet" data-v="rules">House rules: ${changed ? changed + ' changed' : 'standard'}</button>
    ${st.host ? '<button class="btn main" data-do="start">Start</button>' : `<p class="dim">${esc(st.hostName)} starts the game.</p>`}`;
  }
  function stepper(key, label, less, more) {
    return `<span class="step"><button data-do="less" data-v="${key}" aria-label="Less" ${less && canEdit() ? '' : 'disabled'}>−</button><b>${esc(label)}</b><button data-do="more" data-v="${key}" aria-label="More" ${more && canEdit() ? '' : 'disabled'}>+</button></span>`;
  }
  function valueLabel(s, v, res) {
    const names = T.settings[s.key][1], show = (x) => (typeof names === 'function' ? names(x) : names ? names[x] : x);
    return v === 'auto' ? 'Auto: ' + show(res[s.key]) : show(v);
  }

  const nm = (p) => (p === st.game.you ? 'You' : esc(st.names[p]));
  const me = () => st.game.you;
  function watching() { return `<div class="top"><h3>${T.title}</h3><button data-do="leave">Leave</button></div><h2>A game is on</h2><p class="dim">You'll be dealt in when the next one starts.</p>`; }

  function track(g) {
    const total = g.rules.rounds || Math.max(8, g.history.length + 1);
    return `<div class="track" aria-label="${g.crowns} crowns and ${g.eagles} eagles sealed">${Array.from({ length: total }, (_, i) => { const h = g.history[i]; return h ? `<span class="seal ${h.letter}">${ICON[h.letter]}</span>` : `<span class="seal">${i + 1}</span>`; }).join('')}</div>`;
  }
  function seats(g, pickable) {
    const last = g.arrests.filter((a) => a.round === g.round).pop();
    const lastH = g.history[g.history.length - 1];
    return `<div class="seats">${st.names.map((n, p) => {
      const tag = [];
      if (g.out[p]) tag.push('Out'); else if (g.arrested[p]) tag.push('Arrested, not Napoleon');
      if (g.phase === 'talk' && g.holders.includes(p)) tag.push(p === g.keeper ? 'Keeper' : 'Held letters');
      else if (p === g.keeper) tag.push('Keeper');
      if (g.phase === 'propose' || g.phase === 'approve') { if (p === g.chair) tag.push('Chair'); if (p === g.proposal) tag.push('Proposed'); }
      if (g.phase === 'talk' && g.ready.includes(p)) tag.push('Done talking');
      if ((g.phase === 'approve' || g.phase === 'arrest') && g.voted.includes(p)) tag.push('Voted');
      if (g.phase === 'talk' && g.rules.choose === 'point' && lastH && lastH.points && lastH.points[p] != null && !tag.length) tag.push('Pointed at ' + (lastH.points[p] === me() ? 'you' : esc(st.names[lastH.points[p]])));
      if (g.phase === 'talk' && g.rules.witness === 'named' && lastH && lastH.witness === p) tag.push('Witness');
      if (!tag.length && st.away[p]) tag.push('Away'); else if (!tag.length && st.bots[p]) tag.push('Bot');
      const cls = `seat ${ui.pick === p ? 'pick' : ''} ${p === g.keeper || p === g.proposal ? 'keeper' : ''} ${g.out[p] ? 'off' : ''}`;
      const body = `<b>${nm(p)}</b><span>${tag.join(', ')}</span>`;
      return pickable && pickable(p) ? `<button class="${cls}" data-do="pick" data-v="${p}" aria-pressed="${ui.pick === p}">${body}</button>` : `<div class="${cls}${pickable ? ' off' : ''}">${body}</div>`;
    }).join('')}</div>`;
  }
  const waitText = (g) => { const w = g.waiting.filter((p) => p !== me()); return w.length ? `Waiting for ${w.length > 3 ? w.length + ' players' : w.map(nm).join(', ')}.` : ''; };

  function game() {
    const g = st.game;
    if (g.phase === 'over') return over(g);
    const r = g.rules, mine = g.waiting.includes(me());
    let title = '', sub = '', body = '', pickable = null;
    switch (g.phase) {
      case 'roles':
        title = 'Look at your secret'; sub = 'Keep your screen to yourself.';
        body = g.ready.includes(me()) ? `<p class="dim">${waitText(g)}</p>` : `<button class="btn main" data-do="sheet" data-v="secret">Show my secret</button><button class="btn" data-do="ready">I'm ready</button>`;
        break;
      case 'point':
        title = 'Who should be Keeper?';
        if (mine) { pickable = (p) => p !== me() && g.eligible.includes(p); sub = 'Everyone points at the same time.'; body = `<button class="btn main" data-do="point" ${ui.pick == null ? 'disabled' : ''}>${ui.pick == null ? 'Tap a name' : 'Point at ' + nm(ui.pick)}</button>`; }
        else sub = g.myPoint != null ? `You pointed at ${nm(g.myPoint)}. ${waitText(g)}` : waitText(g);
        break;
      case 'propose':
        title = mine ? 'Propose a Keeper' : `${nm(g.chair)} is choosing a Keeper`;
        if (g.failed) sub = g.failed >= 2 ? 'Two votes failed, so this pick stands.' : 'The last vote failed.';
        if (mine) { pickable = (p) => g.eligible.includes(p); body = `<button class="btn main" data-do="propose" ${ui.pick == null ? 'disabled' : ''}>${ui.pick == null ? 'Tap a name' : 'Propose ' + (ui.pick === me() ? 'yourself' : nm(ui.pick))}</button>`; }
        break;
      case 'approve':
        title = `${nm(g.proposal)} as Keeper?`;
        body = mine ? '<div class="row"><button class="btn main" data-do="yes">Yes</button><button class="btn" data-do="no">No</button></div>' : `<p class="dim">${waitText(g)}</p>`;
        break;
      case 'letters':
        if (!g.letters) { title = `${nm(g.waiting[0])} has the letters`; sub = 'One will be sealed for all to see.'; break; }
        title = g.letters.length > 2 || g.mustPass ? 'Burn one letter' : 'Burn one, seal the other';
        sub = 'Only you can see these.';
        if (g.mustPass) pickable = (p) => p !== me() && !g.holders.includes(p) && !g.out[p];
        body = `<div class="cards">${g.letters.map((l, i) => `<button class="letter ${l} ${ui.burn === i ? 'pick' : ''}" data-do="choose" data-v="${i}" aria-pressed="${ui.burn === i}">${ICON[l]}${ui.burn === i ? 'Burn' : l === 'eagle' ? 'Eagle' : 'Crown'}</button>`).join('')}</div>
          <button class="btn main" data-do="burn" ${ui.burn == null || (g.mustPass && ui.pick == null) ? 'disabled' : ''}>${ui.burn == null ? 'Tap the one to burn' : g.mustPass ? (ui.pick == null ? 'Tap who gets the rest' : 'Burn it, pass the rest to ' + nm(ui.pick)) : g.letters.length === 2 && g.letters[0] === g.letters[1] ? 'Burn one, seal the other' : g.letters.length === 2 ? `Burn the ${T[g.letters[ui.burn]]}, seal the ${T[g.letters[1 - ui.burn]]}` : 'Burn it'}</button>`;
        break;
      case 'arrest': {
        const a = g.accused;
        title = `Arrest ${a.to === me() ? 'you' : nm(a.to)}?`; sub = `${nm(a.by)} called the vote. More than half must agree. ${g.warrants} warrant${g.warrants === 1 ? '' : 's'} left.`;
        body = mine ? '<div class="row"><button class="btn red" data-do="yes">Arrest</button><button class="btn" data-do="no">Let go</button></div>' : `<p class="dim">${waitText(g)}</p>`;
        break;
      }
      case 'talk': {
        const h = g.history[g.history.length - 1];
        title = `${nm(h.keeper)} sealed ${h.letter === 'eagle' ? 'an eagle' : 'a crown'}`;
        if (h.holders.length > 1) title = `${h.holders.map(nm).join(', then ')} sealed ${h.letter === 'eagle' ? 'an eagle' : 'a crown'}`;
        sub = 'Talk it over. Anyone may lie.' + (r.witness === 'secret' ? ' Someone here saw what was burned, so check your secret.' : '');
        if (ui.accuse) { pickable = (p) => p !== me() && !g.arrested[p] && !g.out[p]; body = `<button class="btn red" data-do="accuse" ${ui.pick == null ? 'disabled' : ''}>${ui.pick == null ? 'Tap who to arrest' : 'Call a vote on ' + nm(ui.pick)}</button><button class="btn" data-do="noaccuse">Never mind</button>`; }
        else {
          const said = [];
          for (const c of g.claims.filter((c) => c.round === g.round)) said.push(`<div class="said"><b>${nm(c.by)}</b> ${c.by === me() ? 'say' : 'says'}: ${c.kind === 'keeper' ? 'I got ' + T.letters(c.letters) : 'I saw what burned: ' + T.letters(c.letters)}</div>`);
          for (const a of g.arrests.filter((a) => a.round === g.round)) said.push(`<div class="said">${nm(a.by)} called a vote on ${a.to === me() ? 'you' : nm(a.to)}: ${Object.values(a.votes).filter(Boolean).length} for, ${Object.values(a.votes).filter((x) => !x).length} against. ${a.passed ? 'Arrested, and <b>not Napoleon</b>.' : 'Let go.'}</div>`);
          const done = g.ready.includes(me());
          body = (said.length ? `<div>${said.join('')}</div>` : '') +
            (r.claims && !g.out[me()] && (h.holders.includes(me()) || r.witness !== 'off') ? `<button class="btn" data-do="sheet" data-v="claim">${h.holders.includes(me()) ? 'Say what I was given' : 'Say I saw what burned'}</button>` : '') +
            (g.canAccuse ? '<button class="btn" data-do="wantaccuse">Call an arrest vote</button>' : '') +
            (g.out[me()] ? '' : done ? `<p class="dim">${waitText(g)}</p><button class="btn" data-do="unready">Wait, I'm not done</button>` : '<button class="btn main" data-do="ready">Done talking</button>');
        }
        break;
      }
    }
    return `<div class="top"><span>${r.rounds ? `Round ${g.round} of ${r.rounds}` : 'Round ' + g.round} <span class="dim" id="clock"></span></span><span class="row" style="flex:none;gap:18px"><button data-do="sheet" data-v="log">So far</button><button data-do="sheet" data-v="rules">Rules</button></span></div>
      ${track(g)}
      <div><h2>${title}</h2>${sub ? `<p class="dim">${sub}</p>` : ''}</div>
      ${seats(g, pickable)}
      ${body ? `<div class="panel stack">${body}</div>` : ''}
      <div class="grow"></div>
      <div class="dock"><button class="btn" data-do="sheet" data-v="secret">My secret</button></div>`;
  }

  function over(g) {
    const won = (g.result.winner === 'loyal') === (g.role === 'loyal');
    return `<div class="top"><span>${won ? 'You won' : 'You lost'}</span><button data-do="leave">Leave</button></div>
      <h1 style="font-size:38px">${g.result.winner === 'loyal' ? T.loyals : T.friends} win</h1>
      <p>${T.endings[g.result.why](g, (p) => (p === me() ? 'You' : esc(st.names[p]))).replace(/^You was/, 'You were')}</p>
      ${track(g)}
      <div class="seats">${st.names.map((_, p) => `<div class="seat ${g.known[p] === 'loyal' ? '' : 'keeper'}"><b>${nm(p)}</b><span>${T[g.known[p]]}${g.result.names && g.result.names.includes(p) ? ', named by Napoleon' : ''}</span></div>`).join('')}</div>
      <h3>What really happened</h3>${log(g)}
      <div class="grow"></div>
      <div class="dock stack">${st.host ? '<button class="btn main" data-do="start">Play again</button><button class="btn" data-do="lobby">Change players or rules</button>' : `<p class="dim">${esc(st.hostName)} can start another game.</p>`}</div>`;
  }
  function log(g) {
    const open = g.phase === 'over';
    if (!g.history.length) return '<p class="dim">Nothing sealed yet.</p>';
    return `<table><thead><tr><th>Round</th><th>Keeper</th><th>Sealed</th><th>${open ? 'Burned, and who lied' : 'Said'}</th></tr></thead><tbody>${g.history.map((h) => {
      const claims = g.claims.filter((c) => c.round === h.round);
      const say = claims.map((c) => {
        let lie = '';
        if (open) {
          const truth = c.kind === 'keeper' ? h.seen[c.by] : h.burnt;
          const same = truth.slice().sort().join() === c.letters.join();
          if (c.kind === 'witness' && h.witness !== c.by) lie = " (wasn't the witness)"; else if (!same) lie = ' (a lie)';
        }
        return `${nm(c.by)}: ${c.kind === 'keeper' ? 'got' : 'saw'} ${T.letters(c.letters)}<b>${lie}</b>`;
      });
      const arr = g.arrests.filter((a) => a.round === h.round).map((a) => `Vote to arrest ${a.to === me() ? 'you' : nm(a.to)}: ${a.passed ? 'yes' : 'no'}`);
      const burnt = open ? [`<b>Burned ${T.letters(h.burnt)}</b>` + (h.witness != null ? `, seen by ${h.witness === me() ? 'you' : nm(h.witness)}` : '')] : [];
      return `<tr><td>${h.round}</td><td>${h.holders.map(nm).join(', then ')}</td><td>${h.letter === 'eagle' ? 'Eagle' : 'Crown'}</td><td>${[...burnt, ...say, ...arr].join('<br>') || '<span class="dim">Nothing</span>'}</td></tr>`;
    }).join('')}</tbody></table>`;
  }

  // ---- sheets ----
  function sheet() {
    const g = st && st.game;
    const head = (t) => `<div class="top"><h2>${t}</h2><button data-do="close">Close</button></div>`;
    let b = '';
    if (ui.sheet === 'how') b = head('How to play') + rulesText(R.resolve(R.DEFAULTS, 7), 7) + '<p class="dim">Shown for 7 players. The host can change any of it.</p>';
    else if (ui.sheet === 'log') b = head('So far') + log(g);
    else if (ui.sheet === 'rules') {
      const n = g ? g.n : st.size, res = g ? g.rules : R.resolve(st.rules, n);
      b = head(g ? 'How this table plays' : 'House rules');
      if (!g) {
        b += `<p class="dim">${st.host ? 'Change anything. The rules below rewrite themselves to match.' : esc(st.hostName) + ' sets these.'}</p>`;
        if (st.notes.length) b += st.notes.map((x) => `<p class="note" role="status">${T.notes[x]}</p>`).join('');
        for (const key of Object.keys(T.groups)) {
          b += `<div><h3>${T.groups[key]}</h3>` + R.SETTINGS.filter((s) => s.group === key).map((s) => {
            const i = s.values.indexOf(st.rules[s.key]);
            return `<div class="set"><span>${T.settings[s.key][0]}</span>${stepper(s.key, valueLabel(s, st.rules[s.key], res), i > 0, i < s.values.length - 1)}</div>`;
          }).join('') + '</div>';
        }
        if (canEdit()) b += '<button class="btn" data-do="reset">Back to standard rules</button>';
        b += '<h2>How this table plays</h2>';
      }
      b += rulesText(res, n);
      if (g) b += ui.leaving ? '<p class="note">A bot takes your seat, and the game goes on without you.</p><button class="btn red" data-do="leave">Leave now</button>' : '<button class="btn" data-do="askleave">Leave this game</button>';
    } else if (ui.sheet === 'claim') {
      const h = g.history[g.history.length - 1], held = h.holders.includes(me());
      const k = held ? h.seen[me()].length : g.rules.dealt - 1;
      b = head(held ? 'What were you given?' : 'What did you see burn?') + '<p class="dim">Everyone will see this. It doesn\'t have to be true.</p>' +
        Array.from({ length: k + 1 }, (_, e) => { const l = [...Array(k - e).fill('crown'), ...Array(e).fill('eagle')]; return `<button class="btn" data-do="claim" data-v="${l.join()}">${T.letters(l)}</button>`; }).join('');
    } else if (ui.sheet === 'secret') b = head('My secret') + secret(g);
    return `<div class="sheet" role="dialog" aria-modal="true"><div>${b}</div></div>`;
  }
  const rulesText = (r, n) => T.describe(r, n).map(([t, s]) => `<div><h3>${t}</h3><p>${s}</p></div>`).join('');
  function secret(g) {
    const r = g.rules, friends = Object.keys(g.known).map(Number).filter((p) => p !== me());
    const names = (l) => l.map(nm).join(', ');
    const line = { loyal: 'Find Napoleon, and keep the crowns coming.', friend: 'Get eagles sealed, and let Napoleon know you are with him. Quietly.', leader: r.unmaskAt ? 'Work out who your friends are, then throw off the disguise.' : 'Stay hidden while your friends work.' }[g.role];
    let b = `<div class="role ${g.role === 'loyal' ? '' : 'secret'}"><p>You are ${g.role === 'leader' ? '' : 'a'}</p><h2>${T[g.role]}</h2><p>${line}</p></div>`;
    const lead = friends.filter((p) => g.known[p] === 'leader'), pals = friends.filter((p) => g.known[p] === 'friend'), clear = friends.filter((p) => g.known[p] === 'loyal');
    if (lead.length) b += `<p><b>Napoleon:</b> ${names(lead)}</p>`;
    if (pals.length) b += `<p><b>With you:</b> ${names(pals)}</p>`;
    if (g.role === 'leader' && r.hint && r.unmaskAt) b += `<p><b>Not with you:</b> ${clear.length ? names(clear) : 'Each sealed eagle rules someone out.'}</p>`;
    const h = g.history[g.history.length - 1];
    if (h && g.phase === 'talk') {
      if (h.holders.includes(me())) b += `<p>You were given ${T.letters(h.seen[me()])}.</p>`;
      else if (h.witness === me() && h.burnt) b += `<p><b>You are the witness.</b> Burned this round: ${T.letters(h.burnt)}.</p>`;
      else if (r.witness === 'secret') b += "<p>You are not this round's witness.</p>";
    }
    if (g.role === 'leader' && r.unmaskAt) {
      if (!g.canUnmask) b += `<p class="dim">${g.eagles < r.unmaskAt ? `You can reveal yourself once ${r.unmaskAt} eagles are sealed. So far: ${g.eagles}.` : 'You can reveal yourself when people are talking or choosing a Keeper.'}</p>`;
      else {
        b += `<h3>Throw off the disguise</h3><p class="dim">Name ${r.friends === 1 ? 'your one friend' : `all ${r.friends} friends`}. Get it right and you win. Get it wrong and you lose.</p><div class="seats">${st.names.map((_, p) => (p === me() || g.known[p] === 'loyal' ? '' : `<button class="seat ${ui.names.includes(p) ? 'pick' : ''}" data-do="name" data-v="${p}" aria-pressed="${ui.names.includes(p)}"><b>${nm(p)}</b><span></span></button>`)).join('')}</div>
        <button class="btn red" data-do="unmask" ${ui.names.length === r.friends ? '' : 'disabled'}>I am Napoleon</button>`;
      }
    }
    return b;
  }

  // ---- taps ----
  const setup = (rules, size) => link.send({ t: 'setup', rules, size });
  const DO = {
    async create() {
      try { const res = await fetch(SERVER + '/rooms', { method: 'POST' }); if (!res.ok) throw 0; online((await res.json()).code); }
      catch (e) { ui.err = "Couldn't reach the server. You can still play with bots."; render(); }
    },
    join() { const c = $('code').value.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(c)) { ui.err = 'Room codes are 4 letters and numbers.'; return render(); } online(c); },
    practice, how() { ui.sheet = 'how'; render(); },
    leave() { leave(); }, askleave() { ui.leaving = true; render(); },
    sheet(v) { ui.sheet = v; ui.leaving = false; render(); const s = $('sheet').firstElementChild; if (s) { s.scrollTop = 0; s.querySelector('button').focus({ preventScroll: true }); } },
    close() { ui.sheet = null; render(); },
    start() { link.send({ t: 'start' }); }, lobby() { link.send({ t: 'lobby' }); },
    less(k) { step(k, -1); }, more(k) { step(k, 1); },
    reset() { setup({}, st.size); },
    pick(v) { ui.pick = ui.pick === +v ? null : +v; render(); },
    ready() { act({ type: 'ready' }); }, unready() { act({ type: 'unready' }); },
    point() { act({ type: 'point', to: ui.pick }); }, propose() { act({ type: 'propose', to: ui.pick }); },
    yes() { act({ type: 'vote', yes: true }); }, no() { act({ type: 'vote', yes: false }); },
    choose(v) { ui.burn = +v; render(); },
    burn() { act({ type: 'burn', i: ui.burn, to: ui.pick == null ? undefined : ui.pick }); },
    wantaccuse() { ui.accuse = true; ui.pick = null; render(); }, noaccuse() { ui.accuse = false; ui.pick = null; render(); },
    accuse() { act({ type: 'accuse', to: ui.pick }); },
    claim(v) { const h = st.game.history[st.game.history.length - 1]; act({ type: 'claim', kind: h.holders.includes(me()) ? 'keeper' : 'witness', letters: v.split(',') }); ui.sheet = null; render(); },
    name(v) { v = +v; const f = st.game.rules.friends; ui.names = ui.names.includes(v) ? ui.names.filter((x) => x !== v) : ui.names.concat(v).slice(-f); render(); },
    unmask() { act({ type: 'unmask', names: ui.names }); },
  };
  function step(k, d) {
    if (k === 'size') return setup(st.rules, st.size + d);
    const s = R.SETTINGS.find((x) => x.key === k), v = s.values[s.values.indexOf(st.rules[k]) + d];
    if (v !== undefined) setup({ ...st.rules, [k]: v }, st.size);
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (!b || b.disabled) return;
    if ($('name')) { save('l', 'hr.name', $('name').value.trim().slice(0, 12)); if (b.dataset.do !== 'how') document.activeElement.blur(); }
    ui.err = '';
    DO[b.dataset.do](b.dataset.v);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.sheet) DO.close(); if (e.key === 'Enter' && e.target.id === 'code') DO.join(); });
  window.__hr = { get st() { return st; }, get link() { return link; }, act };
  render();
  const back = SERVER && load('s', 'hr.room');
  if (back) online(back);
})();
