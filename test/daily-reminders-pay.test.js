'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
process.env.BOT_TOKEN = 'test';
process.env.OWNER_ID = '1';
process.env.MONGO_URI = 'mongodb://localhost/test';
const daily = require('../src/commands/user/daily');
const weekly = require('../src/services/weeklyPassService');
const reminders = require('../src/services/weeklyPassReminderService');

test('all daily aliases and the exported claim reject non-private chats before settlement', async () => {
  const handlers = [];
  daily({ command: (_, fn) => handlers.push(fn), hears: (_, fn) => handlers.push(fn) });
  assert.equal(handlers.length, 4);
  for (const type of ['group', 'supergroup', 'channel']) {
    for (const fn of [...handlers, daily.claimDaily]) {
      let response;
      await fn({ chat: { type }, from: { id: 123 }, reply: async (text, opts) => { response = { text, opts }; } });
      assert.ok(response);
      assert.match(response.opts.reply_markup.inline_keyboard[0][0].url, /\?start=daily$/);
    }
  }
});

test('weekly reminder follows all seven Myanmar days, skips claims and expires', () => {
  const start = weekly.dayNumber(Date.parse('2026-12-10T17:30:00Z'));
  const url = 'https://example.com/miniapp';
  const pass = { start, end: start + 7 };
  for (let offset = 0; offset < 7; offset++) {
    const today = start + offset;
    const message = reminders.reminderMessage(pass, today, url);
    assert.ok(message.text.includes((offset + 1) + '/7'));
    assert.ok(message.text.includes('600,000 Bal'));
    const button = message.options.reply_markup.inline_keyboard[0][0];
    assert.equal(button.style, 'success');
    assert.equal(button.web_app.url, url);
    assert.equal(reminders.reminderMessage({ ...pass, lastClaim: today }, today, url), null);
  }
  assert.equal(reminders.reminderMessage(pass, start + 7, url), null);
});

test('concurrent reminder workers reserve once per user per day and allow next day', async () => {
  let clock = Date.parse('2026-12-10T17:30:00Z');
  const start = weekly.dayNumber(clock);
  const user = { _id: 'a', userId: 42, weeklyPass: { start, end: start + 7 } };
  const collection = {
    find() {
      return { async *[Symbol.asyncIterator]() { yield user; }, async close() {} };
    },
    async updateOne(filter, change) {
      const day = filter.weeklyPassReminderDay.$ne;
      if (user.weeklyPassReminderDay === day || user.weeklyPass.lastClaim === day) return { modifiedCount: 0 };
      user.weeklyPassReminderDay = change.$set.weeklyPassReminderDay;
      return { modifiedCount: 1 };
    },
  };
  const deliveries = [];
  const bot = { telegram: { sendMessage: async (...args) => deliveries.push(args) } };
  const opts = { collection, now: () => clock, pause: async () => {}, localize: async (_, text) => text };
  const run = () => reminders.runOnce(bot, 'https://example.com/miniapp', opts);
  await Promise.all([run(), run()]);
  await run();
  assert.equal(deliveries.length, 1);
  clock += 86400000;
  await run();
  assert.equal(deliveries.length, 2);
  user.weeklyPass.lastClaim = weekly.dayNumber(clock) + 1;
  clock += 86400000;
  await run();
  assert.equal(deliveries.length, 2);
});

test('balance keyboard has only URL buttons and retains its original recipient deep link', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/commands/user/balance.js'), 'utf8');
  const keyboard = source.slice(source.indexOf('async function payKeyboard'), source.indexOf('function balanceText'));
  assert.doesNotMatch(keyboard, /callback_data|web_app/);
  assert.match(keyboard, /startapp=/);
  assert.match(keyboard, /wallet\.walletId/);
  assert.match(keyboard, /start=buybal/);
  assert.match(source, /href=.*Pay Bal/);
});
