'use strict';

function createMiniAppHttpPolicy({ webOrigin, extraOrigins = '' } = {}) {
  const allowed = new Set([webOrigin, ...String(extraOrigins).split(',')].map(value => String(value || '').trim()).filter(Boolean));
  function localOrigin(origin) {
    try {
      const url = new URL(origin);
      return url.origin === origin && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    } catch (_) { return false; }
  }
  return (req, res, next) => {
    const isApi = req.path === '/api' || req.path.startsWith('/api/');
    const isWebhook = req.path.startsWith('/telegraf/');
    if (isApi || isWebhook || req.path === '/health') {
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    }
    res.vary('Origin');
    const origin = req.headers.origin;
    if (origin && (allowed.has(origin) || localOrigin(origin))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-API-KEY, X-Telegram-Init-Data');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    return next();
  };
}

module.exports = { createMiniAppHttpPolicy };
