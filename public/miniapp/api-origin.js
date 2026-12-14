'use strict';

// Render serves the same-origin version. The Cloudflare build replaces this
// public origin with the configured API hostname; it is not a secret.
(function (root) {
  const configuredOrigin = '';
  root.BikaApiUrl = function (value) {
    const path = String(value || '');
    if (!/^\/api\/mini\//.test(path) || /[\\\u0000-\u0020]/.test(path)) throw new Error('Invalid Mini App API path');
    const base = configuredOrigin || root.location.origin;
    const url = new URL(path, base);
    if (url.origin !== base || !url.pathname.startsWith('/api/mini/')) throw new Error('Invalid Mini App API destination');
    return configuredOrigin ? url.href : path;
  };
})(window);
