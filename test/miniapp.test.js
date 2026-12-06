'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { createHmac } = require('node:crypto');
const express = require('express');

process.env.BOT_TOKEN = 'test-only';
process.env.OWNER_ID = '1';
process.env.MONGO_URI = 'mongodb://localhost/unused';
const db = require('../src/config/database');

function initData() {
  const user = JSON.stringify({ id: 7 });
  const date = String(Math.floor(Date.now() / 1000));
  const key = createHmac('sha256', 'WebAppData').update(process.env.BOT_TOKEN).digest();
  const hash = createHmac('sha256', key).update(`auth_date=${date}\nuser=${user}`).digest('hex');
  return new URLSearchParams({ auth_date: date, user, hash }).toString();
}

async function serve(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.closeAllConnections();
    return new Promise(resolve => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('music metadata and playback both require a session and keep the Telegram URL server-side', async t => {
  const music = require('../src/services/backgroundMusicService');
  t.mock.method(music, 'getBackgroundMusic', async () => ({ fileId: 'track', mimeType: 'audio/mpeg', title: 'Music' }));
  const upstream = express();
  upstream.get('/sample', (req, res) => res.send(Buffer.from('audio fixture')));
  const source = await serve(t, upstream);
  const app = express();
  require('../src/web/backgroundMusicRoutes')(app, { bot: { telegram: { getFileLink: async () => source + '/sample' } } });
  const origin = await serve(t, app);
  const path = '/api/mini/background-music';
  const headers = { 'X-Telegram-Init-Data': initData() };
  assert.equal((await fetch(origin + path)).status, 401);
  const response = await fetch(origin + path, { headers });
  const metadata = await response.json();
  assert.deepEqual(metadata, { ok: true, enabled: true, title: 'Music', mimeType: 'audio/mpeg', url: path + '/audio' });
  assert.equal((await fetch(origin + metadata.url)).status, 401);
  const media = await fetch(origin + metadata.url, { headers });
  assert.equal(media.status, 200);
  assert.match(media.headers.get('content-type'), /^audio\/mpeg/);
  assert.equal(await media.text(), 'audio fixture');
});

test('an empty Rocket round advances without clients polling it', async t => {
  const { startWebCrashLoop, getWebCrashStatus } = require('../src/services/webCrashService');
  t.mock.method(db, 'getDb', () => ({ collection: () => ({ findOne: async () => null }) }));
  t.mock.method(Math, 'random', () => 0);
  const room = startWebCrashLoop('test-room');
  t.after(() => { for (const timer of room.timers) clearTimeout(timer); });
  await new Promise(resolve => setTimeout(resolve, 15));
  const round = room.round;
  assert.equal(round.state, 'betting');
  round.bettingEndsAtMs = Date.now() - 1;
  // Two status requests can notice the deadline while the treasury is being read.
  await Promise.all([getWebCrashStatus(1, room.roomId), getWebCrashStatus(2, room.roomId)]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(round.state, 'running');
  assert.equal(room.timers.size, 1);
  await new Promise(resolve => setTimeout(resolve, round.crashDurationMs + 100));
  assert.equal(room.lastRound?.id, round.id);
  assert.equal(room.history.length, 1);
});

test('repeated Mines starts reserve one game and release the reservation after a failed debit', async t => {
  const economy = require('../src/services/economyService');
  t.mock.method(economy, 'getUser', async () => ({ balance: 1000 }));
  let debits = 0;
  t.mock.method(economy, 'userPayToTreasury', async () => { debits++; throw new Error('TEMPORARY_FAILURE'); });
  const { startWebMines } = require('../src/services/webMinesService');
  const start = () => startWebMines({ userId: 7, bet: 50 });
  const first = start();
  await Promise.all([assert.rejects(start(), /MINES_ACTIVE/), assert.rejects(first, /TEMPORARY_FAILURE/)]);
  assert.equal(debits, 1);
  await assert.rejects(start(), /TEMPORARY_FAILURE/);
  assert.equal(debits, 2);
});
