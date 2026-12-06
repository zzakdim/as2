const test = require('node:test');
const assert = require('node:assert');
const Exp = require('../www/js/experiments.js');

const ids = Array.from({ length: 20000 }, (_, i) => `install-${i}-${(i * 2654435761) >>> 0}`);

test('a player always lands in the same variant', () => {
  const def = { variants: { a: 1, b: 2 } };
  ids.slice(0, 200).forEach((id) => assert.strictEqual(Exp.bucket(id, 'x', def), Exp.bucket(id, 'x', def)));
});

test('variants split players evenly, or by weight', () => {
  const count = (def) => { const c = {}; ids.forEach((id) => { const v = Exp.bucket(id, 'split', def); c[v] = (c[v] || 0) + 1; }); return c; };
  const even = count({ variants: { a: 0, b: 0 } });
  assert.ok(Math.abs(even.a / ids.length - 0.5) < 0.02, JSON.stringify(even));
  const three = count({ variants: { a: 0, b: 0, c: 0 } });
  Object.values(three).forEach((n) => assert.ok(Math.abs(n / ids.length - 1 / 3) < 0.02, JSON.stringify(three)));
  const weighted = count({ variants: { a: 0, b: 0 }, weights: { a: 9, b: 1 } });
  assert.ok(Math.abs(weighted.b / ids.length - 0.1) < 0.015, JSON.stringify(weighted));
});

test('different experiments split players independently', () => {
  const def = { variants: { a: 0, b: 0 } };
  let both = 0;
  ids.forEach((id) => { if (Exp.bucket(id, 'one', def) === 'a' && Exp.bucket(id, 'two', def) === 'a') both++; });
  assert.ok(Math.abs(both / ids.length - 0.25) < 0.02, String(both));
});

test('start dates, winners and dev overrides', () => {
  const defs = { late: { variants: { control: 1, b: 2 }, start: '2030-01-01' }, done: { variants: { control: 1, b: 2 }, winner: 'b' }, open: { variants: { control: 1, b: 2 } } };
  const events = [];
  const exp = Exp.create({ id: 'abc', since: Date.parse('2026-01-01'), defs, track: (e, p) => events.push([e, p]) });
  assert.strictEqual(exp.value('late'), 1); // installed before the test began: control, not counted
  assert.strictEqual(exp.value('done'), 2);
  exp.value('open'); exp.value('open');
  assert.deepStrictEqual(events.map((e) => e[1].experiment), ['open']); // one exposure per session
  assert.deepStrictEqual(Object.keys(exp.tags()), ['exp_open']);
  const forced = Exp.create({ id: 'abc', since: 0, defs, forced: () => ({ late: 'b', open: 'nope' }) });
  assert.strictEqual(forced.variant('late'), 'b');
  assert.strictEqual(forced.variant('open'), Exp.bucket('abc', 'open', defs.open)); // unknown variant ignored
});

test('every live experiment starts with its control and has values for each variant', () => {
  Object.entries(Exp.EXPERIMENTS).forEach(([name, def]) => {
    const names = Object.keys(def.variants);
    assert.ok(names.length >= 2, name);
    assert.strictEqual(names[0], 'control', name);
    if (def.winner) assert.ok(names.includes(def.winner), name);
    if (def.start) assert.ok(!Number.isNaN(Date.parse(def.start)), name);
  });
});
