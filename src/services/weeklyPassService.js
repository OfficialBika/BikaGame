'use strict';

const { randomUUID } = require('node:crypto');
const db = require('../config/database');
const users = require('../models/userModel');
const transferLogs = require('./transferLogService');
const ledger = require('./transactionService');

const PRICE = 30;
const REWARD = 600000;
const DAYS = 7;
const DAY_MS = 86400000;
const MYANMAR_OFFSET = 390 * 60000;
const dayNumber = (now = Date.now()) => Math.floor((now + MYANMAR_OFFSET) / DAY_MS);
const buyer = id => ({ userId: { $in: [String(id), Number(id)] } });

function invoicePayload(id) {
  return 'weekly:' + id + ':' + randomUUID();
}

function parsePayload(payload) {
  const match = /^weekly:(\d+):([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/.exec(payload);
  return match && { weekly: true, userId: match[1], stars: PRICE, miniAppId: match[2] };
}

function status(pass, today = dayNumber()) {
  const active = Boolean(pass && pass.start <= today && today < pass.end);
  const day = active ? (today - pass.start) % DAYS + 1 : 0;
  const history = pass?.claimedDays || [];
  const week = Array.from({ length: DAYS }, (_, index) => {
    if (!active || index + 1 > day) return 'upcoming';
    const date = today + index + 1 - day;
    if (date === pass.lastClaim || history.includes(date)) return 'claimed';
    return date === today ? 'today' : 'missed';
  });
  return {
    active, week,
    day,
    daysLeft: active ? pass.end - today : 0,
    claimed: active && pass.lastClaim === today,
    nextReset: (today + 1) * DAY_MS - MYANMAR_OFFSET,
  };
}

async function getStatus(id) {
  const user = await users.collection().findOne(buyer(id), { projection: { weeklyPass: 1 } });
  return status(user?.weeklyPass);
}

async function activate(id, chargeId, payload) {
  if (!chargeId || parsePayload(payload)?.userId !== String(id)) throw new Error('INVALID_WEEKLY_PAYMENT');
  return settleWeek(id, { _id: chargeId, type: 'weekly_pass', stars: PRICE, payload });
}

async function grant(id, ownerId, chatId, messageId) {
  return settleWeek(id, { _id: 'wp-gift:' + chatId + ':' + messageId,
    type: 'weekly_pass_gift', ownerId });
}

async function settleWeek(id, receipt) {
  return db.withRequiredTx(async session => {
    const opts = { session };
    const receipts = db.col('stars_payment_idempotency');
    if (await receipts.findOne({ _id: receipt._id }, opts)) return false;
    const user = await users.collection().findOne(buyer(id), opts);
    if (!user) throw new Error('USER_NOT_FOUND');
    const createdAt = new Date(Date.now());
    const today = dayNumber(createdAt.getTime());
    const pass = user.weeklyPass;
    // Two invoices can settle concurrently. Honor every distinct paid week.
    const next = status(pass, today).active
      ? { ...pass, end: pass.end + DAYS }
      : { start: today, end: today + DAYS };
    await users.collection().updateOne({ _id: user._id }, { $set: { weeklyPass: next } }, opts);
    await receipts.insertOne({ ...receipt, userId: user.userId, createdAt }, opts);
    if (receipt.type === 'weekly_pass_gift') return true;
    const chargeId = receipt._id;
    await transferLogs.enqueue({
      _id: 'weekly_pass:' + chargeId, type: 'weekly_pass_purchase', createdAt,
      toUserId: user.userId, walletAudit: { recipient: transferLogs.userSnapshot(user) },
      meta: {
        stars: PRICE, dailyReward: REWARD, days: DAYS, telegramPaymentChargeId: chargeId,
        startsAt: new Date((next.end - DAYS) * DAY_MS - MYANMAR_OFFSET),
        expiresAt: new Date(next.end * DAY_MS - MYANMAR_OFFSET),
      },
    }, opts);
    return true;
  });
}

async function claim(id) {
  return db.withRequiredTx(async session => {
    const today = dayNumber();
    const user = await users.collection().findOneAndUpdate({
      ...buyer(id), 'weeklyPass.start': { $lte: today }, 'weeklyPass.end': { $gt: today },
      'weeklyPass.lastClaim': { $ne: today },
    }, { $inc: { balance: REWARD }, $push: { 'weeklyPass.claimedDays': { $each: [today], $slice: -7 } }, $set: { 'weeklyPass.lastClaim': today, updatedAt: new Date() } },
    { session, returnDocument: 'after', includeResultMetadata: false });
    if (!user) return { credited: false };
    await ledger.logTx({ type: 'weekly_pass_reward', toUserId: user.userId, amount: REWARD,
      meta: { day: today } }, { session });
    return { credited: true, balance: user.balance };
  });
}

module.exports = { PRICE, invoicePayload, parsePayload, dayNumber, status, getStatus, activate, grant, claim };
