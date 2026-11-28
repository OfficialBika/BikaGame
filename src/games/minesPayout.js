'use strict';

function capMinePayout({ ownerBalance, rawPayout, bet, capPercent = 0.10 } = {}) {
  const balance = Math.floor(Number(ownerBalance));
  const stake = Math.floor(Number(bet));
  const payout = Math.floor(Number(rawPayout));
  const percent = Number(capPercent);

  if (!Number.isSafeInteger(balance) || balance < 0) {
    throw new RangeError('MINES_TREASURY_BALANCE_INVALID');
  }
  if (!Number.isSafeInteger(stake) || stake <= 0) {
    throw new RangeError('MINES_BET_INVALID');
  }
  if (!Number.isSafeInteger(payout) || payout < stake) {
    throw new RangeError('MINES_RAW_PAYOUT_INVALID');
  }
  if (!Number.isFinite(percent) || percent <= 0 || percent > 1) {
    throw new RangeError('MINES_PAYOUT_CAP_INVALID');
  }
  if (balance < stake) {
    throw new RangeError('MINES_TREASURY_CANNOT_COVER_STAKE');
  }

  // The exposure cap limits winnings, but must never make a voluntary cashout
  // return less than the player's original stake. Treasury balance is still
  // the hard upper bound, so this cannot authorize an unfunded payout.
  const exposureCap = Math.floor(balance * percent);
  const maxAllowed = Math.min(balance, Math.max(stake, exposureCap));
  return Math.min(payout, maxAllowed);
}

module.exports = { capMinePayout };
