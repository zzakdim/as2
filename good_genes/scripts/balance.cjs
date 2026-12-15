// Balance bot: plays many seasons in a headless browser with a simple no-planning strategy
// (first legal pair, give a puppy to any family it fits, else keep, else rehome) and prints
// coins earned, missed bills and gene discoveries. Usage: node scripts/balance.cjs [seasons] [start|all]
// Needs Playwright (npx playwright install chromium) and a fresh `npm run build:preview`.
const { chromium } = require('playwright');
const { join } = require('node:path');

const seasons = +process.argv[2] || 40;
const mode = process.argv[3] === 'all' ? 'devall' : 'devreset';

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 860 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + join(__dirname, '..', 'dist', 'good-genes.html'));
  const res = await page.evaluate(([n, mode]) => {
    const q = (s) => document.querySelector(s), qa = (s) => [...document.querySelectorAll(s)];
    q(`[data-act=${mode}]`).click();
    const out = [];
    for (let run = 0; run < n; run++) {
      if (q('[data-act=gohome]')) q('[data-act=gohome]').click();
      if (q('[data-act=again]')) q('[data-act=again]').click();
      if (!q('[data-act=draft]')) { localStorage.removeItem('gg-run'); location.reload(); return out; }
      for (let i = 0; i < 3; i++) qa('[data-act=draft]')[i].click();
      q('[data-act=start]').click();
      let found = null, guard = 0;
      while (!q('[data-act=gohome]') && guard++ < 500) {
        if (q('.found')) found = q('.found b').textContent.replace(/^New gene discovered: |!$/g, '');
        if (q('[data-act=perk]')) { q('[data-act=perk]').click(); continue; }
        if (q('.litter')) {
          const w = q('.born-wrap:not(.gone)');
          if (w) { (w.querySelector('.give') || w.querySelector('[data-act=keep]:not([disabled])') || w.querySelector('[data-act=home]')).click(); continue; }
          q('[data-act=next]').click(); continue;
        }
        let done = false; const m = qa('[data-act=select]').length;
        for (let i = 0; i < m && !done; i++) for (let j = i + 1; j < m && !done; j++) {
          qa('[data-act=select]')[i].click(); qa('[data-act=select]')[j].click();
          if (!q('[data-act=breed]').disabled) { q('[data-act=breed]').click(); done = true; } else qa('.pup.sel [data-act=select]').forEach((x) => x.click());
        }
        if (!done) { out.push({ stuck: true }); break; }
      }
      out.push({ earned: +q('.big b')?.textContent, early: !!q('.why'), found });
    }
    return out;
  }, [seasons, mode]);
  const e = res.filter((r) => !r.stuck).map((r) => r.earned).sort((a, b) => a - b);
  const pct = (p) => e[Math.min(e.length - 1, Math.floor(e.length * p))];
  console.log(`${res.length} seasons (${mode === 'devall' ? 'all genes' : 'start with 3 genes'})`);
  console.log(`coins earned: p25 ${pct(0.25)}, median ${pct(0.5)}, p75 ${pct(0.75)}, max ${e[e.length - 1]}`);
  console.log(`missed a bill: ${res.filter((r) => r.early).length}, stuck: ${res.filter((r) => r.stuck).length}`);
  console.log(`discoveries: ${res.map((r, i) => (r.found ? `season ${i + 1} ${r.found}` : null)).filter(Boolean).join(', ') || 'none'}`);
  if (errors.length) { console.log('page errors:', errors); process.exitCode = 1; }
  await browser.close();
})();
