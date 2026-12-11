'use strict';

const users = require('../models/userModel');
const weekly = require('./weeklyPassService');
const { getLanguage } = require('./i18nService');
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

const COPY = Object.freeze({
  my: ['အပတ်စဉ် Bal Pass', 'ရက်', 'နေ့စဉ်ဆုငွေ', 'ကျန်ရှိသောရက်', 'ယနေ့အတွက် Weekly Bal Pass ဆုငွေကို Mini App ထဲမှာ ဝင်ယူနိုင်ပါပြီ။', 'Bika Game App ဖွင့်ရန်'],
  en: ['Weekly Bal Pass', 'Day', 'Daily reward', 'Days remaining', 'Your Weekly Bal Pass reward for today is ready. Open the Mini App to claim it.', 'Open Bika Game App'],
  cn: ['每周 Bal 通行证', '第几天', '每日奖励', '剩余天数', '今天的每周 Bal 通行证奖励已可领取，请打开小程序领取。', '打开 Bika 游戏'],
  jp: ['週間 Bal パス', '日目', '毎日の報酬', '残り日数', '本日の週間 Bal パス報酬を受け取れます。ミニアプリを開いて受け取ってください。', 'Bika ゲームを開く'],
  kr: ['주간 Bal 패스', '일차', '일일 보상', '남은 일수', '오늘의 주간 Bal 패스 보상을 받을 수 있습니다. 미니 앱을 열어 수령하세요.', 'Bika 게임 열기'],
  fr: ['Pass Bal hebdomadaire', 'Jour', 'Récompense quotidienne', 'Jours restants', 'Votre récompense du jour est disponible. Ouvrez la mini-application pour la récupérer.', 'Ouvrir Bika Game'],
  ru: ['Недельный Bal-пропуск', 'День', 'Ежедневная награда', 'Осталось дней', 'Сегодняшняя награда недельного Bal-пропуска доступна. Откройте мини-приложение, чтобы получить её.', 'Открыть Bika Game'],
  hi: ['साप्ताहिक Bal पास', 'दिन', 'दैनिक इनाम', 'शेष दिन', 'आज का साप्ताहिक Bal पास इनाम उपलब्ध है। इसे लेने के लिए मिनी ऐप खोलें।', 'Bika गेम खोलें'],
  ar: ['اشتراك Bal الأسبوعي', 'اليوم', 'المكافأة اليومية', 'الأيام المتبقية', 'مكافأة اشتراك Bal الأسبوعي لهذا اليوم جاهزة. افتح التطبيق المصغر لاستلامها.', 'افتح لعبة Bika'],
});

function reminderMessage(pass, today, url, language = 'en') {
  const state = weekly.status(pass, today);
  if (!state.active || state.claimed) return null;
  const [title, day, reward, remaining, notice, button] = COPY[getLanguage({ language })];
  return {
    text: [
      '🎁 <b>' + title + '</b>',
      '━━━━━━━━━━━━━━━━',
      '📅 ' + day + ': <b>' + state.day + '/7</b>',
      '💰 ' + reward + ': <b>600,000 Bal</b>',
      '⏳ ' + remaining + ': <b>' + state.daysLeft + '</b>',
      '',
      notice,
    ].join('\n'),
    options: {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[{
        text: '🎮 ' + button, style: 'success', web_app: { url },
      }]] },
    },
  };
}

async function runOnce(bot, url, { collection = users.collection(), now = Date.now,
  pause = sleep, shouldContinue = () => true } = {}) {
  if (!/^https:\/\//i.test(String(url))) return 0;
  const today = weekly.dayNumber(now());
  let sent = 0;
  const cursor = collection.find(eligibleFilter(today), { projection: { userId: 1, weeklyPass: 1, language: 1 } });
  try {
    for await (const user of cursor) {
      if (!shouldContinue() || weekly.dayNumber(now()) !== today) break;
      if (!/^\d+$/.test(String(user.userId))) continue;
      const message = reminderMessage(user.weeklyPass, today, url, getLanguage(user));
      if (!message) continue;
      if (!shouldContinue() || weekly.dayNumber(now()) !== today) break;
      // Reserve the day before sending so multiple processes or restarts cannot spam.
      const reserved = await collection.updateOne(
        { _id: user._id, ...eligibleFilter(today) },
        { $set: { weeklyPassReminderDay: today } }
      );
      if (reserved.modifiedCount !== 1) continue;
      try {
        await bot.telegram.sendMessage(user.userId, message.text, message.options);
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
