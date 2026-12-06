'use strict';

const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { getBackgroundMusic } = require('../services/backgroundMusicService');
const { verifyTelegramMiniAppInitData, getInitDataFromRequest } = require('./telegramMiniAuth');

const musicPath = '/api/mini/background-music';

function authenticate(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  try {
    verifyTelegramMiniAppInitData(getInitDataFromRequest(req));
    next();
  } catch (err) {
    const code = err.message.startsWith('MINIAPP_AUTH_') ? err.message : 'MINIAPP_AUTH_INVALID';
    res.status(401).json({ ok: false, error: code });
  }
}

module.exports = function registerBackgroundMusicRoutes(app, { bot }) {
  app.get(musicPath, authenticate, async (req, res) => {
    try {
      const music = await getBackgroundMusic();
      if (!music) return res.json({ ok: true, enabled: false });
      return res.json({ ok: true, enabled: true, title: music.title, mimeType: music.mimeType, url: musicPath + '/audio' });
    } catch {
      return res.status(500).json({ ok: false, error: 'MUSIC_UNAVAILABLE' });
    }
  });

  app.get(musicPath + '/audio', authenticate, async (req, res) => {
    const controller = new AbortController();
    res.once('close', () => controller.abort());
    try {
      const music = await getBackgroundMusic();
      if (!music) return res.sendStatus(404);
      const file = await bot.telegram.getFileLink(music.fileId);
      const upstream = await fetch(file, { signal: controller.signal });
      if (!upstream.ok || !upstream.body) {
        await upstream.body?.cancel();
        return res.sendStatus(502);
      }
      const type = /^audio\/[a-z0-9.+-]+$/i.test(music.mimeType) ? music.mimeType : 'application/octet-stream';
      res.set({ 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
      await pipeline(Readable.fromWeb(upstream.body), res);
    } catch {
      if (!res.headersSent && !res.destroyed) res.sendStatus(502);
    }
  });
};
