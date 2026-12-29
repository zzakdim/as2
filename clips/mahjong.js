/* Mahjong Night clips for beginners, drawn with the game's own tiles, table and sounds.
   Run: NODE_PATH=$(npm root -g) node clips/mahjong.js <out dir> [soon|live] [clip ids]
   "soon" ends on "Coming to iPhone" (until Apple approves 1.0), "live" on "Free on the App Store". */
'use strict';
const path = require('path'), fs = require('fs'), { open, shoot, FPS } = require('./film.js');
const root = path.join(__dirname, '..', 'mahjong'), game = 'file://' + path.join(root, 'www', 'index.html');
const [dir = 'out', end = 'soon', ...ids] = process.argv.slice(2);
const SAVE = { introDone: true, unlocked: 2, wins: {}, played: {}, seen: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 }, hints: true, corners: true, sound: true, name: 'You', history: {}, targets: {} };
const store = { 'mjnight.v1': JSON.stringify(SAVE) }, D = r => r - 1, B = r => 8 + r, C = r => 17 + r, RED = 31;
const CSS = `
#filmcap{position:fixed;inset:0;z-index:99999;font-family:Fredoka,sans-serif;font-weight:700;color:#fff8e6;text-align:center;overflow:hidden}
#filmcap.felt{background:radial-gradient(120% 70% at 50% 42%,#26806d,#17544a 75%)}
#filmcap .cap{position:absolute;left:18px;right:18px;top:92px;font-size:40px;line-height:1.08;text-shadow:0 3px 0 rgba(0,0,0,.28)}
#filmcap .cap i,#filmcap .foot i{font-style:normal;color:#ffd166}
#filmcap .foot{position:absolute;left:40px;right:40px;top:548px;font-size:26px;line-height:1.2;text-shadow:0 2px 0 rgba(0,0,0,.28)}
#filmcap .mid{position:absolute;left:0;right:0;top:225px;height:310px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px}
#filmcap .r{display:flex;gap:4px;justify-content:center}
#filmcap .tile{--tw:var(--s,64px);transition:transform .25s,opacity .25s}
#filmcap .tile.pop{animation:clipdrop .34s cubic-bezier(.3,1.5,.5,1) backwards}
#filmcap .tile.up{transform:translateY(-16px);box-shadow:0 0 0 4px #ffd166,0 6px 0 #1d6e57}
#filmcap .tile.gone{transform:translateY(-190px) rotate(14deg);opacity:0}
#filmcap .tile.dim{filter:brightness(.62)}
#filmcap .big{font-size:120px;color:#ffd166;text-shadow:0 5px 0 rgba(0,0,0,.3)}
#filmcap .end{position:absolute;inset:0;background:radial-gradient(120% 70% at 50% 42%,#26806d,#17544a 75%);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding-bottom:60px}
#filmcap .end img{width:186px;border-radius:42px;box-shadow:0 10px 26px rgba(0,0,0,.4)} #filmcap .end b{font-size:44px;line-height:1.05} #filmcap .end span{font-size:25px;color:#ffd166}
@keyframes clipdrop{from{transform:translateY(-60px) scale(1.15);opacity:0}}`;
const icon = 'data:image/png;base64,' + fs.readFileSync(path.join(root, 'store', 'art', 'icon-1024.png')).toString('base64');
const out = id => path.join(dir, `mahjong-night-${id}${end === 'live' ? '-live' : ''}.mp4`);
const endCard = o => o.p.evaluate(([icon, t]) => { document.getElementById('filmcap').innerHTML = `<div class="end"><img src="${icon}"><b>Mahjong Night</b><span>Learn it from zero.<br>${t}</span></div>`; }, [icon, end === 'live' ? 'Free on the App Store' : 'Coming to iPhone']);

// A felt page over the game. set({cap, foot, rows}) redraws it; rows are lists of tiles, null = a gap.
async function felt() {
  const o = await open(game, { store, css: CSS });
  await o.p.evaluate(() => { const c = document.getElementById('filmcap'); c.className = 'felt'; c.innerHTML = '<div class="cap"></div><div class="mid"></div><div class="foot"></div>';
    window.clip = { cap: h => { c.querySelector('.cap').innerHTML = h; }, foot: h => { c.querySelector('.foot').innerHTML = h; }, big: h => { c.querySelector('.mid').innerHTML = `<div class="big">${h}</div>`; },
      rows(rows, size, pop) { const m = c.querySelector('.mid'); m.innerHTML = ''; m.style.setProperty('--s', size + 'px'); let n = 0; for (const r of rows) { const d = document.createElement('div'); d.className = 'r'; for (const k of r) { if (k == null) { const g = document.createElement('span'); g.style.width = size * .3 + 'px'; d.append(g); } else { const t = tileEl(k, pop ? 'pop' : ''); t.style.animationDelay = n++ * 90 + 'ms'; if (pop) setTimeout(() => Sound.clack(1.1 + Math.random() * .4), n * 90 + 120); d.append(t); } } m.append(d); } },
      mark(is, cls) { const t = c.querySelectorAll('.mid .tile'); for (const i of is) t[i].classList.add(cls); }, clack: v => Sound.clack(v), chime: () => Sound.chime() }; });
  return o;
}
/* Plays a list of [second, function in the page, argument]. */
const script = async (o, id, secs, beats) => { let i = 0; const t = await shoot(o, out(id), secs, async (n, s) => { while (i < beats.length && s >= beats[i][0]) { const [, f, a] = beats[i++]; if (f === endCard) await endCard(o); else await o.p.evaluate(f, a); } }); return [o, t]; };

const CLIPS = {
  /* The whole goal of the game, one idea at a time. */
  async twenty() {
    const o = await felt(), show = ([cap, foot, rows, size]) => { clip.cap(cap); clip.foot(foot || ''); clip.rows(rows, size, true); };
    return script(o, 'twenty', 22, [
      [0, show, ['Mahjong looks hard.<br><i>It isn’t.</i>', '', [[D(1), B(1), RED], [C(5), 27, B(8)]], 84]],
      [2.6, show, ['Three in a row<br><i>is a set</i>', '3-4-5, all the same suit', [[D(3), D(4), D(5)]], 104]],
      [5.8, show, ['Three the same<br><i>is a set too</i>', 'Any tile will do', [[B(6), B(6), B(6)]], 104]],
      [8.8, show, ['Two the same<br><i>is a pair</i>', '', [[RED, RED]], 104]],
      [11.2, show, ['Four sets<br><i>and a pair</i>', '', [[D(3), D(4), D(5), null, B(6), B(6), B(6)], [C(7), C(8), C(9), null, B(2), B(3), B(4)], [RED, RED]], 54]],
      [15.4, () => { clip.cap('<i>Mahjong!</i>'); clip.foot('That’s the whole goal.'); clip.chime(); clip.mark([...Array(14).keys()], 'up'); }],
      [19, endCard]]);
  },
  /* A quiz people can answer in the comments; the second answer is the first real trick of the game. */
  async throw() {
    const o = await felt();
    const ask = ([cap, rows]) => { clip.cap(cap); clip.foot('Goal: two sets and a pair'); clip.rows(rows, 84, true); };
    const count = n => { clip.foot(`<span style="font-size:54px;color:#ffd166">${n}</span>`); clip.clack(1.8); };
    const best = ([i, cap, foot]) => { clip.cap(cap); clip.foot(foot); clip.mark([i], 'up'); clip.chime(); }, toss = i => { clip.mark([i], 'gone'); clip.clack(1); };
    const one = [[D(3), D(4), D(5), B(9)], [B(7), B(7), B(2), B(3)]], two = [[B(5), B(5), B(5), D(6)], [D(2), D(2), D(7), D(9)]];
    return script(o, 'throw', 27, [
      [0, ask, ['You have to throw<br>one. <i>Which?</i>', one]],
      [3, count, 3], [4, count, 2], [5, count, 1],
      [6, best, [3, 'The <i>9 Bamboo</i>', 'It’s alone. The 2-3 only needs a <i>1 or a 4</i>.']], [8.6, toss, 3],
      [9.8, ask, ['OK, harder.<br><i>Which one now?</i>', two]],
      [13.2, count, 3], [14.2, count, 2], [15.2, count, 1],
      [16.2, best, [7, 'The <i>9 Dots</i>', '6-7 takes a <i>5 or an 8</i>.<br>7-9 only takes an 8.']], [21, toss, 7],
      [21.6, () => clip.foot('More ways to win.<br><i>That’s the trick.</i>')], [24, endCard]]);
  },
  /* A real first round at Table 1, played with the coach's own suggestions. */
  async round() {
    const o = await open('file://' + path.join(__dirname, 'stage.html'), { store, css: CSS + '#g{position:absolute;left:0;top:215px;width:667px;height:375px;border:0;transform-origin:0 0;transform:scale(.6477)}#filmcap .foot{top:486px}' });
    await o.p.evaluate(u => { const f = document.createElement('iframe'); f.id = 'g'; f.src = u; document.body.prepend(f); const c = document.getElementById('filmcap'); c.innerHTML = '<div class="cap"></div><div class="foot"></div>'; window.say = (q, h) => { const e = c.querySelector(q); if (e && e.innerHTML !== h) e.innerHTML = h; }; }, game + '?offline&fast');
    const f = await (await o.p.waitForSelector('#g')).contentFrame(); await f.waitForFunction(() => window.__mj && document.readyState === 'complete');
    o.game = f; await o.step(100, 5); await f.evaluate(() => __mj.findTable(2)); for (let i = 0; i < 200 && !await f.evaluate(() => __mj.Game.view && __mj.Game.view.phase === 'turn'); i++) await o.step(33);
    const say = (cap, foot) => o.p.evaluate(([c, t]) => { say('.cap', c); say('.foot', t); }, [cap, foot]);
    await say('Your first round<br><i>of mahjong</i>', 'Goal: two sets and a pair');
    let won = 0, fin = 0, wait = 0, throws = 0, picked = false;
    const t = await shoot(o, out('round'), 55, async n => {
      if (fin) return n - fin < 3 * FPS;
      if (won) { if (n - won > 4 * FPS) { fin = n; await endCard(o); } return true; }
      if (n < 2.2 * FPS) return true;
      const v = await f.evaluate(() => { const v = __mj.Game.view; if (!v) return {}; if (v.phase === 'over') return { over: true, me: v.result && v.result.winner === v.you }; if (!v.options.length) return {}; if (v.options.some(x => x.type === 'win')) return { win: true }; if (v.phase === 'claim') return { pass: true }; const s = { step: v.step, hands: [v.hand, [], [], []], melds: v.melds, discards: v.discards, flowers: v.flowers }; const k = MJBots.rankDiscards(s, 0)[0].k; return { tile: k }; });
      const click = s => f.evaluate(s => { const e = document.querySelector(s); if (e) e.click(); }, s);
      if (v.over) { won = n; await say('You won<br><i>your first round!</i>', ''); if (!v.me) o.errs.push('the round was lost'); return true; }
      if (v.win) { if (!wait) { wait = n; await say('That’s it.<br><i>Two sets and a pair!</i>', 'Tap Mahjong!'); } if (n - wait > 1.6 * FPS) { await click('.act.win'); wait = 0; } return true; }
      if (v.pass) { await click('.act.pass'); return true; }
      if (v.tile != null) { if (!wait) { wait = n; await say(throws < 2 ? 'Draw one.<br><i>Throw one.</i>' : 'Keep what fits.<br><i>Throw what doesn’t.</i>', throws < 2 ? 'The coach makes a good throw <i>glow</i>.' : ''); }
        const slow = throws < 2 ? 1.7 : .8, tap = k => f.evaluate(k => { const e = [...document.querySelectorAll('#hand .tile')].reverse().find(t => t.dataset.k == k); if (e) e.click(); }, k);
        if (!picked && n - wait > slow * FPS) { picked = true; await tap(v.tile); } else if (picked && n - wait > (slow + .35) * FPS) { await tap(v.tile); picked = false; wait = 0; throws++; } }
      return true;
    }, { speed: () => (won || fin || wait ? 1 : 2) });
    return [o, t];
  },
};
(async () => { fs.mkdirSync(dir, { recursive: true }); for (const id of ids.length ? ids : Object.keys(CLIPS)) { const [o, t] = await CLIPS[id](); console.log(id, end, t.toFixed(1), 's', o.errs.length ? o.errs : 'no errors'); await o.b.close(); } })();
