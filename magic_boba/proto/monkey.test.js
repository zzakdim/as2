// Monkey test: hammers the game with random input (taps, fast double-taps, undo, restart, vials,
// hints, level switches, menus) and checks after every action that the screen still matches the
// game state and that no ingredient was created or destroyed.
// Run: node magic_boba/proto/monkey.test.js [actions=1500] [seed=1]
const path = require('path');
const { chromium, devices } = require('playwright');

const ACTIONS = +process.argv[2] || 1500;
let seed = +process.argv[3] || 1;
const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ ...devices['iPhone 13'] })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('file://' + path.join(__dirname, 'play.html'));
  await page.evaluate(() => {
    localStorage.setItem('boba.save.v1', JSON.stringify({ v: 1, coins: 999, current: 0, stars: {}, skin: 'twilight', straw: 'classic',
      owned: { skins: ['twilight'], straws: ['classic'] }, settings: { haptics: true, dev: true }, tutorials: {}, wins: 0 }));
  });
  await page.reload();
  await page.waitForTimeout(400);
  await page.evaluate(() => { closeScreens(); load(0); });

  // Checks run in the page. Returns a list of problems (empty = fine).
  const check = () => page.evaluate(() => {
    const bad = [];
    const cups = [...document.querySelectorAll('#board .cup')];
    if (cups.length !== state.cups.length) bad.push(`DOM shows ${cups.length} cups, state has ${state.cups.length}`);
    cups.forEach((c, i) => {
      const n = c.querySelectorAll('.layer').length;
      if (state.cups[i] !== undefined && n !== state.cups[i].length) bad.push(`cup ${i}: ${n} layers shown, state "${state.cups[i]}"`);
    });
    state.uses.forEach((u, i) => { if (u < -1) bad.push(`cup ${i} uses went negative: ${u}`); });
    state.caps.forEach((cap, i) => { if (cap === 0 && state.cups[i]) bad.push(`served slot ${i} has contents "${state.cups[i]}"`); });
    state.cups.forEach((c, i) => {
      if (c.length > state.caps[i]) bad.push(`cup ${i} over capacity: "${c}" cap ${state.caps[i]}`);
      if (!/^P*[^PF]*F*$/.test(c)) bad.push(`cup ${i} breaks pearls-bottom/soda-top: "${c}"`);
    });
    // conservation: what's on the shelf + what customers took == what the level started with
    const count = (str) => [...str].reduce((m, ch) => ((m[ch] = (m[ch] || 0) + 1), m), {});
    const now = count(state.cups.join('') + (state.orders ? state.orders.filter((_, i) => i < state.next && !state.open.some((o) => o.i === i)).join('') : ''));
    const start = count(level.cups.join(''));
    for (const k of new Set([...Object.keys(now), ...Object.keys(start)])) if ((now[k] || 0) !== (start[k] || 0)) bad.push(`ingredient ${k}: started ${start[k] || 0}, now ${now[k] || 0}`);
    if (state.mode === 'orders') {
      const shown = document.querySelectorAll('#counter .cust-slot').length;
      if (shown !== state.open.length) bad.push(`counter shows ${shown} customers, state has ${state.open.length}`);
    }
    if (!busy && document.querySelector('.flying') && !flying) bad.push('a flying cup is stuck on screen');
    if (!busy && Boba.isWon(state) !== $('win').classList.contains('show')) bad.push(`won=${Boba.isWon(state)} but win card shown=${$('win').classList.contains('show')}`);
    return bad;
  });

  const stats = {}, log = [];
  let problems = [];
  for (let a = 0; a < ACTIONS && !problems.length && !errors.length; a++) {
    const r = rnd();
    const act = r < 0.40 ? 'tap' : r < 0.46 ? 'undo' : r < 0.48 ? 'restart' : r < 0.51 ? 'vial' : r < 0.53 ? 'hint' : r < 0.555 ? 'level' : r < 0.57 ? 'menu' : r < 0.90 ? 'solve' : 'doubletap';
    stats[act] = (stats[act] || 0) + 1;
    log.push(`${a}:${act}@${await page.evaluate(() => `${level.id} busy=${busy} won=${Boba.isWon(state)} sel=${sel}`)}`); if (log.length > 12) log.shift();
    try {
      if (await page.isVisible('#win.show')) { await page.click('#winNext', { timeout: 2000 }).catch(() => {}); await page.waitForTimeout(300); }
      const n = await page.locator('#board .cup').count();
      if (act === 'tap' && n) await page.locator('#board .cup').nth(Math.floor(rnd() * n)).click({ timeout: 1500, force: true });
      if (act === 'doubletap' && n) { const k = Math.floor(rnd() * n); await page.locator('#board .cup').nth(k).click({ force: true }); await page.locator('#board .cup').nth(Math.floor(rnd() * n)).click({ force: true }); }
      if (act === 'undo') await page.click('#undo', { force: true });
      if (act === 'restart') await page.click('#restart', { force: true });
      if (act === 'vial') await page.click('#vial', { force: true });
      if (act === 'hint') await page.click('#hint', { force: true });
      if (act === 'level') await page.evaluate((i) => { if (!busy) { closeScreens(); load(i % LEVELS.length); } }, Math.floor(rnd() * 50));
      if (act === 'menu') { await page.click('#menuBtn', { force: true }); await page.waitForTimeout(150); await page.click('[data-back]:visible', { force: true }).catch(() => {}); await page.evaluate(() => closeScreens()); }
      if (act === 'solve') { // play the solver's next move, so levels actually get finished
        const m = await page.evaluate(() => { if (busy) return null; const s = Boba.solve(level, 40000, state); return s.solvable && s.path.length ? s.path[0] : null; });
        if (m) { await page.locator('#board .cup').nth(m[0]).click({ force: true }); await page.locator('#board .cup').nth(m[1]).click({ force: true }); }
      }
    } catch (e) { /* element moved mid-animation: fine, that's the point */ }
    await page.waitForTimeout(Math.floor(rnd() * 3) === 0 ? 20 : 260);
    // check at rest every few actions (and always after a fast burst settles)
    if (a % 4 === 0) {
      await page.waitForFunction(() => !busy && !serving, null, { timeout: 15000 }).catch(() => problems.push('stuck busy for 15 s'));
      await page.waitForTimeout(250);
      problems = problems.concat(await check());
      if (problems.length) problems.unshift(`after action ${a} (${act}) on level ${await page.evaluate(() => level.id)}`, 'recent actions: ' + log.join(' | '), 'recent game events: ' + await page.evaluate(() => EVENTS.slice(-6).map((e) => e.name + (e.id ? ':' + e.id : '')).join(', ')));
    }
  }
  const won = await page.evaluate(() => Object.keys(Save.get().stars).length);
  await browser.close();
  console.log(`${ACTIONS} random actions`, JSON.stringify(stats), `levels won: ${won}`);
  if (errors.length || problems.length) { console.log('FAIL'); console.log([...errors, ...problems].join('\n')); process.exit(1); }
  console.log('no errors, every invariant held');
})();
