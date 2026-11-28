'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const DEFAULT_RTP = 0.95;
const MIN_RTP = 0.90;
const MAX_RTP = 0.99;

function normalizeRtp(value) {
  const raw = String(value ?? '').trim().replace(/%$/, '');
  const percent = Number(raw);
  if (!Number.isFinite(percent) || percent < 90 || percent > 99) {
    throw new RangeError('MINES_RTP_MUST_BE_90_TO_99');
  }
  return Number((percent / 100).toFixed(4));
}
const { buildMineMultiplierTables, getMineMultiplier } = require('./minesMultiplier');

test('Mines RTP accepts percentages from 90 to 99 only', () => {
  assert.equal(normalizeRtp(95), 0.95);
  assert.equal(normalizeRtp('97%'), 0.97);
  assert.equal(normalizeRtp(90), MIN_RTP);
  assert.equal(normalizeRtp(99), MAX_RTP);
  for (const invalid of [89, 99.1, 100, 'abc', '', null]) {
    assert.throws(() => normalizeRtp(invalid));
  }
  assert.equal(DEFAULT_RTP, 0.95);
});

test('each round RTP produces a distinct multiplier schedule', () => {
  const low = buildMineMultiplierTables({ multiplierRtp: 0.90 });
  const high = buildMineMultiplierTables({ multiplierRtp: 0.99 });
  assert.ok(getMineMultiplier(high, 3, 10) > getMineMultiplier(low, 3, 10));
  assert.ok(getMineMultiplier(high, 5, 7) > getMineMultiplier(low, 5, 7));
});
