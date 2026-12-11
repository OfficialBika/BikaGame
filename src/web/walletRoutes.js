'use strict';
const { ensureUser, getUser } = require('../services/economyService');
const { verifyTelegramMiniAppInitData, getInitDataFromRequest } = require('./telegramMiniAuth');
const { getWallet, lookupWallet, transferByWallet } = require('../services/walletService');
const { COIN } = require('../config/constants');
const { env } = require('../config/env');
const txModel = require('../models/transactionModel');
const weekly = require('../services/weeklyPassService');
const stars = require('../services/starsBalanceService');
const db = require('../config/database');
const dailyBonus = require('../services/miniDailyBonusService');
function auth(req,res,next){try{const initData=getInitDataFromRequest(req);const a=verifyTelegramMiniAppInitData(initData);req.telegramUser=a.user;return next();}catch(err){const code=String(err?.message||err);const map={MINIAPP_AUTH_MISSING:[401,'Telegram login missing. Open this page from Telegram.'],MINIAPP_AUTH_INVALID:[401,'Telegram login invalid.'],MINIAPP_AUTH_EXPIRED:[401,'Telegram login expired. Please reopen the Mini App.']};const [status,message]=map[code]||[401,'Telegram authentication failed.'];return res.status(status).json({ok:false,error:code,message});}}
function tgUser(u){return {id:u.id,username:u.username||null,first_name:u.first_name||null,last_name:u.last_name||null,language_code:u.language_code||null,is_premium:!!u.is_premium,photo_url:u.photo_url||null};}
function escHtml(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function displayName(u){return [u?.firstName,u?.lastName].filter(Boolean).join(' ').trim()||u?.username||'Bika Player';}
function sendError(res,err){const code=String(err?.message||err);const map={USER_NOT_FOUND:[404,'User data မတွေ့ပါ။ Bot ကို /start အရင်လုပ်ပါ။'],WALLET_INVALID:[400,'Wallet ID မမှန်ပါ။'],WALLET_NOT_FOUND:[404,'ဒီ Wallet ID ပိုင်ရှင်ကို မတွေ့ပါ။'],INVALID_TRANSFER_AMOUNT:[400,'Transfer amount မမှန်ပါ။'],TRANSFER_NOTE_REQUIRED:[400,'A transfer note is required.'],INVALID_TRANSFER_NOTE:[400,'Note must be text, up to 200 characters.'],TRANSFER_SELF:[400,'ကိုယ့် Wallet ကိုယ် ပြန်လွှဲလို့မရပါ။'],INSUFFICIENT:[400,'Balance မလုံလောက်ပါ။']};const [status,message]=map[code]||[500,'Wallet server error ဖြစ်နေပါတယ်။'];return res.status(status).json({ok:false,error:code,message});}
function historyItem(x,userId){const mine=String(x.fromUserId)===String(userId);const other=mine?x.toUserId:x.fromUserId;return {id:String(x._id||''),direction:mine?'sent':'received',amount:Number(x.amount||0),otherUserId:other?String(other):null,source:x.meta?.source||null,note:typeof x.meta?.note==='string'?x.meta.note:'',createdAt:x.createdAt};}
async function notifyRecipient(bot,result,senderUserId){if(!bot||!result?.recipientUserId)return false;try{const sender=await getUser(senderUserId);const senderName=require('../utils/helpers').userDocLabelHtml({...sender,userId:senderUserId});const when=new Date(result.transferredAt||Date.now()).toLocaleString('en-GB',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false,timeZone:env.TZ});const text=['💸 <b>Balance Received</b>','',`You have received <b>${Number(result.amount||0).toLocaleString('en-US')} ${escHtml(COIN)}</b> from ${senderName}.`,'',`Sender: <code>${escHtml(result.senderWalletId||senderUserId)}</code>`,`Recipient ID: <code>${escHtml(result.walletId||'—')}</code>`,`Time: <code>${escHtml(when)}</code>`,...(result.note?['',`📝 <b>Note:</b> ${escHtml(result.note)}`]:[]),'','Your balance has been updated successfully.'].join('\n');await bot.telegram.sendMessage(Number(result.recipientUserId),text,{parse_mode:'HTML',link_preview_options:{is_disabled:true}});return true;}catch(err){console.warn('[WALLET_TRANSFER_DM_FAILED]',err?.code||err?.response?.error_code||'notification_failed');return false;}}
module.exports=function registerWalletRoutes(app,options={}){const bot=options.bot||null;
 dailyBonus.register(app,auth,tgUser);
 const starsAvailable=()=>stars.miniAppStarsEnabled()&&Boolean(bot?.telegram?.callApi)&&db.isHistoryConfigured()&&!db.isDbOneWriteBlocked();
 app.post('/api/mini/weekly/status',auth,async(req,res)=>{
   try { return res.json({ok:true,enabled:starsAvailable(),...await weekly.getStatus(req.telegramUser.id)}); }
   catch { return res.status(503).json({ok:false,message:'Weekly Bal Pass status unavailable.'}); }
 });
 app.post('/api/mini/weekly/invoice',auth,async(req,res)=>{
   if (!starsAvailable()) return res.status(503).json({ok:false,message:'Stars checkout unavailable.'});
   try {
     const id=req.telegramUser.id;
     await ensureUser(tgUser(req.telegramUser));
     if ((await weekly.getStatus(id)).active) return res.status(409).json({ok:false,message:'Your Weekly Bal Pass is already active.'});
     const url=await bot.telegram.callApi('createInvoiceLink',{
       title:'BIKA Weekly Bal Pass',description:'Claim 600,000 Bal each day for 7 calendar days, starting today. Unclaimed rewards expire at Myanmar midnight.',
       payload:weekly.invoicePayload(id),currency:'XTR',provider_token:'',prices:[{label:'Weekly Bal Pass',amount:weekly.PRICE}]
     });
     if (typeof url!=='string'||!url.startsWith('https://t.me/')) throw new Error('INVALID_INVOICE_LINK');
     return res.json({ok:true,url});
   } catch { return res.status(503).json({ok:false,message:'Unable to create a Weekly Bal Pass invoice.'}); }
 });
 app.post('/api/mini/weekly/claim',auth,async(req,res)=>{
   try { return res.json({ok:true,...await weekly.claim(req.telegramUser.id)}); }
   catch { return res.status(503).json({ok:false,message:'Unable to confirm your reward. Check status and retry.'}); }
 });
 app.post('/api/mini/wallet/stars/packages',auth,(req,res)=>{const enabled=starsAvailable();return res.json({ok:true,enabled,rate:stars.STAR_TO_BAL,packages:enabled?stars.PACKAGES.map(count=>({stars:count,balance:stars.packageBal(count)})):[]});});
 app.post('/api/mini/wallet/stars/invoice',auth,async(req,res)=>{if(!starsAvailable())return res.status(503).json({ok:false,error:'STARS_UNAVAILABLE',message:'Stars Top Up is unavailable.'});const count=req.body?.stars;if(typeof count!=='number'||!stars.isValidPackage(count))return res.status(400).json({ok:false,error:'INVALID_STARS_PACKAGE',message:'Invalid Stars package.'});try{await ensureUser(tgUser(req.telegramUser));const payload=stars.miniAppPayloadFor(count,req.telegramUser.id);const balance=stars.packageBal(count);const url=await bot.telegram.callApi('createInvoiceLink',{title:'BIKA Balance',description:balance.toLocaleString('en-US')+' Bal for '+count+' Telegram Stars',payload,currency:'XTR',provider_token:'',prices:[{label:'BIKA Balance',amount:count}]});if(typeof url!=='string'||!/^https:\/\/t\.me\//i.test(url))throw new Error('INVALID_INVOICE_LINK');return res.json({ok:true,url,payload});}catch(err){console.warn('[MINI_STARS_INVOICE_FAILED]',err?.code||err?.response?.error_code||'invoice_failed');return res.status(503).json({ok:false,error:'STARS_INVOICE_FAILED',message:'Unable to create a Stars invoice.'});}});
 app.post('/api/mini/wallet/stars/status',auth,async(req,res)=>{const payload=req.body?.payload;const parsed=typeof payload==='string'&&payload.length<=128?stars.parsePayload(payload):null;if(!parsed?.miniAppId||parsed.userId!==String(req.telegramUser.id))return res.status(400).json({ok:false,error:'INVALID_STARS_INVOICE',message:'Invalid invoice.'});try{const ids=[req.telegramUser.id,String(req.telegramUser.id)];const record=await db.col('stars_payment_idempotency').findOne({userId:{$in:ids},payload,type:'telegram_stars_purchase'},{maxTimeMS:3000});if(!record)return res.json({ok:true,credited:false});const user=await getUser(req.telegramUser.id);return res.json({ok:true,credited:true,balance:Number(user?.balance||0),stars:record.stars,amount:record.bal});}catch(err){return res.status(503).json({ok:false,error:'STARS_STATUS_UNAVAILABLE',message:'Payment status temporarily unavailable.'});}});
 app.post('/api/mini/wallet',auth,async(req,res)=>{try{await ensureUser(tgUser(req.telegramUser));return res.json({ok:true,wallet:await getWallet(req.telegramUser.id)});}catch(err){return sendError(res,err);}});
 app.post('/api/mini/wallet/lookup',auth,async(req,res)=>{try{return res.json({ok:true,wallet:await lookupWallet(req.body?.walletId)});}catch(err){return sendError(res,err);}});
 app.post('/api/mini/wallet/transfer',auth,async(req,res)=>{try{await ensureUser(tgUser(req.telegramUser));const result=await transferByWallet(req.telegramUser.id,req.body?.walletId,req.body?.amount,req.body?.note);const notificationSent=await notifyRecipient(bot,result,req.telegramUser.id);return res.json({ok:true,...result,notificationSent});}catch(err){return sendError(res,err);}});
 app.post('/api/mini/wallet/transfers',auth,async(req,res)=>{try{await ensureUser(tgUser(req.telegramUser));const limit=Math.min(100,Math.max(1,Number(req.body?.limit||50)));const ids=[req.telegramUser.id,String(req.telegramUser.id)];const docs=await txModel.collection().find({type:'gift','meta.source':'mini_wallet',$or:[{fromUserId:{$in:ids}},{toUserId:{$in:ids}}]}).sort({createdAt:-1}).limit(limit).toArray();return res.json({ok:true,items:docs.map(x=>historyItem(x,req.telegramUser.id))});}catch(err){return sendError(res,err);}});
};
