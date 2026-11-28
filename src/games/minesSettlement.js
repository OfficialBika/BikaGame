'use strict';

// The callback handler claims the round before dispatching an action. Settlement
// must accept that existing claim, while timeout settlement claims it itself.
function claimMinesSettlement(game, alreadyClaimed = false) {
  if (!game || typeof game !== 'object') return false;
  if (alreadyClaimed) return game.processing === true;
  if (game.processing) return false;
  game.processing = true;
  return true;
}

module.exports = { claimMinesSettlement };
