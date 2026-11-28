'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildMineMultiplierTables,
  getMineMultiplier,
} = require('./minesMultiplier');

const MINE_COUNTS = [3, 5, 7, 9, 10];

test('each mine count has its own increasing multiplier table', () => {
  const tables = buildMineMultiplierTables({
    boardSize: 5,
    mineCounts: MINE_COUNTS,
    firstSafeFreePicks: 1,
    multiplierRtp: 0.95,
  });

  for (const mineCount of MINE_COUNTS) {
    const table = tables[mineCount];
    const safeCells = 25 - mineCount;
    assert.equal(table.length, safeCells + 1);
    assert.equal(table[0], 1);
    assert.equal(table[1], 1.01);

    for (let opened = 2; opened <= safeCells; opened += 1) {
      assert.ok(
        table[opened] > table[opened - 1],
        `Mine ${mineCount}: multiplier must rise at safe pick ${opened}; got ${table[opened - 1]} -> ${table[opened]}`,
      );
    }
  }
});

test('early multipliers rise immediately instead of staying at x1.01', () => {
  const tables = buildMineMultiplierTables({ mineCounts: MINE_COUNTS });
  for (const mineCount of MINE_COUNTS) {
    assert.ok(getMineMultiplier(tables, 2, mineCount) > 1.01);
    assert.ok(getMineMultiplier(tables, 3, mineCount) > getMineMultiplier(tables, 2, mineCount));
    assert.ok(getMineMultiplier(tables, 4, mineCount) > getMineMultiplier(tables, 3, mineCount));
  }
});

test('multiplier is not capped at x5', () => {
  const tables = buildMineMultiplierTables({ mineCounts: MINE_COUNTS });
  assert.ok(getMineMultiplier(tables, 7, 10) > 5);
  assert.ok(getMineMultiplier(tables, 7, 9) > 5);
});
