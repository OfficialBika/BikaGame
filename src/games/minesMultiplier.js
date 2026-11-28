'use strict';

function buildMineMultiplierTable({
  boardSize = 5,
  mineCount,
  firstSafeFreePicks = 1,
  multiplierRtp = 0.95,
} = {}) {
  const totalCells = Number(boardSize) ** 2;
  const mines = Number(mineCount);
  const safeCells = totalCells - mines;
  const freePicks = Math.max(0, Math.min(safeCells, Number(firstSafeFreePicks) || 0));
  const rtp = Math.max(0.90, Math.min(0.99, Number(multiplierRtp) || 0.95));

  if (!Number.isInteger(totalCells) || totalCells < 2 ||
      !Number.isInteger(mines) || mines < 1 || mines >= totalCells) {
    throw new RangeError('Invalid Mines board configuration');
  }

  const table = [1.00];
  let survivalProbability = 1;

  for (let opened = 1; opened <= safeCells; opened += 1) {
    if (opened <= freePicks) {
      // Display a small increase even on the guaranteed first safe tile.
      // Cash Out remains locked until the configured minimum number of picks.
      table[opened] = Number((1 + opened * 0.01).toFixed(2));
      continue;
    }

    const paidPickIndex = opened - freePicks - 1;
    const remainingCells = totalCells - freePicks - paidPickIndex;
    const remainingSafe = safeCells - freePicks - paidPickIndex;
    survivalProbability *= remainingSafe / remainingCells;

    const rawMultiplier = rtp / survivalProbability;
    if (!Number.isFinite(rawMultiplier) || rawMultiplier <= 0) {
      throw new RangeError('Mines multiplier is outside the supported numeric range');
    }

    table[opened] = Math.floor(rawMultiplier * 100) / 100;
  }

  return table;
}

function buildMineMultiplierTables({
  boardSize = 5,
  mineCounts = [3, 5, 7, 9, 10],
  firstSafeFreePicks = 1,
  multiplierRtp = 0.95,
} = {}) {
  return Object.fromEntries(mineCounts.map((mineCount) => [
    Number(mineCount),
    buildMineMultiplierTable({ boardSize, mineCount, firstSafeFreePicks, multiplierRtp }),
  ]));
}

function getMineMultiplier(tables, safeOpened, mineCount) {
  const table = tables?.[Number(mineCount)];
  const index = Math.max(0, Math.min((table?.length || 1) - 1, Number(safeOpened) || 0));
  return Number(table?.[index] ?? 1);
}

module.exports = {
  buildMineMultiplierTable,
  buildMineMultiplierTables,
  getMineMultiplier,
};
