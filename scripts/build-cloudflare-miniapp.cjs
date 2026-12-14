'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

function apiOrigin(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('MINIAPP_API_ORIGIN must be an HTTPS origin without a path');
  }
  return url.origin;
}

function list(dir, prefix = '') {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap(entry => {
    const rel = prefix + entry.name;
    if (entry.isDirectory()) return list(path.join(dir, entry.name), rel + '/');
    if (entry.isFile()) return [rel];
    throw new Error('Unexpected static file: ' + rel);
  });
}

function build({ source = path.resolve(__dirname, '../public/miniapp'), output = path.resolve(__dirname, '../dist-cloudflare'), origin = process.env.MINIAPP_API_ORIGIN || 'https://game-api.bikahub.com' } = {}) {
  origin = apiOrigin(origin);
  const files = list(source);
  const html = files.filter(name => name.endsWith('.html'));
  const assets = files.filter(name => !name.endsWith('.html'));
  const hash = createHash('sha256').update(origin).update(fs.readFileSync(__filename));
  for (const file of files) hash.update(file).update('\0').update(fs.readFileSync(path.join(source, file))).update('\0');
  const version = hash.digest('hex').slice(0, 20);
  const prefix = '/miniapp/static/' + version + '/';
  const assetSet = new Set(assets);
  function rewrite(text) {
    return text.replace(/\/miniapp\/([a-zA-Z0-9_./-]+\.(?:js|css|png|jpe?g|webp|svg|woff2?|gif|ico|mp3|ogg))(?:\?[^"'\s<>)]*)?/g,
      (match, file) => assetSet.has(file) ? prefix + file : match);
  }
  function write(rel, data) {
    const dest = path.join(output, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  fs.rmSync(output, { recursive: true, force: true });
  for (const file of assets) {
    let data = fs.readFileSync(path.join(source, file));
    if (/\.(?:js|css)$/.test(file)) {
      let text = data.toString('utf8');
      if (file === 'api-origin.js') {
        const marker = "const configuredOrigin = '';";
        if (!text.includes(marker)) throw new Error('API origin marker not found');
        text = text.replace(marker, 'const configuredOrigin = ' + JSON.stringify(origin) + ';');
      }
      data = rewrite(text);
    }
    write(prefix.slice(1) + file, data);
  }
  for (const file of html) {
    const text = rewrite(fs.readFileSync(path.join(source, file), 'utf8'));
    write('miniapp/' + file, text);
    if (file === 'index.html') write('index.html', text);
  }
  write('404.html', '<!doctype html><html lang="en"><meta charset="utf-8"><title>Not found</title><p>Page not found. Reopen BIKA Game Arena.</p><a href="/miniapp/">Open Mini App</a></html>');
  write('_headers', [
    '/miniapp/static/*', '  Cache-Control: public, max-age=31536000, immutable',
    '/', '  Cache-Control: no-cache, must-revalidate',
    '/index.html', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp/', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp/index.html', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp/v2', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp/v2/', '  Cache-Control: no-cache, must-revalidate',
    '/miniapp/v2/index.html', '  Cache-Control: no-cache, must-revalidate',
    '/404.html', '  Cache-Control: no-store',
    '/*', '  X-Content-Type-Options: nosniff', '',
  ].join('\n'));
  return { version, origin, output };
}

if (require.main === module) console.log(build());
module.exports = { build, apiOrigin };
