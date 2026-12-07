'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
process.env.BOT_TOKEN='test-only';process.env.OWNER_ID='1';process.env.MONGO_URI='mongodb://localhost/unused';
const db=require('../src/config/database'),logs=require('../src/services/transferLogService');
const doc={_id:'ref-7',type:'gift',fromUserId:7,toUserId:8,amount:50,createdAt:new Date('2026-12-07T17:30:00Z'),meta:{source:'mini_wallet',note:'<b>🎁 & test</b>',senderWalletId:'Bika7abcde',recipientWalletId:'Bika8abcde'},walletAudit:{sender:logs.userSnapshot({userId:7,firstName:'<Alice>',balance:100}),recipient:logs.userSnapshot({userId:8,firstName:'Bob',username:'bob',balance:50})}};
test('transfer and Stars logs escape HTML, include clickable IDs, snapshot and Myanmar date',()=>{
 const message=logs.buildLog(doc);assert.match(message,/tg:\/\/user\?id=7/);assert.match(message,/tg:\/\/user\?id=8/);assert.match(message,/&lt;Alice&gt;/);assert.match(message,/&lt;b&gt;🎁 &amp; test&lt;\/b&gt;/);assert.match(message,/08\/12\/2026, 00:00:00/);assert.match(message,/Bika7abcde/);
 const stars=logs.buildLog({...doc,type:'stars_bal_purchase',amount:600000,meta:{stars:10,exchangeRate:60000,source:'mini_app',telegramPaymentChargeId:'charge-7',invoicePayload:'SECRET_PAYLOAD'}});
 assert.match(stars,/TOP UP SUCCESS/);assert.match(stars,/600,000/);assert.match(stars,/10 XTR/);assert.match(stars,/charge-7/);assert(!stars.includes('SECRET_PAYLOAD'));
 assert.equal(logs.buildLog({...doc,type:'__stars_purchase_marker'}),null);assert.equal(logs.buildLog({...doc,meta:{source:'other'}}),null);
});
test('private channel gated queue uses same transaction and retries failed delivery',async t=>{
 const old=process.env.TRANSFER_LOG_CHANNEL_ID;t.after(()=>old===undefined?delete process.env.TRANSFER_LOG_CHANNEL_ID:process.env.TRANSFER_LOG_CHANNEL_ID=old);
 process.env.TRANSFER_LOG_CHANNEL_ID='-1001234567890';
 let row,failed=true,delivered=0,deleted=0,chat={type:'channel'};
 const queue={insertOne:async(x,opts)=>{assert.equal(opts.session,'session');row=x;},findOneAndUpdate:async(query,update)=>{if(!row||row.nextAttemptAt>query.nextAttemptAt.$lte||row.leaseUntil>query.leaseUntil.$lte)return null;Object.assign(row,update.$set);row.attempts++;return row;},updateOne:async(q,u)=>{assert.equal(q.lease,row.lease);Object.assign(row,u.$set);delete row.lease;},deleteOne:async(q)=>{assert.equal(q.lease,row.lease);row=null;deleted++;}};
 t.mock.method(db,'col',name=>{assert.equal(name,'transfer_log_outbox');return queue;});
 assert(await logs.enqueue(doc,{session:'session'}));assert.equal(row._id,'ref-7');
 const bot={telegram:{getChat:async()=>chat,sendMessage:async(id,text,opts)=>{assert.equal(id,'-1001234567890');assert.equal(opts.protect_content,true);if(failed)throw Error('offline');delivered++;}}};
 chat={type:'channel',username:'public'};await assert.rejects(logs.flush(bot),/PRIVATE/);assert(row);
 chat={type:'channel'};assert.equal(await logs.flush(bot),0);assert(row);assert.equal(deleted,0);
 failed=false;const future=()=>new Date(Date.now()+60000);assert.equal(await logs.flush(bot,{now:future}),1);assert.equal(delivered,1);assert.equal(deleted,1);
 assert.equal(await logs.flush(bot,{now:future}),0);assert.equal(delivered,1);
 delete process.env.TRANSFER_LOG_CHANNEL_ID;assert.equal(await logs.enqueue(doc,{session:'session'}),false);
});
