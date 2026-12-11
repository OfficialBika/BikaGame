import { reconcileEventMarketsOnUpdate } from '../lib/eventMarkets.js';
import { reconcileTwoDOnUpdate } from '../lib/twoD.js';
export default async function () {
  try { await reconcileEventMarketsOnUpdate(); }
  finally { await reconcileTwoDOnUpdate({}); }
}
