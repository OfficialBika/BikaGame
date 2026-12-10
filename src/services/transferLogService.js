'use strict';
const crypto=require('node:crypto');
const db=require('../config/database');
const logger=require('../utils/logger');
const {COIN}=require('../config/constants');

const channelId=()=>{const id=String(process.env.TRANSFER_LOG_CHANNEL_ID||'').trim();return /^-100\d{5,16}$/.test(id)?id:null;};
const escape=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const safeText=(v,n=160)=>Array.from(String(v??'')).slice(0,n).join('');
const fmt=v=>Number.isFinite(Number(v))&&v!=null?Number(v).toLocaleString('en-US'):'—';
function userSnapshot(u){return {userId:String(u?.userId??''),firstName:safeText(u?.firstName),lastName:safeText(u?.lastName),username:safeText(u?.username,64),walletId:safeText(u?.walletId,64),balance:Number(u?.balance??0)};}
function mention(u,id){const uid=String(u?.userId||id||'');const name=escape([u?.firstName,u?.lastName].filter(Boolean).join(' ').trim()||u?.username||'BIKA User');return /^\d{1,16}$/.test(uid)?'<a href="tg://user?id='+uid+'">'+name+'</a>':name;}
function userLines(label,u,id,wallet){
  const uid=String(u?.userId||id||'');
  return ['<b>'+label+':</b> '+mention(u,uid),'User ID: <code>'+escape(uid||'—')+'</code>','Username: '+escape(u?.username?'@'+u.username:'—'),'Wallet: <code>'+escape(wallet||u?.walletId||'—')+'</code>','Balance after: <b>'+fmt(u?.balance)+' '+escape(COIN)+'</b>'];
}
function myanmarTime(value) {
  return new Date(value).toLocaleString('en-GB',{timeZone:'Asia/Yangon',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
}
function buildLog(doc){
  const isTransfer=doc.type==='gift'&&doc.meta?.source==='mini_wallet',isStars=doc.type==='stars_bal_purchase';
  const isWeekly=doc.type==='weekly_pass_purchase';
  if(!isTransfer&&!isStars&&!isWeekly)return null;
  const dateText=myanmarTime(doc.createdAt);
  const audit=doc.walletAudit||{},m=doc.meta||{};
  if(isWeekly){
    return [
      '🎟️ <b>WEEKLY BAL PASS PURCHASE</b>', '━━━━━━━━━━━━━━━━',
      'Status: ✅ Completed', 'Purchased: <code>'+dateText+' (MMT)</code>', '',
      ...userLines('Buyer',audit.recipient,doc.toUserId), '',
      'Stars paid: <b>'+fmt(m.stars)+' XTR</b>',
      'Pass: '+fmt(m.days)+' days · '+fmt(m.dailyReward)+' Bal per daily claim',
      'First claim date: '+myanmarTime(m.startsAt).split(',')[0]+' (MMT)',
      'Expires: <code>'+myanmarTime(m.expiresAt)+' (MMT)</code>',
      'Source: Mini App', 'Charge ID: <code>'+escape(m.telegramPaymentChargeId)+'</code>',
    ].join('\n');
  }
  const lines=[isTransfer?'💸 <b>BAL TRANSFER SUCCESS</b>':'⭐ <b>BAL TOP UP SUCCESS</b>','━━━━━━━━━━━━━━━━','Status: ✅ Completed','Ref: <code>'+escape(String(doc._id))+'</code>','Date: <code>'+escape(dateText)+' (MMT)</code>','Amount: <b>'+fmt(doc.amount)+' '+escape(COIN)+'</b>',''];
  if(isTransfer){
    lines.push(...userLines('Sender',audit.sender,doc.fromUserId,m.senderWalletId),'',...userLines('Recipient',audit.recipient,doc.toUserId,m.recipientWalletId),'','📝 <b>Note:</b> '+escape(m.note||'—'),'Source: Mini App Wallet');
  }else{
    lines.push(...userLines('Buyer',audit.recipient,doc.toUserId),'','Stars paid: <b>'+fmt(m.stars)+' XTR</b>','Rate: 1 Star = '+fmt(m.exchangeRate)+' '+escape(COIN),'Source: '+(m.source==='mini_app'?'Mini App':'Telegram Bot'),'Charge ID: <code>'+escape(safeText(m.telegramPaymentChargeId,256))+'</code>');
  }
  return lines.join('\n');
}
async function enqueue(doc,opts={}){
  const destination=channelId();
  if(!destination)return false;
  const message=buildLog(doc);
  if(!message)return false;
  // Same DB1 transaction as credit/debit and ledger. Never send before commit.
  await db.col('transfer_log_outbox').insertOne({_id:String(doc._id),channelId:destination,message,createdAt:doc.createdAt,nextAttemptAt:new Date(),attempts:0,leaseUntil:new Date(0)},opts);
  return true;
}
function privateChannel(chat){return chat?.type==='channel'&&!chat.username&&!(chat.active_usernames||[]).length;}
let timer=null,running=false;
async function flush(bot,{limit=20,now=()=>new Date()}={}){
  const destination=channelId();
  if(!destination||running)return 0;
  running=true;
  try{
    const chat=await bot.telegram.getChat(destination);
    if(!privateChannel(chat))throw new Error('TRANSFER_LOG_CHANNEL_MUST_BE_PRIVATE');
    const queue=db.col('transfer_log_outbox');let sent=0;
    for(let i=0;i<limit;i++){
      const at=now(),lease=crypto.randomUUID();
      const raw=await queue.findOneAndUpdate({channelId:destination,nextAttemptAt:{$lte:at},leaseUntil:{$lte:at}},{$set:{lease,leaseUntil:new Date(at.getTime()+120000)},$inc:{attempts:1}},{sort:{createdAt:1},returnDocument:'after'});
      const row=raw?.value!==undefined?raw.value:raw;
      if(!row)break;
      try{
        await bot.telegram.sendMessage(destination,row.message,{parse_mode:'HTML',protect_content:true,link_preview_options:{is_disabled:true}});
        await queue.deleteOne({_id:row._id,lease});
        sent++;
      }catch(err){
        const retry=Number(err?.response?.parameters?.retry_after)||0;
        const delay=Math.max(retry*1000,Math.min(3600000,15000*2**Math.min(8,row.attempts||1)));
        await queue.updateOne({_id:row._id,lease},{$set:{nextAttemptAt:new Date(now().getTime()+delay),leaseUntil:new Date(0)},$unset:{lease:''}});
        logger.warn('Transfer log delivery failed; queued for retry (ref '+row._id+').');
        // Stop batch on channel outage/rate limit rather than flooding Telegram.
        break;
      }
    }
    return sent;
  }finally{running=false;}
}
function start(bot){
  if(timer||!channelId())return;
  const tick=()=>flush(bot).catch(()=>logger.warn('Transfer log delivery unavailable; check private channel configuration and bot permissions.'));
  timer=setInterval(tick,15000);timer.unref?.();tick();
}
function stop(){if(timer)clearInterval(timer);timer=null;}
module.exports={channelId,userSnapshot,mention,buildLog,enqueue,privateChannel,flush,start,stop};
