'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),express=require('express');
const {createHmac}=require('node:crypto'),{once}=require('node:events');
process.env.BOT_TOKEN='test-only';process.env.OWNER_ID='1';process.env.MONGO_URI='mongodb://localhost/unused';
test('Mini App Stars checkout is gated, authenticated and credited only from the settled payment marker',async t=>{
  const economy=require('../src/services/economyService'),db=require('../src/config/database');
  const requests=[];let marker=null;
  t.mock.method(economy,'ensureUser',async()=>({userId:7}));
  t.mock.method(economy,'getUser',async()=>({balance:600000}));
  t.mock.method(db,'isHistoryConfigured',()=>true);t.mock.method(db,'isDbOneWriteBlocked',()=>false);
  t.mock.method(db,'col',name=>{assert.equal(name,'stars_payment_idempotency');return {findOne:async query=>marker&&query.payload===marker.payload&&query.userId.$in.includes(marker.userId)?marker:null}});
  const prev=process.env.MINIAPP_STARS_TOPUP_ENABLED;t.after(()=>{if(prev===undefined)delete process.env.MINIAPP_STARS_TOPUP_ENABLED;else process.env.MINIAPP_STARS_TOPUP_ENABLED=prev;});
  delete process.env.MINIAPP_STARS_TOPUP_ENABLED;
  const app=express();app.use(express.json());
  require('../src/web/walletRoutes')(app,{bot:{telegram:{callApi:async(method,args)=>{requests.push({method,args});return 'https://t.me/$fixture';}}}});
  const server=app.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();return new Promise(resolve=>server.close(resolve));});
  function headers(id){const user=JSON.stringify({id}),date=String(Math.floor(Date.now()/1000)),key=createHmac('sha256','WebAppData').update(process.env.BOT_TOKEN).digest(),hash=createHmac('sha256',key).update('auth_date='+date+'\nuser='+user).digest('hex');return {'content-type':'application/json','X-Telegram-Init-Data':new URLSearchParams({auth_date:date,user,hash}).toString()};}
  async function post(path,body={},id=7){const r=await fetch('http://127.0.0.1:'+server.address().port+'/api/mini/wallet/stars/'+path,{method:'POST',headers:id?headers(id):{'content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,data:await r.json()};}
  assert.equal((await post('packages',{},null)).status,401);
  assert.equal((await post('packages')).data.enabled,true);
  process.env.MINIAPP_STARS_TOPUP_ENABLED='false';
  assert.equal((await post('packages')).data.enabled,false);
  assert.equal((await post('invoice',{stars:10})).status,503);assert.equal(requests.length,0);
  delete process.env.MINIAPP_STARS_TOPUP_ENABLED;
  assert.equal((await post('packages')).data.packages.length,6);
  assert.equal((await post('invoice',{stars:11})).status,400);
  const invoice=await post('invoice',{stars:10,userId:999,balance:99999999});assert.equal(invoice.status,200);
  assert.equal(requests[0].method,'createInvoiceLink');assert.equal(requests[0].args.currency,'XTR');assert.equal(requests[0].args.prices[0].amount,10);assert.equal(JSON.parse(invoice.data.payload).userId,'7');assert.ok(invoice.data.payload.length<=128);
  assert.equal((await post('status',{payload:invoice.data.payload})).data.credited,false);
  assert.equal((await post('status',{payload:invoice.data.payload},8)).status,400);
  marker={payload:invoice.data.payload,userId:7,stars:10,bal:600000};
  process.env.MINIAPP_STARS_TOPUP_ENABLED='false'; // already paid invoices remain verifiable
  assert.deepEqual((await post('status',{payload:invoice.data.payload})).data,{ok:true,credited:true,balance:600000,stars:10,amount:600000});
});
