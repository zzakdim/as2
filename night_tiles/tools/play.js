/* node tools/play.js <out dir> [width] [height] [tables] [seed] [case] [tables a new player has beaten]: taps through a real run in Chromium with the bot's sort of choices, saves screenshots and
   checks every screen for script errors, sideways overflow, clipped text and small buttons. */
'use strict';
const { chromium } = require('playwright'), path = require('path'), fs = require('fs');
(async () => {
  const [, , out, W = 390, H = 844, TABLES = 7, SEED = 5, CASE = 'garden', KNOW] = process.argv; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: +W, height: +H }, deviceScaleFactor: 1, hasTouch: true }), errs = new Set(); let n = 0; const seen = {};
  p.on('pageerror', e => errs.add(e.message + ' ' + (e.stack || '').split('\n')[1])); p.on('requestfailed', r => errs.add('missing ' + r.url()));
  const check = async t => { for (const e of await p.evaluate(() => {
    const l = [], st = document.querySelector('#stage').getBoundingClientRect(), z = st.width / 390, root = document.querySelector('#sheet').hidden ? document.querySelector('#scr') : document.querySelector('#sheet');
    for (const el of root.querySelectorAll('*')) { if (el.closest('.crop') || el.closest('svg')) continue; const r = el.getBoundingClientRect(); if (!r.width) continue; const nm = el.className + ' ' + (el.textContent || '').slice(0, 24); if ((r.right > st.right + 2 || r.left < st.left - 7 * z) && !el.matches('.rays,.price,.fin,.burst')) l.push('off the side: ' + nm);
      if (!el.closest('.scroll,.body') && r.bottom > st.bottom + 1) l.push('off the bottom: ' + nm); if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && el.clientWidth && getComputedStyle(el).display !== 'inline' && el.textContent.trim()) l.push('text wider than its box: ' + nm);
      if (el.matches('button') && !el.matches('.t,.thr,.charm,[data-do=book],[data-do=charm]') && (r.height < 43 * z || r.width < 36 * z)) l.push('small button: ' + nm + ' ' + Math.round(r.width / z) + 'x' + Math.round(r.height / z)); if (el.children.length === 0 && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 15 && !el.closest('.t,.fin,.charm,.price') ) l.push('small text: ' + nm + ' ' + getComputedStyle(el).fontSize); }
    const bo = document.querySelector('.boss'), bt = bo && bo.querySelector('div'); if (bt && bt.getBoundingClientRect().height > bo.getBoundingClientRect().height) l.push('landlord strip cut off');
    const k = [...document.querySelectorAll('.play > *')]; for (let i = 1; i < k.length; i++) if (k[i].getBoundingClientRect().top < k[i - 1].getBoundingClientRect().bottom - 1) l.push('overlap: ' + k[i].className); const m = document.querySelector('.mid2'); if (m && m.scrollHeight > m.clientHeight + 2) l.push('rack area too tight by ' + (m.scrollHeight - m.clientHeight)); return [...new Set(l)];
  })) errs.add(t + ': ' + e); };
  const shot = async (t, max = 2) => { const bad = errs.size; await check(t); if (errs.size > bad) await p.screenshot({ path: path.join(out, 'problem-' + errs.size + '-' + t + '.png') }); if ((seen[t] = (seen[t] || 0) + 1) > max) return; await p.waitForTimeout(60); await p.screenshot({ path: path.join(out, String(n++).padStart(2, '0') + '-' + t + '.png') }); };
  const idle = () => p.waitForFunction(() => !window.__nt.busy, null, { timeout: 15000 }), tap = async q => { await p.locator(q).first().click({ timeout: 4000 }); await idle(); };
  await p.goto('file://' + path.resolve(__dirname, '../game/index.html') + '?quick'); await p.waitForTimeout(500); await shot('title');
  await p.evaluate(([seed, box, know]) => window.__nt.set(Run.create(+seed, { box, gentle: box === 'garden', know })), [SEED, CASE, KNOW === undefined ? undefined : +KNOW]);
  for (let g = 0; g < 900; g++) {
    await idle(); const st = await p.evaluate(() => { const s = window.__nt.s; return { phase: s.over ? 'over' : s.phase, at: Run.tableNo(s), boss: Run.boss(s) }; });
    if (st.phase === 'over') { await shot('over'); break; }
    if (st.phase === 'door') { await shot('door'); if (st.at > +TABLES) break; await tap('[data-do=enter]'); await shot(st.boss ? 'landlord' : 'deal'); }
    else if (st.phase === 'bill') { await shot('bill'); if (await p.locator('[data-do=won]').count()) { await tap('[data-do=won]'); await shot('won'); await tap('[data-do=endless]'); } else await tap('[data-do=market]'); }
    else if (st.phase === 'play') {
      const todo = await p.evaluate(() => { const s = window.__nt.s, n = s.n; if (n.ready) return n.landed ? 'pay' : 'draw'; if (n.hid.length) return [n.rack[0].id]; const v = Run.view(s); if (!v.full) for (let i = 0; i < n.offers.length; i++) if (Run.options(s, i, v).some(q => q.better)) return 'grab' + i; if (document.querySelector('[data-do=four]')) return 'four'; if (v.full || n.paid + v.total >= n.rent || !n.cups) return 'pay'; const w = Run.waits(s, v); if (w && w.live >= 5 && n.cups > 2) return 'ready';
        const l = v.loose.map(t => ({ id: t.id, u: v.loose.filter(q => q !== t && (q.k === t.k || (t.k < 27 && Math.floor(q.k / 9) === Math.floor(t.k / 9) && Math.abs(q.k - t.k) < 3))).length })).sort((a, c) => a.u - c.u); return l.length ? l.slice(0, Math.max(1, Math.min(Run.limit(s), l.length - 4))).map(x => x.id) : 'pay'; });
      if (Array.isArray(todo)) { for (const id of todo) await p.click(`.rack [data-tile="${id}"]`); await shot('chosen'); await tap('[data-do=throw]'); if (st.boss) await shot('landlord thrown'); }
      else if (todo.startsWith('grab')) { await shot('offer'); await p.click(`.thr[data-i="${todo[4]}"]`); await idle(); if (await p.isVisible('#sheet')) { await shot('choose'); await tap('[data-do=take1]'); } await shot('grabbed'); }
      else if (todo === 'ready') { await shot('ready'); await tap('[data-do=ready]'); await shot('asked'); await tap('[data-do=callready]'); await shot('waiting'); } else if (todo === 'draw') { await tap('.act [data-do=draw]'); await shot('drawn', 1); } else { await shot('pay'); await tap(`[data-do=${todo}]`); }
    } else if (st.phase === 'open') { const kind = await p.evaluate(() => window.__nt.s.open.kind); await shot('open ' + kind, 1); await tap('[data-do=take]'); if (await p.isVisible('#sheet')) { await shot('full sleeve', 1); if (await p.locator('[data-do=takeuse]').count()) await tap('[data-do=takeuse]'); else await tap('.x'); } if (await p.evaluate(() => window.__nt.s.phase === 'open') && await p.locator('[data-do=shut]').count()) await tap('[data-do=shut]'); }
    else if (st.phase === 'pick') { await p.locator('.pick .t').first().click(); if (await p.locator('[data-do=dopick][aria-disabled=true]').count()) await p.locator('.pick .t').nth(1).click(); await shot('pick', 1); await tap('[data-do=dopick]'); if (await p.evaluate(() => window.__nt.s.phase === 'pick')) await tap('[data-do=unpick]'); }
    else if (st.phase === 'market') {
      await shot('market', 3); const can = await p.evaluate(() => { const s = window.__nt.s, m = s.market, i = m.charms.findIndex(c => !c.sold && c.cost <= s.coins && Run.fitsShelf(s, c.fin)); if (i >= 0) return ['charm', i]; if (m.guest && !m.guest.sold && s.coins >= Run.guestCost(s, m.guest.id) + 2 && s.guests.includes('regular')) return ['guest', 1]; const t = m.tins.findIndex(q => !q.sold && q.cost <= s.coins); if (t >= 0) return ['tin', t]; const c = m.crafts.findIndex((q, j) => !q.sold && Run.craftCost(s, j) <= s.coins); return c >= 0 ? ['craft', c] : null; });
      if (!can) { await tap('[data-do=leave]'); continue; } await p.locator(`[data-do=buy${can[0]}]`).nth(can[0] === 'guest' ? 0 : can[1]).click(); if (can[0] !== 'craft') { await shot('buy ' + can[0], 1); await tap(can[0] === 'guest' ? `[data-do=seat][data-i="1"]` : `[data-do=buy${can[0]}2]`); }
    }
  }
  console.log(`${W}x${H} ${CASE}: ${n} screenshots,`, errs.size ? errs.size + ' PROBLEMS\n  ' + [...errs].slice(0, 25).join('\n  ') : 'no problems'); await b.close();
})();
