// UI for Pup Blast: screens, drag-and-drop, the gacha reveal and the ad touchpoints.
(function () {
  'use strict';

  const { Core, Pups, Powers, Gacha, State, Event, Challenge, Ads, Audio, PullFX, PowerFX, Levels, Store, Leaderboards, Analytics, Art } = window.PB;
  const ECON = Gacha.ECONOMY;
  const { sfx, haptic, hapticTick, hapticDrag, rumble, hapticNotify, hapticPattern } = Audio;
  const $ = (sel) => document.querySelector(sel);

  const BONE_SVG = '<svg class="bone" viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" fill="currentColor"/></svg>';

  const FLAKE_SVG = '<svg class="flake" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/><path d="M9.2 4.2 12 6.6l2.8-2.4M9.2 19.8 12 17.4l2.8 2.4M4.6 10.6l3.5-.9-.9-3.4M19.4 13.4l-3.5.9.9 3.4M4.6 13.4l3.5.9-.9 3.4M19.4 10.6l-3.5-.9.9-3.4"/></g></svg>';
  const HEART_SVG = '<svg class="flake heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C7 17.2 2.5 13.6 2.5 8.6 2.5 5.5 4.9 3.2 7.8 3.2c1.8 0 3.3.9 4.2 2.3.9-1.4 2.4-2.3 4.2-2.3 2.9 0 5.3 2.3 5.3 5.4 0 5-4.5 8.6-9.5 12.4Z" fill="currentColor"/><path d="M6.6 6.6c-.9.5-1.4 1.4-1.5 2.4" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".7"/></svg>';
  // An event's token icon (a snowflake for Winter Pups, a heart for Puppy Love).
  const tokIcon = (ev) => (ev && ev.theme === 'love' ? HEART_SVG : FLAKE_SVG);

  function safeStorage() {
    try { const s = window.localStorage; s.getItem('x'); return s; } catch (e) { return null; }
  }
  const storage = safeStorage();
  const firstBoot = !storage || !storage.getItem(State.KEY);
  // In the iOS app the save is also copied to native storage (Capacitor Preferences), because iOS can
  // clear a web view's localStorage when the phone runs low on space. If localStorage comes up empty,
  // the native copy is restored and the page reloads with it.
  const cap = window.Capacitor;
  const Prefs = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Preferences;
  let state = State.load(storage);
  // An empty or unreadable save checks the native copy first, and never overwrites a copy it couldn't read.
  const needRestore = firstBoot || state.corrupt;
  delete state.corrupt;
  let backupReady = !(needRestore && Prefs);
  if (!backupReady) {
    Prefs.get({ key: State.KEY }).then(({ value }) => {
      if (value && storage) { storage.setItem(State.KEY, value); location.reload(); return; }
      if (value) { try { state = State.normalize(JSON.parse(value)); } catch (e) { /* keep the fresh save */ } }
      backupReady = true;
      save();
    }).catch(() => { /* leave the backup alone this session */ });
  }
  const comeback = State.comebackGift(state, Date.now()); // a week+ away: a free dig (before the rolls move `seen`)
  const loginBonus = State.rollDaily(state, Date.now());
  const newWeek = State.rollWeekly(state, Date.now());
  const save = () => {
    State.save(storage, state);
    if (Prefs && backupReady) Prefs.set({ key: State.KEY, value: JSON.stringify(state) }).catch(() => {});
  };
  save();
  function applySettings() {
    window.PB.artStyle = state.settings.artStyle || 'bean';
    Audio.setSound(state.settings.sound);
    Audio.setMusic(state.settings.music !== false);
    Audio.setHaptics(state.settings.haptics);
  }
  applySettings();
  // Text appears in the phone's language (or the one picked in Settings); see i18n.js.
  const I18N = window.PB.I18N;
  I18N.start(state.settings.lang, document);
  // Names the player typed stay exactly as typed in every language.
  const syncNames = () => I18N.setNames(Object.values(state.pups).map((o) => o && o.name));
  syncNames();
  document.documentElement.style.setProperty('--buddy-word', JSON.stringify(I18N.t('Buddy'))); // the Kennel badge is CSS text

  // ---- Release settings ----
  // Dev mode is a tester tool: on in the browser preview and in Xcode Debug runs. AppViewController sets
  // PB_DEBUG_BUILD only in Debug builds (not Capacitor.DEBUG, which reads true in Release too). Archives for
  // TestFlight and the App Store are Release builds, so players never get it.
  const native = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  const ALLOW_DEV = !native || window.PB_DEBUG_BUILD === true;
  // Public web pages, linked from Settings (Apple requires the privacy policy inside the app too).
  // Links stay hidden until filled in.
  const UNDOS_PER_RUN = 3; // ad-paid undos per run (see the undo button)
  const LINKS = { privacy: 'https://zzakdim.github.io/pupblast/privacy.html', support: 'https://zzakdim.github.io/pupblast/support.html' };
  const dev = () => ALLOW_DEV && state.settings.dev;
  // Tester builds start with dev mode on, so a wiped save (new device, cleared browser data) never hides the tools.
  if (ALLOW_DEV && firstBoot) { state.settings.dev = true; save(); }
  // Dev mode owns every pup (new ones included, so they show up after an update), unless the
  // tester chose "Back to starter only" to try the dig flow from scratch.
  function devUnlockAll() {
    if (!dev() || state.settings.devStarter) return false;
    let added = false;
    Pups.ROSTER.forEach((p) => { if (!state.pups[p.id]) { state.pups[p.id] = { level: 1, dupes: 0 }; added = true; } });
    if (added) save();
    return added;
  }
  devUnlockAll();

  // Anonymous play statistics (TelemetryDeck). Browser previews and developer mode count as test data.
  const APP_VERSION = '2.0'; // keep in step with MARKETING_VERSION in Xcode (a test checks)
  const analytics = Analytics.create({
    version: APP_VERSION,
    testMode: () => !native || dev(),
    onResume: () => track('app_open', { resumed: true }),
    // Where someone was when they left the app (home-analytics.js sends it as app_leave).
    leave: () => ({
      screen: lastScreen, sheet: !$('#modal').hidden, tutorial: state.tutorial.done ? null : state.tutorial.step,
      level: run ? (run.lvl ? run.lvl.id : run.chal ? 'challenge' : run.tut ? 'tutorial' : 'endless') : null,
      placements: run ? run.game.placements : null, score: run ? run.game.score : null,
    }),
    // Sent with every signal, so any event can be split by how far along the player is.
    context: () => ({
      levelsCleared: Object.values(state.levels).filter((r) => r.stars > 0).length,
      stars: totalStars(), pups: Object.keys(state.pups).length, games: state.stats.games, noAds: !!state.settings.noAds,
      ...(exp ? exp.tags() : {}),
    }),
  });
  window.PB_TRACK = analytics.track;
  // Reminder notifications (reminders.js + RemindersPlugin.swift). Re-planned every time the app goes to the
  // background, so they count from the last visit; off until the player says yes (see maybeAskReminders).
  const Reminders = window.PB.Reminders;
  const Links = window.PB.Links;
  const reminders = Reminders.create({ plugin: (native && Capacitor.Plugins && Capacitor.Plugins.Reminders) || null });
  const syncReminders = () => reminders.sync(state, Date.now(), { t: (x) => I18N.t(x), buddy: (Pups.BY_ID[state.buddy] || Pups.BY_ID[Pups.STARTER_ID]).name });
  Reminders.notePlay(state, Date.now());
  // A/B tests (experiments.js). Dev mode can force a variant from the developer tools.
  var exp = window.PB.Experiments.create({
    id: analytics.installId, since: analytics.installedAt,
    forced: () => (dev() && state.settings.expForce) || {},
    track: (e, p) => analytics.track(e, p),
  });

  const adProvider = Ads.createProvider(document, dev); // test ads while developer mode is on
  // The ad consent form and Apple's tracking prompt wait until the tutorial is done, so a new player
  // meets the game first and the popups only arrive once they're hooked. No ad is ever requested before.
  let adsStarted = null;
  let startedAds = () => {};
  const adsReady = new Promise((go) => { startedAds = go; });
  // The age screen comes first, once: under-13s get child-directed ads and no tracking prompt.
  const startAds = () => {
    if (!adsStarted) {
      adsStarted = askAge().then((child) => adProvider.init({ child })).catch(() => {});
      adsStarted.then(startedAds);
    }
    return adsStarted;
  };
  // A neutral "what year were you born?" (no year picked in advance, no hint which answer does what).
  // Resolves with true for under 13. Only that answer is saved (settings.child), never the year.
  function askAge() {
    if (typeof state.settings.child === 'boolean') return Promise.resolve(state.settings.child);
    return new Promise((done) => {
      const open = () => {
        if (!$('#modal').hidden) { setTimeout(open, 600); return; } // after whatever sheet is up now
        const y = new Date().getFullYear();
        const years = Array.from({ length: 101 }, (_, k) => y - k).map((v) => `<option value="${v}">${v}</option>`).join('');
        const sheet = openModal(`<p class="eyebrow">A quick question</p>
          <p class="detail-name">What year were you born?</p>
          <select id="age-year" class="age-year" aria-label="Year you were born" data-no-i18n><option value="" selected disabled>----</option>${years}</select>
          <div class="stack"><button type="button" class="btn" id="age-done" disabled>Continue</button></div>
          <p class="fine">We ask once, so the game suits you. Your answer stays on this device.</p>`, { cls: 'age-sheet' });
        const sel = sheet.querySelector('#age-year'), go = sheet.querySelector('#age-done');
        sel.onchange = () => { go.disabled = !sel.value; };
        go.onclick = () => {
          const child = Ads.isChild(sel.value);
          if (child === null) return;
          state.settings.child = child;
          save();
          closeModal();
          track('age_gate', {});
          done(child);
        };
      };
      open();
    });
  }
  // The game's own sound stops while an ad is on screen.
  // If an ad never reports back, sound returns after 3 minutes anyway.
  const quietly = (showAd) => {
    Audio.setPaused('ad', true);
    const back = () => { clearTimeout(safety); Audio.setPaused('ad', false); };
    const safety = setTimeout(back, 180000);
    return Promise.resolve().then(showAd).finally(back);
  };
  const ads = {
    interstitial: () => (dev() && state.settings.devSkipAds ? Promise.resolve(true) : startAds().then(() => quietly(() => adProvider.interstitial()))),
    rewarded: () => (dev() && state.settings.devSkipAds ? Promise.resolve(true) : startAds().then(() => quietly(() => adProvider.rewarded(() => {
      $('#ad-wait').hidden = false; // nothing else can be tapped until the ad opens or the wait ends
      toast('Getting a video ready…', 60000); // stays until the wait is over
    }))).finally(() => { if (!$('#ad-wait').hidden) $('#ad-wait').hidden = $('#toast').hidden = true; }).then((ok) => {
      // Say so when there was nothing to watch, instead of the button silently doing nothing.
      if (!ok && adProvider.lastFailed()) { toast('No video ready right now. Try again in a bit!'); track('ad_unavailable', { kind: 'rewarded' }); }
      return ok;
    })),
  };
  // Remove Ads purchase. StoreKit is the source of truth in the app; the saved flag covers offline starts.
  const store = Store.createStore(document);
  // A bought bone pack, from the buy sheet or redelivered by StoreKit at start. Paid out once per transaction.
  function grantPack(key, txId) {
    const pack = Store.PACKS[key];
    if (!pack || !State.grantPack(state, pack, txId)) return;
    state.tips.boughtAt = Date.now(); // reminders go quiet for a while after a purchase
    hideShopNudge();
    save(); renderBones();
    if (!$('#screen-gacha').hidden) renderGacha();
    sfx.coin(); haptic('MEDIUM');
    toast(pack.epic ? `Starter Pack: +${pack.bones.toLocaleString()} bones and an Epic ${verb().toLowerCase()}!` : `+${pack.bones.toLocaleString()} bones. Thank you!`);
    track('iap_purchase', { product: key });
  }
  store.init(() => { if (!state.settings.noAds) { state.settings.noAds = true; save(); toast('Ads removed. Thank you!'); } }, grantPack).then((owned) => {
    if (owned.removeAds !== null && owned.removeAds !== state.settings.noAds) { state.settings.noAds = owned.removeAds; save(); }
  });

  // Leaderboards: Game Center in the app, a local list in the browser.
  const boards = Leaderboards.createLeaderboards(() => state, (rows) => {
    openModal(`<p class="eyebrow">Leaderboards</p>
      <ul class="board-list">${rows.map((r) => `<li><span>${r.name}</span><b>${r.score.toLocaleString()}</b></li>`).join('')}</ul>
      <p class="fine">Your best scores. The iOS build ranks them against everyone through Game Center.</p>
      <div class="stack"><button type="button" class="btn ghost" data-act="close">Close</button></div>`)
      .onclick = (e) => { if (e.target.closest('[data-act]')) closeModal(); };
  });
  // The birth-year question and the ad consent form wait until someone has finished two runs and is back at a menu, so
  // they never stand between a new player and the game. An ad that is asked for sooner still brings them up first.
  const adsDue = () => state.tutorial.done && (state.stats.games >= 2 || typeof state.settings.child === 'boolean');
  if (adsDue()) startAds();
  // Sign in (after the ad popups, so they never stack), then send what the save already holds (scores from before Game Center, or another device).
  adsReady.then(() => boards.init()).then((ok) => {
    if (!ok) return;
    if (state.best > 0) boards.submit('endless', state.best);
    if (totalStars() > 0) boards.submit('stars', totalStars());
  });
  const totalStars = () => Object.entries(state.levels).reduce((a, [id, r]) => a + (Levels.BY_ID[id] ? r.stars || 0 : 0), 0);
  function submitScores(lvl, score, chal) {
    if (lvl) boards.submit('stars', totalStars());
    else if (chal) { if (chal.week === Challenge.week(Date.now())) boards.submit('challenge', score); } // a run left open past Monday belongs to last week's board
    else { boards.submit('endless', score); boards.submit('weekly', score); }
  }

  const rng = Core.mulberry32((Date.now() ^ (Math.random() * 1e9)) >>> 0);

  // Lightweight analytics hook. Sent to TelemetryDeck (analytics.js) in the native build.
  function track(event, params) { if (window.PB_TRACK) window.PB_TRACK(event, params || {}); }
  track('app_open', { firstBoot });

  // ---------------------------------------------------------------- screens
  const screens = ['home', 'game', 'gacha', 'kennel', 'worlds', 'map'];
  const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lastScreen = null;
  function show(name) {
    if (name !== lastScreen) { track('screen_view', { screen: name, from: lastScreen || 'launch' }); lastScreen = name; }
    screens.forEach((s) => { $('#screen-' + s).hidden = s !== name; });
    if (state.tutorial.done && coachOpts) coachHide(); // the goodbye bubble doesn't follow you around
    if (name === 'home') setTimeout(maybeDaily, 450);
    if (name === 'home' || name === 'map') setTimeout(() => { if (adsDue() && !run) startAds(); }, 800);
    document.body.classList.toggle('in-game', name === 'game'); // in-game toasts sit by the tray, off the score
    if (name !== 'game') flushLaterToast();
    // Music follows the place: each world has its own tune, everywhere else plays the home one.
    Audio.setTheme(name === 'map' ? mapWorld : name === 'game' && run && run.lvl ? run.lvl.world : 'home');
    const el = $('#screen-' + name);
    el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
    hideShopNudge();
    if (name === 'home' || name === 'gacha') { const here = name; setTimeout(() => { if (!$('#screen-' + here).hidden) maybeShopNudge(here); }, 1400); }
    if (name === 'home') renderHome();
    if (name === 'gacha') renderGacha();
    if (name === 'kennel') renderKennel();
    if (name === 'map') renderMap();
    if (name === 'worlds') renderWorlds();
    tutorialOnShow(name);
  }

  // Two pull styles: dig in the backyard (default) or the gumball machine. Dev mode switches them.
  const digMode = () => (state.settings.pullStyle || 'dig') === 'dig';
  const gachaName = () => (digMode() ? 'Dig Spot' : 'Pup-a-Matic');
  const verb = () => (digMode() ? 'Dig' : 'Pull');
  let machineHtml = null;
  function renderGachaTheme() {
    document.querySelectorAll('[data-gacha-name]').forEach((el) => { el.textContent = gachaName(); });
    document.querySelectorAll('[data-verb]').forEach((el) => { el.textContent = verb(); });
    const machine = $('.machine');
    if (machineHtml === null) machineHtml = machine.innerHTML;
    machine.innerHTML = digMode() ? PullFX.yardSvg(null) : machineHtml;
    machine.classList.toggle('backyard', digMode());
  }

  function renderBones() {
    document.querySelectorAll('[data-bones]').forEach((el) => { el.textContent = state.bones.toLocaleString(); });
    document.body.classList.toggle('shop-on', shopOpen());
  }

  let toastTimer = 0;
  function toast(text, ms = 2600) {
    const el = $('#toast');
    el.textContent = text;
    el.hidden = false;
    el.classList.remove('show');
    void el.offsetWidth;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  // ---------------------------------------------------------------- modal
  function openModal(html, opts) {
    const m = $('#modal');
    $('#modal-sheet').innerHTML = html;
    $('#modal-sheet').className = 'sheet' + (opts && opts.cls ? ' ' + opts.cls : '');
    m.className = 'modal'; // drops the dig's tinted sky
    m.hidden = false;
    $('#toast').hidden = true; // a toast never sits on top of a sheet
    return $('#modal-sheet');
  }
  function closeModal() { $('#modal').hidden = true; $('#modal').className = 'modal'; $('#modal-sheet').innerHTML = ''; askForRating(); flushLaterToast(); }

  // A news toast (the weekly dig is ready) that would land on top of an open sheet, like the daily
  // calendar at launch, waits until the sheet closes instead of covering it.
  let laterToast = '';
  // News waits for a quiet moment too: not over a sheet, and not in the middle of a game.
  function toastWhenFree(text) { if ($('#modal').hidden && $('#screen-game').hidden) toast(text); else laterToast = text; }
  function flushLaterToast() {
    if (!laterToast || !$('#screen-game').hidden) return;
    const text = laterToast;
    setTimeout(() => { if ($('#modal').hidden && laterToast === text) { laterToast = ''; toast(text); } }, 1200);
  }

  // Apple's "Enjoying Pup Blast?" prompt. A happy moment (a rare new pup, a new best, three stars, a new
  // world) marks the sheet; when that sheet closes, iOS is asked, if the player qualifies (State.shouldAskRating).
  let happyMoment = false;
  function markHappy() { happyMoment = true; }
  function askForRating() {
    if (!happyMoment) return;
    happyMoment = false;
    const now = Date.now();
    if (!State.shouldAskRating(state, now)) return;
    const cap = window.Capacitor;
    const plugin = cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.Review;
    state.review.last = now; state.review.count++; save();
    track('rating_ask', { count: state.review.count });
    setTimeout(() => { if (plugin) plugin.request().catch(() => {}); else if (dev()) toast('(iOS would ask for a rating here)'); }, 700);
  }

  function stars(rarity) {
    const n = Pups.RARITY[rarity].stars;
    return `<span class="stars r-${rarity}" aria-label="${Pups.RARITY[rarity].label}">${'★'.repeat(n)}</span>`;
  }

  function powerOf(pup) { return Powers.POWERS[pup.power]; }
  // Bond: per-pup, grows with play and bone feeding, +3% score per level above 1.
  const bondOf = (id) => Pups.bondLevel((state.pups[id] || {}).bond);

  // Your pups, your names: a renamed pup shows its new name everywhere (cards, power lines, the buddy bar).
  // The roster keeps the original in baseName. Unowned pups always use their own name.
  Pups.ROSTER.forEach((p) => {
    const base = p.name;
    p.baseName = base;
    Object.defineProperty(p, 'name', { configurable: true, get: () => (state.pups[p.id] && state.pups[p.id].name) || base });
  });
  // What a pup is wearing, for renderPup: a signature item it was given, or 'none' for bare-headed.
  // Level 1 greets the starter by whatever the player named him.
  { const first = Levels.WORLDS[0].levels[0]; if (/Mochi/.test(first.name)) { const t = first.name; Object.defineProperty(first, 'name', { configurable: true, get: () => t.replace('Mochi', Pups.BY_ID[Pups.STARTER_ID].name) }); } }
  window.PB.wearFor = (p) => (state.pups[p.id] && state.pups[p.id].wear) || null;
  const ownsCosmetic = (c) => dev() || !!state.pups[c.from];
  const pct = (b) => `+${Math.round(b * 100)}%`;
  function bondText(id) {
    const b = bondOf(id);
    return b > 1 ? `Bond ${b} · ${pct(Pups.bondBonus(b))} score` : 'Bond 1';
  }
  function chargeWord(n, pup) { return pup.power === 'guardian' ? (n === 1 ? 'save' : 'saves') : (n === 1 ? 'use' : 'uses'); }
  function pips(level) {
    let out = '';
    for (let k = 1; k <= Pups.MAX_LEVEL; k++) out += `<i class="${k <= level ? 'on' : ''}"></i>`;
    return `<span class="pips" aria-label="Level ${level} of ${Pups.MAX_LEVEL}">${out}</span>`;
  }
  function fmtWait(ms) {
    const h = Math.ceil(ms / 3600000);
    return h >= 24 ? `${Math.floor(h / 24)}d ${h % 24}h` : `${h}h`;
  }

  // ---------------------------------------------------------------- home
  function renderHome() {
    renderBones();
    const pup = Pups.BY_ID[state.buddy];
    const lvl = state.pups[pup.id].level;
    $('#home-buddy').innerHTML = Pups.renderPup(pup);
    $('#home-buddy').className = 'buddy-stage r-' + pup.rarity;
    const n = Pups.chargesFor(pup, lvl);
    $('#home-buddy-caption').innerHTML = `<b>${pup.name}</b> ${stars(pup.rarity)}<br><span><b class="perk">${powerOf(pup).name}</b> · ${n} ${chargeWord(n, pup)} per game</span><br><span class="bond-line">♥ <span>${bondText(pup.id)}</span></span>`;
    $('#home-best').textContent = state.best.toLocaleString();
    const nextLvl = nextLevel();
    $('#play-sub').innerHTML = nextLvl ? `<span>${Levels.WORLDS.find((w) => w.id === nextLvl.world).name}</span> <span>${nextLvl.n}</span>` : 'All levels cleared'; // two pieces, so the world name gets translated
    $('#kennel-count').textContent = `${Object.keys(state.pups).length}/${kennelRoster().length}`;
    renderEventCard();
    renderChallenge();
    const badge = $('#gacha-badge');
    if (state.tokens.dig + state.tokens.epic > 0) { badge.hidden = false; badge.textContent = `Free ${verb().toLowerCase()}`; }
    else if (state.weekly.pullsLeft > 0) { badge.hidden = false; badge.textContent = `Weekly ${verb().toLowerCase()}!`; }
    else if (state.daily.freePullsLeft > 0) { badge.hidden = false; badge.textContent = `Free ${verb().toLowerCase()}`; }
    else if (ECON.BONE_PULLS && state.bones >= Gacha.COST_1) { badge.hidden = false; badge.textContent = `${verb()}!`; }
    else badge.hidden = true;
  }

  $('#home-buddy').addEventListener('click', () => {
    Audio.unlock(); sfx.woof(); haptic('LIGHT');
    const el = $('#home-buddy');
    el.classList.remove('boop'); void el.offsetWidth; el.classList.add('boop');
    // A heart floats up from the boop.
    const heart = document.createElement('span');
    heart.className = 'boop-heart'; heart.textContent = '♥';
    const r = el.getBoundingClientRect(), host = $('#screen-home').getBoundingClientRect();
    heart.style.left = r.left - host.left + r.width / 2 + 'px'; heart.style.top = r.top - host.top + $('#screen-home').scrollTop + r.height * 0.2 + 'px';
    heart.style.setProperty('--dx', Math.round(Math.random() * 60 - 30) + 'px');
    $('#screen-home').appendChild(heart); setTimeout(() => heart.remove(), 950);
  });
  $('#btn-play').addEventListener('click', () => { Audio.unlock(); const n = nextLevel(); if (n) mapWorld = n.world; show('worlds'); });
  $('#btn-endless').addEventListener('click', () => { Audio.unlock(); startRun(); });
  $('#btn-challenge').addEventListener('click', () => { Audio.unlock(); openChallenge(); });

  // ---- Weekly Challenge (challenge.js): one board a week, the same for everyone, on its own leaderboard.
  function renderChallenge() {
    const el = $('#btn-challenge');
    el.hidden = !state.tutorial.done || !state.stats.games; // a first visit has one thing to do: play a level
    const now = Date.now(), ch = Challenge.current(now), rec = Challenge.record(state, ch.week);
    const d = Challenge.daysLeft(now);
    el.innerHTML = `<span class="ch-icon" aria-hidden="true">🏆</span><span class="ch-text"><b>Weekly Challenge</b><small><span>${ch.twist.name}</span> · <span>${rec.best ? `Best ${rec.best.toLocaleString()}` : d === 1 ? 'Last day!' : `${d} days left`}</span></small></span>${Challenge.prizeWaiting(state, ch.week) ? `<span class="badge">+${Challenge.FIRST_BONES}</span>` : ''}`;
  }
  function openChallenge() {
    const now = Date.now(), ch = Challenge.current(now), rec = Challenge.record(state, ch.week);
    const d = Challenge.daysLeft(now);
    const cells = ch.start.join('');
    const MINI = { '.': 'e', '#': 'b', P: 'p', i: 'i', m: 'm', O: 'bo', u: 'u' };
    const mini = [...cells].map((x) => `<i class="m-${MINI[x] || 'b'}"></i>`).join('');
    track('challenge_open', { week: ch.week, twist: ch.twist.id, runs: rec.runs });
    const sheet = openModal(`<p class="eyebrow"><span>Weekly Challenge</span> · <span>${d === 1 ? 'Last day!' : `${d} days left`}</span></p>
      <p class="detail-name">${ch.twist.name}</p>
      <div class="mini-board ch-mini" aria-hidden="true">${mini}</div>
      <p class="go-sub">${ch.twist.note}</p>
      <p class="fine">Everyone plays this same board and the same pieces this week. Your best score goes on the weekly leaderboard.</p>
      ${rec.best ? `<p class="ch-best">Your best: <b>${rec.best.toLocaleString()}</b></p>` : ''}
      ${Challenge.prizeWaiting(state, ch.week) ? `<p class="ch-prize">${BONE_SVG}<span>Finish it once this week: +${Challenge.FIRST_BONES} bones</span></p>` : ''}
      <div class="stack"><button type="button" class="btn" data-act="play">Play</button>
        <button type="button" class="btn ghost small" data-act="boards">Leaderboard</button>
        <button type="button" class="btn ghost" data-act="close">Close</button></div>`, { cls: 'challenge-sheet' });
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'boards') { track('leaderboard_open', { from: 'challenge' }); boards.show('challenge'); return; }
      closeModal();
      if (a.dataset.act === 'play') startRun({ challenge: Challenge.current(Date.now()) });
    };
  }
  $('#btn-gacha').addEventListener('click', () => { Audio.unlock(); show('gacha'); });
  $('#btn-kennel').addEventListener('click', () => { Audio.unlock(); show('kennel'); });
  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-boards').addEventListener('click', () => { track('leaderboard_open', {}); boards.show(); });
  // Every button gives a soft tap (and wakes the audio on the first touch). Buttons with their own sound keep it.
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.btn, .icon-btn, .lv, .world-card, .card, .chip');
    if (!e.isTrusted) return; // a click the game made itself (reopening a sheet) is silent
    if (!b || b.disabled || b.id === 'btn-power' || b.id === 'btn-undo') return;
    Audio.unlock(); sfx.tap();
  }, true);
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => show(b.dataset.back || 'home')));

  // ---------------------------------------------------------------- game
  const boardEl = $('#board');
  const cellEls = [];
  for (let i = 0; i < Core.SIZE * Core.SIZE; i++) {
    const c = document.createElement('div');
    c.className = 'cell';
    c.dataset.i = i;
    boardEl.appendChild(c);
    cellEls.push(c);
  }

  let run = null;

  // ---- transitions: a circle wipe in a world's colors. Resolves once the screen is covered,
  // so the caller can swap what's underneath; it then holds `holdMs` and opens again.
  function wipe(world, html, holdMs) {
    if (reducedMotion()) return Promise.resolve();
    const el = document.createElement('div');
    el.className = 'wipe';
    if (world) el.dataset.world = world;
    el.innerHTML = `<div class="wipe-fill"></div><div class="wipe-card">${html}</div>`;
    let skip = null;
    el.addEventListener('click', () => skip && skip());
    document.body.appendChild(el);
    return new Promise((covered) => {
      setTimeout(covered, 220);
      const open = () => { if (!el.isConnected || el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 320); };
      skip = open;
      setTimeout(open, 220 + holdMs);
    });
  }
  // The board fills in as a wave from the top-left corner, and the pieces deal in after.
  function boardEnter(delay) {
    if (reducedMotion()) return;
    const N = Math.round(Math.sqrt(cellEls.length));
    cellEls.forEach((c, i) => {
      c.style.animationDelay = `${delay + (Math.floor(i / N) + (i % N)) * 22}ms`;
      c.classList.add('cell-in');
    });
    setTimeout(() => cellEls.forEach((c) => { c.classList.remove('cell-in'); c.style.animationDelay = ''; }), delay + N * 44 + 420);
    setTimeout(() => { const t = $('#tray'); t.classList.remove('pfx-deal'); void t.offsetWidth; t.classList.add('pfx-deal'); }, delay + N * 22);
  }

  // opts.level: play a map level; opts.pup: force a buddy (tutorial). No level = Endless.
  // How often a deal includes the gap-filling piece: generous while learning, easing off as levels go on.
  // Endless gets extra help for a player's first few games. Star targets are tuned without it.
  function assistFor(lvl) {
    return Math.min(0.95, baseAssist(lvl) * exp.value('assist'));
  }
  function baseAssist(lvl) {
    if (!lvl) return state.stats.games < 5 ? 0.7 : 0.45;
    const n = lvl.n;
    if (lvl.world === 'w1') return n <= 10 ? 0.8 : n <= 20 ? 0.65 : 0.5;
    return n <= 5 ? 0.7 : n <= 20 ? 0.55 : 0.45;
  }

  function startRun(opts) {
    const o = opts || {};
    const pup = o.pup || Pups.BY_ID[state.buddy];
    const level = o.pup ? 1 : state.pups[pup.id].level;
    const lvl = o.level || null;
    const chal = !lvl && o.challenge ? o.challenge : null; // the Weekly Challenge (challenge.js)
    let gameOpts;
    if (lvl) {
      // A level's crate only appears until its pup has been freed once.
      const crate = lvl.gift && !state.gifts[lvl.id];
      gameOpts = { start: crate ? lvl.start : lvl.start.map((row) => row.replace(/C/g, '.')), helpers: lvl.helpers, squirrels: lvl.squirrels, blower: lvl.blower, suds: lvl.suds, goal: lvl.goal };
    }
    const bond = o.pup ? 1 : bondOf(pup.id);
    gameOpts = Object.assign({}, gameOpts, { scoreBonus: Pups.bondBonus(bond), assist: assistFor(lvl) });
    // Everyone gets the same board and deal: the week's seed, and the plain dealer (no new-player help).
    if (chal) gameOpts = { start: chal.start, suds: chal.suds, scoreBonus: gameOpts.scoreBonus };
    run = {
      game: Core.createGame(chal ? chal.seed : (rng() * 4294967296) >>> 0, gameOpts),
      pup, level, lvl, bond, chal,
      charges: Pups.chargesFor(pup, level),
      revived: false, doubled: false, over: false, targeting: false, aim: null,
      starsShown: 0, giftResult: null,
      undosLeft: UNDOS_PER_RUN,
    };
    if (lvl) mapWorld = lvl.world;
    const thisRun = run;
    const enter = (delay) => {
      if (run !== thisRun) return;
      const gs = $('#screen-game');
      if (lvl) gs.dataset.world = lvl.world; else delete gs.dataset.world;
      gs.classList.toggle('challenge', !!chal);
      show('game');
      $('#level-bar').hidden = !lvl;
      $('#level-bar').classList.toggle('goal', !!(lvl && lvl.goal));
      $('#goal-bar').hidden = !(lvl && lvl.goal);
      $('#best-line').hidden = !!lvl;
      $('#squirrel').hidden = !(lvl && lvl.tease === 'squirrel');
      renderBoard(); renderTray(); renderBuddyBar(); renderScore();
      boardEnter(delay);
      if (lvl) setTimeout(() => { if (run === thisRun && !$('#screen-game').hidden) mechTip(lvl); }, delay + 950);
    };
    // A level opens on a title card: world, name, star targets and your buddy.
    if (lvl && state.tutorial.done && !reducedMotion()) {
      const t = Levels.starsFor(lvl);
      const wk = Levels.WORLDS.findIndex((w) => w.id === lvl.world) + 1;
      const crate = lvl.gift && !state.gifts[lvl.id];
      const HOLD = 760;
      wipe(lvl.world, `<span class="wipe-buddy">${Pups.renderPup(pup, { plain: true })}</span>
        <small>World ${wk} · Level ${lvl.n}</small><b>${lvl.name}</b>
        ${lvl.goal ? `<span class="wipe-note goal-note">${goalIcon(lvl.goal.type)}<span>${goalLine(lvl)}</span></span>` : `<span class="wipe-stars">${t.map((v, k) => `<i><em>${'★'.repeat(k + 1)}</em>${v.toLocaleString()}</i>`).join('')}</span>`}
        ${crate ? `<span class="wipe-note">Free ${Pups.BY_ID[lvl.gift].name} from the crate!</span>` : ''}`, HOLD).then(() => enter(HOLD));
    } else enter(0);
    run.startedAt = Date.now();
    if (lvl) { state.attempts = state.attempts || {}; state.attempts[lvl.id] = (state.attempts[lvl.id] || 0) + 1; }
    track('run_start', { buddy: pup.id, level: lvl ? lvl.id : chal ? 'challenge' : o.pup ? 'tutorial' : 'endless', attempt: lvl ? state.attempts[lvl.id] : null });
  }

  const GOLD_SVG = '<svg class="bone golden-bone" viewBox="0 0 24 24" aria-label="Golden bone"><path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" fill="#ffd04a" stroke="#a87400" stroke-width="1.2"/></svg>';
  const BALL_SVG = '<svg class="ball" viewBox="0 0 24 24" aria-label="Tennis ball"><circle cx="12" cy="12" r="9" fill="#d7f25a" stroke="#7e9a12" stroke-width="1.2"/><path d="M4.5 7.5c4 1.5 4 7.5 0 9M19.5 7.5c-4 1.5-4 7.5 0 9" stroke="#fff" stroke-width="1.6" fill="none"/></svg>';
  function cellArt(g, i) {
    const sp = g.specials[i];
    if (sp === Core.SPECIAL.GOLDEN) return GOLD_SVG;
    if (sp === Core.SPECIAL.BALL) return BALL_SVG;
    return g.treats[i] ? BONE_SVG : '';
  }
  function pieceArt(piece, k) {
    if (piece.special && piece.special.k === k) return piece.special.type === Core.SPECIAL.GOLDEN ? GOLD_SVG : BALL_SVG;
    return k === piece.treat ? BONE_SVG : '';
  }

  const CELL_KIND = {
    [Core.PUDDLE_COLOR]: 'puddle', [Core.SQUIRREL_COLOR]: 'squirrel',
    [Core.ICE_COLOR]: 'b ice', [Core.MUD_COLOR]: 'b mud', [Core.ACORN_COLOR]: 'b acorn', [Core.SUDS_COLOR]: 'suds',
  };
  const SQUIRREL_SVG = '<svg class="critter" viewBox="0 0 32 32" aria-label="Squirrel"><path d="M21 27c6 0 9-5 8-11-1-5-6-7-8-4 3 0 5 3 4 6-1 4-4 5-6 5z" fill="#c9773a" stroke="#5a3214" stroke-width="1.2"/><ellipse cx="14" cy="21" rx="7" ry="6.5" fill="#d88a47" stroke="#5a3214" stroke-width="1.2"/><circle cx="11" cy="12" r="5.5" fill="#d88a47" stroke="#5a3214" stroke-width="1.2"/><path d="M8 7.5l1-3 2.5 3M12.5 7l2-2.5 1 3.5" fill="#d88a47" stroke="#5a3214" stroke-width="1.1" stroke-linejoin="round"/><circle cx="9.5" cy="11.5" r="1.1" fill="#2a1630"/><circle cx="6.2" cy="13.2" r=".9" fill="#2a1630"/><ellipse cx="13" cy="23" rx="3.4" ry="2.8" fill="#f1c99b"/><ellipse cx="12" cy="18.5" rx="2.2" ry="1.6" fill="#9a5a2a"/></svg>';
  const ACORN_SVG = '<svg class="critter" viewBox="0 0 24 24" aria-label="Acorn"><path d="M6 11c0 6 3 10 6 10s6-4 6-10z" fill="#c98a4a" stroke="#5a3214" stroke-width="1.2"/><path d="M4.5 11c0-3.5 3-5.5 7.5-5.5s7.5 2 7.5 5.5z" fill="#7a4a24" stroke="#3b2414" stroke-width="1.2"/><path d="M12 5.5V3" stroke="#3b2414" stroke-width="1.6" stroke-linecap="round"/></svg>';
  const PUDDLE_SVG = '<svg class="ripple" viewBox="0 0 24 24" aria-label="Puddle"><path d="M5 10c2-1.5 4 1.5 6 0s4-1.5 6 0M7 15c2-1.5 4 1.5 6 0s3-1 4 0" fill="none" stroke="rgba(255,255,255,.7)" stroke-width="1.5" stroke-linecap="round"/></svg>';
  const BURIED_SVG = '<svg class="buried-bone" viewBox="0 0 24 24" aria-label="Buried bone"><path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2.2 1.6"/></svg>';
  const SUDS_SVG = '<svg class="bubbles" viewBox="0 0 24 24" aria-label="Soap suds"><circle cx="9" cy="13" r="6" fill="rgba(255,255,255,.55)" stroke="#fff" stroke-width="1.2"/><circle cx="16.5" cy="9" r="4.2" fill="rgba(255,255,255,.5)" stroke="#fff" stroke-width="1.1"/><circle cx="16" cy="17.5" r="3" fill="rgba(255,255,255,.45)" stroke="#fff" stroke-width="1"/><path d="M6.4 10.2a3.4 3.4 0 0 1 3-1.6M14.6 7.2a2.2 2.2 0 0 1 1.8-.9" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>';
  // World 7: a lost pup peeking out from under a block.
  const LOST_PUP_SVG = '<svg class="lost-pup" viewBox="0 0 24 24" aria-label="Lost pup"><circle cx="12" cy="12" r="10.5" fill="#fff6e6" stroke="#5a3a22" stroke-width="1.3"/><path d="M4.6 7.4C3 9.6 3.4 14 5.6 15.2 7 13.4 7.4 9.6 6.6 7.2Z M19.4 7.4C21 9.6 20.6 14 18.4 15.2 17 13.4 16.6 9.6 17.4 7.2Z" fill="#a8703f" stroke="#5a3a22" stroke-width="1"/><path d="M7 9.4Q12 5.6 17 9.4 17.8 15.6 12 18.4 6.2 15.6 7 9.4Z" fill="#e8b878"/><circle cx="9.8" cy="11.4" r="1.25" fill="#2a1a14"/><circle cx="14.2" cy="11.4" r="1.25" fill="#2a1a14"/><circle cx="10.2" cy="11" r=".4" fill="#fff"/><circle cx="14.6" cy="11" r=".4" fill="#fff"/><ellipse cx="12" cy="14" rx="1.6" ry="1.1" fill="#2a1a14"/><path d="M10.6 15.6Q12 16.8 13.4 15.6" stroke="#2a1a14" stroke-width=".9" fill="none" stroke-linecap="round"/></svg>';
  const CELL_ART = { [Core.SQUIRREL_COLOR]: SQUIRREL_SVG, [Core.ACORN_COLOR]: ACORN_SVG, [Core.PUDDLE_COLOR]: PUDDLE_SVG, [Core.SUDS_COLOR]: SUDS_SVG };
  const POST_SVG = '<svg class="post" viewBox="0 0 24 24" aria-label="Fence post"><rect x="6" y="3" width="12" height="19" rx="3" fill="#b07a45" stroke="#5e3b1c" stroke-width="1.4"/><path d="M6 8h12M6 15h12" stroke="#5e3b1c" stroke-width="1.2" opacity=".55"/><circle cx="12" cy="5.6" r="1.1" fill="#5e3b1c"/></svg>';
  function renderBoard() {
    const g = run.game;
    $('#board').dataset.world = run.lvl ? run.lvl.world : '';
    const N = Core.SIZE, holeAll = (f) => { for (let k = 0; k < N; k++) if (g.board[f(k)] !== Core.HOLE_COLOR) return false; return true; };
    $('#board').style.setProperty('--trim-x', holeAll((k) => k * N + N - 1) ? 1 : 0);
    $('#board').style.setProperty('--trim-y', holeAll((k) => (N - 1) * N + k) ? 1 : 0);
    for (let i = 0; i < cellEls.length; i++) {
      const v = g.board[i];
      if (v === Core.POST_COLOR) { cellEls[i].className = 'cell post'; cellEls[i].innerHTML = POST_SVG; continue; }
      if (v === Core.HOLE_COLOR) { cellEls[i].className = 'cell hole'; cellEls[i].innerHTML = ''; continue; }
      const kind = CELL_KIND[v];
      let cls = kind ? `cell ${kind}` : v === Core.CRATE_COLOR ? 'cell b crate' : v ? `cell b c${v}` : 'cell';
      let art = kind ? (CELL_ART[v] || '') : v && v !== Core.CRATE_COLOR ? cellArt(g, i) : '';
      if (v === Core.MUD_COLOR && g.armor[i] === 1) cls += ' cracked';
      if (g.buried[i] === Core.PUP_UNDER) { cls += ' pup-under'; art += LOST_PUP_SVG; }
      else if (g.buried[i]) { cls += v ? ' buried-under' : ' buried'; art += BURIED_SVG; }
      cellEls[i].className = cls;
      cellEls[i].innerHTML = art;
    }
    // Warnings one move ahead: where a squirrel will hop, which row the Leaf Blower will push.
    for (const q of g.squirrels) if (q.at >= 0 && q.target >= 0) { cellEls[q.target].classList.add('sq-target'); cellEls[q.at].classList.add('sq-ready'); }
    if (g.suds && g.suds.target >= 0 && !g.board[g.suds.target]) cellEls[g.suds.target].classList.add('suds-target');
    const bl = g.blower;
    if (bl && bl.row >= 0) for (let c = 0; c < Core.SIZE; c++) cellEls[bl.row * Core.SIZE + c].classList.add('gust', bl.dir > 0 ? 'gust-r' : 'gust-l');
    $('#blower').hidden = !bl;
    if (bl) { $('#blower').classList.toggle('blowing', bl.row >= 0); $('#blower').style.setProperty('--row', bl.row >= 0 ? bl.row : 3); $('#blower').classList.toggle('from-right', bl.dir < 0); }
    renderCrate();
  }

  // The crate is drawn as one overlay across its 2x2 cells, with the gift pup peeking out.
  function renderCrate() {
    const el = $('#crate');
    const cr = run.game.crate;
    if (!cr || cr.freed || !run.lvl || !run.lvl.gift) { el.hidden = true; return; }
    const wrap = $('.board-wrap').getBoundingClientRect();
    const a = cellEls[cr.cells[0]].getBoundingClientRect(), b = cellEls[cr.cells.at(-1)].getBoundingClientRect();
    Object.assign(el.style, { left: a.left - wrap.left + 'px', top: a.top - wrap.top + 'px', width: b.right - a.left + 'px', height: b.bottom - a.top + 'px' });
    const pup = Pups.BY_ID[run.lvl.gift];
    el.innerHTML = `<div class="crate-pup">${Pups.renderPup(pup, { style: 'sticker', plain: true })}</div>
      <svg class="crate-bars" viewBox="0 0 100 100" aria-label="${pup.name} is stuck in a crate"><rect x="4" y="4" width="92" height="92" rx="10" fill="none" stroke="#8a5528" stroke-width="7"/><path d="M30 6V94M50 6V94M70 6V94" stroke="#8a5528" stroke-width="6"/>${cr.hp < Core.CRATE_HP ? '<path d="M18 20 L34 38 L26 52 L42 70" stroke="#3b2414" stroke-width="3" fill="none"/>' : ''}</svg>`;
    el.hidden = false;
  }

  // A quick punch on a HUD number when it goes up, so the eye catches what just changed.
  const hudLast = {};
  function hudBump(sel, value) {
    const el = $(sel);
    if (hudLast[sel] !== undefined && value > hudLast[sel] && !reducedMotion()) { el.classList.remove('hud-bump'); void el.offsetWidth; el.classList.add('hud-bump'); }
    hudLast[sel] = value;
  }
  function renderScore() {
    const gs = Core.goalState(run.game);
    if (run.hudFor !== run) { run.hudFor = run; Object.keys(hudLast).forEach((k) => delete hudLast[k]); } // a new run starts quiet
    if (gs) {
      $('#lb-name').textContent = `Level ${run.lvl.n} · ${run.lvl.name}`;
      $('#lb-next').textContent = '';
      $('#gb-icon').innerHTML = goalIcon(gs.type);
      $('#gb-have').textContent = gs.type === 'clean' ? `${gs.need - gs.have}` : `${gs.have}/${gs.need}`;
      $('#gb-what').textContent = GOAL_SHORT[gs.type];
      $('#gb-left').textContent = gs.left;
      $('#gb-word').textContent = gs.left === 1 ? 'move' : 'moves';
      $('#goal-bar').classList.toggle('done', gs.done);
      $('#goal-bar').classList.toggle('low', !gs.done && gs.left <= 3);
    } else if (run.lvl) {
      const [t1, t2, t3] = Levels.starsFor(run.lvl);
      const sc = run.game.score;
      $('#lb-name').textContent = `Level ${run.lvl.n} · ${run.lvl.name}`;
      $('#lb-fill').style.width = Math.min(100, (sc / t3) * 100) + '%';
      [[t1, '#lb-s1'], [t2, '#lb-s2'], [t3, '#lb-s3']].forEach(([t, sel]) => {
        const el = $(sel);
        el.style.left = (t / t3) * 100 + '%';
        el.classList.toggle('on', sc >= t);
      });
      // The next star's target, right by the level name: the bar's stars alone don't say how far.
      const nx = [t1, t2, t3].findIndex((t) => sc < t);
      $('#lb-next').textContent = nx < 0 ? '' : `${'★'.repeat(nx + 1)} ${[t1, t2, t3][nx].toLocaleString()}`;
    }
    $('#score').textContent = run.game.score.toLocaleString();
    hudBump('#score', run.game.score);
    hudBump('.bones-pill.earned', Core.bonesForRun(run.game));
    if (gs) { hudBump('#gb-have', gs.have); }
    $('#game-best').textContent = Math.max(run.chal ? Challenge.record(state, run.chal.week).best : state.best, run.game.score).toLocaleString();
    $('#run-bones').textContent = Core.bonesForRun(run.game).toLocaleString();
  }

  function pieceEl(piece, cellPx, gapPx) {
    const el = document.createElement('div');
    el.className = 'piece';
    el.style.gridTemplateColumns = `repeat(${piece.w}, ${cellPx}px)`;
    el.style.gridTemplateRows = `repeat(${piece.h}, ${cellPx}px)`;
    el.style.gap = gapPx + 'px';
    piece.cells.forEach(([r, c], k) => {
      const b = document.createElement('div');
      b.className = `cell b c${piece.color}`;
      b.style.gridRow = r + 1;
      b.style.gridColumn = c + 1;
      b.innerHTML = pieceArt(piece, k);
      el.appendChild(b);
    });
    return el;
  }

  // ---- Placement hint: in levels, after a few idle seconds, a soft outline shows one good spot for
  // one of the tray pieces. Any touch clears it. Off in Endless (leaderboard scores stay earned)
  // and switchable in Settings.
  let hintTimer = 0;
  function clearHint() {
    clearTimeout(hintTimer);
    document.querySelectorAll('.cell.hint').forEach((c) => { c.classList.remove('hint'); if (!c.classList.contains('preview') && !c.classList.contains('will-clear')) c.className = c.className.replace(/\bpc\d\b/g, '').trim(); });
    document.querySelectorAll('#tray .slot.hint-slot').forEach((el) => el.classList.remove('hint-slot'));
  }
  function armHint() {
    clearHint();
    if (!run || !run.lvl || run.tut || state.settings.hints === false) return;
    const thisRun = run;
    hintTimer = setTimeout(() => { if (run === thisRun) showHint(); }, exp.value('hint_delay'));
  }
  // The best spot: most lines cleared, then the snuggest fit (most neighbours and walls touching).
  function bestMove(g) {
    const N = Core.SIZE;
    let best = null;
    g.tray.forEach((p, i) => {
      if (!p) return;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const cl = Core.previewClears(g.board, p, r, c);
        if (!cl) continue;
        const cells = p.cells.map(([dr, dc]) => [r + dr, c + dc]);
        const mine = new Set(cells.map(([rr, cc]) => rr * N + cc));
        let snug = 0;
        for (const [rr, cc] of cells) for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const y = rr + dr, x = cc + dc;
          if (y < 0 || x < 0 || y >= N || x >= N) snug++;
          else if (!mine.has(y * N + x) && g.board[y * N + x]) snug++;
        }
        const score = (cl.rows.length + cl.cols.length) * 100 + snug;
        if (!best || score > best.score) best = { i, cells: [...mine], color: p.color, score };
      }
    });
    return best;
  }
  function showHint() {
    if (!run || run.over || run.targeting || drag || coachOpts || !$('#modal').hidden || !$('#screen-game').offsetParent) return; // not over a tip either
    const m = bestMove(run.game);
    if (!m) return;
    for (const k of m.cells) cellEls[k].classList.add('hint', 'pc' + m.color);
    const slot = document.querySelectorAll('#tray .slot')[m.i];
    if (slot) slot.classList.add('hint-slot');
  }
  document.addEventListener('pointerdown', () => { if (run) armHint(); }, true);

  function renderTray() {
    armHint();
    const slots = document.querySelectorAll('#tray .slot');
    const slotW = slots[0].getBoundingClientRect().width || 100;
    const size = Math.min(22, Math.floor((slotW - 12) / 5));
    run.game.tray.forEach((p, i) => {
      const slot = slots[i];
      slot.classList.remove('dragging');
      // A piece still waiting in the tray keeps its element, so it doesn't replay the deal-in animation
      // on every placement. Only new pieces (a fresh tray, a swap, an undo) are drawn again.
      const kept = slot.firstChild;
      if (p && kept && slot.pbPiece === p && slot.pbSize === size) {
        kept.classList.toggle('no-fit', !Core.fitsAnywhere(run.game.board, p));
        return;
      }
      slot.innerHTML = '';
      slot.pbPiece = p; slot.pbSize = size;
      if (!p) return;
      const el = pieceEl(p, size, 2);
      if (!Core.fitsAnywhere(run.game.board, p)) el.classList.add('no-fit');
      slot.appendChild(el);
    });
  }

  function renderBuddyBar() {
    const { pup, level, charges } = run;
    const power = powerOf(pup);
    $('#stuck-bar').hidden = !(run.stuckWithPower && !run.tut); // a clear way out when only a power or an undo could help
    const helps = stuckPowerHelps(), undoable = canUndo();
    $('#stuck-text').textContent = run.stuckLeft ? `No room! Undo your move? ${run.stuckLeft}`
      : `No room! ${helps && undoable ? 'Use your power, undo, or' : helps ? 'Use your power, or' : 'Undo your move, or'}`;
    const undo = $('#btn-undo');
    undo.hidden = !!run.tut || run.undosLeft <= 0;
    undo.disabled = !canUndo();
    undo.classList.toggle('nudge', !!run.stuckWithPower && undoable && !helps);
    $('#game-buddy').innerHTML = Pups.renderPup(pup);
    $('#game-buddy').classList.toggle('worried', buddyWorried());
    { const nm = document.createElement('span'), lv = document.createElement('span');
      nm.className = 'bb-nm'; nm.textContent = pup.name; lv.className = 'bb-lv';
      lv.textContent = ` · Lv ${level}${run.bond > 1 ? ` · ♥${run.bond} ${pct(Pups.bondBonus(run.bond))}` : ''}`;
      $('#game-buddy-name').replaceChildren(nm, lv); }
    $('#game-buddy-perk').textContent = run.targeting ? targetHint() : power.desc;
    const btn = $('#btn-power');
    if (power.passive) {
      btn.textContent = charges > 0 ? `${power.name} ×${charges}` : `${power.name} used`;
      btn.disabled = true;
    } else {
      btn.textContent = run.targeting ? 'Cancel' : `${power.name} ×${charges}`;
      // While stuck, a power that can't make room stays off: using it would only throw away the undo offer.
      btn.disabled = charges <= 0 || (!run.targeting && !Powers.canUse(pup.power, run.game)) || (!!run.stuckWithPower && !helps);
    }
    btn.classList.toggle('armed', run.targeting);
    boardEl.classList.toggle('dig-mode', run.targeting);
  }

  function targetHint() {
    const t = powerOf(run.pup).target;
    const what = t === 'row' ? 'a row' : t === 'col' ? 'a column' : t === 'block' ? 'a block' : 'a spot';
    return run.aim ? 'Tap again to confirm' : `Tap ${what} on the board`;
  }

  // ---- drag and drop
  let drag = null;

  function boardMetrics() {
    const rect = boardEl.getBoundingClientRect();
    const cs = getComputedStyle(boardEl);
    const pad = parseFloat(cs.paddingLeft) || 0;
    const gap = parseFloat(cs.columnGap) || 0;
    const pitch = (rect.width - pad * 2 + gap) / Core.SIZE;
    return { left: rect.left + pad, top: rect.top + pad, pitch, gap, cell: pitch - gap };
  }

  document.querySelectorAll('#tray .slot').forEach((slot, i) => {
    slot.addEventListener('pointerdown', (e) => startDrag(e, i, slot));
  });
  // iOS can swallow the end of a touch (a notification banner, Control Center, an incoming call), so a
  // drag may never get its pointerup or pointercancel. Drop it as soon as anything else happens:
  // another finger touches down, the app loses focus, or it goes to the background.
  window.addEventListener('pointerdown', (e) => { if (drag && e.pointerId !== drag.pointerId) cancelDrag(); }, true);
  window.addEventListener('touchcancel', () => cancelDrag());
  window.addEventListener('blur', () => cancelDrag());
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDrag(); });

  function startDrag(e, i, slot) {
    if (!run || run.over) return;
    if (run.tutLock) { sfx.nope(); coachBump(); return; }
    const piece = run.game.tray[i];
    if (!piece) return;
    if (run.targeting) cancelTargeting();
    e.preventDefault();
    cancelDrag(); // never two drags at once
    Audio.unlock(); sfx.pick(); haptic('LIGHT'); hapticDrag(true);
    const m = boardMetrics();
    const ghost = pieceEl(piece, m.cell, m.gap);
    ghost.classList.add('ghost');
    document.body.appendChild(ghost);
    slot.classList.add('dragging');
    // Lift the piece above the finger so it stays visible while dragging.
    const lift = Math.max(m.pitch * 1.4, 56);
    drag = { i, piece, slot, ghost, m, lift, target: null, preview: [], pointerId: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
    moveDrag(e);
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', cancelDrag);
  }

  // The tutorial's gap pulls the piece in from a square or two away. The piece floats above the finger, so someone
  // who follows the pointing paw and puts their finger right on the gap holds the piece too high: that counts too.
  function nearTutTarget(e, gx, gy) {
    const want = run.tutTarget;
    if (!want || drag.i !== want.i) return false;
    const { m, piece } = drag, tx = m.left + want.c * m.pitch, ty = m.top + want.r * m.pitch;
    const finger = Math.hypot(e.clientX - (tx + (piece.w * m.pitch) / 2), e.clientY - (ty + (piece.h * m.pitch) / 2));
    return Math.min(Math.hypot(gx - tx, gy - ty), finger) < m.pitch * 2;
  }

  function clearPreview() {
    for (const i of drag.preview) cellEls[i].classList.remove('preview', 'will-clear', 'pc' + drag.piece.color);
    drag.preview = [];
  }

  function moveDrag(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { piece, m, lift, ghost } = drag;
    const gx = e.clientX - (piece.w * m.pitch) / 2;
    const gy = e.clientY - piece.h * m.pitch - lift + m.pitch / 2;
    ghost.style.transform = `translate(${gx}px, ${gy}px)`;
    let c = Math.round((gx - m.left) / m.pitch);
    let r = Math.round((gy - m.top) / m.pitch);
    if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 14) drag.moved = true;
    if (drag.moved && nearTutTarget(e, gx, gy)) { r = run.tutTarget.r; c = run.tutTarget.c; }
    const prev = drag.target;
    if (prev && prev.r === r && prev.c === c) return;
    clearPreview();
    const clears = Core.previewClears(run.game.board, piece, r, c);
    drag.target = clears ? { r, c } : null;
    if (!clears) return;
    // A tick each time the shadow snaps to a new spot, a firmer one when the spot would clear lines.
    const willClear = clears.rows.length + clears.cols.length > 0;
    if (willClear && !drag.wasClearing) haptic('LIGHT'); else hapticTick();
    drag.wasClearing = willClear;
    const mark = (i, cls) => { cellEls[i].classList.add(cls, 'pc' + piece.color); drag.preview.push(i); };
    piece.cells.forEach(([dr, dc]) => mark((r + dr) * Core.SIZE + c + dc, 'preview'));
    for (const rr of clears.rows) for (let k = 0; k < Core.SIZE; k++) mark(rr * Core.SIZE + k, 'will-clear');
    for (const cc of clears.cols) for (let k = 0; k < Core.SIZE; k++) mark(k * Core.SIZE + cc, 'will-clear');
  }

  function detachDrag() {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', cancelDrag);
    clearPreview();
    drag.ghost.remove();
    drag.slot.classList.remove('dragging');
  }

  function cancelDrag(e) { if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.pointerId)) return; detachDrag(); drag = null; hapticDrag(false); }

  function endDrag(e) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { i, target, moved } = drag;
    detachDrag();
    drag = null;
    hapticDrag(false);
    const want = run.tutTarget;
    if (want && (!target || i !== want.i || target.r !== want.r || target.c !== want.c)) { tutorialMiss(want); return; }
    if (target) place(i, target.r, target.c);
    else {
      sfx.nope(); haptic('LIGHT');
      // Tapping a piece does nothing by itself: tell someone who has never placed one how it works.
      if (!moved && !state.stats.games && !run.game.placements) toast(HOLD_TIP);
    }
  }
  const HOLD_TIP = 'Press and hold a piece, then slide it onto the board.';

  // ---- placing and clearing
  const PRAISE = ['Good pup!', 'Pawsome!', 'Woof-tastic!', 'Fur-midable!', 'Howl yeah!'];

  // Pops cleared cells. `fx` (from PowerFX) staggers them: each waits fx.lead + fx.delays[i] ms.
  function popCells(cleared, fx) {
    const thisRun = run;
    for (const { i, color, treat } of cleared) {
      cellEls[i].className = `cell b c${color} pop`;
      cellEls[i].innerHTML = treat ? BONE_SVG : '';
      cellEls[i].style.animationDelay = fx ? `${fx.lead + (fx.delays[i] || 0)}ms` : '';
    }
    setTimeout(() => {
      for (const { i } of cleared) cellEls[i].style.animationDelay = '';
      if (run && run === thisRun) renderBoard();
    }, 340 + (fx ? fx.done : 0));
  }

  // Runs a buddy power's animation. Returns the pop schedule for the cells it cleared.
  function powerFx(id, cleared, r, c) {
    const pup = run.pup;
    run.fxSeen = run.fxSeen || {};
    const fx = PowerFX.play({
      id, rarity: pup.rarity, color: Pups.RARITY[pup.rarity].color,
      pupSvg: Pups.renderPup(pup, { plain: true }), pupArt: Pups.renderPup(pup), pupId: pup.id, pupName: pup.name, powerName: powerOf(pup).name,
      maxed: run.level >= Pups.MAX_LEVEL, firstUse: !run.fxSeen[id],
      r, c, size: Core.SIZE, cells: cellEls, fx: $('#fx'), wrap: $('.board-wrap'), tray: $('#tray'), buddy: $('#game-buddy'),
      burst: PullFX.burst, sfx, haptic,
    }, cleared || []);
    run.fxSeen[id] = true;
    return fx;
  }

  function floatText(text, cls, atIndex) {
    const fx = $('#fx');
    const el = document.createElement('div');
    el.className = 'float ' + (cls || '');
    el.textContent = text;
    if (atIndex != null) {
      // Kept off the board edges so wide text isn't cut off by the screen.
      el.style.left = Math.min(80, Math.max(20, ((atIndex % Core.SIZE) + 0.5) * 12.5)) + '%';
      el.style.top = (Math.floor(atIndex / Core.SIZE) + 0.5) * 12.5 + '%';
    } else {
      // Praise sits at 42% and combo words at 56%. If one is still up, the next takes a free line instead of printing over it.
      const slots = cls === 'combo' ? [56, 70, 84] : [42, 28, 14];
      const used = [...fx.querySelectorAll('.float[data-slot]')].map((f) => +f.dataset.slot);
      const slot = slots.find((s) => !used.includes(s)) || slots[0];
      el.dataset.slot = slot; el.style.top = slot + '%';
    }
    fx.appendChild(el);
    setTimeout(() => el.remove(), 1200);
  }

  // A beam across each cleared row and column, and a bump of the whole board on bigger clears.
  function lineFx(res) {
    if (reducedMotion()) return;
    const fx = $('#fx'), N = Core.SIZE, step = 100 / N;
    const beam = (cls, css, k) => { const el = document.createElement('div'); el.className = 'beam ' + cls; el.style.cssText = css; el.style.animationDelay = k * 55 + 'ms'; fx.appendChild(el); setTimeout(() => el.remove(), 600 + k * 55); };
    (res.rows || []).forEach((r, k) => beam('row', `left:0;right:0;top:${r * step}%;height:${step}%`, k));
    (res.cols || []).forEach((c, k) => beam('col', `top:0;bottom:0;left:${c * step}%;width:${step}%`, k + (res.rows || []).length));
    const big = res.lines >= 3 || res.combo >= 4 || res.boardClear;
    if (res.lines >= 2 || res.combo >= 2 || big) { const w = $('.board-wrap'); w.classList.remove('bump', 'big'); void w.offsetWidth; w.classList.add('bump'); if (big) w.classList.add('big'); }
  }
  // The buddy in the bottom bar reacts: 'hop' on a clear, 'cheer' on a star.
  function buddyReact(kind) {
    const el = $('#game-buddy');
    el.classList.remove('bb-hop', 'bb-cheer'); void el.offsetWidth;
    el.classList.add(kind === 'cheer' ? 'bb-cheer' : 'bb-hop');
  }
  // Nearly out of room: at most one tray piece still fits, or the board is two-thirds full.
  function buddyWorried() {
    const g = run.game;
    if (run.over) return false;
    const fits = g.tray.filter((p) => p && Core.fitsAnywhere(g.board, p)).length;
    const left = g.tray.filter(Boolean).length;
    let open = 0, filled = 0;
    for (const v of g.board) { if (v === 0) open++; else if (v !== Core.HOLE_COLOR && v !== Core.POST_COLOR) filled++; }
    return (left > 0 && fits <= 1 && filled > 12) || filled / Math.max(1, open + filled) >= 0.66;
  }
  // Counts a number up inside `el` (results sheets), ticking as it goes. `fmt` wraps the number.
  function countUp(el, to, fmt, done) {
    const show = (v) => { el.textContent = fmt ? fmt(v) : v.toLocaleString(); };
    if (!el || reducedMotion() || to <= 0) { if (el) show(to); if (done) done(); return; }
    const ms = Math.min(1100, 350 + to * 2), t0 = performance.now();
    let lastTick = 0;
    (function frame(now) {
      if (!el.isConnected) return;
      // rAF timestamps can be a little older than t0, so clamp at 0 (else the first frame shows a negative number).
      const k = Math.max(0, Math.min(1, (now - t0) / ms)), eased = 1 - Math.pow(1 - k, 3);
      show(Math.round(to * eased));
      if (now - lastTick > 70 && k < 1) { sfx.tick(); lastTick = now; }
      if (k < 1) requestAnimationFrame(frame);
      else { el.classList.add('count-done'); if (done) done(); }
    })(t0);
  }

  // Lines breaking: one hit per line, in step with the beams (55ms apart), getting heavier with more
  // lines; a rumble on top for big clears and combos, scaled to how big; a success pattern for a clean board.
  function clearHaptics(res) {
    const n = Math.max(1, res.lines || 1), combo = res.combo || 0;
    hapticPattern(Array.from({ length: n }, (_, k) => [k * 55, n >= 2 || combo >= 2 ? 'HEAVY' : 'MEDIUM']));
    if (res.boardClear) { setTimeout(() => rumble(320), n * 55); setTimeout(() => hapticNotify('SUCCESS'), n * 55 + 380); }
    else if (n >= 3 || combo >= 3) setTimeout(() => rumble(Math.min(260, 90 + n * 30 + combo * 20)), n * 55);
  }

  function celebrate(res) {
    lineFx(res); buddyReact('hop');
    sfx.clear(res.lines || 1, res.combo || 0);
    clearHaptics(res);
    const word = res.boardClear ? 'Squeaky clean! +300' : PRAISE[Math.min(res.lines - 1 + Math.floor(res.combo / 3), PRAISE.length - 1)];
    floatText(word, 'praise');
    if (res.combo >= 2) setTimeout(() => floatText(`Combo ×${res.combo}`, 'combo'), 180);
    res.cleared.filter((c) => c.treat).forEach((c, k) => setTimeout(() => floatText(`+${Core.BONES_PER_TREAT}`, 'treat', c.i), k * 60));
    if (res.cleared.some((c) => c.treat)) setTimeout(() => sfx.coin(), 150);
  }

  function place(i, r, c) {
    const res = Core.placePiece(run.game, i, r, c);
    if (!res.ok) return;
    sfx.place(); if (!res.lines) haptic('MEDIUM'); // a clear has its own, bigger feel
    renderBoard();
    if (res.lines > 0) { popCells(res.cleared.filter((x) => x.special !== Core.SPECIAL.CRATE)); celebrate(res); }
    if (res.golden) setTimeout(() => floatText('Golden bone ×2!', 'combo'), 260);
    if (res.ballRows && res.ballRows.length) floatText('Fetch!', 'praise');
    if (res.crateHit && !res.crateFreed) { const c = $('#crate'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); sfx.thunk(); haptic('MEDIUM'); floatText('One more!', 'combo'); }
    if (res.crateFreed) freeGift();
    hazardFx(res);
    renderTray(); renderScore(); renderBuddyBar();
    checkStars();
    if (run.tut) { tutorialAfterPlace(res); return; }
    if (res.gameOver) handleStuck();
  }

  // World 7: lost pups coming out from under their blocks.
  function pupsFound(cells, delay) {
    cells.forEach((i, k) => setTimeout(() => {
      if (!run) return;
      floatText(`Pup found! +${Core.SAVE_POINTS}`, 'treat', i);
      sfx.woof(); haptic('MEDIUM');
      // Over the board, not in the cell: the cell is being cleared and redrawn right now.
      const p = document.createElement('span'), step = 100 / Core.SIZE;
      p.className = 'lost-pop'; p.innerHTML = LOST_PUP_SVG;
      p.style.cssText = `left:${(i % Core.SIZE) * step}%;top:${Math.floor(i / Core.SIZE) * step}%;width:${step}%;height:${step}%`;
      $('#fx').appendChild(p); setTimeout(() => p.remove(), 900);
    }, (delay || 0) + k * 140));
  }

  // ---- World 3+: bones dug up, squirrels, the Leaf Blower
  function hazardFx(res) {
    const h = res.hazard || {};
    pupsFound([...(res.saved || []), ...((h.settle && h.settle.saved) || [])], 160);
    const dug = [...(res.dug || []), ...((h.settle && h.settle.dug) || [])];
    const chased = [...(res.chased || []), ...((h.settle && h.settle.chased) || [])];
    dug.forEach((i, k) => setTimeout(() => { floatText(`Bone! +${Core.DUG_POINTS}`, 'treat', i); sfx.coin(); }, 200 + k * 120));
    chased.forEach((i) => { floatText(`Shoo! +${Core.CHASE_POINTS}`, 'treat', i); sfx.woof(); haptic('MEDIUM'); });
    (res.hits || []).forEach((i) => { cellEls[i].classList.add('chip'); setTimeout(() => cellEls[i] && cellEls[i].classList.remove('chip'), 400); });
    if (h.hopped && h.hopped.length) { h.hopped.forEach((x) => cellEls[x.to].classList.add('hop')); sfx.thunk(); }
    if (h.back && h.back.length) floatText('The squirrel is back!', 'combo');
    // Bath Time: suds popped, spreading, and all gone.
    const popped = [...(res.popped || []), ...((h.settle && h.settle.popped) || [])];
    if (popped.length) { popped.forEach((i, k) => setTimeout(() => { if (cellEls[i]) { cellEls[i].classList.add('suds-pop'); setTimeout(() => cellEls[i] && cellEls[i].classList.remove('suds-pop'), 500); } }, k * 40)); floatText(`Pop! +${popped.length * Core.SUDS_POINTS}`, 'treat', popped[0]); }
    if (res.sparkle) setTimeout(() => { floatText(`Squeaky clean! +${Core.CLEAN_POINTS}`, 'praise'); sfx.ding(5); haptic('MEDIUM'); buddyReact('cheer'); }, 260);
    if (h.foam >= 0) floatText('The suds are bubbling!', 'combo');
    if (h.spread >= 0 && cellEls[h.spread]) { cellEls[h.spread].classList.add('suds-grow'); setTimeout(() => cellEls[h.spread] && cellEls[h.spread].classList.remove('suds-grow'), 500); }
    if (h.gust) floatText('Gust incoming!', 'combo');
    if (h.settle && h.settle.crateFreed) freeGift();
    else if (h.settle && h.settle.crateHit) { const c = $('#crate'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }
    if (h.settle && h.settle.lines && !h.blown) { popCells(h.settle.cleared); floatText(h.spread >= 0 ? 'Bubble burst!' : 'Squirrel slip-up!', 'praise'); }
    if (h.blown) {
      sfx.thunk(); haptic('MEDIUM');
      const board = $('#board'); board.classList.remove('shake'); void board.offsetWidth; board.classList.add('shake');
      if (h.settle && h.settle.lines) { popCells(h.settle.cleared); floatText('Lucky gust!', 'praise'); }
    }
  }

  // ---- levels: star progress and the crated gift pup
  function checkStars() {
    if (!run || !run.lvl) return;
    if (run.lvl.goal) { checkGoal(); return; }
    const n = Levels.starsForScore(run.lvl, run.game.score);
    while (run.starsShown < n) {
      run.starsShown++;
      const k = run.starsShown;
      setTimeout(() => {
        if (run && run.perfect) return; // the 3-star finish has its own show
        floatText(k === 1 ? 'Level clear! Keep going' : `${'★'.repeat(k)}!`, 'combo'); sfx.ding(k + 2); haptic('MEDIUM'); if (run) buddyReact('cheer');
      }, 400 + k * 150);
    }
    // Three stars is the most a level gives, so the level ends right there on a high instead of
    // running on until the board jams. A trapped pup still waiting in its crate keeps the level going.
    const giftWaiting = run.lvl.gift && !state.gifts[run.lvl.id];
    if (n >= 3 && !run.perfect && !giftWaiting && !run.tut) {
      run.perfect = true;
      run.over = true;
      cancelDrag();
      clearTimeout(run.stuckTimer);
      const thisRun = run;
      setTimeout(() => { if (run === thisRun) perfectFinish(() => { if (run === thisRun) showGameOver(); }); }, 700);
    }
  }

  // ---- World 7 goal levels: what to do, how far along, and the end of the level.
  const GOAL_SHORT = { lines: 'lines', treats: 'treats', pups: 'pups found', dig: 'bones dug', chase: 'squirrels', clean: 'suds left', suds: 'suds' };
  const GOAL_ICONS = {
    lines: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="9" width="20" height="6" rx="2" fill="#ffd04a" stroke="#8a5a00" stroke-width="1.3"/><path d="M7 9v6M12 9v6M17 9v6" stroke="#8a5a00" stroke-width="1.1"/><path d="M4 5l1.5 2M12 3v2.6M20 5l-1.5 2M4 19l1.5-2M12 21v-2.6M20 19l-1.5-2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>',
    treats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" fill="#fff3dc" stroke="#8a5a28" stroke-width="1.3"/></svg>',
    dig: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" fill="#e0b070" stroke="#fff" stroke-width="1.6" stroke-dasharray="2.2 1.6"/></svg>',
    chase: SQUIRREL_SVG, clean: SUDS_SVG, suds: SUDS_SVG, pups: LOST_PUP_SVG,
  };
  const goalIcon = (type) => `<span class="goal-icon">${GOAL_ICONS[type] || ''}</span>`;
  // How many a level's goal asks for (a goal with no n means all of them on the starting board).
  function goalNeed(lvl) {
    const gl = lvl.goal;
    if (gl.n) return gl.n;
    const chars = { pups: 'Q', dig: 'oO', clean: 'u' }[gl.type] || '';
    return lvl.start.join('').split('').filter((ch) => chars.includes(ch)).length;
  }
  function goalText(lvl) {
    const n = goalNeed(lvl);
    switch (lvl.goal.type) {
      case 'lines': return `Clear ${n} lines`;
      case 'treats': return `Collect ${n} bone treats`;
      case 'pups': return `Find all ${n} lost pups`;
      case 'dig': return `Dig up ${n} buried bones`;
      case 'chase': return `Chase off ${n} squirrels`;
      case 'clean': return 'Wash away all the soap';
      default: return `Pop ${n} suds`;
    }
  }
  const goalLine = (lvl) => `${goalText(lvl)} in ${lvl.goal.moves} moves`;
  const GOAL_EXTRA_MOVES = 5; // what the "Keep playing" ad adds when a goal level runs out of moves

  // Called after every move and power on a goal level. Reaching the goal ends the level right away
  // and cashes in the moves left; running out of moves ends it too (with an ad for 5 more).
  function checkGoal() {
    const gs = Core.goalState(run.game);
    if (!gs || run.goalEnd || run.tut) return;
    const thisRun = run;
    if (gs.done) {
      run.goalEnd = 'done';
      run.over = true;
      cancelDrag(); clearTimeout(run.stuckTimer); stopStuckCountdown();
      const pts = Core.goalBonus(run.game);
      floatText('Goal!', 'praise'); sfx.ding(5); haptic('HEAVY'); buddyReact('cheer');
      if (gs.left) setTimeout(() => { if (run !== thisRun) return; floatText(gs.left === 1 ? `1 move left: +${pts.toLocaleString()}` : `${gs.left} moves left: +${pts.toLocaleString()}`, 'combo'); sfx.coin(); renderScore(); }, 650);
      const n = Levels.starsForScore(run.lvl, run.game.score, true);
      setTimeout(() => {
        if (run !== thisRun) return;
        if (n >= 3) { run.perfect = true; perfectFinish(() => { if (run === thisRun) showGameOver(); }); } else showGameOver();
      }, gs.left ? 1500 : 900);
    } else if (gs.out) {
      run.goalEnd = 'moves';
      run.over = true;
      cancelDrag(); clearTimeout(run.stuckTimer); stopStuckCountdown();
      renderBuddyBar();
      floatText('Out of moves!', 'combo'); sfx.gameOver(); hapticNotify('ERROR');
      setTimeout(() => { if (run === thisRun) showGameOver(); }, 900);
    }
  }
  const goalDone = (g) => !!(g.goal && Core.goalState(g).done);

  // The 3-star finish: a gold wave across the board, three stars slamming in one by one, then PERFECT!
  const PF_STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M50 6 L62 36 L94 38 L69 59 L77 91 L50 73 L23 91 L31 59 L6 38 L38 36 Z" fill="#ffd04a" stroke="#8a5a00" stroke-width="6" stroke-linejoin="round"/><path d="M50 18 L58 39 L80 41 L63 55" fill="none" stroke="#fff6c8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/></svg>';
  function perfectFinish(done) {
    const wrap = $('.board-wrap'), board = $('#board');
    const quick = reducedMotion();
    const N = Math.round(Math.sqrt(cellEls.length));
    if (!quick) {
      cellEls.forEach((c, i) => c.style.setProperty('--pfd', ((Math.floor(i / N) + (i % N)) * 40) + 'ms'));
      board.classList.add('pf-sweep');
      sfx.riser(0.7);
    }
    const word = I18N.t('Perfect!');
    const title = [...word.toLocaleUpperCase()].map((ch, k) => `<span style="--k:${k}">${ch === ' ' ? '&nbsp;' : ch}</span>`).join('');
    const fx = document.createElement('div');
    fx.className = 'perfect-fx' + (quick ? ' quick' : '');
    fx.innerHTML = `<div class="pf-shine"></div><div class="pf-dim"></div><div class="pf-rays"></div>
      <div class="pf-stars">${[0, 1, 2].map((k) => `<span class="pf-star s${k}" style="--k:${k}">${PF_STAR}</span>`).join('')}</div>
      <p class="pf-title" aria-label="${word}">${title}</p>`;
    wrap.appendChild(fx);
    const at = (ms, fn) => setTimeout(fn, quick ? 0 : ms);
    // Stars land left, right, then the big middle one.
    [[0, 750], [2, 1020], [1, 1320]].forEach(([k, ms], n) => at(ms, () => {
      sfx.stamp(); sfx.ding(3 + n * 2); haptic(n === 2 ? 'HEAVY' : 'MEDIUM');
      if (n === 2) { sfx.boom(2); rumble(180); }
      const star = fx.querySelector('.s' + k);
      if (star) PullFX.burst(star, '#ffd04a', n === 2 ? 12 : 7, n === 2 ? 110 : 60);
    }));
    at(1700, () => {
      sfx.fanfare(3); sfx.woof(); hapticNotify('SUCCESS');
      buddyReact('cheer');
      // Spread out over a few frames so the finale doesn't build ~60 particles in one go.
      ['#ffd04a', '#ff8fab', '#62bdff', '#9fdcb4'].forEach((c, k) => setTimeout(() => PullFX.burst(wrap, c, 9, 150 + k * 20), k * 120));
      // The bar's stars live for the whole session, so the glow restarts each time (and is cleared below).
      document.querySelectorAll('.lb-star').forEach((st) => { st.classList.remove('pf-glow'); void st.offsetWidth; st.classList.add('pf-glow'); });
    });
    setTimeout(() => {
      board.classList.remove('pf-sweep');
      cellEls.forEach((c) => c.style.removeProperty('--pfd'));
      document.querySelectorAll('.lb-star.pf-glow').forEach((st) => st.classList.remove('pf-glow'));
      fx.remove();
      done();
    }, quick ? 1400 : 3300);
  }

  function freeGift() {
    if (state.gifts[run.lvl.id]) return; // already freed once: the gift never repeats
    const pup = Pups.BY_ID[run.lvl.gift];
    state.gifts[run.lvl.id] = true; // counts the moment the crate breaks, even if the run is lost
    run.giftResult = Gacha.grant(state, pup);
    save();
    const wrap = $('.board-wrap');
    PullFX.burst(wrap, Pups.RARITY[pup.rarity].color, 26, 150);
    $('#crate').hidden = true;
    sfx.woof(); haptic('HEAVY');
    floatText(`${pup.name} is free!`, 'praise');
    track('gift_freed', { level: run.lvl.id, pup: pup.id });
  }

  // ---- buddy powers
  function clearAim() {
    if (run && run.aim) for (const i of run.aim.cells) cellEls[i].classList.remove('aim');
    if (run) run.aim = null;
  }
  function cancelTargeting() { clearAim(); run.targeting = false; renderBuddyBar(); }

  function firePower(r, c) {
    const id = run.pup.power;
    const res = Powers.use(id, run.game, r, c);
    sfx.woof(); haptic('HEAVY');
    const treated = (res.treated || []).map((i) => ({ i }));
    const fx = powerFx(id, res.cleared && res.cleared.length ? res.cleared : treated, r, c);
    const powerName = powerOf(run.pup).name; // read now: the player may have left the run by the time it shows
    setTimeout(() => floatText(`${powerName}!`, 'praise'), Math.min(fx.lead, 400));
    if (id === 'doover') renderBoard();
    else if (res.cleared && res.cleared.length) {
      renderBoard();
      popCells(res.cleared, fx);
      res.cleared.filter((x) => x.treat).forEach((x) => floatText(`+${Core.BONES_PER_TREAT}`, 'treat', x.i));
      if (res.lines) setTimeout(() => sfx.clear(res.lines, 0), 120);
    } else renderBoard();
    if (res.treated) res.treated.forEach((i) => setTimeout(() => cellEls[i].classList.add('sparkle'), fx.lead + (fx.delays[i] || 0)));
    if (res.sparkle) setTimeout(() => { floatText(`Squeaky clean! +${Core.CLEAN_POINTS}`, 'praise'); sfx.ding(5); buddyReact('cheer'); }, Math.min(fx.lead, 400) + 500);
    pupsFound(res.saved || [], Math.min(fx.lead, 400) + 300);
    usedPower(fx.done);
  }

  $('#btn-power').addEventListener('click', () => {
    if (!run || run.over || run.charges <= 0) return;
    if (run.tut && state.tutorial.step !== TUT.POWER) { coachBump(); return; }
    Audio.unlock();
    if (run.targeting) { cancelTargeting(); return; }
    const id = run.pup.power;
    if (!Powers.canUse(id, run.game)) return;
    if (Powers.POWERS[id].target) { run.targeting = true; renderBuddyBar(); return; }
    firePower();
  });

  // Targeted powers: the first tap previews what will clear, a second tap on the same target fires.
  boardEl.addEventListener('click', (e) => {
    if (!run || !run.targeting || run.over || run.charges <= 0) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    const i = Number(cell.dataset.i);
    const r = Math.floor(i / Core.SIZE), c = i % Core.SIZE;
    const id = run.pup.power;
    const t = Powers.POWERS[id].target;
    if (!Powers.validTarget(id, run.game, r, c)) { sfx.nope(); toast('Tap a colored block'); return; }
    const key = t === 'row' ? `r${r}` : t === 'col' ? `c${c}` : `${r},${c}`;
    if (!Powers.previewCells(id, run.game, r, c).length) { clearAim(); sfx.nope(); toast('Nothing to clear there'); renderBuddyBar(); return; }
    if (run.aim && run.aim.key === key) {
      clearAim();
      run.targeting = false;
      firePower(r, c);
      return;
    }
    clearAim();
    const cells = Powers.previewCells(id, run.game, r, c);
    cells.forEach((k) => cellEls[k].classList.add('aim'));
    run.aim = { key, cells };
    sfx.pick();
    renderBuddyBar();
  });

  // `fxMs`: how long the power's animation runs, so a still-stuck board waits for it before ending.
  function usedPower(fxMs) {
    if (!(dev() && state.settings.devInfinite)) run.charges--;
    run.over = false;
    run.stuckWithPower = false;
    $('#btn-power').classList.remove('nudge');
    renderTray(); renderScore(); renderBuddyBar();
    checkStars();
    track('power_used', { power: run.pup.power, level: run.level });
    if (run.goalEnd) return; // the power finished a goal level
    if (run.tut) { tutorialAfterPower(); return; }
    if (!Core.isGameOver(run.game)) return;
    if (!fxMs) { handleStuck(); return; }
    const thisRun = run;
    run.over = true; // no placing or powers while we wait (there's no room anyway)
    clearTimeout(run.stuckTimer);
    run.stuckTimer = setTimeout(() => { if (run !== thisRun) return; run.over = false; if (Core.isGameOver(run.game)) handleStuck(); }, fxMs + 400);
  }

  function handleStuck() {
    if (run.perfect || run.goalEnd) return; // the level already ended (3 stars, or a goal level's goal or moves); its own finish owns the screen
    run.over = true;
    cancelDrag(); // a piece in hand goes back to the tray
    renderBuddyBar(); // undo and the power go dark at once
    const thisRun = run; // the timers below must not act on a run the player has since left
    if (powerOf(run.pup).passive && run.charges > 0) {
      if (!(dev() && state.settings.devInfinite)) run.charges--;
      setTimeout(() => {
        if (run !== thisRun) return;
        Powers.use(run.pup.power, run.game);
        run.over = false;
        sfx.woof(); haptic('HEAVY');
        powerFx(run.pup.power, []);
        floatText(`${run.pup.name} saved you!`, 'praise');
        renderBoard(); renderTray(); renderBuddyBar();
        if (Core.isGameOver(run.game)) handleStuck(); // the save didn't make room after all
      }, 500);
      return;
    }
    if (!run.gaveUp && (stuckPowerHelps() || undoAvailable())) {
      // Let the player try their buddy's power, or undo the move, before calling the run.
      run.over = false;
      if (stuckPowerHelps()) { $('#btn-power').classList.add('nudge'); toast(`No room! Try ${run.pup.name}'s ${powerOf(run.pup).name}`); }
      run.stuckWithPower = true;
      // Only an ad could help: count down and end the game on its own, so nobody has to tap through every game over.
      if (!stuckPowerHelps()) startStuckCountdown();
      renderBuddyBar();
      return;
    }
    sfx.gameOver(); hapticNotify('ERROR');
    // Once, for a player still on their first pup: there's more than Fetch out there.
    if (!run.tut && state.tutorial.done && !state.tips.morePups && Object.keys(state.pups).length === 1) {
      state.tips.morePups = true; save();
      setTimeout(() => toast(`Other pups bring other powers, like clearing blocks or a whole row. ${verb()} at the ${gachaName()}!`), 1600);
    }
    setTimeout(() => { if (run === thisRun) showGameOver(); }, 650);
  }

  // A run that is stuck but still has a power charge can be ended by the player.
  function giveUpIfStuck() {
    // Giving up ends the run but keeps unused charges, in case the player revives.
    if (run && run.stuckWithPower && Core.isGameOver(run.game)) {
      if (run.targeting) cancelTargeting();
      stopStuckCountdown();
      run.gaveUp = true; run.stuckWithPower = false; renderBuddyBar(); handleStuck(); return true;
    }
    return false;
  }

  // "Double bones" doubles what was on the sheet when the ad was watched, not bones earned after a revive.
  function runBones() { return Core.bonesForRun(run.game) + (run.doubleBonus || 0); }

  function starRow(n) {
    return `<p class="result-stars" aria-label="${n} of 3 stars">${[1, 2, 3].map((k) => `<span class="${k <= n ? 'on' : ''}">★</span>`).join('')}</p>`;
  }

  // `recount`: the sheet is being redrawn (bones doubled), so the score doesn't count up again.
  function showGameOver(recount) {
    const g = run.game;
    const lvl = run.lvl;
    const chal = run.chal;
    const chalBest = chal ? Challenge.record(state, chal.week).best : 0;
    const isBest = !lvl && (chal ? g.score > chalBest : g.score > state.best && state.best > 0); // a very first run has nothing to beat
    const bones = runBones();
    if (run.eventAtEnd === undefined) run.eventAtEnd = evLive(); // snowflakes go by when the game ended, not when it's collected
    const evEnd = run.eventAtEnd;
    const got = lvl ? Levels.starsForScore(lvl, g.score, goalDone(g)) : 0;
    const t = lvl ? Levels.starsFor(lvl) : null;
    const gs = Core.goalState(g);
    const nextMilestone = !lvl && !chal && MILESTONES.find(([m]) => !state.endless.milestones.includes(m) && g.score < m);
    const mood = `<div class="res-buddy ${lvl ? (got ? 'happy' : 'sad') : (isBest ? 'happy' : 'sad')}" aria-hidden="true">${Pups.renderPup(run.pup, { plain: true })}</div>`;
    const head = mood + (gs
      ? `<p class="eyebrow">Level ${lvl.n} · ${run.perfect ? 'Perfect!' : gs.done ? 'Goal reached!' : gs.out ? 'Out of moves' : 'Out of room'}</p>${starRow(got)}
         <p class="go-score">${g.score.toLocaleString()}</p>
         <p class="go-sub">${gs.done ? (got < 3 ? `${(t[got] - g.score).toLocaleString()} more for ${'★'.repeat(got + 1)}` : 'Perfect run!') : `${goalText(lvl)}: ${gs.type === 'clean' ? `${gs.need - gs.have} suds left` : `${gs.have} of ${gs.need}`}`}</p>`
      : lvl
      ? `<p class="eyebrow">Level ${lvl.n} · ${run.perfect ? 'Perfect!' : got ? 'Cleared' : 'Out of room'}</p>${starRow(got)}
         <p class="go-score">${g.score.toLocaleString()}</p>
         <p class="go-sub">${got ? (got < 3 ? `${(t[got] - g.score).toLocaleString()} more for ${'★'.repeat(got + 1)}` : 'Perfect run!') : `${(t[0] - g.score).toLocaleString()} short of ${t[0].toLocaleString()}`}</p>`
      : chal ? `<p class="eyebrow"><span>Weekly Challenge</span> · <span>${isBest ? 'New best' : 'Out of room'}</span></p>
         <p class="go-score">${g.score.toLocaleString()}</p>
         <p class="go-sub">${Challenge.prizeWaiting(state, chal.week) ? `First finish this week: +${Challenge.FIRST_BONES} bones` : `Your best this week: ${Math.max(chalBest, g.score).toLocaleString()}`}</p>`
      : `<p class="eyebrow">${isBest ? 'New best score' : 'Out of room'}</p>
         <p class="go-score">${g.score.toLocaleString()}</p>
         ${nextMilestone ? `<p class="go-sub">Reach ${nextMilestone[0].toLocaleString()} for a ${nextMilestone[1]}-bone prize</p>` : ''}`);
    const tut = !state.tutorial.done;
    const pv = lvl ? previewLevel(lvl, g.score, goalDone(g)) : null;
    const nxt = lvl ? Levels.next(lvl) : null;
    const lvlRewards = pv ? [...pv.rewards, ...previewBond(run.pup, g.score)] : [];
    const revive = run.revived || run.perfect || run.goalEnd === 'done' || !state.tutorial.done ? '' : `<button type="button" class="btn ad${lvl && pv.got ? ' alt' : ''}" data-act="revive"><span class="ad-chip">AD</span>${run.goalEnd === 'moves' ? `Keep playing: +${GOAL_EXTRA_MOVES} moves` : 'Keep playing'}</button>`;
    const double = run.doubled || bones <= 0 || !state.tutorial.done ? '' : `<button type="button" class="btn ad alt" data-act="double"><span class="ad-chip">AD</span>Double to ${(bones * 2).toLocaleString()} bones</button>`;
    // One sheet ends a run: the pick to carry on comes first, the ad offers below it.
    const actions = lvl
      ? (tut ? '<button type="button" class="btn" data-act="home">Continue</button>'
        : pv.got && nxt
          ? `<button type="button" class="btn" data-act="next">Next level</button>${revive}${double}
             <div class="pull-row"><button type="button" class="btn ghost" data-act="retry">Retry</button><button type="button" class="btn ghost" data-act="map">Map</button></div>`
          : `${revive}<button type="button" class="btn${revive ? ' ghost' : ''}" data-act="retry">Retry</button>${double}
             <div class="pull-row"><button type="button" class="btn ghost" data-act="map">Map</button></div>`)
      : `<button type="button" class="btn" data-act="again">Play again</button>
        ${revive}${double}
        <div class="pull-row"><button type="button" class="btn ghost" data-act="home">Home</button>${isBest && g.score > 0 && !chal ? shareButton() : ''}</div>
        ${boards.kind === 'gamecenter' ? '<button type="button" class="btn ghost small" data-act="boards">See the leaderboard</button>' : ''}`;
    const sheet = openModal(`
      ${head}
      ${bones > 0 ? `<p class="go-bones">${BONE_SVG}<span>+${bones.toLocaleString()}</span> ${bones === 1 ? 'bone' : 'bones'}</p>` : ''}
      ${evEnd && g.linesCleared > 0 ? `<p class="go-flakes ${evEnd.theme}">${tokIcon(evEnd)}<span>+${g.linesCleared * evEnd.perLine}</span> ${Event.tokens(evEnd, evEnd.perLine * g.linesCleared)}</p>` : ''}
      ${lvlRewards.length ? `<ul class="reward-list">${lvlRewards.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
      <div class="stack">${actions}</div>`, { cls: lvl ? 'gameover level-result' : 'gameover' });
    if (isBest && g.score > 0) markHappy();
    if (lvl && !recount && !tut && !pv.newWorld && pv.got === 3 && pv.prev.stars < 3) markHappy();
    if (!recount) countUp(sheet.querySelector('.go-score'), g.score);
    { const b = sheet.querySelector('.go-bones span'); if (b) countUp(b, bones, (v) => `+${v.toLocaleString()}`, () => { if (!recount) sfx.coin(); }); }
    const thisRun = run; // an ad's reward only ever lands on the run it was asked for
    sheet.onclick = async (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      const a = act.dataset.act;
      if (a === 'boards') { track('leaderboard_open', { from: chal ? 'challenge' : 'gameover' }); boards.show(chal ? 'challenge' : 'weekly'); return; }
      if (a === 'share') { bragBest(g.score)(act); return; }
      if (a === 'revive') {
        track('ad_rewarded_request', { placement: 'revive' });
        act.disabled = true; // one ad, one revive, however fast the button is tapped
        sheet.classList.add('busy'); // nothing else on the sheet can be tapped while the ad loads
        const ok = await ads.rewarded();
        sheet.classList.remove('busy');
        act.disabled = false;
        if (ok && run === thisRun && !run.revived) {
          state.ads.rewardedToday++;
          run.revived = true; run.over = false; run.stuckWithPower = false; run.gaveUp = false; run.eventAtEnd = undefined;
          clearAim(); run.targeting = false;
          // Out of moves on a goal level: 5 more moves on the same board (and room too, if it's also full).
          if (run.goalEnd === 'moves') { run.game.goal.extra += GOAL_EXTRA_MOVES; run.goalEnd = null; if (Core.isGameOver(run.game)) Core.revive(run.game); }
          else Core.revive(run.game);
          closeModal();
          renderBoard(); renderTray(); renderScore(); renderBuddyBar();
          floatText('Second wind!', 'praise');
          track('ad_rewarded_granted', { placement: 'revive' });
          // The revive's clear can free the last lost pup or pop the last suds: a goal level ends right there.
          if (run.lvl && run.lvl.goal) checkGoal();
          if (!run.goalEnd && Core.isGameOver(run.game)) handleStuck();
        }
      } else if (a === 'double') {
        track('ad_rewarded_request', { placement: 'double' });
        act.disabled = true;
        sheet.classList.add('busy');
        const ok = await ads.rewarded();
        sheet.classList.remove('busy');
        act.disabled = false;
        if (ok && run === thisRun && !run.doubled) {
          state.ads.rewardedToday++;
          run.doubleBonus = Core.bonesForRun(run.game);
          run.doubled = true;
          sfx.coin();
          track('ad_rewarded_granted', { placement: 'double' });
          showGameOver(true);
        }
      } else {
        await finishRun(a);
      }
    };
  }

  // Endless score milestones pay bones the first time they're reached.
  const MILESTONES = [[1000, 25], [2500, 50], [5000, 100], [10000, 200], [20000, 400], [40000, 800]];
  function payMilestones(score) {
    const paid = [];
    for (const [m, b] of MILESTONES) {
      if (score >= m && !state.endless.milestones.includes(m)) { state.endless.milestones.push(m); state.bones += b; paid.push([m, b]); }
    }
    return paid;
  }

  // What a finished level run will earn, without saving anything: the result sheet shows it before
  // the player picks Next, Retry or Map, and recordLevel then pays exactly this.
  function previewLevel(lvl, score, done) {
    const got = Levels.starsForScore(lvl, score, done);
    const prev = state.levels[lvl.id] || { stars: 0, best: 0 };
    const firstClear = got >= 1 && prev.stars === 0;
    const rewards = [];
    const newWorlds = firstClear ? Levels.WORLDS.filter((w) => w.unlockAfter === lvl.id) : [];
    if (firstClear) {
      if (lvl.reward.type === 'dig') rewards.push(`A free ${verb().toLowerCase()} at the ${gachaName()}`);
      else rewards.push(`+${lvl.reward.amount} bones for clearing it`);
    }
    newWorlds.forEach((w) => rewards.push(`New world open: the ${w.name}!`));
    const world = Levels.WORLDS.find((w) => w.id === lvl.world);
    const starsAfter = (l) => (l.id === lvl.id ? Math.max(prev.stars, got) : (state.levels[l.id] || {}).stars);
    const sweep = !state.sweeps[world.id] && world.levels.every((l) => starsAfter(l) === 3);
    if (sweep) rewards.push(`Every level at 3 stars! A crown for this world and a free Epic ${verb().toLowerCase()}`);
    return { got, prev, firstClear, rewards, sweep, world, newWorld: newWorlds[newWorlds.length - 1] || null, newBest: score > prev.best && prev.best > 0 };
  }

  // Saves a finished level run: best score, stars, first-clear reward, and the 3-star world sweep.
  function recordLevel(lvl, score, done) {
    const p = previewLevel(lvl, score, done);
    const { got, prev, firstClear, sweep, world } = p;
    state.levels[lvl.id] = { stars: Math.max(prev.stars, got), best: Math.max(prev.best, score) };
    if (firstClear) {
      if (lvl.reward.type === 'dig') state.tokens.dig++;
      else state.bones += lvl.reward.amount;
      track('level_first_clear', { level: lvl.id, world: lvl.world, stars: got, score, attempts: (state.attempts && state.attempts[lvl.id]) || 1 });
      if (p.newWorld) Levels.WORLDS.filter((w) => w.unlockAfter === lvl.id).forEach((w) => track('world_open', { world: w.id }));
    }
    if (sweep) { state.sweeps[world.id] = true; state.tokens.epic++; }
    return { got, prevStars: prev.stars, newBest: p.newBest, firstClear, rewards: p.rewards.slice(), sweep, newWorld: p.newWorld };
  }

  // The bond line a run will add, without adding it (for the level result sheet).
  function previewBond(pup, score) {
    const rec = state.pups[pup.id];
    const xp = Pups.bondXpForRun(score);
    if (!rec || xp <= 0 || Pups.bondToNext(rec.bond) === 0) return [];
    const { from, to } = Pups.addBond({ bond: rec.bond }, xp);
    const out = [`+${xp} bond with ${pup.name}`];
    if (to > from) out.push(`${pup.name} reached Bond ${to}: ${pct(Pups.bondBonus(to))} score`);
    return out;
  }

  // Gives the buddy bond XP for a run. Returns reward lines for the result sheet.
  function gainBond(pup, score) {
    const rec = state.pups[pup.id];
    const xp = Pups.bondXpForRun(score);
    if (!rec || xp <= 0 || Pups.bondToNext(rec.bond) === 0) return [];
    const { from, to } = Pups.addBond(rec, xp);
    const out = [`+${xp} bond with ${pup.name}`];
    if (to > from) { out.push(`${pup.name} reached Bond ${to}: ${pct(Pups.bondBonus(to))} score`); track('bond_up', { pup: pup.id, bond: to }); }
    return out;
  }

  async function finishRun(next) {
    const g = run.game;
    const quit = !!run.quit; // read now: the run is gone by the time the result sheet opens
    const lvl = run.lvl;
    const gift = run.giftResult;
    const bones = runBones();
    state.bones += bones;
    const chal = run.chal;
    const chalRes = chal ? Challenge.finish(state, chal.week, g.score, !!run.quit) : null;
    if (!lvl && !chal) state.best = Math.max(state.best, g.score);
    state.stats.games++;
    state.stats.lines += g.linesCleared;
    state.ads.gamesSinceInterstitial++;
    const summary = lvl ? recordLevel(lvl, g.score, goalDone(g)) : null;
    const milestones = lvl || chal ? [] : payMilestones(g.score);
    const bondNotes = gainBond(run.pup, g.score);
    const evNotes = earnFlakes(g.linesCleared, run.eventAtEnd === undefined ? evLive() : run.eventAtEnd); // a quit run has no result sheet
    submitScores(lvl, g.score, chal);
    if (summary) summary.rewards.push(...bondNotes, ...evNotes);
    track('run_end', { _value: g.score, score: g.score, bones, revived: run.revived, doubled: run.doubled, level: lvl ? lvl.id : chal ? 'challenge' : 'endless', stars: summary ? summary.got : null,
      newStars: summary ? Math.max(0, summary.got - (summary.prevStars || 0)) : null, seconds: Math.round((Date.now() - (run.startedAt || Date.now())) / 1000), buddy: run.pup.id, powersLeft: run.charges,
      end: run.quit ? 'quit' : summary && summary.got > 0 ? 'cleared' : run.goalEnd === 'moves' ? 'out_of_moves' : 'board_full', goal: lvl && lvl.goal ? lvl.goal.type : null, lines: g.linesCleared, placements: g.placements, treats: g.treatsCollected, attempt: lvl && state.attempts ? state.attempts[lvl.id] : null });
    run = null;
    closeModal();
    save();
    if (Ads.canShowInterstitial(state, Date.now())) {
      Ads.noteInterstitialShown(state, Date.now());
      save();
      track('ad_interstitial', {});
      await ads.interstitial();
    }
    if (lvl && quit) { showLevelResult(lvl, g.score, bones, summary, gift, quit); return; }
    if (lvl) { afterLevel(lvl, summary, gift, next, evNotes.filter((x) => !x.startsWith('+'))); return; }
    const notes = [...(chalRes && chalRes.bones ? [`Weekly Challenge done! +${chalRes.bones} bones`] : []), ...milestones.map(([m, b]) => `Milestone ${m.toLocaleString()}! +${b} bones`), ...bondNotes.filter((x) => x.includes('Bond ')), ...evNotes.filter((x) => !x.startsWith('+'))];
    notes.forEach((x, k) => setTimeout(() => toast(x), 300 + k * 2700));
    if (chalRes) renderBones();
    if (next === 'again') startRun(chal ? { challenge: Challenge.current(Date.now()) } : undefined); else show('home');
  }

  // A finished level's one result sheet already showed the rewards and took the player's pick
  // (next, retry, map, or home in the tutorial). Here comes a freed gift pup's reveal, then a new
  // world's moment, then the pick.
  function afterLevel(lvl, sum, gift, next, notes) {
    if (gift) {
      const sheet = openModal('', { cls: 'reveal' });
      PullFX.showResult(sheet, gift, Object.assign({}, fxCtx, {
        actions: () => '<button type="button" class="btn" data-act="done">Continue</button>',
      }));
      sheet.onclick = (e) => { if (e.target.closest('[data-act]')) { closeModal(); afterLevel(lvl, sum, null, next, notes); } };
      return;
    }
    const tutorial = !state.tutorial.done && state.tutorial.step === TUT.POSTRUN;
    const nxt = Levels.next(lvl);
    notes.forEach((x, k) => setTimeout(() => toast(x), 300 + k * 2700));
    const go = () => {
      if (tutorial || next === 'home') show('home');
      else if (next === 'next' && nxt) startRun({ level: nxt });
      else if (next === 'retry') startRun({ level: lvl });
      else { show('map'); renderMap(); }
    };
    if (sum.newWorld && !tutorial) { show('map'); announceWorld(sum.newWorld, go); } else go();
  }

  // Only a quit level run lands here (it never had a result sheet).
  function showLevelResult(lvl, score, bones, sum, gift, quit) {
    // A freed gift pup gets its full reveal first.
    if (gift) {
      const sheet = openModal('', { cls: 'reveal' });
      PullFX.showResult(sheet, gift, Object.assign({}, fxCtx, {
        actions: () => '<button type="button" class="btn" data-act="done">Continue</button>',
      }));
      sheet.onclick = (e) => { if (e.target.closest('[data-act]')) showLevelResult(lvl, score, bones, sum, null, quit); };
      return;
    }
    show('map');
    const nxt = Levels.next(lvl);
    const tutorial = !state.tutorial.done && state.tutorial.step === TUT.POSTRUN;
    const lines = [...(bones > 0 ? [`+${bones.toLocaleString()} ${bones === 1 ? 'bone' : 'bones'}`] : []), ...sum.rewards];
    const sheet = openModal(`
      <div class="res-buddy ${sum.got ? 'happy' : 'sad'}" aria-hidden="true">${Pups.renderPup(Pups.BY_ID[state.buddy], { plain: true })}</div>
      <p class="eyebrow">Level ${lvl.n} · ${lvl.name}</p>
      ${starRow(sum.got)}
      <p class="go-score">${score.toLocaleString()}</p>
      <p class="go-sub">${sum.got ? (sum.newBest ? 'New best for this level' : sum.got > sum.prevStars && sum.prevStars ? 'New star record' : 'Level cleared') : quit ? 'You left this run' : 'Not quite. Try again!'}</p>
      <ul class="reward-list">${lines.map((x) => `<li>${x}</li>`).join('')}</ul>
      <div class="stack">
        ${tutorial ? '<button type="button" class="btn" data-act="home">Continue</button>' : `
        ${sum.got && nxt ? '<button type="button" class="btn" data-act="next">Next level</button>' : ''}
        <div class="pull-row"><button type="button" class="btn ${sum.got && nxt ? 'ghost' : ''}" data-act="retry">Retry</button><button type="button" class="btn ghost" data-act="map">Map</button></div>`}
      </div>`, { cls: 'gameover level-result' });
    if (!tutorial && !sum.newWorld && sum.got === 3 && sum.prevStars < 3) markHappy();
    // The score and stars already counted up on the sheet before this one (unless the player quit), so
    // here they just sit there: this sheet is about the rewards, not a second win.
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      closeModal();
      const act = a.dataset.act;
      const go = () => {
        if (act === 'next') startRun({ level: nxt });
        else if (act === 'retry') startRun({ level: lvl });
        else if (act === 'home') show('home');
        else renderMap();
      };
      if (sum.newWorld && !tutorial) announceWorld(sum.newWorld, go); else go();
    };
  }

  // A new world gets its own moment: its picture, what's new there, and a button straight to it.
  // "Later" carries on with whatever the player picked on the result sheet.
  const WORLD_NEWS = {
    w2: 'Fence posts that never clear, and boards in new shapes',
    w3: 'Buried bones to dig up, and puddles',
    w4: 'Slippery ice and sticky mud',
    w5: 'Cheeky squirrels, acorns and a leaf blower',
    w6: 'Soap suds that spread, bath water and muddy pups',
    w7: 'Goal levels: find lost pups, collect treats, wash away the soap, all in a set number of moves',
  };
  function announceWorld(w, later) {
    const k = Levels.WORLDS.indexOf(w) + 1;
    const sheet = openModal(`
      <div class="nw-rays" aria-hidden="true"></div>
      <div class="nw-art">${WORLD_ART[w.id] || ''}</div>
      <p class="eyebrow nw-eyebrow">New world unlocked!</p>
      <h2 class="nw-name">${w.name}</h2>
      <p class="go-sub">World ${k} · ${WORLD_NEWS[w.id] || ''}</p>
      <div class="stack">
        <button type="button" class="btn" data-act="go">Let's go!</button>
        <div class="pull-row">${shareButton()}<button type="button" class="btn ghost" data-act="later">Later</button></div>
      </div>`, { cls: 'new-world' });
    sfx.woof(); haptic('MEDIUM');
    [0, 1, 2].forEach((n) => setTimeout(() => sfx.ding(n + 3), 250 + n * 160));
    markHappy();
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'share') { bragWorld(w)(a); return; }
      closeModal();
      if (a.dataset.act === 'later') { later(); return; }
      mapWorld = w.id;
      wipe(w.id, `<span class="wipe-art">${WORLD_ART[w.id] || ''}</span><small>World ${k}</small><b>${w.name}</b>`, 320).then(() => show('map'));
    };
  }

  // ---------------------------------------------------------------- map
  let mapWorld = 'w1';
  const cleared = (id) => (state.levels[id] || {}).stars > 0;
  // A world opens when the level named by its unlockAfter is cleared (Dog Park: Living Room 10),
  // so a player stuck late in one world can move on.
  function worldOpen(world) { return dev() || !world.unlockAfter || cleared(world.unlockAfter); }
  // Clearing a level opens the next 3 in its world, so one hard level never blocks the way.
  const LEVEL_REACH = 3;
  function levelUnlocked(world, k) {
    if (dev()) return true;
    if (!worldOpen(world)) return false;
    if (k === 0) return true;
    for (let j = Math.max(0, k - LEVEL_REACH); j < k; j++) if (cleared(world.levels[j].id)) return true;
    return false;
  }
  // The next uncleared level, preferring the world the player was last in.
  function nextLevel() {
    const worlds = Levels.WORLDS.filter((w) => w.levels.length);
    const order = [worlds.find((w) => w.id === mapWorld), ...worlds].filter(Boolean);
    for (const w of order) {
      const k = w.levels.findIndex((l) => !cleared(l.id));
      if (k >= 0 && levelUnlocked(w, k)) return w.levels[k];
    }
    return null;
  }
  const NOTE_HELP = {
    'Fence posts': 'Posts never clear, but lines complete around them',
    'Shaped boards': 'Lines only need the squares that are on the board',
    'Golden bones': 'A golden bone in a clear doubles its points',
    'Tennis balls': 'Clear a line through a tennis ball and its whole row clears too',
    'Buried bones': 'Clear a line over a dashed bone to dig it up: +50 points and 10 bones',
    Puddles: "Can't build on water. A line cleared through a puddle dries it up",
    Ice: 'Ice takes one extra clear to break',
    Mud: 'Mud takes two extra clears',
    'Small boards': 'Less room: 7×7 and later 6×6 boards',
    Squirrels: 'Every 3 moves a squirrel hops, after a look where it is going. Clear a line through it to chase it off: +100',
    Acorns: 'Hopping squirrels now leave an acorn block behind',
    'Leaf Blower': 'Every few moves the Leaf Blower pushes the marked row one cell sideways. The end block falls off',
    'Squirrels come back': 'A chased squirrel returns after 6 moves',
    'Soap suds': "Can't build on suds. Clear them with a line or a power: +20 each. Leave them alone and they spread",
    'Bath water': "Puddles are back: you can't build on water until a line dries it up",
    'Muddy pups': 'Mud takes two extra clears to wash away',
    'Quick suds': 'Now the suds spread every 3 moves',
    Goals: 'Every level here has a goal instead of a score target. Reach it before you run out of moves. Moves left are bonus points',
    'Lost pups': 'Pups are hiding under some blocks. Clear those blocks, with a line or a power, to bring them out',
  };

  // Small painted scene for each world's card. Each has its own sky, soft shading and a light source.
  const lg = (id, stops, x2 = 0, y2 = 1) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">${stops.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('')}</linearGradient>`;
  const rg = (id, c, a, cx = '50%', cy = '50%') => `<radialGradient id="${id}" cx="${cx}" cy="${cy}"><stop offset="0" stop-color="${c}" stop-opacity="${a}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
  const tile = (id, defs, body) => `<svg viewBox="0 0 80 60"><defs><clipPath id="${id}c"><rect width="80" height="60" rx="10"/></clipPath>${defs}</defs><g clip-path="url(#${id}c)">${body}</g></svg>`;
  const WORLD_ART = {
    w1: tile('i1', lg('i1w', [[0, '#5b3b70'], [1, '#3a2552']]) + lg('i1s', [[0, '#ff9dba'], [1, '#d65a80']]) + lg('i1f', [[0, '#5a3446'], [1, '#3e2232']]) + rg('i1l', '#ffd38a', 0.55) + rg('i1m', '#cfe0ff', 0.5),
      `<rect width="80" height="60" fill="url(#i1w)"/>
       <rect x="52" y="6" width="20" height="22" rx="2.5" fill="#24305e"/><circle cx="66" cy="12" r="10" fill="url(#i1m)"/><circle cx="66" cy="12" r="3.2" fill="#fff6d8"/><path d="M62 6 V28 M52 17 H72" stroke="#5b3b70" stroke-width="1.6"/>
       <circle cx="12" cy="20" r="18" fill="url(#i1l)"/><path d="M6 14 Q12 11 18 14 L16 21 Q12 22 8 21 Z" fill="#f2c27a"/><rect x="11.2" y="21" width="1.6" height="22" fill="#2a1a3a"/>
       <rect y="44" width="80" height="16" fill="url(#i1f)"/><ellipse cx="44" cy="51" rx="26" ry="5.5" fill="#7a3a5e" opacity=".75"/>
       <path d="M24 44 V33 Q24 28 29 28 H59 Q64 28 64 33 V44 Z" fill="url(#i1s)"/>
       <rect x="20" y="34" width="9" height="13" rx="4.5" fill="#e8708f"/><rect x="59" y="34" width="9" height="13" rx="4.5" fill="#e8708f"/>
       <rect x="27" y="38" width="34" height="8" rx="3" fill="#f593ad"/>
       <rect x="31" y="31" width="10" height="8" rx="3" fill="#ffd27a" transform="rotate(-8 36 35)"/><rect x="45" y="31" width="10" height="8" rx="3" fill="#9fd6ff" transform="rotate(6 50 35)"/>
       <path d="M27 30 Q44 27 61 30" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" fill="none" stroke-linecap="round"/>
       <rect x="24" y="47" width="2.4" height="4" rx="1" fill="#3e2232"/><rect x="62" y="47" width="2.4" height="4" rx="1" fill="#3e2232"/>`),
    w2: tile('i2', lg('i2s', [[0, '#2f5d78'], [1, '#7fb8a0']]) + lg('i2h', [[0, '#6cc47a'], [1, '#3a8a50']]) + lg('i2b', [[0, '#5aa86a'], [1, '#2f7a45']]) + rg('i2t', '#9be08a', 0.8, '40%', '35%'),
      `<rect width="80" height="60" fill="url(#i2s)"/>
       <circle cx="16" cy="12" r="5" fill="#fff6d8" opacity=".85"/>
       <path d="M-2 40 Q20 32 40 37 T82 34 V60 H-2 Z" fill="url(#i2b)" opacity=".9"/>
       <rect x="54" y="22" width="4" height="20" rx="1.5" fill="#6b4329"/>
       <circle cx="56" cy="18" r="13" fill="#4fae63"/><circle cx="47" cy="23" r="8" fill="#48a05a"/><circle cx="65" cy="24" r="8" fill="#48a05a"/><circle cx="53" cy="14" r="8" fill="url(#i2t)"/>
       <path d="M-2 48 Q30 40 82 46 V60 H-2 Z" fill="url(#i2h)"/>
       <g fill="#e2b27a"><path d="M6 50 V38 l2 -2.5 2 2.5 V50 Z"/><path d="M16 49 V37 l2 -2.5 2 2.5 V49 Z"/><path d="M26 48 V36 l2 -2.5 2 2.5 V48 Z"/><rect x="4" y="40" width="28" height="2.4" rx="1" transform="rotate(-3 18 41)"/><rect x="4" y="45" width="28" height="2.4" rx="1" transform="rotate(-3 18 46)"/></g>
       <circle cx="40" cy="50" r="3.6" fill="#d8f25a"/><path d="M37 49 Q40 51 43 49" stroke="#fff" stroke-width=".9" fill="none"/>`),
    w3: tile('i3', lg('i3s', [[0, '#4a4a8a'], [0.6, '#e09a8a'], [1, '#ffc49a']]) + lg('i3w', [[0, '#3aa6d8'], [1, '#2a7ab0']]) + lg('i3d', [[0, '#f2d6a0'], [1, '#d9b47a']]) + rg('i3g', '#fff1c4', 0.7),
      `<rect width="80" height="60" fill="url(#i3s)"/>
       <circle cx="18" cy="30" r="14" fill="url(#i3g)"/><circle cx="18" cy="30" r="6" fill="#fff1c4"/>
       <rect y="32" width="80" height="12" fill="url(#i3w)"/><path d="M8 36 H20 M30 39 H44 M56 35 H70" stroke="#fff" stroke-opacity=".45" stroke-width="1.2" stroke-linecap="round"/>
       <path d="M-2 44 Q20 40 40 43 T82 42 V60 H-2 Z" fill="url(#i3d)"/>
       <path d="M53 18 L54.4 50" stroke="#f3e6cf" stroke-width="2" stroke-linecap="round"/>
       <path d="M36 22 Q52 4 70 22 Z" fill="#ff8fab"/><path d="M45 22 Q52 8 61 22 Z" fill="#fff"/><path d="M36 22 Q53 19 70 22" stroke="#d9577a" stroke-width="1.2" fill="none"/>
       <ellipse cx="40" cy="52" rx="9" ry="2.4" fill="#ff8fab" opacity=".85"/><circle cx="24" cy="53" r="2" fill="#f7a8c0"/>`),
    w4: tile('i4', lg('i4s', [[0, '#22325e'], [1, '#5a6fa8']]) + lg('i4h', [[0, '#ffffff'], [1, '#c9d7ee']]) + lg('i4b', [[0, '#dfe8f6'], [1, '#aab9d6']]),
      `<rect width="80" height="60" fill="url(#i4s)"/>
       <circle cx="42" cy="11" r="4.5" fill="#f2f6ff" opacity=".9"/><circle cx="42" cy="11" r="9" fill="#f2f6ff" opacity=".12"/>
       <path d="M-2 36 Q24 24 46 32 T82 28 V60 H-2 Z" fill="url(#i4b)"/>
       <path d="M58 10 L68 28 H48 Z" fill="#2f5f7f"/><path d="M58 18 L71 38 H45 Z" fill="#2b5675"/><path d="M58 10 L61.5 16.5 Q58 18 54.5 16.5 Z" fill="#fff" opacity=".9"/><path d="M50 28 Q58 31 66 28" stroke="#fff" stroke-opacity=".7" stroke-width="1.6" fill="none" stroke-linecap="round"/><rect x="56.5" y="38" width="3" height="5" fill="#5a3a2a"/>
       <path d="M-2 46 Q30 38 82 44 V60 H-2 Z" fill="url(#i4h)"/>
       <circle cx="24" cy="44" r="8" fill="#fff"/><circle cx="24" cy="32.5" r="5.6" fill="#fff"/><circle cx="22" cy="31.5" r=".9" fill="#1d1622"/><circle cx="26" cy="31.5" r=".9" fill="#1d1622"/><path d="M24 33 l4 1 -4 1 Z" fill="#ff9a3d"/><path d="M19 36.5 Q24 39 29 36.5" stroke="#ff6f6f" stroke-width="2.2" fill="none" stroke-linecap="round"/>
       <g fill="#fff" opacity=".8"><circle cx="10" cy="10" r="1"/><circle cx="30" cy="20" r="1.2"/><circle cx="44" cy="18" r=".9"/><circle cx="74" cy="22" r="1"/><circle cx="6" cy="26" r=".9"/></g>`),
    w5: tile('i5', lg('i5s', [[0, '#7a3a4a'], [1, '#f0a26a']]) + lg('i5g', [[0, '#8a5a36'], [1, '#5a3a22']]) + rg('i5t', '#ffb347', 0.9, '40%', '35%'),
      `<rect width="80" height="60" fill="url(#i5s)"/>
       <circle cx="16" cy="40" r="16" fill="#ffd0a0" opacity=".35"/>
       <g fill="#6a3a24"><rect x="2" y="36" width="76" height="2.4"/><rect x="2" y="42" width="76" height="2.4"/>${[4, 14, 24, 34, 44, 54, 64, 74].map((x) => `<path d="M${x} 48 V35 l2 -2 2 2 V48 Z"/>`).join('')}</g>
       <path d="M50 46 Q51 30 46 22 M50 34 Q56 28 62 26" stroke="#5a2a1a" stroke-width="3.2" fill="none" stroke-linecap="round"/>
       <circle cx="48" cy="18" r="12" fill="#d9572b"/><circle cx="60" cy="22" r="10" fill="#e8743a"/><circle cx="38" cy="22" r="8" fill="#c9481f"/><circle cx="46" cy="13" r="7" fill="url(#i5t)"/>
       <path d="M-2 48 Q40 44 82 48 V60 H-2 Z" fill="url(#i5g)"/>
       <g><path d="M20 52 l2 -4 2 4 -2 1.6 Z" fill="#ffb347"/><path d="M30 54 l2.4 -3.6 2.2 4 -2.4 1.2 Z" fill="#e8743a"/><path d="M62 53 l2 -4 2 4 -2 1.6 Z" fill="#d9572b"/><ellipse cx="44" cy="54" rx="12" ry="3" fill="#c9702a" opacity=".85"/></g>
       <path d="M70 12 l1.6 -3.2 1.6 3.2 -1.6 1.4 Z" fill="#ffb347" transform="rotate(30 71.6 11)"/>`),
    w6: tile('i6', lg('i6w', [[0, '#8fd3f4'], [1, '#5fa8d8']]) + lg('i6t', [[0, '#ffffff'], [1, '#d7e6f2']]) + lg('i6f', [[0, '#e8f1f8'], [1, '#b9cfe0']]) + rg('i6l', '#ffffff', 0.7, '30%', '20%'),
      `<rect width="80" height="60" fill="url(#i6w)"/>
       <g stroke="#ffffff" stroke-opacity=".35" stroke-width="1">${[10, 20, 30, 40].map((y) => `<path d="M0 ${y} H80"/>`).join('')}${[10, 20, 30, 40, 50, 60, 70].map((x) => `<path d="M${x} 0 V44"/>`).join('')}</g>
       <circle cx="20" cy="12" r="16" fill="url(#i6l)"/>
       <path d="M60 4 V14 Q60 18 56 18 H52" stroke="#c9d6e2" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="51" cy="18" r="2.4" fill="#e6eef5"/>
       <rect y="44" width="80" height="16" fill="url(#i6f)"/>
       <path d="M10 30 H70 Q70 48 56 50 H24 Q10 48 10 30 Z" fill="url(#i6t)" stroke="#a9bfd2" stroke-width="1.2"/>
       <rect x="8" y="28" width="64" height="4" rx="2" fill="#f4f8fb" stroke="#a9bfd2" stroke-width="1"/>
       <g fill="#ffffff" stroke="#cfe0ee" stroke-width=".8"><circle cx="22" cy="26" r="6"/><circle cx="31" cy="23" r="7.5"/><circle cx="41" cy="25" r="6"/><circle cx="50" cy="22" r="7"/><circle cx="59" cy="26" r="5.5"/><circle cx="36" cy="16" r="3"/><circle cx="56" cy="13" r="2.2"/><circle cx="64" cy="18" r="1.6"/></g>
       <path d="M42 20 q2 -5 7 -4 q4 1 3 5 q3 -1 4 1 q1 3 -3 4 h-8 q-4 0 -3 -6 Z" fill="#e2a64c" stroke="#8a5a26" stroke-width="1"/><circle cx="47.5" cy="19.5" r="1" fill="#2a1a14"/><ellipse cx="52.6" cy="21.6" rx="1.4" ry="1" fill="#2a1a14"/>
       <path d="M18 52 q3 -4 6 0 q-3 3 -6 0 Z" fill="#ffd04a" stroke="#c99a12" stroke-width=".8"/><circle cx="23.6" cy="49.6" r="2.4" fill="#ffd04a" stroke="#c99a12" stroke-width=".8"/><path d="M25.6 49.4 l2 .6 -2 .8 Z" fill="#ff8a3d"/>`),
    w7: tile('i7', lg('i7w', [[0, '#4a2a6e'], [1, '#7a4aa0']]) + lg('i7c', [[0, '#fff4f9'], [1, '#f6bcd8']]) + rg('i7l', '#ffe9a8', 0.8, '50%', '30%'),
      `<rect width="80" height="60" fill="url(#i7w)"/>
       <path d="M-2 6 Q40 20 82 6" stroke="#f2e6ff" stroke-width=".8" fill="none"/>
       ${['#ff7ab8', '#ffd04a', '#6fd3ff', '#8ee07a', '#c49bff', '#ff7ab8', '#ffd04a'].map((c, k) => `<path d="M${k * 12 + 1} ${6 + Math.sin((k + 0.5) / 7 * Math.PI) * 6.5} l8 1 -3.6 7 Z" fill="${c}"/>`).join('')}
       <circle cx="40" cy="30" r="18" fill="url(#i7l)" opacity=".5"/>
       <g><path d="M14 26 q-2 8 2 14" stroke="#f2e6ff" stroke-width=".7" fill="none"/><ellipse cx="14" cy="21" rx="6" ry="7.4" fill="#ff7ab8"/><ellipse cx="12" cy="18.6" rx="1.4" ry="2.2" fill="#fff" opacity=".5"/>
       <path d="M66 28 q2 8 -2 14" stroke="#f2e6ff" stroke-width=".7" fill="none"/><ellipse cx="66" cy="23" rx="5.6" ry="7" fill="#6fd3ff"/><ellipse cx="64.2" cy="20.6" rx="1.3" ry="2" fill="#fff" opacity=".5"/></g>
       <rect y="48" width="80" height="12" fill="#3a2050"/>
       <rect x="24" y="34" width="32" height="15" rx="3" fill="url(#i7c)" stroke="#c97aa6" stroke-width=".8"/><path d="M24 39 q4 3 8 0 t8 0 t8 0 t8 0" stroke="#ff7ab8" stroke-width="1.6" fill="none"/>
       <path d="M7.5 4.5a2.6 2.6 0 0 0-2.4 3.6A2.6 2.6 0 1 0 8 12.3l3.7 3.7a2.6 2.6 0 1 0 4.2 2.9 2.6 2.6 0 1 0 3-4.2l-3.7-3.7a2.6 2.6 0 1 0-4.3-2.9 2.6 2.6 0 0 0-3.4-3.6z" transform="translate(32 25) scale(.62)" fill="#fff3dc" stroke="#8a5a28" stroke-width="1.4"/>
       <path d="M34 34 v-4 M46 34 v-4" stroke="#fff" stroke-width="1.4"/><circle cx="34" cy="28.6" r="1.3" fill="#ffd04a"/><circle cx="46" cy="28.6" r="1.3" fill="#ffd04a"/>
       <g transform="translate(58 38) scale(.5)">${'<circle cx="12" cy="12" r="10.5" fill="#fff6e6" stroke="#5a3a22" stroke-width="1.3"/><path d="M4.6 7.4C3 9.6 3.4 14 5.6 15.2 7 13.4 7.4 9.6 6.6 7.2Z M19.4 7.4C21 9.6 20.6 14 18.4 15.2 17 13.4 16.6 9.6 17.4 7.2Z" fill="#a8703f"/><path d="M7 9.4Q12 5.6 17 9.4 17.8 15.6 12 18.4 6.2 15.6 7 9.4Z" fill="#e8b878"/><circle cx="9.8" cy="11.4" r="1.25" fill="#2a1a14"/><circle cx="14.2" cy="11.4" r="1.25" fill="#2a1a14"/><ellipse cx="12" cy="14" rx="1.6" ry="1.1" fill="#2a1a14"/>'}</g>
       <g opacity=".8">${[[8, 44, '#ffd04a'], [20, 52, '#6fd3ff'], [70, 50, '#ff7ab8'], [52, 54, '#8ee07a'], [74, 14, '#ffd04a'], [4, 30, '#c49bff']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="2.4" height="3.6" rx=".5" fill="${c}" transform="rotate(${x * 7} ${x} ${y})"/>`).join('')}</g>`),
  };
  const PAW_DOT = '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="15.5" rx="5.2" ry="4.4"/><circle cx="5.5" cy="9.5" r="2.4"/><circle cx="9.6" cy="5.6" r="2.4"/><circle cx="14.4" cy="5.6" r="2.4"/><circle cx="18.5" cy="9.5" r="2.4"/></svg>';

  function worldStars(w) { return w.levels.reduce((a, l) => a + ((state.levels[l.id] || {}).stars || 0), 0); }

  // ---- the world list: one card per world, newest open world marked with your buddy.
  function renderWorlds() {
    const total = Levels.WORLDS.reduce((a, w) => a + worldStars(w), 0);
    $('#worlds-stars').textContent = total;
    const here = (nextLevel() || {}).world || mapWorld;
    // Worlds stay hidden until they open; only the next one shows, as a mystery card.
    const worlds = Levels.WORLDS.filter((w) => w.levels.length);
    const shown = worlds.filter((w, k) => worldOpen(w) || (k > 0 && worldOpen(worlds[k - 1])));
    $('#world-list').innerHTML = shown.map((w) => {
      const k = worlds.indexOf(w);
      const open = worldOpen(w);
      if (!open) {
        const req = Levels.BY_ID[w.unlockAfter];
        const reqWorld = Levels.WORLDS.find((x) => x.id === req.world);
        return `<button type="button" class="world-card locked mystery" data-world="${w.id}">
          <span class="wc-art"><b class="wc-q">?</b></span>
          <span class="wc-info"><small>World ${k + 1}</small><b>A new world</b><span class="wc-sub">Clear ${reqWorld.name} level ${req.n} to discover it</span></span>
          <span class="wc-lock" aria-label="Locked">${Art.ICONS.lock}</span></button>`;
      }
      const done = w.levels.filter((l) => cleared(l.id)).length;
      const stars = worldStars(w);
      const req = w.unlockAfter && Levels.BY_ID[w.unlockAfter];
      const reqWorld = req && Levels.WORLDS.find((x) => x.id === req.world);
      const nxt = open && w.levels.find((l) => !cleared(l.id));
      const sub = !open ? `Clear ${reqWorld.name} level ${req.n} to open`
        : done === w.levels.length ? (state.sweeps[w.id] ? '♛ Every level at 3 stars' : 'All levels cleared')
          : `Next: ${nxt.n} · ${nxt.name}`;
      return `<button type="button" class="world-card${open ? '' : ' locked'}${w.id === here && open ? ' here' : ''}" data-world="${w.id}">
        <span class="wc-art">${WORLD_ART[w.id] || ''}</span>
        <span class="wc-info"><small>World ${k + 1}</small><b>${w.name}</b><span class="wc-sub">${sub}</span>
          <span class="wc-bar"><i style="width:${Math.round((100 * done) / w.levels.length)}%"></i></span>
          <span class="wc-meta">${done}/${w.levels.length} levels · <span class="pill-star">★</span> ${stars}/${w.levels.length * 3}</span></span>
        ${!open ? `<span class="wc-lock" aria-label="Locked">${Art.ICONS.lock}</span>` : ''}
        ${open && k > 0 && !w.levels.some((l) => state.levels[l.id]) ? '<span class="wc-new">New!</span>' : ''}
        ${w.id === here && open ? `<span class="wc-buddy" aria-hidden="true">${Pups.renderPup(Pups.BY_ID[state.buddy], { plain: true })}</span>` : ''}
      </button>`;
    }).join('');
    const cur = $('#world-list .here');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }
  $('#world-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-world]');
    if (!b) return;
    const w = Levels.WORLDS.find((x) => x.id === b.dataset.world);
    if (!worldOpen(w)) {
      const req = Levels.BY_ID[w.unlockAfter];
      sfx.nope();
      toast(`Clear ${Levels.WORLDS.find((x) => x.id === req.world).name} level ${req.n} to discover the next world`);
      return;
    }
    mapWorld = w.id;
    const k = Levels.WORLDS.indexOf(w) + 1;
    wipe(w.id, `<span class="wipe-art">${WORLD_ART[w.id] || ''}</span><small>World ${k}</small><b>${w.name}</b>`, 320).then(() => show('map'));
  });

  // ---- one world's levels: a winding trail from the bottom up, with paw prints between stops.
  const STEP = 96; // px between levels
  const trailX = (k) => 50 + 28 * Math.sin(k * 0.85); // % across
  function renderMap() {
    const w = Levels.WORLDS.find((x) => x.id === mapWorld);
    const screen = $('#screen-map');
    screen.dataset.world = w.id;
    $('#map-title').textContent = w.name;
    $('#map-stars').textContent = `${worldStars(w)}/${w.levels.length * 3}`;
    const n = w.levels.length;
    const yOf = (k) => (n - 1 - k) * STEP + 70; // level 1 at the bottom
    let currentId = null;
    let html = '';
    // Paw prints along the trail between each pair of stops.
    for (let k = 0; k < n - 1; k++) {
      const walked = cleared(w.levels[k].id);
      for (let t = 1; t <= 3; t++) {
        const f = t / 4;
        const x = trailX(k + f), y = yOf(k) - f * STEP;
        const dx = trailX(k + f + 0.05) - trailX(k + f - 0.05);
        html += `<i class="trail${walked ? ' walked' : ''}" style="left:${x}%;top:${y}px;--r:${Math.round(dx * 6)}deg">${PAW_DOT}</i>`;
      }
    }
    html += w.levels.map((l, k) => {
      const rec = state.levels[l.id] || { stars: 0 };
      const open = levelUnlocked(w, k);
      const cur = open && !rec.stars && !currentId;
      if (cur) currentId = l.id;
      const x = trailX(k);
      const side = x < 50 ? 'r' : 'l';
      const badge = l.gift && !state.gifts[l.id] ? `<i class="lv-badge gift" title="A pup is trapped here">${Art.ICONS.gift}</i>`
        : l.reward.type === 'dig' && !rec.stars ? `<i class="lv-badge dig" title="Free ${verb().toLowerCase()}">${Art.ICONS.dig}</i>` : '';
      return `<button type="button" class="lv${open ? '' : ' locked'}${cur ? ' current' : ''}${rec.stars ? ' done' : ''}${rec.stars === 3 ? ' perfect' : ''}" style="left:${x}%;top:${yOf(k)}px" data-level="${l.id}" ${open ? '' : 'disabled'} aria-label="Level ${l.n}, ${l.name}${rec.stars ? `, ${rec.stars} stars` : ''}">
        <span class="lv-n">${open ? l.n : Art.ICONS.lock}</span>
        <span class="lv-stars">${[1, 2, 3].map((s) => `<i class="${s <= rec.stars ? 'on' : ''}">★</i>`).join('')}</span>
        <span class="lv-name ${side}">${l.name}</span>${badge}
        ${cur ? `<span class="lv-buddy">${Pups.renderPup(Pups.BY_ID[state.buddy], { plain: true })}</span>` : ''}
      </button>`;
    }).join('');
    const path = $('#map-path');
    path.style.height = `${(n - 1) * STEP + 150}px`;
    path.innerHTML = html + (state.sweeps[w.id] ? `<p class="sweep-note" style="top:8px">♛ Every level at 3 stars</p>` : '');
    const cur = path.querySelector('.current') || path.querySelector('.lv.done:last-of-type') || path.querySelector('.lv');
    if (cur) cur.scrollIntoView({ block: 'center' });
  }

  $('#map-path').addEventListener('click', (e) => {
    const b = e.target.closest('[data-level]');
    if (!b || b.disabled) return;
    openLevelSheet(Levels.BY_ID[b.dataset.level]);
  });

  function openLevelSheet(lvl) {
    const t = Levels.starsFor(lvl);
    const rec = state.levels[lvl.id];
    const MINI = { '.': 'e', P: 'p', x: 'x', o: 'o', O: 'bo', w: 'w', i: 'i', m: 'm', S: 's', u: 'u', Q: 'q' };
    const miniCls = (ch) => MINI[ch] || (ch === 'C' ? (lvl.gift && !state.gifts[lvl.id] ? 'c' : 'e') : 'b');
    const mini = lvl.start.map((row) => [...row].map((ch) => `<i class="m-${miniCls(ch)}"></i>`).join('')).join('');
    const reward = lvl.reward.type === 'dig' ? `a free ${verb().toLowerCase()}` : `${lvl.reward.amount} bones`;
    const giftLine = lvl.gift && !state.gifts[lvl.id] ? `<p class="go-sub gift-line"><b>${Pups.BY_ID[lvl.gift].name}</b> is stuck in a crate! Clear 2 lines through the crate to set ${Pups.BY_ID[lvl.gift].name} free.</p>` : '';
    openModal(`<p class="eyebrow">Level ${lvl.n}</p>
      <h3 class="ls-name">${lvl.name}</h3>
      <div class="mini-board" data-world="${lvl.world}" aria-label="Starting board">${mini}</div>
      ${NOTE_HELP[lvl.note] ? `<p class="go-sub ls-note">New: <b>${lvl.note}</b>. <span>${NOTE_HELP[lvl.note]}</span></p>` : ''}
      ${lvl.goal ? `<p class="ls-goal">${goalIcon(lvl.goal.type)}<span>${goalLine(lvl)}</span></p>` : ''}
      <div class="ls-stars">${t.map((v, k) => `<div><span>${'★'.repeat(k + 1)}</span><b>${lvl.goal && !k ? 'Goal' : v.toLocaleString()}</b></div>`).join('')}</div>
      ${giftLine}
      ${buddyRow()}
      ${bondOf(state.buddy) > 1 ? `<p class="go-sub">${Pups.BY_ID[state.buddy].name}'s bond: <b>${pct(Pups.bondBonus(bondOf(state.buddy)))} score</b></p>` : ''}
      <p class="go-sub">First clear: ${rec && rec.stars ? 'claimed' : reward}${rec ? ` · Best ${rec.best.toLocaleString()}` : ''}</p>
      <div class="stack ls-actions"><button type="button" class="btn big" data-act="play">Play</button><button type="button" class="btn ghost" data-act="close">Close</button></div>`, { cls: 'level-sheet' })
      .onclick = (e) => {
        const a = e.target.closest('[data-act]');
        if (!a) return;
        if (a.dataset.act === 'buddy') { pickBuddy(() => openLevelSheet(lvl)); return; }
        closeModal();
        if (a.dataset.act === 'play') startRun({ level: lvl });
      };
  }

  // Who's coming along, right where a level starts: the buddy, its power, and a way to swap.
  function powerLine(pup) {
    const rec = state.pups[pup.id] || { level: 1 };
    const pw = powerOf(pup);
    return `${pw.name}${pw.passive ? '' : ` ×${Pups.chargesFor(pup, rec.level)}`} · ${pw.desc}`;
  }
  function buddyRow() {
    const pup = Pups.BY_ID[state.buddy];
    const many = Object.keys(state.pups).length > 1;
    return `<button type="button" class="ls-buddy" data-act="${many ? 'buddy' : 'none'}">
      <span class="lsb-face" aria-hidden="true">${Pups.renderPup(pup, { plain: true })}</span>
      <span class="lsb-info"><b>${pup.name}</b><small>${powerLine(pup)}</small></span>
      ${many ? '<em>Change</em>' : `<em class="lsb-more">More pups at the ${gachaName()}</em>`}</button>`;
  }
  function pickBuddy(done) {
    const mine = Pups.ROSTER.filter((p) => state.pups[p.id])
      .sort((a, b) => Gacha.rarityRank(b.rarity) - Gacha.rarityRank(a.rarity));
    const sheet = openModal(`<p class="eyebrow">Pick your buddy</p>
      <p class="go-sub">Every pup brings a different power into the run</p>
      <div class="buddy-pick">${mine.map((p) => `<button type="button" class="bp-row${p.id === state.buddy ? ' on' : ''}" data-pup="${p.id}" style="--rc:${Pups.RARITY[p.rarity].color}">
        <span class="lsb-face" aria-hidden="true">${Pups.renderPup(p, { plain: true })}</span>
        <span class="lsb-info"><b>${p.name} <i>${'★'.repeat(Pups.RARITY[p.rarity].stars)}</i></b><small>${powerLine(p)}</small></span></button>`).join('')}</div>
      <div class="stack"><button type="button" class="btn ghost" data-act="back">Back</button></div>`, { cls: 'buddy-sheet' });
    sheet.onclick = (e) => {
      const row = e.target.closest('[data-pup]');
      if (row) { state.buddy = row.dataset.pup; save(); sfx.woof(); haptic('LIGHT'); track('buddy_pick', { pup: row.dataset.pup, from: 'level' }); refreshAll(); done(); return; }
      if (e.target.closest('[data-act="back"]')) done();
    };
  }

  $('#btn-giveup').addEventListener('click', () => { track('gave_up', {}); giveUpIfStuck(); });

  // ---- Undo: watch an ad to take back your last move, up to UNDOS_PER_RUN times a run.
  // It reuses the one-step history the Do-Over power uses, so anything Do-Over can't undo
  // (a power, a revive, freeing a pup) can't be undone here either.
  const UNDO_COUNTDOWN = 6; // seconds the "Undo your move?" offer stays up before the game ends
  function startStuckCountdown() {
    const thisRun = run;
    stopStuckCountdown();
    run.stuckLeft = UNDO_COUNTDOWN;
    run.stuckTick = setInterval(() => {
      if (run !== thisRun || !run.stuckWithPower) { clearInterval(thisRun.stuckTick); thisRun.stuckLeft = 0; return; }
      if ($('#btn-undo').disabled && run.undoPending) return; // an ad is playing: wait for it
      run.stuckLeft--;
      if (run.stuckLeft > 0) { renderBuddyBar(); return; }
      stopStuckCountdown();
      giveUpIfStuck();
    }, 1000);
  }
  function stopStuckCountdown() { if (!run) return; clearInterval(run.stuckTick); run.stuckLeft = 0; }
  // undoAvailable: the move could be undone; canUndo: and the button may be pressed right now (not after game over).
  const adsCanPlay = () => (dev() && state.settings.devSkipAds) || !adsStarted || adProvider.rewardedReady();
  function undoAvailable() { return !!run && !run.tut && run.undosLeft > 0 && !!run.game.history && adsCanPlay(); }
  function canUndo() { return undoAvailable() && !run.over; }
  function stuckPowerHelps() { return !!run && !run.gaveUp && run.charges > 0 && Powers.mayUnstick(run.pup.power, run.game); }
  $('#btn-undo').addEventListener('click', async () => {
    if (!canUndo() || $('#btn-undo').disabled) return;
    const thisRun = run;
    $('#btn-undo').disabled = true; // one ad, one undo, however fast it's tapped
    run.undoPending = true; // holds the game-over countdown while the ad plays
    track('ad_rewarded_request', { placement: 'undo' });
    const ok = await ads.rewarded();
    thisRun.undoPending = false;
    if (run !== thisRun) return;
    if (ok && canUndo()) {
      if (run.targeting) cancelTargeting();
      clearTimeout(run.stuckTimer);
      Core.restore(run.game, run.game.history);
      stopStuckCountdown();
      run.undosLeft--;
      run.over = false; run.stuckWithPower = false; run.gaveUp = false;
      $('#btn-power').classList.remove('nudge');
      if (run.lvl) run.starsShown = Math.min(run.starsShown, Levels.starsForScore(run.lvl, run.game.score));
      state.ads.rewardedToday++;
      sfx.pick(); haptic('LIGHT');
      renderBoard(); renderTray(); renderScore();
      floatText(run.undosLeft ? `Undone! ${run.undosLeft} left` : 'Undone!', 'praise');
      track('ad_rewarded_granted', { placement: 'undo' });
    }
    renderBuddyBar();
  });
  $('#btn-quit').addEventListener('click', () => {
    if (!run) { show('home'); return; }
    if (run.over) return; // the game-over sheet is about to open
    if (giveUpIfStuck()) return;
    if (run.tut) {
      const sheet = openModal(`
        <p class="eyebrow">Skip the tutorial?</p>
        <p class="go-sub">You can always learn as you go.</p>
        <div class="stack">
          <button type="button" class="btn" data-act="stay">Keep learning</button>
          <button type="button" class="btn ghost" data-act="skip">Skip tutorial</button>
        </div>`);
      sheet.onclick = (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        closeModal();
        if (act.dataset.act === 'skip') { track('tutorial_skipped', { step: state.tutorial.step, via: 'back' }); finishTutorial(); run = null; show('home'); }
      };
      return;
    }
    const sheet = openModal(`
      <p class="eyebrow">Leave this run?</p>
      ${runBones() > 0 ? `<p class="go-sub">You keep the ${runBones().toLocaleString()} bones earned so far.</p>` : ''}
      <div class="stack">
        <button type="button" class="btn" data-act="stay">Keep playing</button>
        <button type="button" class="btn ghost" data-act="leave">Leave run</button>
      </div>`);
    sheet.onclick = (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'stay') closeModal(); else { run.quit = true; finishRun('home'); }
    };
  });

  // ---------------------------------------------------------------- gacha
  function renderGacha() {
    renderBones();
    const tok = $('#btn-pull-token'), epic = $('#btn-pull-epic');
    tok.hidden = state.tokens.dig <= 0;
    tok.querySelector('.label').textContent = `Free ${verb().toLowerCase()} ×${state.tokens.dig}`;
    epic.hidden = state.tokens.epic <= 0;
    epic.querySelector('.label').textContent = `Epic ${verb().toLowerCase()} ×${state.tokens.epic}`;
    const weekly = $('#btn-pull-week');
    const wLeft = state.weekly.pullsLeft;
    weekly.disabled = wLeft <= 0;
    weekly.querySelector('.label').textContent = wLeft > 0
      ? `Weekly ${verb().toLowerCase()} · ${Pups.RARITY[ECON.WEEKLY_MIN_RARITY].label} or better`
      : `Next weekly ${verb().toLowerCase()} in ${fmtWait(State.msToNextWeek(Date.now()))}`;
    $('#btn-invite').hidden = !inviteReady() || !(state.tutorial.done || dev());
    const free = $('#btn-pull-free');
    const left = state.daily.freePullsLeft;
    free.hidden = ECON.DAILY_AD_PULLS <= 0;
    free.disabled = left <= 0;
    free.querySelector('.label').textContent = left > 0 ? `Bonus ${verb().toLowerCase()} · watch an ad` : `Bonus ${verb().toLowerCase()} is back tomorrow`;
    $('#bone-pulls').hidden = !ECON.BONE_PULLS;
    $('#btn-pull-1').disabled = state.bones < Gacha.COST_1;
    $('#btn-pull-10').disabled = state.bones < Gacha.COST_10;
    $('#btn-shop').hidden = !ECON.BONE_PULLS || !(state.tutorial.done || dev());
    $('#btn-shop').classList.toggle('nudge', state.bones < Gacha.COST_1);
    $('#pity').textContent = digMode() ? 'Every dig finds a pup. Rarer pups glow brighter!' : 'Every capsule holds a pup!';
  }

  async function doPull(count, source) {
    if (pulling) return;
    pulling = true;
    try {
      let opts;
      if (source === 'bones') {
        const cost = count === 10 ? Gacha.COST_10 : Gacha.COST_1;
        if (state.bones < cost) { openShop('Need more bones?'); return; }
        state.bones -= cost;
      } else if (source === 'token' || source === 'epic') {
        if (state.tokens[source === 'token' ? 'dig' : 'epic'] <= 0) return;
        state.tokens[source === 'token' ? 'dig' : 'epic']--;
        if (source === 'epic') opts = { minRarity: 'epic' };
      } else if (source === 'weekly') {
        if (state.weekly.pullsLeft <= 0) return;
        state.weekly.pullsLeft--;
        opts = { minRarity: ECON.WEEKLY_MIN_RARITY };
      } else {
        if (state.daily.freePullsLeft <= 0) return;
        track('ad_rewarded_request', { placement: 'free_pull' });
        if (!(await ads.rewarded())) return;
        track('ad_rewarded_granted', { placement: 'free_pull' });
        state.daily.freePullsLeft--;
        state.ads.rewardedToday++;
      }
      if (!state.tutorial.done && state.tutorial.step === TUT.DIG && count === 1) opts = Object.assign({ minRarity: 'rare' }, opts);
      coachHide();
      const results = Gacha.pullMany(state, rng, count, opts);
      save();
      track('gacha_pull', { count, source, best: results.reduce((b, r) => Math.max(b, Gacha.rarityRank(r.rarity)), 0) });
      renderGacha();
      if (!digMode() && !$('#screen-gacha').hidden) await PullFX.crank($('.machine svg'), fxCtx);
      const cost = count === 10 ? Gacha.COST_10 : Gacha.COST_1;
      await reveal(results, source === 'bones' ? {
        label: `Again · ${cost}`,
        can: () => state.bones >= cost,
        run: () => doPull(count, 'bones'),
      } : null);
    } finally { pulling = false; }
  }
  let pulling = false;

  $('#btn-pull-week').addEventListener('click', () => { Audio.unlock(); doPull(1, 'weekly'); });
  $('#btn-pull-token').addEventListener('click', () => { Audio.unlock(); doPull(1, 'token'); });
  $('#btn-pull-epic').addEventListener('click', () => { Audio.unlock(); doPull(1, 'epic'); });
  $('#btn-pull-1').addEventListener('click', () => { Audio.unlock(); doPull(1, 'bones'); });
  $('#btn-pull-10').addEventListener('click', () => { Audio.unlock(); doPull(10, 'bones'); });
  $('#btn-pull-free').addEventListener('click', () => { Audio.unlock(); doPull(1, 'ad'); });

  // ---- reveal (animation lives in pullfx.js)
  const fxCtx = {
    sfx, haptic,
    renderPup: (p, o) => Pups.renderPup(p, o),
    buddy: () => Pups.BY_ID[state.buddy],
    power: (p) => powerOf(p),
    stars: (r) => Pups.RARITY[r].stars,
    rarityLabel: (r) => Pups.RARITY[r].label,
    owned: (p) => state.pups[p.id],
    charges: (p, lvl) => Pups.chargesFor(p, lvl),
    copiesToNext: (p, lvl) => Pups.copiesToNext(lvl, p.rarity),
    maxLevel: Pups.MAX_LEVEL,
    miniCard: (r) => {
      const note = r.isNew ? '<span class="tag new">New!</span>'
        : r.leveledUp ? `<span class="tag up">Lv ${r.level}!</span>`
          : `<span class="tag dupe">+${r.refund}</span>`;
      return `<div class="card mini r-${r.rarity}"><div class="card-art">${Pups.renderPup(r.pup)}</div><p class="card-name">${r.pup.name}</p>${note}</div>`;
    },
  };

  // ---------------------------------------------------------------- sharing
  // Brag cards for big moments, shared through the phone's share sheet (share.js). Each helper returns
  // a click handler for a Share button; the card is drawn when it's tapped.
  const ShareKit = window.PB.Share;
  const tt = (s) => I18N.t(s); // the card is a picture, so its text is translated here rather than on screen
  const shareButton = () => '<button type="button" class="btn alt share-btn" data-act="share"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Share</span></button>';
  function shareCard(kind, cardOpts, text) {
    return async (btn) => {
      if (btn && btn.disabled) return;
      if (btn) btn.disabled = true;
      track('share_open', { kind });
      const footer = tt('Free on the App Store');
      const image = await ShareKit.card(Object.assign({ footer }, cardOpts)).catch(() => null);
      const res = await ShareKit.share({ title: 'Pup Blast', text: `${text} 🐶`, image });
      if (btn) btn.disabled = false;
      track(res.completed ? 'share_done' : 'share_cancel', { kind, activity: res.activity || '' });
      if (res.unavailable) toast(tt('Sharing works in the app'));
      return res;
    };
  }
  const rarityColor = (r) => Pups.RARITY[r].color;
  // The moment worth bragging about in a dig result, if any: a new Legendary, or a pup reaching max level.
  function bragFor(r) {
    const maxed = r.leveledUp && r.level >= Pups.MAX_LEVEL;
    if (maxed) {
      return shareCard('max_level', { pupSvg: Pups.renderPup(r.pup, { plain: true }), headline: tt(`${r.pup.name} reached max level!`), sub: tt(r.pup.breed), kicker: tt('Max level'), accent: rarityColor(r.pup.rarity) },
        tt(`${r.pup.name} just reached max level in Pup Blast!`));
    }
    if (r.isNew && r.rarity === 'legendary') {
      return shareCard('legendary', { pupSvg: Pups.renderPup(r.pup, { plain: true }), headline: tt(`I found ${r.pup.name}!`), sub: tt(`A Legendary ${r.pup.breed}`), kicker: tt('Legendary'), accent: rarityColor('legendary') },
        tt(`I found ${r.pup.name}, a Legendary ${r.pup.breed}, in Pup Blast!`));
    }
    return null;
  }
  function bragWorld(w) {
    const buddy = Pups.BY_ID[state.buddy];
    return shareCard('world', { pupSvg: Pups.renderPup(buddy, { plain: true }), headline: tt(`I opened the ${w.name}!`), sub: tt(`World ${Levels.WORLDS.indexOf(w) + 1}`), kicker: tt('A new world'), accent: '#5fd98a' },
      tt(`I just opened the ${w.name} in Pup Blast!`));
  }
  function bragBest(score) {
    const buddy = Pups.BY_ID[state.buddy];
    const n = score.toLocaleString();
    return shareCard('best', { pupSvg: Pups.renderPup(buddy, { plain: true }), headline: tt(`New best: ${n}!`), sub: tt('Endless mode'), kicker: tt('New best score'), accent: '#ff8fab' },
      tt(`I just scored ${n} in Pup Blast! Can you beat it?`));
  }
  // Once a week, sharing the game with a friend earns a free dig. Only a completed share counts.
  const INVITE_REWARD = true; // set false to keep the button but drop the reward
  const inviteReady = () => state.weekly.invited !== state.weekly.week;
  $('#btn-invite').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const buddy = Pups.BY_ID[state.buddy];
    const res = await shareCard('invite', { pupSvg: Pups.renderPup(buddy, { plain: true }), headline: tt('Come play Pup Blast!'), sub: tt('A cozy block puzzle with puppies to collect'), kicker: tt('Join me'), accent: '#ffd04a' },
      tt("I'm collecting puppies in Pup Blast, a cozy block puzzle. Come play!"))(btn);
    if (!res || !res.completed || !inviteReady()) return;
    state.weekly.invited = state.weekly.week;
    if (INVITE_REWARD) { state.tokens.dig++; sfx.coin(); toast(tt(`Thanks for sharing! A free ${verb().toLowerCase()} is waiting`)); }
    save(); renderGacha();
  });

  async function reveal(results, again) {
    const sheet = openModal('', { cls: 'reveal' });
    const canAgain = () => again && again.can();
    const rare = (r) => (r.isNew && Gacha.rarityRank(r.rarity) >= Gacha.rarityRank('epic')) || (r.leveledUp && r.level >= Pups.MAX_LEVEL);
    if (results.some(rare)) markHappy();
    if (results.length === 1) {
      const r = results[0];
      if (digMode()) await PullFX.dig(sheet, r, fxCtx);
      else await PullFX.single(sheet, r, fxCtx);
      const brag = bragFor(r);
      PullFX.showResult(sheet, r, Object.assign({}, fxCtx, {
        actions: () => `
          ${state.buddy !== r.pup.id ? '<button type="button" class="btn" data-act="buddy">Make buddy</button>' : ''}
          ${brag ? shareButton() : ''}
          <div class="pull-row">
            <button type="button" class="btn ghost" data-act="done">Nice!</button>
            ${canAgain() ? `<button type="button" class="btn alt" data-act="again">${again.label}</button>` : ''}
          </div>`,
      }));
      // First dig in the tutorial: point at the new pup's power and the Make buddy button, so
      // "every pup brings a different power" lands while the player is looking at one.
      if (!state.tutorial.done && state.tutorial.step === TUT.DIG && state.buddy !== r.pup.id) {
        const pw = powerOf(r.pup);
        setTimeout(() => {
          if (!sheet.isConnected || !sheet.querySelector('[data-act="buddy"]')) return;
          coachShow({ text: `${r.pup.name}'s power, ${pw.name}: ${pw.desc}. Make ${r.pup.name} your buddy to bring it into every run!`, spot: '#modal-sheet [data-act="buddy"]', tap: '#modal-sheet [data-act="buddy"]', overSheet: true });
        }, 700);
      }
      sheet.onclick = (e) => {
        const act = e.target.closest('[data-act]');
        if (!act) return;
        if (act.dataset.act === 'share') { brag(act); return; }
        if (act.dataset.act === 'buddy') { state.buddy = r.pup.id; save(); sfx.woof(); toast(`${r.pup.name} is your buddy now`); }
        coachHide(); closeModal(); renderGacha();
        tutorialAfterReveal();
        if (act.dataset.act === 'again') again.run();
      };
      return;
    }
    // Ten at once: the best moment in the batch (a Legendary, a pup hitting max level) can be shared.
    const best = results.map(bragFor).find(Boolean);
    await PullFX.multi(sheet, results, Object.assign({}, fxCtx, {
      multiActions: () => `${best ? shareButton() : ''}<div class="pull-row"><button type="button" class="btn ghost" data-act="done">Done</button>
        ${canAgain() ? `<button type="button" class="btn alt" data-act="again">${again.label}</button>` : ''}</div>`,
    }), digMode() ? 'dig' : 'capsule');
    sheet.onclick = (e) => {
      const act = e.target.closest('[data-act]');
      if (!act) return;
      if (act.dataset.act === 'share' && best) { best(act); return; }
      closeModal(); renderGacha();
      tutorialAfterReveal();
      if (act.dataset.act === 'again') again.run();
    };
  }

  // ---------------------------------------------------------------- kennel
  const FEED_SNACK = 50; // bones per snack
  function bondRow(pup, o) {
    const b = Pups.bondLevel(o.bond);
    const max = b >= Pups.BOND.MAX;
    const lo = Pups.BOND.XP[b - 1], hi = max ? lo : Pups.BOND.XP[b];
    const fill = max ? 100 : Math.round((100 * ((o.bond || 0) - lo)) / (hi - lo));
    const note = max ? 'Max bond' : `${Pups.bondToNext(o.bond)} more to Bond ${b + 1} (${pct(Pups.bondBonus(b + 1))} score)`;
    return `<div><dt>Bond ${b}</dt><dd><span class="bond-bar"><i style="width:${fill}%"></i></span><small>${b > 1 ? `${pct(Pups.bondBonus(b))} score · ` : ''}${note}</small></dd></div>`;
  }
  function feedButtons(o) {
    const need = Pups.bondToNext(o.bond);
    if (!need) return '';
    const snack = Math.min(FEED_SNACK, need) * Pups.BOND.BONES_PER_XP, full = need * Pups.BOND.BONES_PER_XP;
    return `<p class="go-sub feed-note">Bond grows as you play together. Treats help.</p><div class="pull-row">
      <button type="button" class="btn ghost small" data-act="feed" ${state.bones < snack ? 'disabled' : ''}>Snack · ${snack} ${BONE_SVG}</button>
      ${full > snack ? `<button type="button" class="btn ghost small" data-act="feednext" ${state.bones < full ? 'disabled' : ''}>Bond ${Pups.bondLevel(o.bond) + 1} · ${full.toLocaleString()} ${BONE_SVG}</button>` : ''}
    </div>`;
  }
  function renderKennel() {
    renderBones();
    const owned = Object.keys(state.pups).length;
    const list = kennelRoster();
    $('#kennel-progress').textContent = `${owned} of ${list.length} pups found`;
    $('#kennel-grid').innerHTML = list.map((p) => {
      const o = state.pups[p.id];
      if (!o && p.limited) {
        // An event pup isn't a mystery: it's the prize, so it shows in full with the event's name.
        const ev = Event.EVENTS.find((x) => x.id === p.limited);
        return `<button type="button" class="card locked event ${ev ? ev.theme : ''} r-${p.rarity}" data-id="${p.id}">
          <div class="card-art">${Pups.renderPup(p, { plain: true })}</div>
          <p class="card-name">${p.name}</p><p class="card-meta">${stars(p.rarity)}</p><p class="card-power">${tokIcon(ev)} ${ev ? ev.name : ''}</p></button>`;
      }
      if (!o) {
        return `<button type="button" class="card locked r-${p.rarity}" data-id="${p.id}">
          <div class="card-art">${Pups.renderPup(p, { silhouette: true })}</div>
          <p class="card-name">???</p><p class="card-meta">${stars(p.rarity)}</p><p class="card-power">${powerOf(p).name}</p></button>`;
      }
      return `<button type="button" class="card r-${p.rarity}${state.buddy === p.id ? ' is-buddy' : ''}" data-id="${p.id}">
        <div class="card-art">${Pups.renderPup(p)}</div>
        <p class="card-name">${p.name}</p><p class="card-meta">${stars(p.rarity)}</p>${pips(o.level)}</button>`;
    }).join('');
  }

  $('#kennel-grid').addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    const pup = Pups.BY_ID[card.dataset.id];
    const o = state.pups[pup.id];
    if (!o && pup.limited) { openEvent(); return; }
    if (!o) {
      openModal(`<p class="eyebrow">${Pups.RARITY[pup.rarity].label} pup</p>
        <div class="detail-art locked">${Pups.renderPup(pup, { silhouette: true })}</div>
        <p class="go-sub">Power: <b>${powerOf(pup).name}</b>. ${powerOf(pup).desc}.<br>Not found yet. ${verb()} at the ${gachaName()} to meet this one.</p>
        <div class="stack"><button type="button" class="btn" data-act="gacha">Go to the ${gachaName()}</button><button type="button" class="btn ghost" data-act="close">Close</button></div>`)
        .onclick = (ev) => {
          const a = ev.target.closest('[data-act]');
          if (!a) return;
          closeModal();
          if (a.dataset.act === 'gacha') show('gacha');
        };
      return;
    }
    const isBuddy = state.buddy === pup.id;
    const n = Pups.chargesFor(pup, o.level);
    const left = Pups.copiesToNext(o.level, pup.rarity) - o.dupes;
    const need = o.level >= Pups.MAX_LEVEL ? 'Max level' : pup.limited ? `${left} more from ${(Event.EVENTS.find((x) => x.id === pup.limited) || {}).name} for level ${o.level + 1}` : `Find ${pup.name} ${left} more ${left === 1 ? 'time' : 'times'} for level ${o.level + 1} (${n + 1} ${chargeWord(n + 1, pup)})`;
    openModal(`<p class="eyebrow">${pup.breed}</p>
      <div class="detail-art r-${pup.rarity}">${Pups.renderPup(pup)}</div>
      <p class="detail-name">${pup.name} ${stars(pup.rarity)}</p>
      <dl class="detail-stats">
        <div><dt>${powerOf(pup).name}</dt><dd><small>${powerOf(pup).desc}</small></dd></div>
        <div><dt>Per game</dt><dd>${n} ${chargeWord(n, pup)}</dd></div>
        <div><dt>Level ${o.level}</dt><dd>${pips(o.level)}<small>${need}</small></dd></div>
        ${bondRow(pup, o)}
        ${nameRow(pup, o)}
      </dl>
      ${styleRow(pup, o)}
      <div class="stack">
        ${feedButtons(o)}
        ${isBuddy ? '<p class="go-sub">Your current buddy</p>' : '<button type="button" class="btn" data-act="buddy">Make buddy</button>'}
        ${dev() ? '<div class="dev-row"><span class="dev-tag">DEV</span><button type="button" class="btn ghost small" data-act="lvdown">Level −</button><button type="button" class="btn ghost small" data-act="lvup">Level +</button></div><div class="dev-row"><span class="dev-tag">DEV</span><button type="button" class="btn ghost small" data-act="bonddown">Bond −</button><button type="button" class="btn ghost small" data-act="bondup">Bond +</button></div>' : ''}
        <button type="button" class="btn ghost" data-act="close">Close</button>
      </div>`).onclick = (ev) => {
      const a = ev.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      const reopen = () => { save(); renderKennel(); $(`#kennel-grid .card[data-id="${pup.id}"]`).click(); };
      if (act === 'feed' || act === 'feednext') {
        const xp = act === 'feed' ? Math.min(FEED_SNACK, Pups.bondToNext(o.bond)) : Pups.bondToNext(o.bond);
        const cost = xp * Pups.BOND.BONES_PER_XP;
        if (!xp || state.bones < cost) return;
        state.bones -= cost;
        const { from, to } = Pups.addBond(o, xp);
        sfx.coin(); haptic('LIGHT');
        track('bond_feed', { pup: pup.id, bones: cost });
        reopen();
        if (to > from) { sfx.woof(); toast(`${pup.name} reached Bond ${to}: ${pct(Pups.bondBonus(to))} score`); }
        return;
      }
      if (act === 'bondup' || act === 'bonddown') {
        const b = Math.max(1, Math.min(Pups.BOND.MAX, Pups.bondLevel(o.bond) + (act === 'bondup' ? 1 : -1)));
        o.bond = Pups.BOND.XP[b - 1];
        reopen();
        return;
      }
      if (act === 'rename') { renamePup(pup, reopen); return; }
      if (act === 'wear') {
        const w = a.dataset.wear;
        if (w === 'own') delete o.wear; else o.wear = w;
        sfx.pick(); haptic('LIGHT');
        track('pup_style', { pup: pup.id, item: w });
        reopen();
        return;
      }
      if (act === 'lvup' || act === 'lvdown') {
        o.level = Math.max(1, Math.min(Pups.MAX_LEVEL, o.level + (act === 'lvup' ? 1 : -1)));
        o.dupes = 0;
        save(); renderKennel();
        $(`#kennel-grid .card[data-id="${pup.id}"]`).click(); // reopen with the new level
        return;
      }
      if (act === 'buddy') { state.buddy = pup.id; save(); sfx.woof(); renderKennel(); }
      closeModal();
    };
  });

  // ---- names and signature items (pup detail)
  function nameRow(pup, o) {
    const can = Pups.bondLevel(o.bond) >= Pups.RENAME_BOND || dev();
    const was = o.name && o.name !== pup.baseName ? `<small>Was ${pup.baseName}</small>` : '';
    return `<div><dt>Name</dt><dd>${can ? `<button type="button" class="btn ghost small" data-act="rename">Rename</button>${was}` : `<small>Rename at Bond ${Pups.RENAME_BOND}</small>`}</dd></div>`;
  }
  function styleRow(pup, o) {
    const owned = Pups.COSMETICS.filter(ownsCosmetic);
    if (!owned.length) return '<p class="go-sub style-note">Find Epic and Legendary pups to collect their signature items.</p>';
    if (Pups.bondLevel(o.bond) < Pups.WEAR_BOND && !dev()) return `<p class="go-sub style-note">${pup.name} can wear signature items at Bond ${Pups.WEAR_BOND}.</p>`;
    const cur = o.wear || 'own';
    // First chip: the pup's own look (its own signature item, a bandana, or nothing).
    const ownAcc = pup.look.acc || null;
    const ownName = ownAcc ? ((Pups.COSMETICS.find((c) => c.id === ownAcc) || {}).name || 'Bandana') : 'Own look';
    const chips = [['own', ownName, ownAcc || 'none'], ...(ownAcc ? [['none', 'Nothing', 'none']] : []),
      ...owned.filter((c) => c.from !== pup.id).map((c) => [c.id, c.name, c.id])];
    return `<div class="style-picker"><p class="eyebrow">Style</p><div class="style-chips">${chips.map(([id, label, wear]) =>
      `<button type="button" class="style-chip${cur === id ? ' on' : ''}" data-act="wear" data-wear="${id}" aria-pressed="${cur === id}">
        <span class="sc-art">${Pups.renderPup(pup, { plain: true, wear })}</span><span>${label}</span></button>`).join('')}</div></div>`;
  }
  function renamePup(pup, done) {
    const o = state.pups[pup.id];
    const sheet = openModal(`<p class="eyebrow">${pup.breed}</p>
      <div class="detail-art r-${pup.rarity}">${Pups.renderPup(pup)}</div>
      <label class="rename"><span>New name</span><input id="pup-name" type="text" maxlength="${Pups.NAME_MAX}" autocomplete="off" autocapitalize="words" spellcheck="false" value="${pup.name}"></label>
      <p class="go-sub">Up to ${Pups.NAME_MAX} letters. ${pup.baseName}'s breed stays the same.</p>
      <div class="stack"><button type="button" class="btn" data-act="save">Save name</button>
        ${o.name ? `<button type="button" class="btn ghost" data-act="reset">Back to ${pup.baseName}</button>` : ''}
        <button type="button" class="btn ghost" data-act="cancel">Cancel</button></div>`);
    const input = sheet.querySelector('#pup-name');
    setTimeout(() => { input.focus(); input.select(); }, 50);
    const saveName = () => {
      if (input.value.trim() === pup.baseName) { delete o.name; done(); return; } // unchanged (some names are longer than the limit)
      const name = Pups.cleanName(input.value);
      if (!name) { sfx.nope(); input.focus(); return; }
      if (name === pup.baseName) delete o.name; else o.name = name;
      syncNames();
      sfx.woof(); haptic('LIGHT');
      track('pup_renamed', { pup: pup.id });
      done();
      toast(`Say hi to ${pup.name}!`);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'save') saveName();
      else if (a.dataset.act === 'reset') { delete o.name; syncNames(); done(); }
      else done();
    };
  }

  // ---------------------------------------------------------------- bone shop
  let buying = false;
  // ---- gentle shop reminder
  // A small card under the bone counter, only when you can't afford a dig and have nothing free to dig with.
  // At most once every few days, never in the tutorial or a run, and quiet for two weeks after a purchase.
  const NUDGE_AFTER_BUY = 14 * 864e5;
  function shopOpen() { return !!ECON.BONE_PULLS && (state.tutorial.done || dev()); }
  var nudgeTimer = 0; // var: show() can run before this line on boot
  function hideShopNudge() { clearTimeout(nudgeTimer); const el = $('#shop-nudge'); if (el) el.hidden = true; }
  function maybeShopNudge(where) {
    const now = Date.now(), t = state.tips;
    if (!shopOpen() || !state.tutorial.done || run || !$('#modal').hidden) return;
    if (state.bones >= Gacha.COST_1) return;
    if (state.weekly.pullsLeft > 0 || state.tokens.dig + state.tokens.epic > 0) return;
    if (now - (t.shopNudgeAt || 0) < exp.value('nudge_gap') * 864e5 || now - (t.boughtAt || 0) < NUDGE_AFTER_BUY) return;
    t.shopNudgeAt = now; save();
    const starter = !state.shop.starter;
    const el = $('#shop-nudge');
    const bones = Store.PACKS.starter.bones.toLocaleString(), dig = verb().toLowerCase();
    const text = starter ? `Starter Pack: ${bones} bones and an Epic ${dig}` : 'Short on bones? Bone packs are in the shop';
    el.innerHTML = `<button type="button" class="sn-close" data-act="x" aria-label="Dismiss">×</button>
      <p class="sn-text">${text}</p>
      <button type="button" class="btn small sn-go" data-act="shop">${starter ? store.packPrice('starter') : 'Take a look'}</button>`;
    el.hidden = false;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    track('shop_nudge', { where, starter });
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(hideShopNudge, 9000);
  }
  $('#shop-nudge').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    hideShopNudge();
    if (b.dataset.act === 'shop') { Audio.unlock(); sfx.tap(); track('shop_nudge_tap', {}); openShop(); }
  });

  // ---- Events (event.js): Winter Pups and later ones. Clearing lines earns snowflakes, snowflakes fill a
  // reward track on the home screen's event card, and the track's big prize is a limited pup.
  function kennelRoster() { return Pups.ROSTER.filter((p) => Event.pupVisible(p, state, Date.now(), evForce())); }
  // Previews: dev builds use the DEV panel's choice; a browser build also takes ?event=soon|live|claim.
  const EVENT_URL = !native ? (/[?&]event=((?:soon|live|claim)(?::[a-z0-9]+)?)/.exec(location.search) || [])[1] || null : null;
  function evForce() { return dev() ? state.settings.devEvent || EVENT_URL : EVENT_URL; }
  function evNow() { return Event.current(Date.now(), evForce()); }
  function evLive() { const c = evNow(); return c && c.phase === 'live' ? c.ev : null; }
  function evSub(ev, phase) {
    const d = Event.daysLeft(ev, Date.now());
    if (phase === 'soon') return d <= 1 ? 'Starts tomorrow' : `Starts in ${d} days`;
    if (phase === 'claim') return 'Event over. Claim your rewards!';
    return d <= 1 ? 'Last day!' : `${d} days left`;
  }
  function prizeText(ev, step, k) {
    const pup = Pups.BY_ID[ev.pup];
    const firstPup = ev.track.findIndex((x) => x.pup) === k;
    const parts = [];
    if (step.pup) parts.push(firstPup ? `${pup.name} joins your pack` : `Another ${pup.name} (level up)`);
    if (step.bones) parts.push(`${step.bones} bones`);
    if (step.dig) parts.push(`Free ${verb().toLowerCase()}`);
    if (step.epic) parts.push(`Epic ${verb().toLowerCase()}`);
    return parts.join(' + ');
  }
  function renderEventCard() {
    const el = $('#event-card'), c = evNow();
    const theme = c && c.phase !== 'claim' ? c.ev.theme : '';
    $('#screen-home').classList.toggle('winter', theme === 'winter');
    $('#screen-home').classList.toggle('love', theme === 'love');
    const ready = c ? Event.claimable(state, c.ev).length : 0;
    if (!c || !state.stats.games || (c.phase === 'claim' && !ready)) { el.hidden = true; return; }
    const { ev, phase } = c, pup = Pups.BY_ID[ev.pup], pts = Event.record(state, ev).pts;
    const pupAt = ev.track.find((x) => x.pup).at;
    const next = Event.nextStep(state, ev);
    const goal = !state.pups[pup.id] && pts < pupAt ? pupAt : next ? next.at : ev.track[ev.track.length - 1].at;
    const fill = Math.min(100, Math.round((pts / goal) * 100));
    const line = phase === 'soon' ? `Win ${pup.name}, a Legendary pup` : state.pups[pup.id] || pts >= pupAt ? `${pts} / ${goal}` : `${pts} / ${goal} to ${pup.name}`;
    el.hidden = false;
    el.className = `event-card ${ev.theme}` + (ready ? ' ready' : '') + (state.tips['event:' + ev.id] ? '' : ' fresh');
    el.innerHTML = `<span class="ev-pup">${Pups.renderPup(pup, { plain: true })}</span>
      <span class="ev-text"><span class="ev-name">${ev.name}</span><small>${evSub(ev, phase)}</small>
      ${phase === 'soon' ? `<small class="ev-count">${line}</small>` : `<span class="ev-bar"><i style="width:${fill}%"></i></span><small class="ev-count">${tokIcon(ev)}<span>${line}</span></small>`}</span>
      ${ready ? '<span class="badge">Claim!</span>' : state.tips['event:' + ev.id] ? '' : '<span class="badge">New!</span>'}`;
  }
  $('#event-card').addEventListener('click', () => { Audio.unlock(); openEvent(); });

  // Snowflakes for a finished run. Returns lines for the result sheet (a "+N" line, then a "reward ready" note).
  // `ev` is the event that was live when the game ended (run.eventAtEnd), so a result sheet left open
  // across the start or end still pays the way it showed.
  function earnFlakes(lines, ev) {
    if (!ev) return [];
    const before = Event.claimable(state, ev).length;
    const n = Event.earn(state, ev, lines, Date.now(), 'live');
    if (!n) return [];
    track('event_points', { event: ev.id, _value: n, total: Event.record(state, ev).pts });
    const out = [`+${n} ${Event.tokens(ev, n)}`];
    if (Event.claimable(state, ev).length > before) out.push(`${ev.name}: a reward is ready to claim!`);
    return out;
  }

  // c: which event and phase to show (default: the one on the home card). A pupblast://event link
  // passes the next event even before its teaser starts, so the link always shows something.
  function openEvent(c0) {
    const c = c0 || evNow();
    if (!c) return;
    const { ev, phase } = c, pup = Pups.BY_ID[ev.pup], rec = Event.record(state, ev);
    if (!state.tips['event:' + ev.id]) { state.tips['event:' + ev.id] = true; save(); track('event_open', { event: ev.id, first: true }); }
    const ready = Event.claimable(state, ev);
    const pw = powerOf(pup);
    const steps = ev.track.map((st, k) => {
      const cls = rec.claimed.includes(k) ? 'done' : ready.includes(k) ? 'ready' : '';
      const right = rec.claimed.includes(k) ? '<span class="ev-tick" aria-label="Claimed">✓</span>'
        : ready.includes(k) ? `<button type="button" class="btn small" data-claim="${k}">Claim</button>` : '';
      return `<li class="${cls}${st.pup ? ' pup' : ''}"><span class="ev-at">${tokIcon(ev)}${st.at}</span><span class="ev-prize">${prizeText(ev, st, k)}</span>${right}</li>`;
    }).join('');
    const sheet = openModal(`<p class="eyebrow"><span>${ev.name}</span> · <span>${evSub(ev, phase)}</span></p>
      <div class="ev-hero r-${pup.rarity}">${Pups.renderPup(pup)}</div>
      <p class="detail-name">${pup.name} ${stars(pup.rarity)}</p>
      <p class="ev-only">${tokIcon(ev)}<span>Only in ${ev.name}</span></p>
      <p class="go-sub"><b>${pw.name}</b><br>${pw.desc}</p>
      ${phase === 'soon' ? '' : `<p class="ev-total">${tokIcon(ev)}<b>${rec.pts}</b> ${Event.tokens(ev, rec.pts)}</p>`}
      <p class="fine">${phase === 'claim' ? ev.over : ev.how}</p>
      <ol class="ev-track">${steps}</ol>
      <div class="stack">${phase === 'live' ? '<button type="button" class="btn" data-act="play">Play</button>' : ''}<button type="button" class="btn ghost" data-act="close">Close</button></div>`, { cls: `event-sheet ${ev.theme}` });
    sheet.onclick = (e) => {
      const b = e.target.closest('[data-claim]');
      if (b) { claimStep(ev, +b.dataset.claim, b); return; }
      const a = e.target.closest('[data-act]');
      if (!a) return;
      closeModal(); renderHome();
      if (a.dataset.act === 'play') { const n = nextLevel(); if (n) { mapWorld = n.world; show('worlds'); } else startRun(); }
    };
  }

  function claimStep(ev, k, btn) {
    btn.disabled = true;
    const got = Event.claim(state, ev, k, (p) => Gacha.grant(state, p), Date.now(), evForce());
    if (!got) { openEvent(); return; }
    save(); renderBones();
    track('event_claim', { event: ev.id, step: k, at: got.step.at, pup: !!got.pupResult });
    Audio.unlock(); sfx.coin(); haptic('MEDIUM');
    if (!got.pupResult) {
      const li = btn.closest('li');
      if (li) PullFX.burst(li, ev.theme === 'love' ? '#ff8fb3' : '#bfe6ff', 12, 60);
      setTimeout(openEvent, 650);
      return;
    }
    // The pup gets the full reveal, like a dig.
    const r = got.pupResult;
    if (r.isNew || (r.leveledUp && r.level >= Pups.MAX_LEVEL)) markHappy();
    const sheet = openModal('', { cls: 'reveal' });
    hapticNotify('SUCCESS');
    PullFX.showResult(sheet, r, Object.assign({}, fxCtx, {
      actions: () => `${state.buddy !== r.pup.id ? '<button type="button" class="btn" data-act="buddy">Make buddy</button>' : ''}
        <button type="button" class="btn ghost" data-act="done">Nice!</button>`,
    }));
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'buddy') { state.buddy = r.pup.id; save(); sfx.woof(); toast(`${r.pup.name} is your buddy now`); }
      openEvent();
    };
  }

  // ---- Daily treats: a 7-day calendar on the home screen. Today's reward waits (State.rollDaily) until
  // the player taps Claim; a reward left unclaimed is paid out the next day anyway.
  const DIG_TICKET = '<svg class="dt-dig" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z" fill="#ffd04a" stroke="#8a5a00" stroke-width="1.4"/><path d="M9 9.5l3 5 3-5" fill="none" stroke="#8a5a00" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function maybeDaily() {
    if (!state.daily.unclaimed || !state.tutorial.done || !state.stats.games || run || !$('#modal').hidden || $('#screen-home').hidden) return;
    openDaily();
  }
  function openDaily() {
    const today = state.daily.unclaimed;
    if (!today) return;
    hideShopNudge();
    const R = State.weekRewards(state.daily.days - 1);
    const tile = (r, k) => {
      const d = k + 1, cls = d < today.day ? 'done' : d === today.day ? 'today' : '';
      const dayLabel = `Day ${d}`;
      return `<div class="dt-day ${cls}${r.dig ? (d === 7 ? ' big' : ' dig') : ''}" data-day="${d}">
        <span class="dt-label">${dayLabel}</span>
        <span class="dt-icons">${r.dig ? DIG_TICKET : ''}${BONE_SVG}</span>
        <b>${r.bones}</b>${r.dig && d === 7 ? `<span class="dt-extra">+ free ${verb().toLowerCase()}</span>` : ''}
      </div>`;
    };
    const sheet = openModal(`<p class="eyebrow">Daily treats</p>
      <p class="dt-title">Day ${today.day} of 7</p>
      <div class="dt-grid">${R.map(tile).join('')}</div>
      ${State.nextReward(state).dig ? `<p class="dt-next">${DIG_TICKET}<span>Come back tomorrow for a free ${verb().toLowerCase()}!</span></p>` : ''}
      <p class="fine">Come back each day for a bigger treat. Miss a day and you pick up where you left off.</p>
      <div class="stack"><button type="button" class="btn" data-act="claim">Claim</button></div>`, { cls: 'daily' });
    sheet.onclick = (e) => {
      const b = e.target.closest('[data-act="claim"]');
      if (!b || b.disabled) return;
      b.disabled = true;
      const got = State.claimDaily(state);
      save(); renderBones();
      if (!got) { closeModal(); return; }
      Audio.unlock(); sfx.coin(); haptic('MEDIUM');
      const t = sheet.querySelector('.dt-day.today');
      if (t) { t.classList.add('claimed'); PullFX.burst(t, '#ffd04a', got.dig ? 16 : 10, 70); }
      if (got.dig) { sfx.ding(5); hapticNotify('SUCCESS'); }
      track('daily_claim', { day: got.day, streak: state.daily.streak, _value: got.bones });
      setTimeout(() => { closeModal(); renderHome(); if (got.dig) { show('gacha'); toast(`A free ${verb().toLowerCase()} is waiting at the ${gachaName()}!`); } else maybeAskReminders(); }, 900);
    };
  }

  // Back after a week or more: the comeback dig (State.comebackGift) gets a warm hello.
  function welcomeBack() {
    if (!$('#modal').hidden || run) { toast(`Welcome back! A free ${verb().toLowerCase()} is waiting at the ${gachaName()}`); return; }
    const pup = Pups.BY_ID[state.buddy] || Pups.BY_ID[Pups.STARTER_ID];
    const sheet = openModal(`<div class="wb-pup">${Pups.renderPup(pup, { plain: true })}</div>
      <p class="dt-title">Welcome back!</p>
      <p class="go-sub">${pup.name} missed you and dug up a gift: a free ${verb().toLowerCase()} at the ${gachaName()}.</p>
      <div class="stack"><button type="button" class="btn" data-act="go">${verb()} now</button><button type="button" class="btn ghost" data-act="close">Later</button></div>`, { cls: 'welcome' });
    sfx.woof();
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      closeModal();
      if (a.dataset.act === 'go') show('gacha');
    };
  }

  // The soft ask before iOS's own permission prompt: right after a claimed treat, from the first day on (most
  // new players never open the game a second day, so asking then is too late). Asked once; "Not now" can ask again in 14 days.
  const ASK_AGAIN_DAYS = 14;
  async function maybeAskReminders() {
    const n = state.notify;
    if (!reminders.available || n.on || !state.tutorial.done || run || !$('#modal').hidden) return;
    if (n.asked && Date.now() - n.asked < ASK_AGAIN_DAYS * 86400000) return;
    const status = await reminders.status();
    if (status === 'denied') return; // only Settings can turn it back on; the toggle there says so
    if (status === 'granted') { n.on = true; save(); syncReminders(); return; }
    const pup = Pups.BY_ID[state.buddy] || Pups.BY_ID[Pups.STARTER_ID];
    n.asked = Date.now(); save();
    track('reminder_ask', {});
    const sheet = openModal(`<div class="wb-pup">${Pups.renderPup(pup, { plain: true })}</div>
      <p class="dt-title">Want a nudge?</p>
      <p class="go-sub">${pup.name} can let you know when your daily treats and free ${verb().toLowerCase()}s are ready. No more than one a day.</p>
      <div class="stack"><button type="button" class="btn" data-act="yes">Yes, remind me</button><button type="button" class="btn ghost" data-act="no">Not now</button></div>`, { cls: 'welcome' });
    sheet.onclick = async (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      closeModal();
      if (a.dataset.act !== 'yes') { track('reminder_answer', { yes: false }); return; }
      const ok = await reminders.request();
      n.on = ok; save(); syncReminders();
      track('reminder_answer', { yes: true, granted: ok });
      if (ok) toast(`${pup.name} will give you a nudge`);
    };
  }

  // "+32% bones": the pack's real extra bones per dollar against the smallest pack (Store.bonusPercent).
  function bonusChip(key) {
    const pct = store.packBonus(key);
    if (pct < 5) return '';
    const label = `+${pct}% bones`;
    return `<span class="sp-bonus">${label}</span>`;
  }
  function openShop(note) {
    const P = Store.PACKS;
    const keys = Object.keys(P).filter((k) => !(P[k].once && state.shop.starter));
    const pack = (k) => {
      const p = P[k];
      return `<button type="button" class="shop-pack${p.once ? ' starter' : ''}" data-pack="${k}">
        ${p.once ? '<span class="sp-badge">Starter Pack</span>' : p.tag ? `<span class="sp-badge">${p.tag}</span>` : ''}
        <span class="sp-amt">${BONE_SVG}<b>${p.bones.toLocaleString()}</b></span>
        ${bonusChip(k)}
        ${p.epic ? `<span class="sp-extra">+ Epic ${verb().toLowerCase()}</span>` : ''}
        <span class="sp-price">${store.packPrice(k)}</span></button>`;
    };
    const sheet = openModal(`<p class="eyebrow">Bone Shop</p>
      ${note ? `<p class="go-sub">${note}</p>` : ''}
      <div class="shop-list">${keys.map(pack).join('')}</div>
      ${state.shop.starter ? '' : '<p class="fine">Starter Pack: one time only.</p>'}
      <p class="fine">${digMode() ? 'Bones buy digs and snacks for your pups.' : 'Bones buy pulls and snacks for your pups.'}</p>
      <div class="stack"><button type="button" class="btn ghost" data-act="close">Close</button></div>`, { cls: 'shop' });
    track('shop_open', { note: note ? 'short' : 'menu' });
    sheet.onclick = (e) => {
      if (e.target.closest('[data-act="close"]')) { closeModal(); return; }
      const b = e.target.closest('[data-pack]');
      if (!b || buying) return;
      const key = b.dataset.pack;
      buying = true;
      sheet.querySelectorAll('[data-pack]').forEach((x) => { x.disabled = true; });
      track('iap_request', { product: key });
      store.buyPack(key).then((r) => {
        buying = false;
        if (r.ok) { closeModal(); return; } // grantPack already paid it out and said thanks
        sheet.querySelectorAll('[data-pack]').forEach((x) => { x.disabled = false; });
        if (r.pending) toast("Waiting for approval. The bones arrive once it goes through");
        else if (!r.cancelled) toast("Couldn't reach the App Store. Try again later");
      });
    };
  }
  // Every bone counter opens the shop, once the tutorial is over. A small + says so.
  document.querySelectorAll('.bones-pill:not(.earned):not(.star-pill)').forEach((el) => {
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', 'Bones: open the Bone Shop');
    el.tabIndex = 0;
    el.insertAdjacentHTML('beforeend', '<i class="pill-plus" aria-hidden="true">+</i>');
    el.addEventListener('click', () => { if (!state.tutorial.done && !dev()) return; Audio.unlock(); sfx.tap(); openShop(); });
  });
  $('#btn-shop').addEventListener('click', () => { Audio.unlock(); sfx.tap(); openShop(state.bones < Gacha.COST_1 ? 'Need more bones?' : ''); });

  // ---------------------------------------------------------------- settings
  function openSettings() {
    const s = state.settings;
    const sheet = openModal(`<p class="eyebrow">Settings</p>
      <div class="settings">
        <label class="switch"><span>Sound</span><input id="set-sound" type="checkbox" ${s.sound ? 'checked' : ''}></label>
        <label class="switch"><span>Music</span><input id="set-music" type="checkbox" ${s.music !== false ? 'checked' : ''}></label>
        <label class="switch"><span>Vibration</span><input id="set-haptics" type="checkbox" ${s.haptics ? 'checked' : ''}></label>
        ${reminders.available ? `<label class="switch"><span>Reminders</span><input id="set-remind" type="checkbox" ${state.notify.on ? 'checked' : ''}></label>` : ''}
        <label class="switch"><span>Placement hints in levels</span><input id="set-hints" type="checkbox" ${s.hints !== false ? 'checked' : ''}></label>
        <label class="switch"><span>Language</span><select id="set-lang" class="lang-select">
          <option value="auto" data-no-i18n>${I18N.t('Automatic')}</option>
          ${Object.entries(I18N.LANGS).map(([code, name]) => `<option value="${code}" data-no-i18n ${s.lang === code ? 'selected' : ''}>${name}</option>`).join('')}
        </select></label>
        ${ALLOW_DEV ? `<label class="switch"><span>Developer mode</span><input id="set-dev" type="checkbox" ${s.dev ? 'checked' : ''}></label>` : ''}
      </div>
      <div class="stack">
        ${s.noAds ? '<p class="go-sub">Ads removed. Thank you! Optional reward ads stay available.</p>' : `<button type="button" class="btn alt" data-act="noads">Remove ads · ${store.price()}</button>`}
        <div class="pull-row"><button type="button" class="btn ghost small" data-act="restore">Restore purchases</button>
        <button type="button" class="btn ghost small" data-act="redeem">Redeem a code</button>
        ${adProvider.privacyOptionsRequired() || dev() ? '<button type="button" class="btn ghost small" data-act="privacy">Privacy choices</button>' : ''}</div>
        <button type="button" class="btn ghost" data-act="reset">Reset progress</button>
        <button type="button" class="btn ghost" data-act="close">Done</button>
      </div>
      ${LINKS.privacy || LINKS.support ? `<div class="pull-row">${LINKS.privacy ? `<a class="btn ghost small" href="${LINKS.privacy}" target="_blank" rel="noopener">Privacy policy</a>` : ''}${LINKS.support ? `<a class="btn ghost small" href="${LINKS.support}" target="_blank" rel="noopener">Support</a>` : ''}</div>` : ''}
      <p class="fine">${gachaName()} odds: Common 62%, Rare 27%, Epic 9%, Legendary 2%. Epic or better at least once every ${Gacha.PITY_EPIC} ${verb().toLowerCase()}s; Legendary at least once every ${Gacha.PITY_LEGENDARY}.</p>`);
    sheet.querySelector('#set-sound').onchange = (e) => { s.sound = e.target.checked; Audio.setSound(s.sound); save(); track('setting_change', { setting: 'sound', on: s.sound }); };
    sheet.querySelector('#set-music').onchange = (e) => { s.music = e.target.checked; Audio.setMusic(s.music); save(); track('setting_change', { setting: 'music', on: s.music }); };
    sheet.querySelector('#set-haptics').onchange = (e) => { s.haptics = e.target.checked; Audio.setHaptics(s.haptics); save(); track('setting_change', { setting: 'haptics', on: s.haptics }); };
    const remindBox = sheet.querySelector('#set-remind');
    if (remindBox) remindBox.onchange = async (e) => {
      if (!e.target.checked) { state.notify.on = false; save(); syncReminders(); track('reminder_toggle', { on: false }); return; }
      const ok = (await reminders.status()) === 'granted' || await reminders.request();
      if (!ok) { e.target.checked = false; toast('Turn on notifications for Pup Blast in iPhone Settings first'); return; }
      state.notify.on = true; save(); syncReminders(); track('reminder_toggle', { on: true });
    };
    sheet.querySelector('#set-hints').onchange = (e) => { s.hints = e.target.checked; save(); if (!s.hints) clearHint(); track('setting_change', { setting: 'hints', on: s.hints }); };
    // A new language reloads the page, so every screen is drawn fresh in it.
    sheet.querySelector('#set-lang').onchange = (e) => { s.lang = e.target.value; save(); track('language_set', { lang: s.lang }); location.reload(); };
    const devBox = sheet.querySelector('#set-dev');
    if (devBox) devBox.onchange = (e) => { s.dev = e.target.checked; save(); renderDevButton(); if (s.dev) { devUnlockAll(); refreshAll(); toast('Developer mode on: everything unlocked. Tap DEV for tools.'); } };
    sheet.onclick = (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'close') closeModal();
      if (act === 'noads') {
        track('iap_request', { product: 'removeAds' });
        store.buyRemoveAds().then((r) => {
          if (r.pending) { toast('Waiting for approval. Ads will go away once it goes through'); return; }
          if (!r.ok) { if (!r.cancelled) toast("Couldn't reach the App Store. Try again later"); return; }
          s.noAds = true; save(); track('iap_purchase', { product: 'removeAds' });
          sfx.coin(); closeModal(); toast('Ads removed. Thank you!');
        });
      }
      if (act === 'redeem') {
        track('redeem_open', {});
        store.redeemCode().then((r) => { if (r.mock) toast("Apple's code sheet opens here in the iOS build"); else if (!r.ok) toast("Couldn't reach the App Store. Try again later"); });
      }
      if (act === 'restore') {
        store.restore().then((r) => {
          if (r.removeAds) { s.noAds = true; save(); closeModal(); toast('Purchases restored: ads removed'); }
          else toast(r.removeAds === null ? 'Restore connects to the App Store in the iOS build' : r.error ? "Couldn't reach the App Store. Try again later" : 'No purchases to restore');
        });
      }
      if (act === 'privacy') {
        if (adProvider.kind === 'mock') toast("Google's privacy choices form opens here in the iOS build");
        else adProvider.showPrivacyOptions();
      }
      if (act === 'reset') {
        if (a.dataset.armed) {
          // Keeps what isn't progress: a bought Remove Ads, and dev mode in tester builds.
          const keep = { noAds: s.noAds, dev: s.dev, sound: s.sound, music: s.music, haptics: s.haptics, artStyle: s.artStyle, pullStyle: s.pullStyle, devSkipAds: s.devSkipAds, lang: s.lang };
          state = State.freshState();
          Object.assign(state.settings, keep);
          State.rollDaily(state, Date.now()); State.rollWeekly(state, Date.now());
          save(); applySettings(); closeModal(); show('home'); renderDevButton(); toast('Progress reset');
          startTutorial();
        } else { a.dataset.armed = '1'; a.textContent = 'Tap again to erase everything'; a.classList.add('danger'); }
      }
    };
  }

  // ---------------------------------------------------------------- tutorial
  // A scripted first run (place, double clear + treat, buddy power), then a guided first dig.
  // Each step is saved as it completes, so closing the app resumes at the right place.
  const TUT = { PLACE: 0, DOUBLE: 1, POWER: 2, POSTRUN: 3, DIG: 4, KENNEL: 5 };
  const coachEl = $('#coach');
  let coachOpts = null;

  function rectOf(target) {
    if (!target) return null;
    if (Array.isArray(target)) {
      const rs = target.map((el) => el.getBoundingClientRect());
      const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
      return { left: l, top: t, width: Math.max(...rs.map((r) => r.right)) - l, height: Math.max(...rs.map((r) => r.bottom)) - t };
    }
    const el = typeof target === 'string' ? $(target) : target;
    return el ? el.getBoundingClientRect() : null;
  }

  // opts: { text, spot, drag: [from, to], tap, next }  (targets are elements, selectors or element lists)
  function coachShow(opts) {
    coachOpts = opts;
    coachEl.hidden = false;
    coachEl.classList.toggle('over-sheet', !!opts.overSheet);
    $('.coach-face').innerHTML = Pups.renderPup(Pups.BY_ID[Pups.STARTER_ID], { plain: true });
    $('.coach-text').textContent = opts.text;
    const spot = $('.coach-spot'), paw = $('.coach-paw'), bubble = $('.coach-bubble');
    const sr = rectOf(opts.spot);
    spot.hidden = !sr;
    if (sr) Object.assign(spot.style, { left: sr.left - 8 + 'px', top: sr.top - 8 + 'px', width: sr.width + 16 + 'px', height: sr.height + 16 + 'px' });
    paw.hidden = !(opts.drag || opts.tap);
    paw.className = 'coach-paw';
    const center = (r) => [r.left + r.width / 2 + 'px', r.top + r.height / 2 + 'px'];
    if (opts.drag) {
      const [a, b] = [rectOf(opts.drag[0]), rectOf(opts.drag[1])];
      const [x0, y0] = center(a), [x1, y1] = center(b);
      paw.style.setProperty('--x0', x0); paw.style.setProperty('--y0', y0);
      paw.style.setProperty('--x1', x1); paw.style.setProperty('--y1', y1);
      void paw.offsetWidth; paw.classList.add('drag');
    } else if (opts.tap) {
      const [x1, y1] = center(rectOf(opts.tap));
      paw.style.setProperty('--x1', x1); paw.style.setProperty('--y1', y1);
      paw.classList.add('tap');
    }
    const focusY = sr ? sr.top + sr.height / 2 : opts.drag ? rectOf(opts.drag[1]).top : 0;
    bubble.classList.toggle('at-top', focusY > innerHeight * 0.55);
    bubble.classList.toggle('at-bottom', !(focusY > innerHeight * 0.55));
    $('.coach-skip').hidden = !!opts.noSkip;
    const next = $('.coach-next');
    next.hidden = !opts.next;
    if (opts.next) { next.textContent = opts.next; next.onclick = () => { const fn = opts.onNext; coachHide(); if (fn) fn(); }; }
    bubble.style.animation = 'none'; void bubble.offsetWidth; bubble.style.animation = '';
  }
  function coachHide() { coachOpts = null; coachEl.hidden = true; document.querySelectorAll('.cell.tut-target').forEach((c) => c.classList.remove('tut-target')); }
  function coachBump() { const b = $('.coach-bubble'); if (coachEl.hidden) return; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump'); }
  window.addEventListener('resize', () => { if (coachOpts) coachShow(coachOpts); if (run) renderCrate(); });
  $('.coach-skip').addEventListener('click', () => {
    const step = state.tutorial.step;
    finishTutorial();
    if (run && run.tut) startRun({ level: Levels.WORLDS[0].levels[0] }); // the first level, as after the tutorial
    else renderHome();
    track('tutorial_skipped', { step });
  });

  // ---- mechanic walkthroughs
  // The level that introduces a mechanic walks you through it the first time you play it: Mochi points at
  // the real thing on the board (a post, a puddle, the squirrel) and explains it in a step or two.
  const ofColor = (color) => (g) => g.board.map((v, i) => (v === color ? i : -1)).filter((i) => i >= 0);
  const traySpecial = (type) => () => [...document.querySelectorAll('#tray .slot')].filter((el, k) => run.game.tray[k] && run.game.tray[k].special && run.game.tray[k].special.type === type);
  const MECH_TIPS = {
    'Fence posts': [
      { cells: ofColor(Core.POST_COLOR), text: 'These are fence posts. They never clear, and you can\'t build on them.' },
      { cells: (g) => { const p = ofColor(Core.POST_COLOR)(g)[0]; const r = Math.floor(p / Core.SIZE); return Core.lineIndices([r], []); }, text: 'A row with a post still clears: just fill every other square in it.' },
    ],
    'Shaped boards': [{ cells: ofColor(Core.HOLE_COLOR), text: 'These squares are off the board. A line only needs the squares that are on it.' }],
    'Golden bones': [{ el: traySpecial(Core.SPECIAL.GOLDEN), text: 'Some pieces carry a golden bone. Clear a line through it for double points!' }],
    'Tennis balls': [{ el: traySpecial(Core.SPECIAL.BALL), text: 'Some pieces carry a tennis ball. Clear a line through it and its whole row clears too!' }],
    'Buried bones': [
      { cells: (g) => g.buried.map((v, i) => (v ? i : -1)).filter((i) => i >= 0), text: 'Bones are buried under the dashed squares.' },
      { text: 'Clear a line over a buried bone to dig it up: +50 points and 10 bones.' },
    ],
    Puddles: [
      { cells: ofColor(Core.PUDDLE_COLOR), text: 'Puddles! You can\'t put blocks on water.' },
      { text: 'Clear a line through a puddle to dry it up, and the square is free again.' },
    ],
    Ice: [{ cells: ofColor(Core.ICE_COLOR), text: 'Ice is tough: the first line through it cracks it, the next one breaks it.' }],
    Mud: [{ cells: ofColor(Core.MUD_COLOR), text: 'Mud is even stickier: it takes two extra clears to wash away.' }],
    'Small boards': [{ el: () => '#board', text: 'Less room on this smaller board. Plan your moves ahead!' }],
    Squirrels: [
      { cells: ofColor(Core.SQUIRREL_COLOR), text: 'A cheeky squirrel! It hops every 3 moves, and looks where it\'s going first.' },
      { text: 'Clear a line through the squirrel to chase it off: +100 points.' },
    ],
    Acorns: [{ cells: ofColor(Core.SQUIRREL_COLOR), text: 'Now a hopping squirrel drops an acorn block where it was. Clear acorns like any block.' }],
    'Leaf Blower': [{ el: () => '#blower', text: 'The Leaf Blower! Every few moves it pushes the marked row one square sideways, and the end block falls off.' }],
    'Squirrels come back': [{ cells: ofColor(Core.SQUIRREL_COLOR), text: 'Watch out: a squirrel you chase off comes back after 6 moves.' }],
    'Soap suds': [
      { cells: ofColor(Core.SUDS_COLOR), text: 'Bath time! Soap suds fill a square, and you can\'t build on them.' },
      { cells: ofColor(Core.SUDS_COLOR), text: 'Leave them alone and they spread to a square next to them every few moves. You\'ll see bubbles where they\'re going.' },
      { text: 'Clear a line through suds, or use a power, to pop them: +20 each. Pop the last one for a big bonus!' },
    ],
    'Quick suds': [{ cells: ofColor(Core.SUDS_COLOR), text: 'These suds are extra foamy: they spread every 3 moves now.' }],
    Goals: [
      { el: () => '#goal-bar', text: 'Welcome to the party! Each level here has a goal. This one: clear the lines shown up top.' },
      { el: () => '#goal-bar', text: 'Watch your moves: every piece you place uses one. Reach the goal with moves to spare for bonus points and more stars!' },
    ],
    'Lost pups': [
      { cells: (g) => g.buried.map((v, i) => (v === Core.PUP_UNDER ? i : -1)).filter((i) => i >= 0), text: 'Some pups are hiding under these blocks!' },
      { text: 'Clear a block with a pup under it, with a line or a power, to bring the pup out. Find them all to win.' },
    ],
  };
  function mechTip(lvl) {
    const steps = MECH_TIPS[lvl.note];
    const key = 'mech:' + lvl.note;
    if (!steps || !state.tutorial.done || state.tips[key] || !$('#modal').hidden) return;
    state.tips[key] = true; save();
    track('mechanic_tip', { note: lvl.note });
    const thisRun = run;
    const showStep = (k) => {
      if (run !== thisRun || run.over) return coachHide();
      const st = steps[k];
      document.querySelectorAll('.cell.tut-target').forEach((c) => c.classList.remove('tut-target'));
      const cells = st.cells ? [...st.cells(run.game)] : [];
      cells.forEach((i) => cellEls[i] && cellEls[i].classList.add('tut-target'));
      let spot = st.el ? st.el() : cells.length ? cells.map((i) => cellEls[i]) : null;
      if (Array.isArray(spot) && !spot.length) spot = null;
      const last = k === steps.length - 1;
      coachShow({ text: st.text, spot, noSkip: true, next: last ? 'Got it' : 'Next', onNext: last ? null : () => showStep(k + 1) });
    };
    showStep(0);
  }

  function setStep(n) { if (state.tutorial.done) return; state.tutorial.step = n; save(); track('tutorial_step', { step: n }); }
  // Tutorial timers only act on the run that started them, and never after the tutorial is done or skipped.
  const tutLater = (ms, fn) => { const thisRun = run; setTimeout(() => { if (run === thisRun && !state.tutorial.done) fn(); }, ms); };
  function finishTutorial() { state.tutorial.done = true; save(); coachHide(); track('tutorial_done', {}); }

  function startTutorial() {
    const step = state.tutorial.step;
    if (step <= TUT.POWER) {
      startRun({ pup: Pups.BY_ID[Pups.STARTER_ID] });
      run.tut = true;
      setupTutorialStep(step);
    } else if (step >= TUT.KENNEL) finishTutorial();
    else show('home');
  }

  function setupTutorialStep(step) {
    const g = run.game, idx = Core.idx, piece = (id, color, treat) => Object.assign(Core.makePiece(g, Core.SHAPE_BY_ID[id]), { color, treat: treat == null ? -1 : treat });
    g.board.fill(0); g.treats.fill(0);
    g.score = 0; g.combo = 0; g.history = null;
    run.tutLock = false; run.tutTarget = null; run.tutMisses = 0;
    coachHide();
    const slot = () => document.querySelectorAll('#tray .slot')[1];
    const mark = (cells) => cells.forEach((i) => cellEls[i].classList.add('tut-target'));
    if (step === TUT.PLACE) {
      for (let c = 0; c < 6; c++) g.board[idx(7, c)] = 2 + (c % 3);
      g.tray = [null, piece('i2h', 5), null];
      run.tutTarget = { i: 1, r: 7, c: 6 };
      renderBoard(); renderTray(); renderScore(); renderBuddyBar();
      mark([idx(7, 6), idx(7, 7)]);
      coachShow({ text: "Hi, I'm Mochi! Drag the piece into the gap.", drag: [slot(), [cellEls[idx(7, 6)], cellEls[idx(7, 7)]]] });
    } else if (step === TUT.DOUBLE) {
      for (let c = 0; c < 7; c++) g.board[idx(7, c)] = 2 + (c % 3);
      for (let r = 0; r < 7; r++) g.board[idx(r, 7)] = 5 + (r % 2);
      g.tray = [null, piece('dot', 4, 0), null];
      run.tutTarget = { i: 1, r: 7, c: 7 };
      renderBoard(); renderTray(); renderScore(); renderBuddyBar();
      mark([idx(7, 7)]);
      coachShow({ text: 'Fill the corner to clear a row and a column at once!', drag: [slot(), cellEls[idx(7, 7)]] });
    } else if (step === TUT.POWER) {
      for (let r = 0; r < Core.SIZE; r++) for (let c = 0; c < Core.SIZE; c++) g.board[idx(r, c)] = (r + 3 * c) % Core.SIZE === 0 ? 0 : 1 + ((r + c) % Core.COLORS);
      g.tray = [0, 1, 2].map((k) => piece('o2', 1 + k * 2));
      run.charges = 1; run.tutLock = true;
      renderBoard(); renderTray(); renderScore(); renderBuddyBar();
      coachShow({ text: "Uh oh, nothing fits! Tap me and I'll Fetch new pieces.", spot: '#btn-power', tap: '#btn-power' });
    }
  }

  // A try that didn't land. The first one gets a clearer explanation, and the next one places the piece anyway:
  // nobody should be stuck on the first thing the game asks for.
  function tutorialMiss(want) {
    run.tutMisses = (run.tutMisses || 0) + 1;
    track('tutorial_miss', { step: state.tutorial.step, misses: run.tutMisses });
    if (run.tutMisses > 1) { place(want.i, want.r, want.c); return; }
    sfx.nope();
    if (coachOpts) coachShow(Object.assign({}, coachOpts, { text: HOLD_TIP }));
    coachBump();
  }

  function tutorialAfterPlace(res) {
    const step = state.tutorial.step;
    run.tutTarget = null; run.tutLock = true;
    coachHide();
    if (step === TUT.PLACE) {
      tutLater(350, () => coachShow({ text: 'Full rows and columns clear!' }));
      tutLater(2000, () => { setStep(TUT.DOUBLE); if (run && run.tut) setupTutorialStep(TUT.DOUBLE); });
    } else if (step === TUT.DOUBLE) {
      tutLater(350, () => coachShow({ text: 'Two lines at once means bonus points. And that bone? Bones buy digs!' }));
      tutLater(2800, () => { setStep(TUT.POWER); if (run && run.tut) setupTutorialStep(TUT.POWER); });
    }
  }

  function tutorialAfterPower() {
    run.tutLock = true;
    coachHide();
    tutLater(700, () => coachShow({
      text: "That's it! Clear lines to make room. The run ends when nothing fits.", next: "Let's play",
      onNext: () => { if (state.tutorial.done) return; setStep(TUT.POSTRUN); startRun({ level: Levels.WORLDS[0].levels[0] }); },
    }));
  }

  function tutorialOnShow(name) {
    if (state.tutorial.done) return;
    // The free dig was spent but the app closed before its reveal finished: move on.
    if (state.tutorial.step === TUT.DIG && Object.keys(state.pups).length > 1) setStep(TUT.KENNEL);
    const step = state.tutorial.step;
    if (step >= TUT.KENNEL) { finishTutorial(); return; }
    if (step < TUT.POSTRUN) return;
    if (name === 'game') { coachHide(); return; }
    if (name === 'home' && (step === TUT.POSTRUN || step === TUT.DIG)) {
      if (step === TUT.POSTRUN) setStep(TUT.DIG);
      coachShow({ text: `You've got a free dig waiting! Let's dig up a new friend.`, spot: '#btn-gacha', tap: '#btn-gacha' });
    } else if (name === 'gacha' && step === TUT.DIG) {
      const btn = state.weekly.pullsLeft > 0 ? '#btn-pull-week' : '#btn-pull-1';
      coachShow({ text: 'Tap to dig!', spot: btn, tap: btn });
    } else if (name !== 'gacha' && step === TUT.DIG) coachHide();
  }

  function tutorialAfterReveal() {
    if (state.tutorial.done || state.tutorial.step !== TUT.DIG) return;
    // The tutorial is done once the first dig is revealed; the last message is just a goodbye.
    setStep(TUT.KENNEL);
    finishTutorial();
    const b = Pups.BY_ID[state.buddy];
    coachShow({ text: b.id === Pups.STARTER_ID
      ? 'Every pup brings a different power. Pick your buddy in the Kennel, or right before any level. Have fun!'
      : `${b.name}'s ${powerOf(b).name} is on the Power button in every run now. You can swap buddies before any level. Have fun!`, next: 'Got it' });
  }

  // ---------------------------------------------------------------- developer tools
  function renderDevButton() { $('#dev-btn').hidden = !dev(); }
  $('#dev-btn').addEventListener('click', openDev);

  function refreshAll() {
    renderBones();
    if (!$('#screen-home').hidden) renderHome();
    if (!$('#screen-gacha').hidden) renderGacha();
    if (!$('#screen-kennel').hidden) renderKennel();
    if (!$('#screen-map').hidden) renderMap();
    if (run) { renderBoard(); renderTray(); renderScore(); renderBuddyBar(); }
  }

  // Fills the board so every row and column has exactly one hole, then deals pieces that can't fit.
  // `oneMove`: leave a single dot to place first, so the stuck board can be undone.
  function devForceStuck(oneMove) {
    const g = run.game;
    for (let r = 0; r < Core.SIZE; r++) {
      for (let c = 0; c < Core.SIZE; c++) {
        const hole = (r + 3 * c) % Core.SIZE === 0;
        g.board[Core.idx(r, c)] = hole ? 0 : 1 + ((r + c) % Core.COLORS);
        g.treats[Core.idx(r, c)] = 0;
      }
    }
    g.tray = [0, 1, 2].map((k) => Core.makePiece(g, Core.SHAPE_BY_ID[oneMove && k === 0 ? 'dot' : 'o2']));
    g.history = null;
    refreshAll();
    if (Core.isGameOver(g)) handleStuck();
  }

  // Scripted staging for store screenshots and promo clips (store/make-clips.cjs). Tester builds only:
  // ALLOW_DEV is false in App Store builds, so players never have it.
  if (ALLOW_DEV) {
    window.PB_DEV = {
      run: () => run,
      redraw: () => { if (run) { renderBoard(); renderTray(); renderScore(); renderBuddyBar(); } },
      pull: (rarity) => { const results = Gacha.pullMany(state, rng, 1, { rarity }); save(); refreshAll(); reveal(results); },
      place: (i, r, c) => place(i, r, c),
      // For the automated soak test (tools): start any level (or Endless) with any pup, end a stuck run.
      start: (levelId, pupId) => { closeModal(); run = null; if (pupId) { if (!state.pups[pupId]) state.pups[pupId] = { level: 1, dupes: 0 }; state.buddy = pupId; } startRun({ level: levelId ? Levels.BY_ID[levelId] : null }); },
      giveUp: () => giveUpIfStuck(),
      announce: (id) => announceWorld(Levels.WORLDS.find((w) => w.id === id), () => show('home')),
    };
  }

  function openDev() {
    const s = state.settings;
    const sheet = openModal(`<p class="eyebrow">Developer tools</p>
      <div class="dev-grid">
        <button type="button" class="btn ghost small" data-dev="bones">+1,000 bones</button>
        <button type="button" class="btn ghost small" data-dev="pulls">Refill free pulls</button>
        <button type="button" class="btn ghost small" data-dev="unlock">Unlock all pups</button>
        <button type="button" class="btn ghost small" data-dev="max">Max all pups</button>
        <button type="button" class="btn ghost small" data-dev="pity">Reset pity</button>
        <button type="button" class="btn ghost small" data-dev="starter">Back to starter only</button>
        <button type="button" class="btn ghost small" data-dev="tutorial">Replay tutorial</button>
        <button type="button" class="btn ghost small" data-dev="mechtips">Replay mechanic tips</button>
        <button type="button" class="btn ghost small" data-dev="levels">Reset level progress</button>
        <button type="button" class="btn ghost small" data-dev="perfect">Watch 3-star finish</button>
        <button type="button" class="btn ghost small" data-dev="daily">Next daily treat</button>
        <button type="button" class="btn ghost small" data-dev="event">Event: ${s.devEvent || 'real dates'}</button>
        <button type="button" class="btn ghost small" data-dev="flakes">+50 event points</button>
      </div>
      <p class="eyebrow">Pull a specific rarity</p>
      <div class="dev-grid four">
        ${Gacha.ORDER.map((r) => `<button type="button" class="btn ghost small r-${r}" data-dev="pull-${r}"><span class="stars">${'★'.repeat(Pups.RARITY[r].stars)}</span></button>`).join('')}
      </div>
      <p class="eyebrow">A/B tests</p>
      <div class="dev-exp">${exp.list().map((x) => `<div class="dev-exp-row"><span class="dx-name">${x.name}</span>
        ${x.variants.map((v) => `<button type="button" class="btn ghost small${v === x.variant ? ' on' : ''}" data-dev="exp:${x.name}:${v}">${v}</button>`).join('')}</div>`).join('')}
        <button type="button" class="btn ghost small" data-dev="exp-reset">Use my real variants</button>
      </div>
      <div class="settings">
        <label class="switch"><span>Skip ads (instant reward)</span><input id="dev-skipads" type="checkbox" ${s.devSkipAds ? 'checked' : ''}></label>
        <label class="switch"><span>Unlimited power charges</span><input id="dev-infinite" type="checkbox" ${s.devInfinite ? 'checked' : ''}></label>
        <label class="switch"><span>Sticker art instead of bean</span><input id="dev-sticker" type="checkbox" ${s.artStyle === 'sticker' ? 'checked' : ''}></label>
        <label class="switch"><span>Gumball machine instead of dig</span><input id="dev-gumball" type="checkbox" ${s.pullStyle === 'gumball' ? 'checked' : ''}></label>
      </div>
      ${run ? `<p class="eyebrow">This run</p>
      <div class="dev-grid">
        <button type="button" class="btn ghost small" data-dev="charges">Refill charges</button>
        <button type="button" class="btn ghost small" data-dev="newtray">New pieces</button>
        <button type="button" class="btn ghost small" data-dev="clear">Clear board</button>
        <button type="button" class="btn ghost small" data-dev="stuck">Get stuck now</button>
        <button type="button" class="btn ghost small" data-dev="stuck1">Stuck after 1 move</button>
        <button type="button" class="btn ghost small" data-dev="score">+1,000 score</button>
        ${run.game.goal ? `<button type="button" class="btn ghost small" data-dev="goal">Reach the goal</button>
        <button type="button" class="btn ghost small" data-dev="nomoves">One move left</button>` : ''}
      </div>` : ''}
      <div class="stack"><button type="button" class="btn" data-act="close">Done</button></div>`, { cls: 'dev' });
    sheet.querySelector('#dev-skipads').onchange = (e) => { s.devSkipAds = e.target.checked; save(); };
    sheet.querySelector('#dev-infinite').onchange = (e) => { s.devInfinite = e.target.checked; save(); };
    sheet.querySelector('#dev-gumball').onchange = (e) => { s.pullStyle = e.target.checked ? 'gumball' : 'dig'; save(); renderGachaTheme(); refreshAll(); };
    sheet.querySelector('#dev-sticker').onchange = (e) => { s.artStyle = e.target.checked ? 'sticker' : 'bean'; window.PB.artStyle = s.artStyle; save(); refreshAll(); };
    sheet.onclick = (e) => {
      if (e.target.closest('[data-act="close"]')) { closeModal(); return; }
      const b = e.target.closest('[data-dev]');
      if (!b) return;
      const act = b.dataset.dev;
      let msg = '';
      if (act === 'bones') { state.bones += 1000; msg = '+1,000 bones'; }
      if (act === 'pulls') { state.weekly.pullsLeft = Gacha.ECONOMY.WEEKLY_FREE_PULLS; state.daily.freePullsLeft = Gacha.ECONOMY.DAILY_AD_PULLS; msg = 'Free pulls refilled'; }
      if (act === 'unlock') { state.settings.devStarter = false; Pups.ROSTER.forEach((p) => { if (!state.pups[p.id]) state.pups[p.id] = { level: 1, dupes: 0 }; }); msg = 'All pups unlocked'; }
      if (act === 'max') { Pups.ROSTER.forEach((p) => { state.pups[p.id] = Object.assign(state.pups[p.id] || {}, { level: Pups.MAX_LEVEL, dupes: 0 }); }); msg = 'All pups at max level'; }
      if (act.startsWith('exp:')) {
        const [, name, v] = act.split(':');
        s.expForce = Object.assign({}, s.expForce, { [name]: v });
        save(); closeModal(); openDev(); return;
      }
      // Plays the 3-star celebration on the current board (or a fresh Endless one) without ending the run.
      if (act === 'event') { const k = ['', 'soon', 'live', 'claim', 'soon:love2027', 'live:love2027', 'claim:love2027']; s.devEvent = k[(k.indexOf(s.devEvent || '') + 1) % k.length]; if (!s.devEvent) delete s.devEvent; save(); refreshAll(); closeModal(); openDev(); return; }
      if (act === 'flakes') { const c = evNow() || Event.current(Date.now(), 'live'); Event.record(state, c.ev).pts += 50; msg = `+50 ${Event.tokens(c.ev, 50)}`; }
      if (act === 'daily') { state.daily.date = ''; State.rollDaily(state, Date.now()); save(); closeModal(); run = null; show('home'); return; }
      if (act === 'perfect') {
        closeModal();
        const go = () => perfectFinish(() => {});
        if (run) go(); else { startRun(); setTimeout(go, 900); }
        return;
      }
      if (act === 'exp-reset') { delete s.expForce; save(); closeModal(); openDev(); return; }
      if (act === 'mechtips') { Object.keys(state.tips).filter((k) => k.startsWith('mech:')).forEach((k) => delete state.tips[k]); msg = 'Mechanic tips will show again'; }
      if (act === 'pity') { state.pity = { sinceEpic: 0, sinceLegendary: 0 }; msg = 'Pity reset'; }
      if (act === 'levels') { state.levels = {}; state.gifts = {}; state.sweeps = {}; msg = 'Level progress reset (dev mode unlocks every level)'; }
      if (act === 'tutorial') { state.tutorial = { step: 0, done: false }; save(); closeModal(); run = null; startTutorial(); return; }
      if (act === 'starter') { state.settings.devStarter = true; state.pups = { [Pups.STARTER_ID]: { level: 1, dupes: 0 } }; state.buddy = Pups.STARTER_ID; msg = 'Collection reset to Mochi (stays until Unlock all pups)'; }
      if (act.startsWith('pull-')) {
        const results = Gacha.pullMany(state, rng, 1, { rarity: act.slice(5) });
        save(); closeModal(); refreshAll(); reveal(results);
        return;
      }
      if (run) {
        if (act === 'charges') { run.charges = Pups.chargesFor(run.pup, run.level); run.stuckWithPower = false; msg = 'Charges refilled'; }
        if (act === 'newtray') { Core.dealTray(run.game); msg = 'New pieces'; }
        if (act === 'clear') { run.game.board.fill(0); run.game.treats.fill(0); run.game.history = null; msg = 'Board cleared'; }
        if (act === 'score') { run.game.score += 1000; msg = '+1,000 score'; }
        // Goal levels: finish the goal on the spot, or leave one move (the next piece runs out of moves).
        if (act === 'goal' && run.game.goal && !run.goalEnd) {
          const g = run.game, gs = Core.goalState(g);
          const key = { lines: 'linesCleared', treats: 'treatsCollected', dig: 'bonesDug', chase: 'squirrelsChased', suds: 'sudsPopped', pups: 'pupsSaved' }[gs.type];
          if (key) g[key] += gs.need - gs.have;
          else g.board.forEach((v, i) => { if (v === Core.SUDS_COLOR) g.board[i] = 0; }); // clean
          closeModal(); renderBoard(); renderScore(); checkGoal(); return;
        }
        if (act === 'nomoves' && run.game.goal) { run.game.goal.moves = run.game.placements + 1 - run.game.goal.extra; msg = 'One move left'; renderScore(); }
        if (act === 'stuck' || act === 'stuck1') { save(); closeModal(); devForceStuck(act === 'stuck1'); return; }
      }
      save(); refreshAll(); if (msg) toast(msg);
    };
  }

  // ---------------------------------------------------------------- boot
  $('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' && !$('#modal-sheet').classList.contains('gameover') && !$('#modal-sheet').classList.contains('reveal') && !$('#modal-sheet').classList.contains('daily') && !$('#modal-sheet').classList.contains('age-sheet')) closeModal(); });
  renderGachaTheme();
  show('home');
  renderDevButton();
  if (!state.tutorial.done) startTutorial();
  if (comeback) { track('comeback_gift', {}); if (state.tutorial.done) setTimeout(welcomeBack, 400); }
  syncReminders(); // replaces whatever was pending from last time with a plan from today
  // pupblast:// links (links.js, LinksPlugin.swift): the App Store's event card opens pupblast://event.
  // A link never interrupts a game or the tutorial; it just goes to that screen from the menus.
  function openLink(to) {
    track('deep_link', { to });
    if (!state.tutorial.done || run || !$('#screen-game').hidden) return;
    if (to === 'dig') { closeModal(); show('gacha'); return; }
    if (to === 'kennel') { closeModal(); show('kennel'); return; }
    if (to === 'play') { closeModal(); const n = nextLevel(); if (n) mapWorld = n.world; show('worlds'); return; }
    if ($('#screen-home').hidden) show('home');
    // The event sheet waits for the daily calendar, if that's showing. Before an event's teaser days,
    // the link still opens its sheet as a preview ("Starts in N days"), so the store's event card link never lands on nothing.
    if (to === 'event') {
      const tryOpen = (n) => {
        if (!$('#modal').hidden) { if (n < 40) setTimeout(() => tryOpen(n + 1), 500); return; }
        const c = evNow() || Event.upcoming(Date.now());
        if (!$('#screen-home').hidden && c) openEvent(c);
      };
      setTimeout(() => tryOpen(0), 600);
    }
  }
  Links.listen(native && Capacitor.Plugins && Capacitor.Plugins.Links, openLink);
  // Browser previews: ?link=event works like opening pupblast://event.
  if (!native) { const m = /[?&]link=(\w+)/.exec(location.search); if (m) setTimeout(() => openLink(Links.route('pupblast://' + m[1]) || 'home'), 300); }
  if (!state.tutorial.done) { /* no toasts over the tutorial */ } else if (newWeek) setTimeout(() => toastWhenFree(`Your weekly ${verb().toLowerCase()} is ready at the ${gachaName()}`), 500);
  // (today's login reward waits on the home screen as the daily calendar: see maybeDaily)

  // Phones resume apps from the background for days: roll the day and week over on resume too.
  document.addEventListener('visibilitychange', () => {
    Audio.setPaused('hidden', document.hidden); // no music from a backgrounded app
    if (document.hidden) { syncReminders(); return; }
    const back = State.comebackGift(state, Date.now());
    const bonus = State.rollDaily(state, Date.now());
    const week = State.rollWeekly(state, Date.now());
    Reminders.notePlay(state, Date.now());
    if (back) { save(); track('comeback_gift', {}); if (state.tutorial.done) setTimeout(welcomeBack, 400); }
    if (!bonus && !week) return;
    save();
    if (!$('#screen-home').hidden) renderHome();
    if (!$('#screen-gacha').hidden) renderGacha();
    if (!state.tutorial.done) return;
    if (week) toastWhenFree(`Your weekly ${verb().toLowerCase()} is ready at the ${gachaName()}`);
    if (bonus && !$('#screen-home').hidden) maybeDaily();
  });
})();
