'use strict';
const {randomInt,timingSafeEqual}=require('node:crypto');
const db=require('../config/database');
const users=require('../models/userModel');
const treasury=require('../models/treasuryModel');
const {ensureUser}=require('../services/economyService');
const {logTx}=require('../services/transactionService');
const {startOfDayYangon}=require('../utils/helpers');
const FREE=[5000,10000,15000,20000,25000,30000];
const unwrap=r=>r&&Object.hasOwn(r,'value')?r.value:r;
const entry=()=>/^int-\d+$/.test(process.env.ADSGRAM_ENTRY_BLOCK_ID||'')?process.env.ADSGRAM_ENTRY_BLOCK_ID:null;
function slots(){
 const ids=String(process.env.ADSGRAM_REWARD_BLOCK_IDS||'').split(',');
 const secrets=String(process.env.ADSGRAM_REWARD_SECRETS||'').split(',');
 if(ids.length!==3||secrets.length!==3||new Set(ids).size!==3||new Set(secrets).size!==3||ids.some(x=>!/^\d+$/.test(x))||secrets.some(x=>! /^[a-zA-Z0-9_-]{32,128}$/.test(x)))return [];
 return ids.map((blockId,i)=>({blockId,secret:secrets[i]}));
}
const day=()=>startOfDayYangon(new Date());
const marker=(id,today,slot)=>'__settlement:'+ (slot===0?'daily:':'mini-ad:'+slot+':')+id+':'+today.toISOString();
const pending=(id,today,slot)=>'mini-ad-pending:'+slot+':'+id+':'+today.toISOString();
const col=()=>db.col('financial_settlements');
async function read(id,today=day()){
 const u=await users.collection().findOne({userId:id});
 const records=await col().find({_id:{$in:[0,1,2,3].map(i=>marker(id,today,i))}}).toArray();
 const used=records.filter(r=>r.type==='mini_ad_reward').length;
 const freeAvailable=!records.some(r=>r._id===marker(id,today,0))&&(!u?.lastDailyClaimAt||new Date(u.lastDailyClaimAt)<today);
 return {ok:true,balance:Number(u?.balance||0),freeAvailable,adRemaining:3-used,entryBlock:entry(),rewardBlock:slots().length===3?'configured':null};
}
async function pay(id,today,slot,amount,session){
 const opts={session},now=new Date(),key=marker(id,today,slot);
 if(day().getTime()!==today.getTime())throw Error('DAY_CHANGED');
 if(await col().findOne({_id:key},opts))throw Error('ALREADY_CLAIMED');
 const filter={userId:id};
 if(slot===0)filter.$or=[{lastDailyClaimAt:{$exists:false}},{lastDailyClaimAt:null},{lastDailyClaimAt:{$lt:today}}];
 else filter.lastDailyClaimAt={$gte:today};
 const bank=unwrap(await treasury.collection().findOneAndUpdate({key:'treasury',ownerBalance:{$gte:amount}},{$inc:{ownerBalance:-amount},$set:{updatedAt:now}},{session,returnDocument:'after'}));
 if(!bank)throw Error('TREASURY_INSUFFICIENT');
 const u=unwrap(await users.collection().findOneAndUpdate(filter,{$inc:{balance:amount},$set:{updatedAt:now,...(slot===0?{lastDailyClaimAt:now}:{})}},{session,returnDocument:'after'}));
 if(!u)throw Error('ALREADY_CLAIMED');
 const doc={_id:key,type:slot===0?'daily_claim_settlement':'mini_ad_reward',userId:id,amount,balanceAfter:Number(u.balance),createdAt:now,meta:{idempotencyKey:key,source:'mini_daily'}};
 await col().insertOne(doc,opts);
 await logTx({type:slot===0?'daily_claim':'mini_ad_reward',fromUserId:'TREASURY',toUserId:id,amount,balanceAfter:Number(u.balance),meta:{idempotencyKey:key,source:'mini_daily'}},opts);
 return {ok:true,amount,balance:Number(u.balance)};
}
function error(res,e){const code=String(e?.message||'ERROR');return res.status(['ALREADY_CLAIMED','DAY_CHANGED','FREE_REQUIRED','ADS_UNAVAILABLE','AD_LIMIT'].includes(code)?409:503).json({ok:false,message:code==='ALREADY_CLAIMED'?'Reward already claimed.':code==='TREASURY_INSUFFICIENT'?'Reward temporarily unavailable.': 'Daily reward unavailable. Check status.'});}
module.exports=function(app,auth,tgUser){
 app.post('/api/mini/daily/status',auth,async(req,res)=>{try{await ensureUser(tgUser(req.telegramUser));res.json(await read(req.telegramUser.id));}catch(e){error(res,e);}});
 app.post('/api/mini/daily/spin',auth,async(req,res)=>{try{await ensureUser(tgUser(req.telegramUser));const today=day(),amount=FREE[randomInt(FREE.length)];res.json(await db.withRequiredTx(session=>pay(req.telegramUser.id,today,0,amount,session)));}catch(e){error(res,e);}});
 app.post('/api/mini/daily/ad/start',auth,async(req,res)=>{try{
 const config=slots();if(!config.length)throw Error('ADS_UNAVAILABLE');
 const id=req.telegramUser.id,today=day();const d=await read(id,today);if(d.freeAvailable)throw Error('FREE_REQUIRED');if(!d.adRemaining)throw Error('AD_LIMIT');
 const slot=4-d.adRemaining;const now=new Date();
 await db.withRequiredTx(async session=>{if(await col().findOne({_id:marker(id,today,slot)},{session}))throw Error('ALREADY_CLAIMED');await col().updateOne({_id:pending(id,today,slot)},{$set:{userId:id,slot,expiresAt:new Date(now.getTime()+15*60*1000),type:'mini_ad_pending'}},{session,upsert:true});});
 res.json({ok:true,blockId:config[slot-1].blockId,remaining:d.adRemaining});
 }catch(e){error(res,e);}});
 // Each daily slot uses a separate approved block and private callback URL.
 // AdsGram's documented callback contains only a Telegram ID, not a signed event ID.
 app.get('/api/mini/daily/ad/callback/:slot/:secret',async(req,res)=>{try{
 const slot=Number(req.params.slot),config=slots()[slot-1],secret=String(req.params.secret||'');
 if(!config||!Number.isInteger(slot)||secret.length!==config.secret.length||!timingSafeEqual(Buffer.from(secret),Buffer.from(config.secret)))return res.sendStatus(403);
 const raw=req.query.userid;if(typeof raw!=='string'||!/^\d{1,16}$/.test(raw)||!Number.isSafeInteger(Number(raw)))return res.sendStatus(400);
 const id=Number(raw),today=day(),amount=randomInt(20000,100001);
 await db.withRequiredTx(async session=>{const opts={session};if(await col().findOne({_id:marker(id,today,slot)},opts))return;
 const p=await col().findOne({_id:pending(id,today,slot),expiresAt:{$gt:new Date()}},opts);if(!p)throw Error('ADS_UNAVAILABLE');
 if(slot>1&&!await col().findOne({_id:marker(id,today,slot-1)},opts))throw Error('ADS_UNAVAILABLE');
 await pay(id,today,slot,amount,session);await col().deleteOne({_id:p._id},opts);});
 return res.sendStatus(200);
 }catch(e){return res.sendStatus(503);}});
};
