'use strict';

const { randomUUID } = require('node:crypto');
const { getDb, withRequiredTx, col } = require('../config/database');
const { env } = require('../config/env');
const { ensureUser } = require('./economyService');
const treasuryModel = require('../models/treasuryModel');
const { getTreasury, isOwner } = require('./treasuryService');
const { logTx } = require('./transactionService');
const logger = require('../utils/logger');
const { BANK, matches, formatQuestion, revealHint, formatCountdown, countdownDelay, origin, inRound, eligible } = require('./giveawayQuestions');

const ID = 'word-giveaway-v1';
const DELAY = 180000;
const HINT_INTERVAL = 180000;
const HINT_RETRY_MS = 30000;
const ORDER_WINDOW = 2000;
const MAX_ROUNDS = 5;
const PAYMENT_RETRY_MS = 30000;
const TREASURY_ERROR = 'GIVEAWAY_TREASURY_INSUFFICIENT';
let queue = Promise.resolve();
let timer = null;
let scheduled = false;
let discussionHint = null;
let active = null;
const store = () => getDb().collection('giveaway_state');
const read = () => store().findOne({ _id: ID });
const roundFilter = (s, phase) => ({ _id: ID, 'round.token': s.round.token, phase });
function serialize(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}
function report(err) { logger.error('Word giveaway: '+String(err?.message || err)); }
async function ownerNotice(bot, text) {
  try { await bot.telegram.sendMessage(env.OWNER_ID, text); } catch (err) { report(err); }
}
async function finishOpen(bot, s, reason) {
  // Return an unused reservation exactly once, atomically with cancellation.
  const update = { $set:{enabled:false,phase:'idle'}, $unset:{round:'',nextAt:'',channelId:'',discussionId:'',completed:''} };
  let result;
  if (s.round.reservedReward != null) {
    result = await withRequiredTx(async session => {
      const opts={session};
      const current=await store().findOne(roundFilter(s,s.phase),opts);
      if(!current) return {modifiedCount:0};
      const held=current.round.reservedReward;
      if(!Number.isSafeInteger(held)||held!==current.round.reward||held<=0) throw new Error('GIVEAWAY_INVALID_RESERVATION');
      const changed=await store().updateOne(roundFilter(s,s.phase),update,opts);
      if(!changed.modifiedCount) return changed;
      const refund=await treasuryModel.collection().updateOne({key:'treasury'},{$inc:{ownerBalance:held},$set:{updatedAt:new Date()}},opts);
      if(!refund.modifiedCount) throw new Error('GIVEAWAY_REFUND_FAILED');
      return changed;
    });
  } else {
    result=await store().updateOne(roundFilter(s,s.phase),update);
  }
  if (result.modifiedCount) { active=false; discussionHint=null; }
  if (result.modifiedCount && s.round.channelMessageId) {
    try { await bot.telegram.editMessageText(s.round.channelId,s.round.channelMessageId,undefined,(s.round.countdown?.text||s.round.pendingHint?.post||s.round.post)+'\n\n⛔ Giveaway ရပ်ဆိုင်းထားပါသည်။'); } catch (err) { report(err); }
  }
  if (result.modifiedCount && reason) await ownerNotice(bot, reason);
}
async function resolveChat(bot) {
  const configured = String(process.env.GW_CHANNEL_ID || '').trim();
  if (!configured) throw new Error('GW_CHANNEL_ID is missing');
  const channel = await bot.telegram.getChat(configured);
  if (channel.type !== 'channel' || !channel.linked_chat_id) throw new Error('Giveaway channel must have a linked discussion group');
  const channelId = String(channel.id), discussionId = String(channel.linked_chat_id);
  if (process.env.GW_DISCUSSION_CHAT_ID && String(process.env.GW_DISCUSSION_CHAT_ID).trim() !== discussionId) throw new Error('GW_DISCUSSION_CHAT_ID does not match the linked group');
  const botId = bot.botInfo?.id || (await bot.telegram.getMe()).id;
  const [a,b] = await Promise.all([bot.telegram.getChatMember(channelId,botId),bot.telegram.getChatMember(discussionId,botId)]);
  if (!(a.status==='creator'||(a.status==='administrator'&&a.can_post_messages))) throw new Error('Bot must be channel admin with Post Messages');
  if (!['creator','administrator'].includes(b.status)) throw new Error('Bot must be discussion group admin to receive all comments');
  return {channelId,discussionId};
}
async function publish(bot,s) {
  const q = BANK[s.cursor];
  if (!q) {
    const done=await store().updateOne({_id:ID,phase:'waiting',enabled:true,cursor:s.cursor},{$set:{enabled:false,phase:'idle'},$unset:{nextAt:'',channelId:'',discussionId:'',completed:''}});
    if(done.modifiedCount) await ownerNotice(bot,'Giveaway OFF: unique question bank exhausted. Append new questions before restarting.');
    return;
  }
  const treasury=await getTreasury();
  if (!treasury || Number(treasury.ownerBalance)<q.reward || treasury.maintenanceMode) {
    const done=await store().updateOne({_id:ID,phase:'waiting',enabled:true,cursor:s.cursor},{$set:{enabled:false,phase:'idle'},$unset:{nextAt:'',channelId:'',discussionId:'',completed:''}});
    if(done.modifiedCount) await ownerNotice(bot,'Giveaway OFF: treasury balance insufficient or maintenance is active.');
    return;
  }
  const round={token:randomUUID(),answer:q.answer,reward:q.reward,reservedReward:q.reward,post:formatQuestion(q,s.completed+1),channelId:s.channelId,discussionId:s.discussionId,createdAt:new Date(),countdown:{step:3,index:s.cursor,text:formatCountdown(3,s.completed+1,s.cursor)}};
  const filter={_id:ID,enabled:true,phase:'waiting',cursor:s.cursor};
  let result;
  try {
    result=await withRequiredTx(async session=>{
      const opts={session};
      const changed=await store().updateOne(filter,{$set:{phase:'publishing',round},$inc:{cursor:1},$unset:{nextAt:''}},opts);
      if(!changed.modifiedCount) return changed;
      const debit=await treasuryModel.collection().updateOne({key:'treasury',ownerBalance:{$gte:q.reward},maintenanceMode:{$ne:true}},{$inc:{ownerBalance:-q.reward},$set:{updatedAt:new Date()}},opts);
      if(!debit.modifiedCount) throw new Error(TREASURY_ERROR);
      return changed;
    });
  } catch(err) {
    if(err?.message!==TREASURY_ERROR) throw err;
    const stopped=await store().updateOne(filter,{$set:{enabled:false,phase:'idle'},$unset:{nextAt:'',channelId:'',discussionId:'',completed:''}});
    if(stopped.modifiedCount) await ownerNotice(bot,'Giveaway OFF: could not reserve '+q.reward.toLocaleString('en-US')+' Bal. Check /treasury.');
    return;
  }
  if(!result.modifiedCount) return;
  // A failed/ambiguous send must never be automatically retried: the channel
  // may already have received the post. An automatic forward can reconcile it.
  try {
    const sent=await bot.telegram.sendMessage(round.channelId,round.countdown.text);
    await confirmPublished({round},Number(sent.message_id));
  } catch(err) { report(err); }
}
async function confirmPublished(s,channelMessageId) {
  const c=s.round.countdown;
  const fields=c
    ? {phase:'countdown','round.channelMessageId':channelMessageId,'round.countdown.nextAt':new Date(Date.now()+countdownDelay(c.index,c.step))}
    : {phase:'open','round.channelMessageId':channelMessageId,'round.nextHintAt':new Date(Date.now()+HINT_INTERVAL)};
  await store().updateOne(roundFilter(s,'publishing'),{$set:fields});
}
async function openCountdown(s,shownAt=new Date()) {
  await store().updateOne({...roundFilter(s,'countdown'),enabled:true,'round.countdown.step':1},{$set:{phase:'open','round.openedAt':shownAt,'round.nextHintAt':new Date(Date.now()+HINT_INTERVAL)},$unset:{'round.countdown':''}});
}
async function advanceCountdown(bot,s) {
  const r=s.round,c=r.countdown;
  if(!s.enabled||!r.channelMessageId||!c||Date.now()<new Date(c.nextAt).getTime()) return;
  const step=c.step-1;
  const next=step===0?r.post:formatCountdown(step,s.completed+1,c.index);
  const filter={...roundFilter(s,'countdown'),enabled:true,'round.countdown.step':c.step};
  // Keep the same step until Telegram confirms the edit. A crash retries
  // the identical text; no extra post, skipped step, or duplicate reservation.
  const attemptAt=c.attemptAt||new Date();
  const staged=await store().updateOne(filter,{$set:{'round.countdown.attemptAt':attemptAt,'round.countdown.nextAt':new Date(Date.now()+HINT_RETRY_MS)}});
  if(!staged.modifiedCount) return;
  let edited;
  try {
    edited=await bot.telegram.editMessageText(r.channelId,r.channelMessageId,undefined,next);
  } catch(err) {
    const description=String(err?.response?.description||err?.message||err);
    if(!/message is not modified/i.test(description)) {
      const retryAfter=Number(err?.response?.parameters?.retry_after)||0;
      if(retryAfter*1000>HINT_RETRY_MS) await store().updateOne(filter,{$set:{'round.countdown.nextAt':new Date(Date.now()+retryAfter*1000)}});
      report(err);
      return;
    }
  }
  if(step===0) {
    // For a successful edit use Telegram's timestamp, if present. On an
    // ambiguous retry the earlier attempt is a conservative lower bound.
    const shownAt=edited?.edit_date?new Date(edited.edit_date*1000):(edited?new Date():new Date(attemptAt));
    return openCountdown(s,shownAt);
  }
  await store().updateOne(filter,{$set:{'round.countdown.step':step,'round.countdown.text':next,'round.countdown.nextAt':new Date(Date.now()+countdownDelay(c.index,step))},$unset:{'round.countdown.attemptAt':''}});
}
async function reconcile(s,message) {
  const root=message.is_automatic_forward ? message : message.reply_to_message;
  const channelMessageId=origin(root,s.round.channelId);
  if (!channelMessageId || String(root?.chat?.id || message.chat.id)!==s.round.discussionId) return s;
  // Once the channel ID is known, authentic forward metadata identifies the
  // same post even if Telegram supplies an older, pre-edit text in a reply.
  if (s.round.channelMessageId ? s.round.channelMessageId!==channelMessageId : root.text!==(s.round.countdown?.text||s.round.post)) return s;
  await store().updateOne({_id:ID,'round.token':s.round.token,phase:{$in:['publishing','countdown','open','candidate']}},{$set:{'round.channelMessageId':channelMessageId,'round.rootId':Number(root.message_id)}});
  if(s.phase==='publishing') await confirmPublished(s,channelMessageId);
  // The question may already be visible if the last edit succeeded but the
  // response was lost. Only authentic matching forward text can confirm it.
  if(s.phase==='countdown'&&s.round.countdown?.step===1&&s.round.countdown.attemptAt&&root.text===s.round.post) {
    await openCountdown(s,root.edit_date?new Date(root.edit_date*1000):new Date(s.round.countdown.attemptAt));
  }
  return read();
}
async function advanceHint(bot,s) {
  const r=s.round;
  if(!s.enabled||!r?.channelMessageId||r.nextHintAt===null) return;
  const due=r.nextHintAt==null?new Date(r.createdAt).getTime()+HINT_INTERVAL:new Date(r.nextHintAt).getTime();
  if(!Number.isFinite(due)||Date.now()<due) return;
  const filter={...roundFilter(s,'open'),enabled:true,'round.post':r.post};
  let pending=r.pendingHint;
  if(!pending) {
    pending=revealHint(r.post,r.answer);
    if(!pending) {
      await store().updateOne(filter,{$set:{'round.nextHintAt':null}});
      return;
    }
  }
  // Persist the exact edit before Telegram I/O. After a crash or uncertain
  // response, retry the same text, never skip another hidden letter.
  const staged=await store().updateOne(filter,{$set:{'round.pendingHint':pending,'round.nextHintAt':new Date(Date.now()+HINT_RETRY_MS)}});
  if(!staged.modifiedCount) return;
  try {
    await bot.telegram.editMessageText(r.channelId,r.channelMessageId,undefined,pending.post);
  } catch(err) {
    const description=String(err?.response?.description||err?.message||err);
    if(!/message is not modified/i.test(description)) {
      const retryAfter=Number(err?.response?.parameters?.retry_after)||0;
      if(retryAfter*1000>HINT_RETRY_MS) await store().updateOne(filter,{$set:{'round.nextHintAt':new Date(Date.now()+retryAfter*1000)}});
      report(err);
      return;
    }
  }
  await store().updateOne({...filter,'round.pendingHint.post':pending.post},{$set:{'round.post':pending.post,'round.nextHintAt':pending.last?null:new Date(Date.now()+HINT_INTERVAL)},$unset:{'round.pendingHint':''}});
}
async function accept(s,message) {
  if (!s?.enabled || !s.round || !['open','candidate'].includes(s.phase) || !eligible(message) || !inRound(message,s.round) || !matches(message.text,s.round.answer)) return;
  // Ignore delayed comments from before the question was revealed.
  if(s.round.openedAt && Number.isFinite(message.date) && message.date<Math.floor(new Date(s.round.openedAt).getTime()/1000)) return;
  const candidate={messageId:Number(message.message_id),user:{id:message.from.id,first_name:message.from.first_name || '',last_name:message.from.last_name || '',username:message.from.username || null}};
  if(!Number.isSafeInteger(candidate.messageId)||candidate.messageId<=0) return;
  // Telegram group message IDs define order. Briefly allow reordered webhook
  // deliveries to replace a later candidate before locking the winner.
  const initial=await store().updateOne({_id:ID,enabled:true,'round.token':s.round.token,phase:'open'},{$set:{phase:'candidate','round.candidate':candidate,'round.chooseAt':new Date(Date.now()+ORDER_WINDOW)}});
  if(!initial.modifiedCount) await store().updateOne({_id:ID,enabled:true,'round.token':s.round.token,phase:'candidate','round.candidate.messageId':{$gt:candidate.messageId},'round.chooseAt':{$gt:new Date()}},{$set:{'round.candidate':candidate}});
}
async function pay(s) {
  // Lock the selected candidate before user creation or balance operations.
  if(s.phase==='candidate') {
    const lock=await store().updateOne({...roundFilter(s,'candidate'),'round.chooseAt':{$lte:new Date()}},{$set:{phase:'paying'}});
    if(!lock.modifiedCount) return;
    s=await read();
  }
  if(s?.phase!=='paying') return;
  const round=s.round;
  await ensureUser(round.candidate.user);
  await withRequiredTx(async session=>{
    const opts={session};
    const current=await store().findOne(roundFilter(s,'paying'),opts);
    if(!current) return;
    const winner=current.round.candidate.user.id;
    const amount=current.round.reward;
    // The state transition, treasury debit, user credit and ledger outbox
    // commit in the SAME DB1 transaction. No retry can pay twice.
    const held=current.round.reservedReward;
    if(held!=null && (!Number.isSafeInteger(held)||held!==amount||held<=0)) throw new Error('GIVEAWAY_INVALID_RESERVATION');
    const changed=await store().updateOne(roundFilter(s,'paying'),{$set:{phase:'paid','round.paidAt':new Date()},$unset:{'round.reservedReward':'','round.paymentError':'','round.retryAt':''}},opts);
    if(!changed.modifiedCount) throw new Error('GIVEAWAY_STATE_CHANGED');
    // Existing rounds created before this fix have no reservation. Debit only
    // those legacy rounds; never debit an already-funded round a second time.
    if(held==null) {
      const debit=await treasuryModel.collection().updateOne({key:'treasury',ownerBalance:{$gte:amount}},{$inc:{ownerBalance:-amount},$set:{updatedAt:new Date()}},opts);
      if(!debit.modifiedCount) throw new Error(TREASURY_ERROR);
    }
    const user=await col('users').findOne({userId:{$in:[winner,String(winner)]}},opts);
    if(!user) throw new Error('GIVEAWAY_USER_NOT_FOUND');
    const credit=await col('users').updateOne({_id:user._id},{$inc:{balance:amount,totalWon:amount},$set:{updatedAt:new Date()}},opts);
    if(!credit.modifiedCount) throw new Error('GIVEAWAY_CREDIT_FAILED');
    await logTx({type:'giveaway_win',fromUserId:'TREASURY',toUserId:user.userId,amount,meta:{source:'channel_word_giveaway'}},opts);
  });
}
function escapeHtml(s) { return String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c])); }
async function notify(bot,s) {
  const r=s.round, c=r.candidate, now=new Date();
  const lease=randomUUID();
  const claimed=await store().updateOne({...roundFilter(s,'paid'),$or:[{'round.notifyUntil':{$exists:false}},{'round.notifyUntil':{$lte:now}}]},{$set:{'round.notifyUntil':new Date(Date.now()+60000),'round.notifyLease':lease}});
  if(!claimed.modifiedCount) return;
  const name=escapeHtml([c.user.first_name,c.user.last_name].filter(Boolean).join(' ') || 'Winner');
  const text='🎉 <b>GIVEAWAY WINNER</b>\n━━━━━━━━━━━━━━━━\n👤 Winner: <a href="tg://user?id='+c.user.id+'">'+name+'</a>\n✅ Answer: <b>'+r.answer.toUpperCase()+'</b>\n💰 Reward: <b>+'+r.reward.toLocaleString('en-US')+' Bal</b>\n\nဆုငွေကို Balance ထဲ ထည့်သွင်းပေးပြီးပါပြီ။';
  try {
    await bot.telegram.sendMessage(r.discussionId,text,{parse_mode:'HTML',reply_parameters:{message_id:c.messageId,allow_sending_without_reply:true}});
  } catch(err) {
    // Retry notification only, never the financial transaction.
    report(err); return;
  }
  try { await bot.telegram.editMessageText(r.channelId,r.channelMessageId,undefined,(r.pendingHint?.post||r.post)+'\n\n✅ ဆုရရှိသူ ထွက်ပေါ်ပြီးပါပြီ။\nAnswer: '+r.answer.toUpperCase()); } catch(err) { report(err); }
  const done=s.completed+1;
  // Read enabled again: /gw off must cancel the next round, not undo a payout.
  const current=await read();
  if(current?.round?.token!==r.token) return;
  const next=Boolean(current.enabled && done<MAX_ROUNDS && current.cursor<BANK.length);
  const filter={...roundFilter(s,'paid'),'round.notifyLease':lease,enabled:current.enabled};
  const result=await store().updateOne(filter,next?{$set:{phase:'waiting',completed:done,nextAt:new Date(new Date(r.paidAt).getTime()+DELAY)},$unset:{round:''}}:{$set:{enabled:false,phase:'idle'},$unset:{round:'',nextAt:'',completed:'',channelId:'',discussionId:''}});
  if(result.modifiedCount) {
    active=next;
    if(!next) { discussionHint=null; await ownerNotice(bot,'Giveaway OFF — '+done+'/5 rounds completed.'); }
  }
}
async function tick(bot) {
  let s=await read();
  active=Boolean(s && s.phase!=='idle');
  if(!active) { discussionHint=null; return; }
  if(s.discussionId) discussionHint=s.discussionId;
  if(s.phase==='waiting' && s.enabled && new Date(s.nextAt).getTime()<=Date.now()) return publish(bot,s);
  if(s.phase==='publishing' && Date.now()-new Date(s.round.createdAt).getTime()>120000) return finishOpen(bot,s,'Giveaway OFF: channel delivery could not be confirmed. Check the channel before restarting.');
  if(s.phase==='countdown' && s.enabled) return advanceCountdown(bot,s);
  if(s.phase==='open' && s.enabled) return advanceHint(bot,s);
  if(s.phase==='paying' && s.round.retryAt && new Date(s.round.retryAt).getTime()>Date.now()) return;
  if(s.phase==='paying' || (s.phase==='candidate' && new Date(s.round.chooseAt).getTime()<=Date.now())) {
    try { await pay(s); }
    catch(err) {
      const pending=await read();
      if(pending?.phase!=='paying'||pending.round.token!==s.round.token) throw err;
      const code=String(err?.message||err).slice(0,200);
      const changed=await store().updateOne(roundFilter(pending,'paying'),{$set:{'round.retryAt':new Date(Date.now()+PAYMENT_RETRY_MS),'round.paymentError':code}});
      if(changed.modifiedCount && pending.round.paymentError!==code) {
        report(err);
        await ownerNotice(bot,code===TREASURY_ERROR
          ? '⚠️ Giveaway winner payment pending. Legacy round needs '+pending.round.reward.toLocaleString('en-US')+' Bal in Bot Bank. Winner retained; check /treasury. Auto retry every 30s, or /gw retry after funds are available.'
          : '⚠️ Giveaway payment pending. Winner retained; will retry automatically in 30s. Check server logs or /gw.');
      }
      return;
    }
    s=await read();
  }
  if(s?.phase==='paid') await notify(bot,s);
}
async function command(bot,ctx,action) {
  if(ctx.chat?.type!=='private') return;
  const treasury=await getTreasury();
  if(!isOwner(ctx,treasury)) return;
  const s=await read();
  if(action==='off') {
    if(s?.round && ['candidate','paying','paid'].includes(s.phase)) {
      await store().updateOne({_id:ID},{$set:{enabled:false}});
      return ctx.reply('🛑 Giveaway OFF — already selected winner will be paid; no new round.');
    }
    if(s?.round) await finishOpen(bot,s);
    else if(s) await store().updateOne({_id:ID},{$set:{enabled:false,phase:'idle'},$unset:{round:'',nextAt:'',completed:'',channelId:'',discussionId:''}});
    return ctx.reply('🛑 Giveaway OFF');
  }
  if(action==='retry') {
    if(s?.phase!=='paying') return ctx.reply('No pending giveaway payment.');
    await store().updateOne(roundFilter(s,'paying'),{$unset:{'round.retryAt':''}});
    active=true;
    await tick(bot);
    const after=await read();
    return ctx.reply(after?.phase==='paying'?'Payment still pending: '+(after.round.paymentError||'retry required'):'Winner payment processed. Check /gw for status.');
  }
  if(action!=='on') {
    const lines=['Usage: /gw on | /gw off | /gw retry','Status: '+(s?.enabled?'ON':'OFF')+' ('+(s?.phase||'idle')+')'];
    if(s?.round) {
      lines.push('Reward: '+s.round.reward.toLocaleString('en-US')+' Bal');
      if(s.round.reservedReward!=null) lines.push('Reserved: '+s.round.reservedReward.toLocaleString('en-US')+' Bal');
      if(s.phase==='paying') {
        lines.push('Winner ID: '+s.round.candidate.user.id,'Bot Bank: '+Number(treasury.ownerBalance||0).toLocaleString('en-US')+' Bal','Pending: '+(s.round.paymentError||'processing'));
      }
    }
    return ctx.reply(lines.join('\n'));
  }
  if(s?.enabled || (s && s.phase!=='idle')) return ctx.reply('Giveaway already active or finishing a previous winner.');
  const cursor=s?.cursor||0;
  if(BANK.length-cursor<MAX_ROUNDS) return ctx.reply('Giveaway OFF: fewer than five unused questions remain.');
  if(treasury.maintenanceMode) return ctx.reply('Giveaway OFF: maintenance mode.');
  const budget=BANK.slice(cursor,cursor+MAX_ROUNDS).reduce((sum,q)=>sum+q.reward,0);
  if(Number(treasury.ownerBalance)<budget) return ctx.reply('Giveaway OFF: Treasury needs '+budget.toLocaleString('en-US')+' Bal for these 5 rounds.');
  let chats;
  try { chats=await resolveChat(bot); } catch(err) { return ctx.reply('Giveaway OFF: '+String(err?.message||err)); }
  await store().updateOne({_id:ID},{$setOnInsert:{cursor:0,phase:'idle',enabled:false}},{upsert:true});
  const started=await store().updateOne({_id:ID,phase:'idle',enabled:false,cursor},{$set:{...chats,enabled:true,phase:'waiting',completed:0,nextAt:new Date()}});
  if(!started.modifiedCount) return ctx.reply('Giveaway already active.');
  discussionHint=chats.discussionId;
  active=true;
  await ctx.reply('🟢 Giveaway ON — 5 rounds, countdown before each question, 3-minute interval after each winner.');
  await tick(bot);
}
function register(bot) {
  bot.use(async(ctx,next)=>{
    const m=ctx.update?.message;
    const text=m?.text||'';
    const cmd=/^\/gw(?:@([a-zA-Z0-9_]+))?(?:\s+(\S+))?\s*$/i.exec(text);
    if(cmd && (!cmd[1]||cmd[1].toLowerCase()===String(bot.botInfo?.username||'').toLowerCase())) {
      try { await serialize(()=>command(bot,ctx,String(cmd[2]||'').toLowerCase())); } catch(err) { report(err); await ctx.reply('Giveaway error; check server logs.'); }
      return;
    }
    if(!m || !discussionHint || String(m.chat?.id)!==discussionHint || (!m.is_automatic_forward && !eligible(m))) return next();
    try {
      await serialize(async()=>{
        let s=await read();
        if(!s?.enabled||!s.round||!['publishing','countdown','open','candidate'].includes(s.phase)) return;
        if(m.is_automatic_forward||m.reply_to_message?.is_automatic_forward) s=await reconcile(s,m);
        await accept(s,m);
      });
    } catch(err) { report(err); }
    return next();
  });
}
async function start(bot) {
  if(timer) return;
  try { const s=await read(); discussionHint=s?.discussionId||null; active=Boolean(s && s.phase!=='idle'); } catch(err) { active=null; report(err); }
  timer=setInterval(()=>{
    if(scheduled || active===false) return;
    scheduled=true;
    serialize(()=>tick(bot)).catch(report).finally(()=>{scheduled=false;});
  },500);
  timer.unref?.();
}
function stop() { if(timer) clearInterval(timer); timer=null; }
module.exports={register,start,stop};
