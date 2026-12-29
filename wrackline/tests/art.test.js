const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const Sim = require('../game/sim.js');
/* Just enough of a browser for the art to draw itself into. */
function load() {
  const pen = c => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData(im) { c.pixels = im.data; }, drawImage() {}, fillRect() {} });
  const window = {}, document = { createElement: () => { const c = {}; c.getContext = () => c.pen || (c.pen = pen(c)); return c; } };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../game/art.js'), 'utf8'), { window, document }); return window.Art;
}

/* A creature that can't be drawn stops the whole picture while the fight runs on. A big Sponge Crab once did. */
test('every creature draws in every pose, at every size a charm can make it', () => {
  const Art = load(), types = Object.keys(Sim.UNITS);
  for (const type of types) for (const k of [1, 1.1, 1.25, 1.3, 1.5, 1.7, 2, 2.2, 2.6]) for (const side of [0, 1]) for (let f = 0; f < 6; f++) for (const flip of [false, true]) {
    const c = Art.sprite(type, side, f, flip, false, k); Art.rim(type, side, f, flip, k, '#ffffff');
    assert.ok(c.pixels.some(v => v), `${type} at ${k} came out empty`);
  }
  for (const boss of Object.keys(Sim.BOSS)) for (let f = 0; f < 6; f++) Art.sprite('b' + boss, 1, f);
});

/* The wall marks where attackers stop, so it has to span the whole lane and draw at every stage of damage. */
test('the wall in front of each castle covers the lane', () => {
  const Art = load();
  for (const side of [0, 1]) for (const hurt of [0, 1, 3]) {
    const c = Art.wall(side, hurt), solid = x => { for (let y = 0; y < c.height; y++) if (c.pixels[(y * c.width + x) * 4 + 3]) return true; return false; };
    for (let x = Sim.LANE.x0; x <= Sim.LANE.x1; x++) assert.ok(solid(x - Sim.LANE.cx + 62), `gap in the wall at ${x}`);
  }
});
