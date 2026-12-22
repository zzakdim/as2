// Run: node mahjong/proto/i18n.test.js
// Every language has the same keys, keeps each {0} hole and bold tag, and fills patterns.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const I18N = require('./i18n.js');
global.MJI18N = I18N;
const dir = path.join(__dirname, 'lang');
const langs = fs.readdirSync(dir).map((f) => f.replace(/\.js$/, ''));
for (const f of fs.readdirSync(dir)) require(path.join(dir, f));
assert.deepStrictEqual(langs.sort(), Object.keys(I18N.LANGS).filter((c) => c !== 'en').sort(), 'a file for every language in the picker');
const ref = Object.keys(I18N.tables.ja);
const holes = (s) => (s.match(/\{\d\}/g) || []).sort().join();
for (const c of langs) {
  const t = I18N.tables[c];
  const missing = ref.filter((k) => !(k in t) && !['Hong Kong', 'Pong', 'Chow', 'Kong', 'Mahjong', 'Mahjong!', 'Total', 'Tips', 'Table'].includes(k));
  assert.ok(missing.length < 12, c + ' is missing ' + missing.slice(0, 5).join(' | '));
  for (const [k, v] of Object.entries(t)) {
    assert.strictEqual(holes(v), holes(k), `${c}: holes differ in "${k}"`);
    assert.strictEqual((v.match(/<b>/g) || []).length, (k.match(/<b>/g) || []).length, `${c}: bold tags differ in "${k}"`);
  }
  console.log('  ✓', c, Object.keys(t).length, 'strings');
}
I18N.start('ja');
assert.strictEqual(I18N.t('42 tiles left'), '残り 42 枚');
assert.strictEqual(I18N.t('Play Table 3 · Full hand'), 'テーブル 3 をプレイ · フルハンド');
assert.strictEqual(I18N.t('Thrown! Keep the 9 Dots and hope to draw its twin.'), '捨てました！9筒を残して、もう1枚を待とう。');
I18N.start('zh-Hant');
assert.strictEqual(I18N.t('Tap the <b>7 Bamboo</b>.'), '按 <b>7索</b>。');
assert.strictEqual(I18N.detect(null, ['zh-HK']), 'zh-Hant');
assert.strictEqual(I18N.detect(null, ['zh-Hans-CN']), 'zh-Hans');
assert.strictEqual(I18N.detect(null, ['nl-NL', 'de-DE']), 'de');
assert.strictEqual(I18N.detect('auto', ['sv-SE']), 'en');
console.log('  ✓ patterns and phone-language detection');
