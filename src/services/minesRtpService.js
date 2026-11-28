'use strict';

const { getDb } = require('../config/database');

const CONFIG_KEY = 'mines_game_rtp';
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

function getCollection() {
  return getDb().collection('config');
}

async function getMinesRtp() {
  const doc = await getCollection().findOne({ key: CONFIG_KEY });
  const stored = Number(doc?.value);
  if (Number.isFinite(stored) && stored >= MIN_RTP && stored <= MAX_RTP) {
    return stored;
  }
  return DEFAULT_RTP;
}

async function setMinesRtp(value, updatedBy) {
  const rtp = normalizeRtp(value);
  const now = new Date();
  await getCollection().updateOne(
    { key: CONFIG_KEY },
    {
      $set: {
        key: CONFIG_KEY,
        value: rtp,
        updatedBy: updatedBy == null ? null : Number(updatedBy),
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
    },
    { upsert: true },
  );
  return rtp;
}

module.exports = { DEFAULT_RTP, MIN_RTP, MAX_RTP, normalizeRtp, getMinesRtp, setMinesRtp };
