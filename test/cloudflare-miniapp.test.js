'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { once } = require('node:events');
const express = require('express');
const { build, apiOrigin } = require('../scripts/build-cloudflare-miniapp.cjs');
const { createMiniAppHttpPolicy } = require('../src/web/miniAppHttpPolicy');

test('edge builds expose only public versioned assets with a fixed API origin', t => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bika-edge-'));
  t.after(() => fs.rmSync(tmp, {recursive:true, force:true}));
  const output = path.join(tmp, 'dist');
  const origin = 'https://game-api.bikahub.com';
  const first = build({output, origin});
  const root = fs.readFileSync(path.join(output, 'index.html'), 'utf8');
  const mini = fs.readFileSync(path.join(output, 'miniapp/index.html'), 'utf8');
  assert.equal(root, mini);
  assert.equal(mini, fs.readFileSync(path.join(output, 'miniapp/v2/index.html'), 'utf8'));
  const assets = [...root.matchAll(/(?:src|href)="(\/miniapp\/static\/[^"]+)"/g)].map(m=>m[1]);
  assert.equal(assets.length, 4);
  assert.ok(assets.every(a => a.includes(first.version) && fs.existsSync(path.join(output,a.slice(1)))));
  const dir = path.join(output,'miniapp/static',first.version);
  assert.match(fs.readFileSync(path.join(dir,'app.js'),'utf8'),new RegExp('/miniapp/static/'+first.version+'/app-core.js'));
  assert.ok(fs.readFileSync(path.join(dir,'app-core.js'),'utf8').includes('/miniapp/static/'+first.version+'/wheel-three-v1.js'));
  assert.equal(fs.existsSync(path.join(output,'src')),false);
  assert.equal(fs.existsSync(path.join(output,'api')),false);
  const headers = fs.readFileSync(path.join(output,'_headers'),'utf8');
  assert.match(headers,/immutable/);
  assert.match(headers,/no-cache/);
  const window = {location:{origin:'https://game.bikahub.com'}};
  vm.runInNewContext(fs.readFileSync(path.join(dir,'api-origin.js'),'utf8'),{window,URL});
  assert.equal(window.BikaApiUrl('/api/mini/me'),origin+'/api/mini/me');
  assert.equal(window.BikaApiUrl('/api/mini/background-music/audio'),origin+'/api/mini/background-music/audio');
  for (const bad of ['https://evil.example/api/mini/me','//evil.example/api/mini/me','/api/mini/../../x','/api/mini/\\evil','/api/mini/../private']) assert.throws(()=>window.BikaApiUrl(bad));
  assert.equal(build({output,origin}).version,first.version);
  assert.notEqual(build({output,origin:'https://staging-api.example.com'}).version,first.version);
  for (const bad of ['http://example.com','https://user:password@example.com','https://example.com/path','https://example.com/?x=1']) assert.throws(()=>apiOrigin(bad));
});

test('the unchanged Render deployment continues to use relative API paths', () => {
  const window = {location:{origin:'https://render-fallback.example.com'}};
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../public/miniapp/api-origin.js'),'utf8'),{window,URL});
  assert.equal(window.BikaApiUrl('/api/mini/me'),'/api/mini/me');
});

test('API responses never cache, and cross-origin auth headers are allowed only for configured origins', async t => {
  const app = express();
  app.use(createMiniAppHttpPolicy({webOrigin:'https://game.bikahub.com', extraOrigins:'https://preview.example.com'}));
  app.post('/api/mini/me',(_,res)=>res.json({ok:true}));
  app.get('/api/mini/config',(_,res)=>res.json({ok:true}));
  app.get('/api/mini/daily/adsgram/test',(_,res)=>res.sendStatus(200));
  app.get('/telegraf/test',(_,res)=>res.sendStatus(200));
  const server = app.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});
  const base='http://127.0.0.1:'+server.address().port;
  for (const origin of ['https://game.bikahub.com','https://preview.example.com']) {
    const res=await fetch(base+'/api/mini/me',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'x-telegram-init-data,content-type'}});
    assert.equal(res.status,204);
    assert.equal(res.headers.get('access-control-allow-origin'),origin);
    assert.match(res.headers.get('access-control-allow-headers'),/X-Telegram-Init-Data/i);
    assert.equal(res.headers.get('access-control-max-age'),'600');
  }
  const denied=await fetch(base+'/api/mini/me',{method:'OPTIONS',headers:{Origin:'https://game.bikahub.com.evil.example'}});
  assert.equal(denied.headers.get('access-control-allow-origin'),null);
  const response=await fetch(base+'/api/mini/me',{method:'POST',headers:{Origin:'https://game.bikahub.com'}});
  assert.equal(response.headers.get('access-control-allow-origin'),'https://game.bikahub.com');
  for(const p of ['/api/mini/config','/api/mini/daily/adsgram/test','/telegraf/test']) {
    const r=await fetch(base+p);
    assert.match(r.headers.get('cache-control'),/no-store/);
    assert.match(r.headers.get('vary'),/Origin/i);
  }
  assert.match(response.headers.get('cache-control'),/private, no-store/);
});
