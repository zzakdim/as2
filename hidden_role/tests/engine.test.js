// Run: node hidden_role/tests/engine.test.js
const assert = require('assert');
const E = require('../game/engine.js'), R = require('../game/rules.js'), T = require('../game/theme.js'), { play } = require('../tools/sim.js'), { Room, GRACE_MS } = require('../game/hub.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('  ✓', name); };
const ready = (S) => { for (let p = 0; p < S.n; p++) E.act(S, p, { type: 'ready' }); };
const pointAll = (S, to) => { for (let p = 0; p < S.n; p++) assert.strictEqual(E.act(S, p, { type: 'point', to: p === to ? (to + 1) % S.n : to }), null); };
const toTalk = (S, to = 0) => { ready(S); pointAll(S, to); E.act(S, to, { type: 'burn', i: 0 }); };

t('same seed, same game', () => assert.strictEqual(JSON.stringify(play(7, {}, 5)), JSON.stringify(play(7, {}, 5))));
t('role counts for every table size', () => {
  for (let k = 5; k <= 10; k++) { const S = E.newGame({ n: k, rules: {}, seed: k }); const c = (x) => S.roles.filter((r) => r === x).length; assert.strictEqual(c('leader'), 1); assert.strictEqual(c('friend'), S.rules.friends); assert.ok(c('loyal') > c('friend') + 1); }
});
t('views never leak: roles, letters, burned letters and the witness', () => {
  const S = E.newGame({ n: 7, rules: {}, seed: 3 });
  for (let p = 0; p < 7; p++) {
    const v = E.view(S, p), known = Object.keys(v.known).length;
    assert.strictEqual(known, S.roles[p] === 'friend' ? 3 : 1);
    assert.ok(!('roles' in v) && !('deck' in v));
  }
  ready(S); pointAll(S, 2);
  for (let p = 0; p < 7; p++) assert.strictEqual(!!E.view(S, p).letters, p === 2);
  E.act(S, 2, { type: 'burn', i: 0 });
  for (let p = 0; p < 7; p++) { const h = E.view(S, p).history[0]; assert.strictEqual('witness' in h, p === S.witness); assert.strictEqual('burnt' in h, p === S.witness); assert.strictEqual(!!h.seen, p === 2); }
});
t('pointing is hidden until everyone has pointed', () => {
  const S = E.newGame({ n: 5, rules: {}, seed: 1 }); ready(S);
  E.act(S, 0, { type: 'point', to: 3 });
  assert.ok(!JSON.stringify(E.view(S, 1)).includes('"0":3'));
  assert.strictEqual(E.act(S, 0, { type: 'point', to: 2 }), 'already pointed');
});
t('naming the right friends wins, the wrong ones loses, and not before enough eagles', () => {
  for (const right of [true, false]) {
    const S = E.newGame({ n: 7, rules: { unmaskAt: 1, eagles: 80 }, seed: 11 }), L = S.roles.indexOf('leader');
    const friends = S.roles.map((r, i) => (r === 'friend' ? i : -1)).filter((i) => i >= 0), loyal = S.roles.indexOf('loyal');
    ready(S);
    assert.strictEqual(E.act(S, L, { type: 'unmask', names: friends }), 'not now');
    pointAll(S, 0); E.act(S, 0, { type: 'burn', i: Math.max(0, S.letters.indexOf('crown')) });
    assert.strictEqual(S.history[0].letter, 'eagle');
    assert.strictEqual(E.act(S, loyal, { type: 'unmask', names: friends }), 'not now');
    assert.strictEqual(E.act(S, L, { type: 'unmask', names: right ? friends : [friends[0], loyal] }), null);
    assert.strictEqual(S.result.winner, right ? 'secret' : 'loyal');
  }
});
t('arresting Napoleon wins; a wrong arrest uses a warrant and bars the player from Keeper', () => {
  const S = E.newGame({ n: 7, rules: {}, seed: 4 }), L = S.roles.indexOf('leader'), x = S.roles.indexOf('loyal');
  toTalk(S); const w = S.warrants;
  const vote = (by, to) => { assert.strictEqual(E.act(S, by, { type: 'accuse', to }), null); for (let p = 0; p < 7; p++) if (p !== by) E.act(S, p, { type: 'vote', yes: true }); };
  vote((x + 1) % 7, x); assert.strictEqual(S.warrants, w - 1); assert.strictEqual(S.phase, 'talk'); assert.ok(S.arrested[x]);
  vote((L + 1) % 7 === (x + 1) % 7 ? (L + 2) % 7 : (L + 1) % 7, L); assert.strictEqual(S.result.why, 'arrest'); assert.strictEqual(S.result.winner, 'loyal');
});
t('letters can pass through several hands', () => {
  const S = E.newGame({ n: 6, rules: { hands: 3 }, seed: 2 }); assert.strictEqual(S.rules.dealt, 4);
  ready(S); pointAll(S, 0);
  assert.strictEqual(E.act(S, 0, { type: 'burn', i: 0 }), 'pick who gets the rest');
  E.act(S, 0, { type: 'burn', i: 0, to: 1 }); assert.strictEqual(E.view(S, 1).letters.length, 3);
  E.act(S, 1, { type: 'burn', i: 0, to: 2 }); E.act(S, 2, { type: 'burn', i: 0 });
  assert.strictEqual(S.phase, 'talk'); assert.strictEqual(S.history[0].burnt.length, 3); assert.ok(![0, 1, 2].includes(S.witness));
});
t('impossible rule mixes are fixed and explained', () => {
  const c = R.clean({ leaderKnows: true, rounds: 0, hands: 3, dealt: 2, bogus: 1, warrants: 99 });
  assert.strictEqual(c.rules.unmaskAt, 0); assert.strictEqual(c.rules.eaglesToWin, 5); assert.strictEqual(c.rules.crownsToWin, 5); assert.strictEqual(c.rules.dealt, 4); assert.strictEqual(c.rules.warrants, 'auto'); assert.ok(!('bogus' in c.rules));
  c.notes.forEach((x) => assert.ok(T.notes[x], x));
});
t('600 random house-rule tables all finish, and describe themselves', () => {
  const r = { rng: 9 };
  for (let i = 0; i < 600; i++) {
    const rules = {}; for (const s of R.SETTINGS) if (E.rand(r) < 0.5) rules[s.key] = s.values[Math.floor(E.rand(r) * s.values.length)];
    const k = 5 + (i % 6), S = play(k, rules, i); assert.ok(S.result.winner);
    const text = JSON.stringify(T.describe(S.rules, k)); assert.ok(!/undefined|null|auto|NaN/.test(text), text);
    assert.ok(T.endings[S.result.why]);
  }
});
t('junk actions never throw', () => {
  const r = { rng: 3 }, junk = [null, 1, {}, { type: 'point' }, { type: 'point', to: '0' }, { type: 'point', to: 1e9 }, { type: 'burn', i: -1 }, { type: 'claim', kind: 'keeper', letters: 'eagle' }, { type: 'claim', kind: 'witness', letters: [{}] }, { type: 'unmask', names: 5 }, { type: 'unmask' }, { type: 'accuse' }, { type: 'vote', yes: 'x' }, { type: '__proto__' }];
  const S = E.newGame({ n: 5, rules: {}, seed: 1 });
  for (let i = 0; i < 3000 && S.phase !== 'over'; i++) { E.act(S, Math.floor(E.rand(r) * 7) - 1, junk[i % junk.length]); if (i % 40 === 0) E.timeout(S); }
});

// ---- rooms ----
const sock = () => ({ out: [], closed: false, send(m) { this.out.push(JSON.parse(m)); }, close() { this.closed = true; }, get last() { return this.out[this.out.length - 1]; } });
const mk = () => { const c = { t: 0 }; const r = new Room({ seed: 5, now: () => c.t, code: 'ABCD', botMs: [10, 20] }); r.run = (ms) => { for (let i = 0; i < ms; i += 50) { c.t += 50; r.tick(); } }; return r; };
const say = (r, s, m) => r.message(s, JSON.stringify(m));
t('only the host sets rules and starts; empty seats become bots', () => {
  const r = mk(), a = sock(), b = sock();
  r.join(a, { token: 'aaaaaaaa', name: 'Lin' }); r.join(b, { token: 'bbbbbbbb', name: 'lin' });
  assert.strictEqual(b.last.people[1].name, 'lin 2');
  say(r, b, { t: 'setup', size: 5 }); assert.strictEqual(r.size, 7); say(r, b, { t: 'start' }); assert.ok(!r.game);
  say(r, a, { t: 'setup', size: 6, rules: { talk: 60 } }); say(r, a, { t: 'start' });
  assert.strictEqual(r.game.n, 6); assert.strictEqual(a.last.bots.filter(Boolean).length, 4); assert.strictEqual(b.last.game.you, 1);
});
t('a dropped player gets the same seat back, and a bot covers after the grace time', () => {
  const r = mk(), a = sock(), b = sock();
  r.join(a, { token: 'aaaaaaaa', name: 'A' }); r.join(b, { token: 'bbbbbbbb', name: 'B' }); say(r, a, { t: 'start' });
  r.leave(b); r.run(1000); assert.strictEqual(r.game.phase, 'roles'); say(r, a, { t: 'act', a: { type: 'ready' } });
  r.run(GRACE_MS + 500); assert.notStrictEqual(r.game.phase, 'roles');
  const b2 = sock(); r.join(b2, { token: 'bbbbbbbb', name: 'B' }); assert.strictEqual(b2.last.game.you, 1); assert.ok(!r.isBot(1));
});
t('someone who arrives mid-game watches, then gets dealt in', () => {
  const r = mk(), a = sock(), c = sock();
  r.join(a, { token: 'aaaaaaaa', name: 'A' }); say(r, a, { t: 'start' }); r.join(c, { token: 'cccccccc', name: 'C' });
  assert.strictEqual(c.last.watching, true); assert.strictEqual(c.last.game, null);
  r.game.phase = 'over'; r.game.result = { winner: 'loyal', why: 'rounds' }; say(r, a, { t: 'start' }); assert.strictEqual(c.last.game.you, 1);
});
t('with a talk timer, a table of idle phones still finishes', () => {
  const r = mk(), a = sock(); r.join(a, { token: 'aaaaaaaa', name: 'A' });
  say(r, a, { t: 'setup', rules: { talk: 60 } }); say(r, a, { t: 'start' }); say(r, a, { t: 'act', a: { type: 'ready' } });
  r.run(3600000); assert.strictEqual(r.game.phase, 'over');
});
console.log(n + ' passed');
