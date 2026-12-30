// node mahjong/proto/meta.test.js — rank, league, challenge, events and badges
const assert = require('assert');
const M = require('./meta.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('  ✓ ' + name); };

t('rank climbs with points and never skips a tier', () => {
  assert.equal(M.rankOf(0).title, 'Newcomer I');
  assert.equal(M.rankOf(M.RANKS[1].at).title, 'Regular I');
  assert.equal(M.rankOf(M.RANKS[4].at).name, 'Grandmaster');
  let last = '';
  for (let p = 0; p < 4000; p += 7) { const r = M.rankOf(p); assert(r.progress >= 0 && r.progress <= 1, p); assert(r.toNext > 0, p); last = r.title; }
  assert(/Grandmaster/.test(last));
});
t('round points: wins beat losses, big hands beat small, learning tables count half', () => {
  assert(M.roundPoints({ hk: true, won: true, fan: 5 }) > M.roundPoints({ hk: true, won: true, fan: 1 }));
  assert.equal(M.roundPoints({ hk: true, dealtIn: true }), 0);
  assert.equal(M.roundPoints({ hk: false, won: true, fan: 0 }), 5);
});
t('backfill credits old progress once', () => {
  const sv = { played: { 2: 3, 5: 4 }, wins: { 2: 1, 5: 2 } };
  assert(M.backfill(sv)); const rp = sv.rp; assert(rp > 0); assert(!M.backfill(sv)); assert.equal(sv.rp, rp);
});
t('recordRound adds points, stats and league points', () => {
  const now = Date.parse('2027-01-06T12:00:00Z');
  const sv = { installSeed: 5 };
  const r = M.recordRound(sv, { hk: true, won: true, fan: 3, selfDraw: true, items: [['Self-drawn', 1], ['All Runs', 1], ['Dragon set', 1]] }, now);
  assert.equal(r.pts, 16); assert.equal(sv.rp, 16); assert.equal(sv.league.pts, 16);
  M.recordRound(sv, { hk: true, dealtIn: true }, now);
  const S = M.statsView(sv);
  assert.equal(S.played, 2); assert.equal(S.winRate, 50); assert.equal(S.dealInRate, 50); assert.equal(S.avgFan, 3);
});
t('league board is steady, grows through the week, and has 20 players', () => {
  const sv = { installSeed: 9, name: 'Lin' };
  const a = Date.parse('2027-01-05T10:00:00Z'), b = Date.parse('2027-01-09T22:00:00Z');
  const v1 = M.leagueView(sv, a), v2 = M.leagueView(sv, a);
  assert.deepEqual(v1.board, v2.board); assert.equal(v1.board.length, 20);
  const sum = (v) => v.board.reduce((x, y) => x + y.pts, 0);
  assert(sum(M.leagueView(sv, b)) > sum(v1));
});
t('a big week moves you up, a played bad week moves you down, a skipped week keeps you', () => {
  const wk = Date.parse('2027-01-06T12:00:00Z'), next = wk + 7 * M.DAY;
  const up = { installSeed: 3, league: { week: M.weekKey(wk), tier: 1, pts: 999 } };
  M.league(up, next); assert.equal(up.league.tier, 2); assert.equal(up.league.last.move, 1); assert.equal(up.league.pts, 0);
  const down = { installSeed: 3, league: { week: M.weekKey(wk), tier: 2, pts: 1 } };
  M.league(down, next); assert.equal(down.league.tier, 1);
  const idle = { installSeed: 3, league: { week: M.weekKey(wk), tier: 2, pts: 0 } };
  M.league(idle, next); assert.equal(idle.league.tier, 2); assert.equal(idle.league.last, null);
  const bronze = { installSeed: 3, league: { week: M.weekKey(wk), tier: 0, pts: 1 } };
  M.league(bronze, next); assert.equal(bronze.league.tier, 0);
});
t('weekly challenge rotates and completes once', () => {
  const a = Date.parse('2027-01-06T12:00:00Z');
  assert.notEqual(M.challengeFor(a).id, M.challengeFor(a + 7 * M.DAY).id);
  const c = M.challengeFor(a); const sv = { installSeed: 1 };
  const winning = { hk: true, won: true, fan: 13, selfDraw: true, concealed: true,
    items: ['Dragon set', 'All Sets of a Kind', 'Your Flower', 'Concealed Hand', 'All Runs', 'Your Seat Wind', 'Mixed One Suit'].map((x) => [x, 1]) };
  assert.equal(M.recordRound(sv, winning, a).challenge.id, c.id);
  assert.equal(M.recordRound(sv, winning, a).challenge, null);
});
t('Lunar New Year event window and double Fortune Deal points', () => {
  assert.equal(M.activeEvent(Date.parse('2027-01-10T00:00:00Z')), null);
  const ev = M.activeEvent(Date.parse('2027-02-01T00:00:00Z'));
  assert.equal(ev.kind, 'lny'); assert(ev.before);
  assert(M.activeEvent(Date.parse('2027-02-20T00:00:00Z')));
  assert.equal(M.activeEvent(Date.parse('2027-02-21T00:00:00Z')), null);
  const sv = { installSeed: 1 }; const now = Date.parse('2027-02-07T12:00:00Z');
  assert.equal(M.recordRound(sv, { hk: true, won: true, fan: 1, daily: true }, now).pts, 24);
  assert.equal(sv.events.lny2027.wins, 1);
  assert(M.newBadges(sv).some((b) => b.id === 'lny'));
});
t('badges are awarded once', () => {
  const sv = { wins: { 5: 1 }, unlocked: 5 };
  const first = M.newBadges(sv).map((b) => b.id);
  assert(first.includes('first') && first.includes('hk1') && first.includes('ladder'));
  assert.equal(M.newBadges(sv).length, 0);
});
t('every fan lesson has a working quiz, checked by the real scoring', () => {
  global.MJ = require('./engine.js');
  const L = require('./lessons.js');
  const names = ['Self-drawn', 'Concealed Hand', 'All Runs', 'Dragon set', 'Your Seat Wind', 'Round Wind', 'No Flowers', 'Your Flower', 'All Sets of a Kind', 'Mixed One Suit', 'Win on Kong Tile', 'Last Tile', 'Full Flower Set', 'Small Three Dragons', 'Pure One Suit', 'Big Three Dragons', 'Small Four Winds', 'All Terminals', 'All Honors', 'Big Four Winds', 'Thirteen Orphans'];
  assert.deepEqual(Object.keys(L.LESSONS).sort(), names.slice().sort());
  for (const [name, l] of Object.entries(L.LESSONS)) {
    if (!l.hand) { assert((l.opts || l.pick.tiles).length === 3, name); continue; }
    assert.equal(l.hand.length, 13, name);
    const q = L.quiz(global.MJ, name, l);
    assert(q && q.opts.length === 3, name);
    q.opts.forEach((o, i) => { const has = !!(o.w && o.w.items.some(([x]) => x === name || / Dragon set$/.test(x) && name === 'Dragon set')); assert.equal(has, i === q.right, name + ' choice ' + i); });
  }
});
t('daily reminder: off by default, one a day at the play hour, skips deals already played', () => {
  const now = new Date(2027, 0, 5, 12, 0).getTime();
  const D = { key: (w) => w.toISOString().slice(0, 10), no: (w) => w.getDate(), streak: 0 };
  assert.deepEqual(M.reminderPlan({}, now, D), []);
  const sv = { remind: { on: true, hour: 23.4 } };
  assert.equal(M.remindHour(sv), 20);
  let plan = M.reminderPlan(sv, now, D);
  assert.equal(plan.length, 7);
  assert(plan.every((r) => new Date(r.at).getHours() === 20 && r.at > now));
  assert.equal(new Set(plan.map((r) => new Date(r.at).getDate())).size, 7);
  sv.daily = { [D.key(new Date(plan[0].at))]: { won: true } };
  plan = M.reminderPlan(sv, now, D);
  assert.equal(plan.length, 6);
  const late = new Date(2027, 0, 5, 21, 0).getTime();
  assert.equal(M.reminderPlan({ remind: { on: true, hour: 19 } }, late, D).length, 6);
  assert(/streak/.test(M.reminderPlan({ remind: { on: true } }, now, Object.assign({}, D, { streak: 3 }))[0].body));
  const s2 = {}; M.notePlayHour(s2, new Date(2027, 0, 5, 8, 0).getTime()); assert.equal(Math.round(s2.remind.hour), 8); assert.equal(M.remindHour(s2), 10);
});
t('today\'s goals: three a day that fit the open tables, a bonus once, a day streak', () => {
  const day1 = new Date(2027, 0, 5, 12).getTime(), day2 = day1 + M.DAY, day4 = day1 + 3 * M.DAY;
  const fresh = { unlocked: 2, played: {}, wins: {} };
  const G = M.goalsToday(fresh, day1);
  assert.equal(G.list.length, 3);
  for (const g of G.list) assert(M.GOALS.find((x) => x.id === g.id).from <= 2, g.id);
  assert.strictEqual(M.goalsToday(fresh, day1), G);
  // the same day gives the same goals to everyone with the same tables open
  assert.deepEqual(M.goalsToday({ unlocked: 2 }, day1).list.map((g) => g.id), G.list.map((g) => g.id));
  // a winning self-drawn round at the first table: play3 moves, win goals finish
  const win = { won: true, selfDraw: true, step: 2 };
  let total = 0;
  for (let i = 0; i < 6; i++) total += M.goalsRecord(fresh, win, day1).bonus;
  assert.equal(total, M.GOAL_BONUS);
  assert(fresh.goals.done);
  assert.equal(M.goalStreak(fresh, day1), 1);
  for (let i = 0; i < 6; i++) M.goalsRecord(fresh, win, day2);
  assert.notEqual(fresh.goals.day, G.day);
  assert.equal(M.goalStreak(fresh, day2), 2);
  assert.equal(M.goalStreak(fresh, day4), 0);
  // later tables bring in their own goals, and "Win at Table N" names the top open table
  const seen = new Set();
  for (let d = 0; d < 120; d++) { const sv = { unlocked: 5 }; for (const g of M.goalsToday(sv, day1 + d * M.DAY).list) { seen.add(g.id); if (g.id === 'top') assert.equal(M.goalText(g), 'Win at Table 4'); } }
  for (const id of ['top', 'daily', 'fan2', 'grab', 'safe2']) assert(seen.has(id), id);
  // a loss never finishes a win goal
  const sv = { unlocked: 3 }; M.goalsToday(sv, day1);
  M.goalsRecord(sv, { won: false, dealtIn: true, step: 3 }, day1);
  for (const g of sv.goals.list) if (/win/i.test(M.goalText(g))) assert.equal(g.n, 0);
});
t('New Year event: UTC window like the App Store card, countdown by the player\'s own calendar', () => {
  const at = (iso) => M.activeEvent(Date.parse(iso));
  assert.equal(at('2027-01-26T23:59:00Z'), null);
  assert.equal(at('2027-01-27T00:00:00Z').id, 'lny2027');
  assert.equal(at('2027-02-20T23:59:00Z').id, 'lny2027');
  assert.equal(at('2027-02-21T00:00:00Z'), null);
  assert.equal(at('2028-01-20T12:00:00Z').id, 'lny2028');
  const { execFileSync } = require('child_process');
  const ask = (tz, iso) => JSON.parse(execFileSync(process.execPath, ['-e', `const M=require(${JSON.stringify(require.resolve('./meta.js'))});const e=M.activeEvent(Date.parse('${iso}'));console.log(JSON.stringify([e.before,e.daysTo]))`], { env: Object.assign({}, process.env, { TZ: tz }) }).toString());
  assert.deepEqual(ask('Asia/Hong_Kong', '2027-02-05T18:00:00Z'), [false, 0]); // 2 AM on New Year's Day in Hong Kong
  assert.deepEqual(ask('America/New_York', '2027-02-06T03:00:00Z'), [true, 1]); // 10 PM New Year's Eve in New York
  assert.deepEqual(ask('America/New_York', '2027-01-27T00:30:00Z'), [true, 11]);
});

t('never two "win N rounds" goals on the same day', () => {
  for (let d = 0; d < 400; d++) for (const unlocked of [2, 3, 5]) {
    const ids = M.goalsToday({ unlocked }, Date.UTC(2027, 0, 1, 12) + d * 864e5).list.map((g) => g.id);
    assert.ok(!(ids.includes('win1') && ids.includes('win2')), ids.join());
    assert.strictEqual(new Set(ids).size, 3);
  }
});
console.log(n + ' meta tests passed');
