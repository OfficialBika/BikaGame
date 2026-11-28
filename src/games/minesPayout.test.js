'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { capMinePayout } = require('./minesPayout');
const fs = require('node:fs');
const path = require('node:path');

test('Mines payout cap honors the existing treasury exposure percentage', () => {
  assert.equal(capMinePayout({ ownerBalance: 1000, rawPayout: 1500, capPercent: 0.10 }), 100);
  assert.equal(capMinePayout({ ownerBalance: 500, rawPayout: 700, capPercent: 0.10 }), 50);
  assert.equal(capMinePayout({ ownerBalance: 10000, rawPayout: 1500, capPercent: 0.10 }), 1000);
});

test('Mines payout cap never exceeds available treasury balance', () => {
  assert.equal(capMinePayout({ ownerBalance: 100, rawPayout: 1500, capPercent: 0.90 }), 90);
});

test('missing or unusable treasury balance cannot create a false cashout success', () => {
  assert.throws(() => capMinePayout({ ownerBalance: undefined, rawPayout: 1500, capPercent: 0.10 }), /MINES_TREASURY_PAYOUT_UNAVAILABLE/);
  assert.throws(() => capMinePayout({ ownerBalance: 5, rawPayout: 1500, capPercent: 0.10 }), /MINES_TREASURY_PAYOUT_UNAVAILABLE/);
});

test('invalid treasury and cap inputs are rejected', () => {
  assert.throws(() => capMinePayout({ ownerBalance: Infinity, rawPayout: 150 }), /MINES_TREASURY_BALANCE_INVALID/);
  assert.throws(() => capMinePayout({ ownerBalance: 1000, rawPayout: 150, capPercent: 0 }), /MINES_PAYOUT_CAP_INVALID/);
});

test('Mines command imports the treasury reader used by cashout settlement', () => {
  const minesSource = fs.readFileSync(path.join(__dirname, '..', 'commands', 'games', 'mines.js'), 'utf8');
  assert.match(minesSource, /const \{ getTreasury \} = require\('\.\.\/\.\.\/services\/treasuryService'\);/);
  assert.match(minesSource, /const treasury = await getTreasury\(\);/);
});
