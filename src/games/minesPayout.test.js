'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { capMinePayout } = require('./minesPayout');

test('cashout exposure cap never reduces a payout below the original stake', () => {
  assert.equal(capMinePayout({ ownerBalance: 1000, rawPayout: 1500, bet: 100, capPercent: 0.10 }), 100);
  assert.equal(capMinePayout({ ownerBalance: 500, rawPayout: 700, bet: 100, capPercent: 0.10 }), 100);
});

test('cashout can pay the full calculated amount when the exposure cap allows it', () => {
  assert.equal(capMinePayout({ ownerBalance: 10000, rawPayout: 1500, bet: 100, capPercent: 0.10 }), 1000);
  assert.equal(capMinePayout({ ownerBalance: 100000, rawPayout: 1500, bet: 100, capPercent: 0.10 }), 1500);
});

test('cashout never exceeds the actual treasury balance', () => {
  assert.equal(capMinePayout({ ownerBalance: 100, rawPayout: 1500, bet: 100, capPercent: 0.90 }), 100);
});

test('cashout refuses to report success when treasury cannot return the stake', () => {
  assert.throws(
    () => capMinePayout({ ownerBalance: 99, rawPayout: 150, bet: 100, capPercent: 0.10 }),
    /MINES_TREASURY_CANNOT_COVER_STAKE/,
  );
});

test('invalid payout inputs are rejected', () => {
  assert.throws(() => capMinePayout({ ownerBalance: NaN, rawPayout: 150, bet: 100 }), /MINES_TREASURY_BALANCE_INVALID/);
  assert.throws(() => capMinePayout({ ownerBalance: 1000, rawPayout: 99, bet: 100 }), /MINES_RAW_PAYOUT_INVALID/);
});
