/* The App Store text, checked against Apple's limits and our own rules, in every language. */
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const Sim = require('../game/sim.js'), dir = path.join(__dirname, '../fastlane/metadata');
const LOCALES = 'ar-SA bn-BD ca cs da de-DE el en-AU en-CA en-GB en-US es-ES es-MX fi fr-CA fr-FR gu-IN he hi hr hu id it ja kn-IN ko ml-IN mr-IN ms nl-NL no or-IN pa-IN pl pt-BR pt-PT ro ru sk sl-SI sv ta-IN te-IN th tr uk ur-PK vi zh-Hans zh-Hant'.split(' ');
const read = (l, f) => fs.readFileSync(path.join(dir, l, f + '.txt'), 'utf8').trim(), len = s => [...s].length;
const LIMIT = { name: 30, subtitle: 30, keywords: 100, promotional_text: 170, description: 4000, release_notes: 4000 };

test('every App Store language has all its text, within the limits', () => {
  assert.equal(LOCALES.length, 50);
  for (const l of LOCALES) {
    for (const f in LIMIT) { const n = len(read(l, f)); assert.ok(n > 0 && n <= LIMIT[f], `${l} ${f}: ${n} of ${LIMIT[f]}`); }
    for (const f of ['support_url', 'privacy_url', 'marketing_url']) assert.equal(read(l, f), read('en-US', f), `${l} ${f}`);
  }
});

test('keywords waste nothing and name no other game', () => {
  for (const l of LOCALES) {
    const words = read(l, 'keywords').split(','), seen = new Set(), top = `${read(l, 'name')} ${read(l, 'subtitle')}`.toLowerCase().split(/[\s,.:&]+/);
    for (const w of words) {
      assert.equal(w, w.trim(), `${l}: space around "${w}"`); const k = w.toLowerCase();
      assert.ok(k && !seen.has(k), `${l}: "${w}" twice`); seen.add(k); assert.ok(!top.includes(k), `${l}: "${w}" is already in the name or subtitle`);
    }
  }
});

test('the listing keeps to our rules', () => {
  const creatures = Object.keys(Sim.UNITS).filter(k => !Sim.UNITS[k].boss && k !== 'breakwater' && k !== 'bare').length, charms = Object.keys(Sim.run.CHARMS).length;
  for (const l of LOCALES) {
    const all = Object.keys(LIMIT).map(f => read(l, f)).join('\n'), d = read(l, 'description');
    assert.ok(!/age of (war|empires)|\baoe\b|\bcrab (war|champions|god)\b|king of crabs|rise of crabs/i.test(all), `${l} names another game`);
    assert.ok(!/[★☆<>]|\p{Extended_Pictographic}/u.test(all), `${l} has a sign App Store Connect turns away`);
    assert.ok(d.includes(String(creatures)) && d.includes(String(charms)), `${l}: ${creatures} creatures and ${charms} charms`);
    assert.ok(!/free|gratis|kostenlos|gratuit/i.test(read(l, 'subtitle')), `${l}: price word in the subtitle`);
  }
});
