// "Play with bots" in the built single file, several games side by side, some with odd house rules.
// Run: node hidden_role/build.js && node hidden_role/tests/solo.test.js
const { chromium } = require('playwright'), assert = require('assert'), path = require('path');
(async () => {
  const b = await chromium.launch(), rules = [{}, {}, { choose: 'propose', hands: 2 }, { hands: 3, witness: 'named', arrestOut: true }, { leaderKnows: true, crownsToWin: 4, rounds: 0 }, { claims: false, witness: 'off', talk: 60 }];
  await Promise.all(rules.map(async (r, i) => {
    const p = await (await b.newContext({ viewport: { width: 375, height: 667 } })).newPage(), errs = [];
    p.on('pageerror', (e) => errs.push(e.message)); await p.addInitScript(() => { window.HR_FAST = true; });
    await p.goto('file://' + path.join(__dirname, '../dist/index.html')); assert.ok(!(await p.$('[data-do=create]')), 'no rooms without a server');
    await p.click('[data-do=practice]'); await p.waitForSelector('[data-do=start]');
    await p.evaluate((x) => window.__hr.link.send({ t: 'setup', rules: x, size: 5 + Math.floor(Math.random() * 6) }), r); await p.click('[data-do=start]');
    if (i === 0) { // you can leave mid-game, after a second tap
      await p.waitForSelector('[data-v=rules]'); await p.click('[data-v=rules]'); await p.click('[data-do=askleave]'); await p.click('[data-do=leave]');
      await p.click('[data-do=practice]'); await p.click('[data-do=start]');
    }
    // tap random visible controls; this also opens sheets, accuses, claims and unmasks
    const res = await p.evaluate(async () => {
      const seen = new Set(); let bad = '';
      for (let k = 0; k < 6000; k++) {
        const s = window.__hr.st; if (s && s.game && s.game.phase === 'over') return { why: s.game.result.why, seen: [...seen], bad, taps: k };
        const root = document.querySelector('#sheet button') ? '#sheet' : '#app';
        const all = [...document.querySelectorAll(root + ' [data-do]')].filter((x) => !x.disabled && !['leave', 'unready'].includes(x.dataset.do));
        if (/undefined|NaN|\[object/.test(document.body.innerText)) bad = document.body.innerText.slice(0, 400);
        const x = all[Math.floor(Math.random() * all.length)]; if (x) { seen.add(x.dataset.do); x.click(); }
        await new Promise((f) => setTimeout(f, 4));
      }
      return { stuck: window.__hr.st.game && window.__hr.st.game.phase };
    });
    assert.ok(res.why, 'table ' + i + ' ' + JSON.stringify(res)); assert.strictEqual(res.bad, ''); assert.deepStrictEqual(errs, []);
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('  ✓', JSON.stringify(r), 'ended by', res.why, 'after', res.taps, 'taps');
  }));
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
