const test = require('node:test');
const assert = require('node:assert/strict');
const Native = require('../www/js/native.js');

const DAY = 86400000, NOW = 1_800_000_000_000;

test('rating ask waits for a happy season after 3 finished seasons', () => {
  assert.equal(Native.ratingDue(null, 2, true, NOW), false);
  assert.equal(Native.ratingDue(null, 3, false, NOW), false);
  assert.equal(Native.ratingDue(null, 3, true, NOW), true);
});

test('rating ask is capped at 3 and spaced 60 days apart', () => {
  assert.equal(Native.ratingDue({ count: 1, last: NOW - 59 * DAY }, 9, true, NOW), false);
  assert.equal(Native.ratingDue({ count: 1, last: NOW - 60 * DAY }, 9, true, NOW), true);
  assert.equal(Native.ratingDue({ count: 3, last: 0 }, 9, true, NOW), false);
  assert.equal(Native.ratingDue('junk', 9, true, NOW), true);
});

test('in a browser the rating request quietly does nothing', () => {
  assert.equal(Native.native, false);
  assert.doesNotThrow(() => Native.requestReview());
});
