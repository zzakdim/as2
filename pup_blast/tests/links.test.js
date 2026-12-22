const test = require('node:test');
const assert = require('node:assert');
const Links = require('../www/js/links.js');

test('pupblast:// links pick a screen; unknown places go home, other links are ignored', () => {
  assert.strictEqual(Links.route('pupblast://event'), 'event');
  assert.strictEqual(Links.route('pupblast:///event'), 'event');
  assert.strictEqual(Links.route('PUPBLAST://Event/winter2026?src=appstore'), 'event');
  assert.strictEqual(Links.route('pupblast://open/dig'), 'dig');
  assert.strictEqual(Links.route('pupblast://gacha'), 'dig');
  assert.strictEqual(Links.route('pupblast://kennel'), 'kennel');
  assert.strictEqual(Links.route('pupblast://levels'), 'play');
  assert.strictEqual(Links.route('pupblast://'), 'home');
  assert.strictEqual(Links.route('pupblast://settings/reset'), 'home');
  assert.strictEqual(Links.route('https://example.com/event'), null);
  assert.strictEqual(Links.route(undefined), null);
});

test('listen takes the launch link, then one more for each "open"', async () => {
  const queue = ['pupblast://event', null, 'pupblast://kennel'];
  let onOpen = null;
  const plugin = { take: async () => { const u = queue.shift(); return u ? { url: u } : {}; }, addListener: (n, fn) => { assert.strictEqual(n, 'open'); onOpen = fn; } };
  const seen = [];
  Links.listen(plugin, (to) => seen.push(to));
  await new Promise((r) => setTimeout(r, 0));
  assert.deepStrictEqual(seen, ['event']);
  onOpen(); await new Promise((r) => setTimeout(r, 0));
  onOpen(); await new Promise((r) => setTimeout(r, 0));
  assert.deepStrictEqual(seen, ['event', 'kennel']);
  Links.listen(null, () => assert.fail('no plugin, no links'));
});
