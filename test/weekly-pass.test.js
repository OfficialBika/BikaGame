'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
process.env.BOT_TOKEN = 'test';
process.env.OWNER_ID = '1';
process.env.MONGO_URI = 'mongodb://localhost/test';
const weekly = require('../src/services/weeklyPassService');
const db = require('../src/config/database');
const users = require('../src/models/userModel');

test('seven Myanmar calendar days start on the purchase date', () => {
  const midnight = Date.parse('2026-12-10T17:30:00Z');
  const start = weekly.dayNumber(midnight - 1);
  assert.equal(weekly.dayNumber(midnight), start + 1);
  const pass = { start, end: start + 7, lastClaim: start };
  assert.equal(weekly.status(pass, start).nextReset, midnight);
  assert.equal(weekly.status(pass, start).claimed, true);
  assert.equal(weekly.status(pass, start + 5).day, 6);
  assert.equal(weekly.status(pass, start + 6).daysLeft, 1);
  assert.equal(weekly.status(pass, start + 7).active, false);
});

test('settled charge is deduplicated and claims credit only the current day', async t => {
  const user = { _id: 'u', userId: 7, balance: 0 };
  const markers = new Map(), ledger = [];
  t.mock.method(db, 'withRequiredTx', fn => fn({}));
  const queue = [];
  const previousChannel = process.env.TRANSFER_LOG_CHANNEL_ID;
  process.env.TRANSFER_LOG_CHANNEL_ID = '-100123456789';
  t.after(() => {
    if (previousChannel === undefined) delete process.env.TRANSFER_LOG_CHANNEL_ID;
    else process.env.TRANSFER_LOG_CHANNEL_ID = previousChannel;
  });
  t.mock.method(db, 'col', name => name === 'transfer_log_outbox' ? {
    insertOne: async (row, opts) => { assert.ok(opts.session); queue.push(row); },
  } : ({
    findOne: async q => markers.get(q._id),
    insertOne: async doc => markers.set(doc._id, doc),
  }));
  t.mock.method(users, 'collection', () => ({
    findOne: async () => user,
    updateOne: async (_, update) => Object.assign(user, update.$set),
    findOneAndUpdate: async (filter, update) => {
      const pass = user.weeklyPass;
      if (!pass || pass.start > filter['weeklyPass.start'].$lte ||
          pass.end <= filter['weeklyPass.end'].$gt || pass.lastClaim === filter['weeklyPass.lastClaim'].$ne) return null;
      user.balance += update.$inc.balance;
      pass.lastClaim = update.$set['weeklyPass.lastClaim'];
      return user;
    },
  }));
  const ledgerModule = require('../src/services/transactionService');
  t.mock.method(ledgerModule, 'logTx', async doc => ledger.push(doc));
  const start = Date.parse('2026-12-10T10:00:00Z');
  const clock = t.mock.method(Date, 'now', () => start);
  const payload = weekly.invoicePayload(7);
  assert.equal(weekly.parsePayload(payload).stars, 30);
  await assert.rejects(weekly.activate(8, 'charge', payload));
  await weekly.activate(7, 'charge', payload);
  await weekly.activate(7, 'charge', payload);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].channelId, '-100123456789');
  assert.match(queue[0].message, /tg:\/\/user\?id=7/);
  assert.match(queue[0].message, /30 XTR/);
  assert.match(queue[0].message, /600,000 Bal/);
  assert.match(queue[0].message, /17\/12\/2026, 00:00:00/);
  assert.match(queue[0].message, /Charge ID: <code>charge<\/code>/);
  assert.equal(user.weeklyPass.end - user.weeklyPass.start, 7);
  assert.equal((await weekly.claim(7)).balance, 600000);
  assert.equal((await weekly.claim(7)).credited, false);
  clock.mock.mockImplementation(() => start + 6 * 86400000);
  assert.equal((await weekly.claim(7)).balance, 1200000);
  clock.mock.mockImplementation(() => start + 7 * 86400000);
  assert.equal((await weekly.claim(7)).credited, false);
  assert.equal(ledger.length, 2);
  assert.equal(await weekly.grant(7, 1, -10, 50), true);
  assert.equal(await weekly.grant(7, 1, -10, 50), false);
  assert.equal(await weekly.grant(7, 1, -10, 51), true);
  assert.equal(weekly.status(user.weeklyPass).daysLeft, 14);
  assert.equal(queue.length, 1);
  assert.deepEqual(weekly.status({start:1,end:8,lastClaim:3,claimedDays:[1,3]},4).week,
    ['claimed','missed','claimed','today','upcoming','upcoming','upcoming']);
});

test('addwp registers the owner gate before its grant handler', () => {
  const { ownerOnly } = require('../src/middlewares/auth');
  let registered;
  require('../src/commands/admin/weeklyPass')({command: (...args) => { registered = args; }});
  assert.equal(registered[0], 'addwp');
  assert.equal(registered[1], ownerOnly);
  assert.equal(typeof registered[2], 'function');
});
