'use strict';

const users = require('../models/userModel');
const weekly = require('./weeklyPassService');
const { localizeForUser } = require('./i18nService');
const logger = require('../utils/logger');

const INTERVAL_MS = 30000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
let timer = null;
let running = null;
let stopped = true;

function eligibleFilter(today) {
  return {
    'weeklyPass.start': { $lte: today },
    'weeklyPass.end': { $gt: today },
    'weeklyPass.lastClaim': { $ne: today },
    weeklyPassReminderDay: { $ne: today },
  };
}

function reminderMessage(pass, today, url) {
  const state = weekly.status(pass, today);
  if (!state.active || state.claimed) return null;
  return {
    text: [
      '🎁 <b>Weekly Bal Pass</b>',
      '━━━━━━━━━━━━━━━━',
      '📅 Day: <b>' + state.day + '/7</b>',
      '💰 Daily reward: <b>600,000 Bal</b>',
      '⏳ Days remaining: <b>' + state.daysLeft + '</b>',
      '',
      'ယနေ့ Weekly Bal Pass Reward ကို Mini App ထဲတွင် ဝင်ယူနိုင်ပါပြီ။',
    ].join('\n'),
    options: {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{
        text: '🎮 Open Bika Game App', style: 'success', web_app: { url },
      }]] },
    },
  };
}

async function runOnce(bot, url, { collection = users.collection(), now = Date.now,
  pause = sleep, localize = localizeForUser, shouldContinue = () => true } = {}) {
  if (!/^https:\/\//i.test(String(url))) return 0;
  const today = weekly.dayNumber(now());
  let sent = 0;
  const cursor = collection.find(eligibleFilter(today), { projection: { userId: 1, weeklyPass: 1 } });
  try {
    for await (const user of cursor) {
      if (!shouldContinue() || weekly.dayNumber(now()) !== today) break;
      if (!/^\d+$/.test(String(user.userId))) continue;
      const message = reminderMessage(user.weeklyPass, today, url);
      if (!message) continue;
      const text = await localize(user.userId, message.text);
      if (!shouldContinue() || weekly.dayNumber(now()) !== today) break;
      // Reserve the day before sending so multiple processes or restarts cannot spam.
      const reserved = await collection.updateOne(
        { _id: user._id, ...eligibleFilter(today) },
        { $set: { weeklyPassReminderDay: today } }
      );
      if (reserved.modifiedCount !== 1) continue;
      try {
        await bot.telegram.sendMessage(user.userId, text, message.options);
        sent++;
      } catch (err) {
        const code = Number(err?.response?.error_code || err?.code || 0);
        const retry = Number(err?.response?.parameters?.retry_after || 0);
        if (code === 429) {
          // Telegram explicitly rejected this send; release it for the next scan.
          await collection.updateOne({ _id: user._id, weeklyPassReminderDay: today },
            { $unset: { weeklyPassReminderDay: '' } });
          await pause(Math.min(300, Math.max(1, retry || 30)) * 1000);
          break;
        }
        // Blocked chats and uncertain transport failures must not create daily spam.
        logger.warn('Weekly pass reminder send failed', err?.message || String(err));
      }
      await pause(55);
    }
  } finally {
    await cursor.close();
  }
  return sent;
}

function start(bot, getUrl) {
  if (timer) return;
  stopped = false;
  const tick = () => {
    if (stopped || running) return;
    running = Promise.resolve().then(() => runOnce(bot, getUrl(), { shouldContinue: () => !stopped }))
      .catch(err => logger.error('Weekly pass reminder scan failed', err))
      .finally(() => { running = null; });
  };
  timer = setInterval(tick, INTERVAL_MS);
  timer.unref?.();
  tick();
}

function stop() {
  stopped = true;
  if (timer) clearInterval(timer);
  timer = null;
}

module.exports = { start, stop, runOnce, eligibleFilter, reminderMessage };
