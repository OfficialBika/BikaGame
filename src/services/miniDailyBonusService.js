'use strict';
const {randomInt,randomBytes,timingSafeEqual}=require('node:crypto');
const db=require('../config/database');
const users=require('../models/userModel');
const treasury=require('../models/treasuryModel');
const {ensureUser,getUser}=require('./economyService');
const {logTx}=require('./transactionService');
const {startOfDayYangon}=require('../utils/helpers');
const FREE=[5000,10000,15000,20000,25000,30000],ADS=[20000,40000,60000,80000,100000];
const LIMIT=3,PENDING_MS=10*60*1000,COOLDOWN_MS=120*1000;
const unwrap=x=>x&&Object.prototype.hasOwnProperty.call(x,'value')?x.value:x;
function settings(){
  const entry=String(process.env.ADSGRAM_ENTRY_BLOCK_ID||'').trim(),reward=String(process.env.ADSGRAM_REWARD_BLOCK_ID||'').trim(),secret=String(process.env.ADSGRAM_REWARD_SECRET||'');
  return {entryBlock:/^int-\d+$/.test(entry)?entry:null,rewardBlock:/^\d+$/.test(reward)&&secret.length>=32?reward:null,secret};
}
function secretMatches(a,b){if(typeof a!=='string'||typeof b!=='string'||!b||a.length!==b.length)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function state(user,now=new Date()){
  const day=startOfDayYangon(now),dayKey=day.toISOString(),ad=user?.miniDailyAds||{},same=ad.day===dayKey;
  const pendingRemainingMs=same&&ad.pending?Math.max(0,new Date(ad.pending.expiresAt).getTime()-now.getTime())||0:0;
  const cooldownRemainingMs=same?Math.max(0,new Date(ad.cooldownUntil||0).getTime()-now.getTime())||0:0;
  const pending=pendingRemainingMs>0;
  return {dayKey,freeAvailable:!user?.lastDailyClaimAt||new Date(user.lastDailyClaimAt)<day,adRemaining:Math.max(0,LIMIT-(same?Number(ad.count||0):0)),pending,pendingRemainingMs,cooldown:cooldownRemainingMs>0,cooldownRemainingMs,lastReward:same?ad.lastReward||null:null,balance:Number(user?.balance||0)};
}
async function credit(user,amount,type,key,session,now){
  const opts={session};
  const bank=unwrap(await treasury.collection().findOneAndUpdate({key:'treasury',ownerBalance:{$gte:amount}},{$inc:{ownerBalance:-amount},$set:{updatedAt:now}},{session,returnDocument:'after'}));
  if(!bank)throw new Error('TREASURY_INSUFFICIENT');
  const after=unwrap(await users.collection().findOneAndUpdate({_id:user._id},{$inc:{balance:amount},$set:{updatedAt:now}},{session,returnDocument:'after'}));
  if(!after)throw new Error('USER_CREDIT_FAILED');
  await logTx({type,fromUserId:'TREASURY',toUserId:user.userId,amount,balanceAfter:Number(after.balance||0),meta:{source:'mini_daily',idempotencyKey:key}},opts);
  return {amount,balance:Number(after.balance||0)};
}
async function free(user,now=new Date()){
  const day=startOfDayYangon(now),amount=FREE[randomInt(FREE.length)],key='__settlement:daily:'+user.userId+':'+day.toISOString();
  return db.withRequiredTx(async session=>{
    const opts={session},markers=db.col('financial_settlements');
    if(await markers.findOne({_id:key},opts))throw new Error('DAILY_ALREADY_CLAIMED');
    const updated=await users.collection().updateOne({_id:user._id,$or:[{lastDailyClaimAt:{$exists:false}},{lastDailyClaimAt:null},{lastDailyClaimAt:{$lt:day}}]},{$set:{lastDailyClaimAt:now}},opts);
    if(!updated.matchedCount)throw new Error('DAILY_ALREADY_CLAIMED');
    const result=await credit(user,amount,'daily_claim',key,session,now);
    const marker={_id:key,type:'daily_claim_settlement',userId:user.userId,amount:result.amount,balanceAfter:result.balance,meta:{idempotencyKey:key},createdAt:now};
    await markers.insertOne(marker,opts);await logTx(marker,opts);
    return result;
  });
}
async function begin(user,now=new Date()){
  const claimId=randomBytes(16).toString('hex');
  return db.withRequiredTx(async session=>{
    const opts={session},fresh=await users.collection().findOne({_id:user._id},opts),s=state(fresh,now);
    if(s.freeAvailable||!s.adRemaining||s.pending||s.cooldown||now.getTime()+PENDING_MS>=new Date(s.dayKey).getTime()+86400000)throw new Error('AD_NOT_AVAILABLE');
    const ad=fresh.miniDailyAds?.day===s.dayKey?fresh.miniDailyAds:{day:s.dayKey,count:0};
    await users.collection().updateOne({_id:user._id},{$set:{miniDailyAds:{...ad,pending:{claimId,expiresAt:new Date(now.getTime()+PENDING_MS)}}}},opts);
    return {claimId};
  });
}
async function confirm(user,now=new Date()){
  const amount=ADS[randomInt(ADS.length)];
  return db.withRequiredTx(async session=>{
    const opts={session},fresh=await users.collection().findOne({_id:user._id},opts),s=state(fresh,now);
    if(!s.pending||!s.adRemaining)return {ignored:true};
    const ad=fresh.miniDailyAds,claimId=ad.pending.claimId,key='mini-ad:'+claimId;
    const result=await credit(fresh,amount,'mini_daily_ad_reward',key,session,now);
    await users.collection().updateOne({_id:user._id},{$set:{miniDailyAds:{day:s.dayKey,count:Number(ad.count||0)+1,lastReward:{claimId,amount},cooldownUntil:new Date(now.getTime()+COOLDOWN_MS)}}},opts);
    return result;
  });
}
function register(app,auth,tgUser){
  const ready=()=>db.isHistoryConfigured()&&!db.isDbOneWriteBlocked();
  const wrap=fn=>async(req,res)=>{try{const user=await ensureUser(tgUser(req.telegramUser));return res.json({ok:true,...await fn(user,req)});}catch(e){const code=String(e?.message||e),known=['DAILY_ALREADY_CLAIMED','AD_NOT_AVAILABLE','TREASURY_INSUFFICIENT','REWARDS_UNAVAILABLE'].includes(code);return res.status(known?409:503).json({ok:false,error:known?code:'REWARDS_UNAVAILABLE',message:known?code.replaceAll('_',' '):'Rewards temporarily unavailable.'});}};
  app.post('/api/mini/daily/status',auth,wrap(user=>{const cfg=settings();return {...state(user),entryBlock:cfg.entryBlock,rewardBlock:ready()?cfg.rewardBlock:null};}));
  app.post('/api/mini/daily/free',auth,wrap(user=>{if(!ready())throw new Error('REWARDS_UNAVAILABLE');return free(user);}));
  app.post('/api/mini/daily/ad/start',auth,wrap(user=>{if(!ready()||!settings().rewardBlock)throw new Error('AD_NOT_AVAILABLE');return begin(user);}));
  app.get('/api/mini/daily/adsgram/:secret',async(req,res)=>{
    const cfg=settings();
    if(!cfg.rewardBlock||!secretMatches(req.params.secret,cfg.secret))return res.sendStatus(404);
    const raw=req.query.userid;
    if(typeof raw!=='string'||!/^\d{1,16}$/.test(raw)||!Number.isSafeInteger(Number(raw)))return res.sendStatus(400);
    try{const user=await getUser(raw);if(user)await confirm(user);return res.sendStatus(200);}catch(e){return res.sendStatus(503);}
  });
}
module.exports={register,state,settings,secretMatches,FREE,ADS,free,begin,confirm};
