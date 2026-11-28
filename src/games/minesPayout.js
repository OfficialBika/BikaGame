'use strict';

function capMinePayout({ ownerBalance, rawPayout, capPercent = 0.10 } = {}) {
  const balance = Math.max(0, Math.floor(Number(ownerBalance || 0)));
  if (!Number.isSafeInteger(balance)) {
    throw new RangeError('MINES_TREASURY_BALANCE_INVALID');
  }
  const percent = Number(capPercent);
  if (!Number.isFinite(percent) || percent <= 0 || percent > 1) {
    throw new RangeError('MINES_PAYOUT_CAP_INVALID');
  }

  // Preserve the existing Mines treasury exposure policy exactly.
  const maxByCap = Math.floor(balance * percent);
  const maxAllowed = Math.max(0, Math.min(balance, maxByCap, Number.MAX_SAFE_INTEGER));
  if (maxAllowed <= 0) {
    throw new RangeError('MINES_TREASURY_PAYOUT_UNAVAILABLE');
  }
  const normalizedPayout = Math.max(0, Math.floor(Number(rawPayout) || 0));
  return Math.min(normalizedPayout, maxAllowed);
}

module.exports = { capMinePayout };
