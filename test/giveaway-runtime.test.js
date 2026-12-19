'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const questions=require('../src/services/giveawayQuestions');
// Load the actual treasury model against a strict DB stub, so the tests cannot
// accidentally treat an unrelated collection as the existing Bot Bank.
function loadTreasuryModel(db){
 const m={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/models/treasuryModel.js'),'utf8'),{module:m,require:n=>{assert.equal(n,'../config/database');return db;}});
 return m.exports;
}

function harness(){
 let time=100000, serial=100, state=null, treasury={key:'treasury',ownerBalance:10000000,ownerUserId:1}, users=[], ledger=[], failLedger=false;
 const posts=[], replies=[], notices=[], edits=[];
 let editMode='ok';
 const clone=x=>structuredClone(x);
 class Clock extends Date { constructor(...a){super(...(a.length?a:[time]));} static now(){return time;} }
 const get=(o,k)=>k.split('.').reduce((v,p)=>v?.[p],o);
 const set=(o,k,v,remove=false)=>{const a=k.split('.'), last=a.pop();let p=o;for(const part of a)p=p[part]??={};if(remove)delete p[last];else p[last]=clone(v);};
 const match=(o,q)=>Boolean(o)&&Object.entries(q).every(([k,v])=>{
   if(k==='$or')return v.some(x=>match(o,x));
   const x=get(o,k);
   if(v&&typeof v==='object'&&!(v instanceof Date)){
     return Object.entries(v).every(([op,b])=>op==='$in'?b.includes(x):op==='$ne'?x!==b:op==='$gt'?x>b:op==='$gte'?x>=b:op==='$lte'?x<=b:op==='$exists'?(x!==undefined)===b:false);
   }
   return x===v;
 });
 const apply=(o,u,insert=false)=>{if(insert)for(const[k,v]of Object.entries(u.$setOnInsert||{}))set(o,k,v);for(const[k,v]of Object.entries(u.$set||{}))set(o,k,v);for(const[k,v]of Object.entries(u.$inc||{}))set(o,k,(get(o,k)||0)+v);for(const k of Object.keys(u.$unset||{}))set(o,k,null,true);};
 const store={
   findOne:async q=>match(state,q)?clone(state):null,
   updateOne:async(q,u,opts={})=>{
     if(!match(state,q)){if(!opts.upsert||state)return{modifiedCount:0};state={_id:q._id};apply(state,u,true);return{modifiedCount:0,upsertedCount:1};}
     apply(state,u);return{modifiedCount:1};
   }
 };
 const userCol={findOne:async q=>clone(users.find(u=>match(u,q))||null),updateOne:async(q,u)=>{const x=users.find(v=>match(v,q));if(!x)return{modifiedCount:0};apply(x,u);return{modifiedCount:1};}};
 const treasuryCol={findOne:async q=>match(treasury,q)?clone(treasury):null,updateOne:async(q,u)=>{if(!match(treasury,q))return{modifiedCount:0};apply(treasury,u);return{modifiedCount:1};}};
 const db={
   getDb:()=>({collection:()=>store}),
   col:name=>{if(name==='users')return userCol;if(name==='config')return treasuryCol;throw Error('WRONG_COLLECTION:'+name);},
   withRequiredTx:async f=>{const snapshot=clone({state,treasury,users,ledger});try{return await f({});}catch(e){({state,treasury,users,ledger}=snapshot);throw e;}}
 };
 const deps={
   'node:crypto':require('node:crypto'),
   '../config/database':db,'../config/env':{env:{OWNER_ID:1}},
   '../models/treasuryModel':loadTreasuryModel(db),
   './economyService':{ensureUser:async u=>{if(!users.some(x=>x.userId===u.id))users.push({_id:u.id,userId:u.id,balance:0,totalWon:0});}},
   './treasuryService':{getTreasury:async()=>loadTreasuryModel(db).collection().findOne({key:'treasury'}),isOwner:(ctx,t)=>ctx.from?.id===t.ownerUserId},
   './transactionService':{logTx:async x=>{if(failLedger)throw Error('ledger unavailable');ledger.push(clone(x));}},
   '../utils/logger':{error:()=>{}},'./giveawayQuestions':questions
 };
 const mod={exports:{}};
 const source=fs.readFileSync(path.join(__dirname,'../src/services/giveawayService.js'),'utf8');
 vm.runInNewContext(source+'\nmodule.exports.tick=tick;', {module:mod,require:n=>deps[n],Date:Clock,process:{env:{GW_CHANNEL_ID:'-1001'}},setInterval,clearInterval,Promise});
 let middleware;
 const bot={botInfo:{id:2,username:'bika'},use:f=>{middleware=f;},telegram:{
   getChat:async()=>({type:'channel',id:-1001,linked_chat_id:-1002}),
   getChatMember:async()=>({status:'administrator',can_post_messages:true}),
   sendMessage:async(id,text,extra)=>{const message_id=++serial;if(String(id)==='-1001')posts.push({message_id,text});else if(String(id)==='-1002')replies.push({text,extra});else notices.push(text);return{message_id};},
   editMessageText:async(id,messageId,inline,text)=>{
     edits.push({id,messageId,text});
     const p=posts.find(x=>x.message_id===messageId);
     if(editMode==='fail')throw Error('temporary edit failure');
     if(p.text===text)throw Error('Bad Request: message is not modified');
     p.text=text;
     if(editMode==='uncertain')throw Error('response lost after edit');
     return {edit_date:Math.floor(time/1000)};
   }
 }};
 mod.exports.register(bot);
 const command=(action,id=1,type='private')=>middleware({update:{message:{text:'/gw '+action}},chat:{type},from:{id},reply:async text=>notices.push(text)},async()=>{});
 const comment=(answer,id,messageId,other=false,oldText,date)=>{
   const p=posts.at(-1), root={message_id:p.message_id+1000,chat:{id:-1002},text:oldText??p.text,is_automatic_forward:true,forward_origin:{type:'channel',chat:{id:-1001},message_id:other?p.message_id+1:p.message_id}};
   return middleware({update:{message:{message_id:messageId,text:answer,date,chat:{id:-1002},from:{id,first_name:'Test'},reply_to_message:root}}},async()=>{});
 };
 return {command,comment,now:()=>time,tick:()=>mod.exports.tick(bot),advance:n=>{time+=n;},state:()=>clone(state),users:()=>clone(users),ledger:()=>clone(ledger),treasury:()=>clone(treasury),posts,replies,notices,edits,editMode:x=>{editMode=x;},oldRound:()=>{delete state.round.nextHintAt;},fail:x=>{failLedger=x;},bank:n=>{treasury.ownerBalance=n;},legacy:()=>{treasury.ownerBalance+=state.round.reservedReward;delete state.round.reservedReward;}};
}
async function finishCountdown(h){
 for(let i=0;i<3;i++){
  assert.equal(h.state().phase,'countdown');
  const c=h.state().round.countdown;
  h.advance(new Date(c.nextAt).getTime()-h.now());await h.tick();
 }
 assert.equal(h.state().phase,'open');
}
async function startRound(h){await h.command('on');await finishCountdown(h);h.edits.length=0;}
test('owner-only start, first message ID wins, atomic payout, five rounds and cleanup',async()=>{
 const h=harness();
 await h.command('on',7); await h.command('on',1,'supergroup'); assert.equal(h.posts.length,0);
 await h.command('on'); await h.command('on'); assert.equal(h.posts.length,1);await finishCountdown(h);
 for(let i=0;i<5;i++){
   const q=questions.BANK[i];
   await h.comment(q.answer,99,200+i*10,true);
   assert.equal(h.state().phase,'open');
   await h.comment(q.answer.toUpperCase(),10,204+i*10);
   await h.comment(q.answer,11,203+i*10);
   await h.comment(q.answer,12,205+i*10);
   h.advance(2001); await h.tick(); await h.tick();
   assert.equal(h.ledger().length,i+1); assert.equal(h.ledger().at(-1).toUserId,11);
   assert.equal(h.replies.at(-1).extra.reply_parameters.message_id,203+i*10);
   assert.equal(h.state().round,undefined);
   assert.equal(h.posts.length,i+1);
   if(i<4){h.advance(179999);await h.tick();assert.equal(h.posts.length,i+1);h.advance(1);await h.tick();assert.equal(h.posts.length,i+2);await finishCountdown(h);}
 }
 assert.equal(h.state().enabled,false);assert.equal(h.state().phase,'idle');assert.equal(h.state().cursor,5);
 assert.equal(h.users().find(u=>u.userId===11).balance,questions.BANK.slice(0,5).reduce((a,q)=>a+q.reward,0));
 await h.command('on');assert.equal(h.state().cursor,6);assert.equal(h.posts.length,6);
});
test('transaction rollback and retry retain winner, OFF prevents subsequent round',async()=>{
 const h=harness();await startRound(h);
 await h.comment('toolkit',21,201);
 h.advance(2001);h.fail(true);await h.tick();
 assert.equal(h.ledger().length,0);assert.equal(h.users()[0].balance,0);assert.equal(h.treasury().ownerBalance,9800000);
 assert.equal(h.state().phase,'paying');
 await h.command('off');h.fail(false);h.advance(30000);await h.tick();await h.tick();
 assert.equal(h.ledger().length,1);assert.equal(h.users()[0].balance,200000);assert.equal(h.state().phase,'idle');assert.equal(h.state().round,undefined);
 h.advance(180000);await h.tick();assert.equal(h.posts.length,1);
});

test('reserved reward survives zero available bank and is not debited twice',async()=>{
 const h=harness();await startRound(h);
 assert.equal(h.state().round.reservedReward,200000);
 assert.equal(h.treasury().ownerBalance,9800000);
 h.bank(0);await h.comment('toolkit',21,201);h.advance(2001);await h.tick();await h.tick();
 assert.equal(h.users()[0].balance,200000);assert.equal(h.treasury().ownerBalance,0);
 assert.equal(h.ledger().length,1);assert.equal(h.replies.length,1);
 assert.equal(h.state().round,undefined);
});
test('canceling an unanswered reserved round returns reward exactly once',async()=>{
 const h=harness();await startRound(h);
 assert.equal(h.treasury().ownerBalance,9800000);
 await h.command('off');await h.command('off');await h.tick();
 assert.equal(h.treasury().ownerBalance,10000000);assert.equal(h.state().round,undefined);
 assert.equal(h.state().cursor,1);assert.equal(h.ledger().length,0);
});
test('legacy insufficient payout backs off and retains winner until bank is funded',async()=>{
 const h=harness();await startRound(h);h.legacy();h.bank(0);
 await h.comment('toolkit',21,201);h.advance(2001);await h.tick();
 assert.equal(h.state().phase,'paying');assert.equal(h.state().round.candidate.user.id,21);
 assert.equal(h.state().round.paymentError,'GIVEAWAY_TREASURY_INSUFFICIENT');
 const noticeCount=h.notices.length;
 for(let i=0;i<10;i++){h.advance(500);await h.tick();}
 assert.equal(h.notices.length,noticeCount);assert.equal(h.ledger().length,0);
 h.bank(200000);await h.command('retry',99);assert.equal(h.ledger().length,0);
 await h.command('retry');await h.tick();assert.equal(h.ledger().length,1);
 assert.equal(h.users()[0].balance,200000);assert.equal(h.treasury().ownerBalance,0);
 assert.equal(h.state().round,undefined);
});

test('existing pre-fix winner is paid from the real config-backed bank',async()=>{
 const h=harness();await startRound(h);h.legacy();h.bank(222699336);
 await h.comment('TOOLKIT',21,201);h.advance(2001);await h.tick();await h.tick();
 assert.equal(h.ledger().length,1);assert.equal(h.users()[0].balance,200000);
 assert.equal(h.treasury().ownerBalance,222499336);assert.equal(h.replies.length,1);
 assert.equal(h.state().round,undefined);
});

test('unanswered round edits the same channel post once every three minutes and accepts stale forward text',async()=>{
 const h=harness();await startRound(h);
 const initial=h.posts[0].text, id=h.posts[0].message_id;
 const blanks=text=>text.split('\n')[4].split(' ').filter(x=>x==='_').length;
 const initialBlanks=blanks(initial);
 h.advance(179999);await h.tick();assert.equal(h.edits.length,0);
 h.advance(1);await h.tick();await h.tick();
 assert.equal(h.edits.length,1);assert.equal(h.edits[0].messageId,id);
 assert.equal(h.posts.length,1);assert.equal(blanks(h.posts[0].text),initialBlanks-1);
 assert.equal(h.state().round.post,h.posts[0].text);
 assert.equal(h.state().round.reward,200000);assert.equal(h.treasury().ownerBalance,9800000);
 h.advance(180000);await h.tick();assert.equal(blanks(h.posts[0].text),initialBlanks-2);
 await h.comment('TOOLKIT',21,201,false,initial);
 assert.equal(h.state().round.rootId,id+1000);
 assert.equal(h.state().phase,'candidate');
 h.advance(180000);await h.tick();
 assert.equal(h.ledger().length,1);assert.equal(h.users()[0].balance,200000);
 assert.equal(h.replies[0].extra.reply_parameters.message_id,201);
 assert.equal(h.edits.length,3);assert.match(h.posts[0].text,/Answer: TOOLKIT/);
});
test('hint edit retries same persisted text after ambiguous Telegram response and stops at one blank',async()=>{
 const h=harness();await startRound(h);
 h.advance(180000);h.editMode('uncertain');await h.tick();
 const pending=h.state().round.pendingHint.post;
 assert.equal(h.posts[0].text,pending);
 assert.notEqual(h.state().round.post,pending);
 h.editMode('ok');h.advance(29999);await h.tick();assert.equal(h.edits.length,1);
 h.advance(1);await h.tick();assert.equal(h.edits.length,2);assert.equal(h.edits[1].text,pending);
 assert.equal(h.state().round.post,pending);assert.equal(h.state().round.pendingHint,undefined);
 for(let i=0;i<8;i++){h.advance(180000);await h.tick();}
 assert.equal(h.posts[0].text.split('\n')[4].split(' ').filter(x=>x==='_').length,1);
 assert.equal(h.state().round.nextHintAt,null);
 const edits=h.edits.length;h.advance(180000);await h.tick();assert.equal(h.edits.length,edits);
 await h.command('off');h.advance(180000);await h.tick();
 assert.equal(h.edits.length,edits+1);assert.equal(h.treasury().ownerBalance,10000000);
});
test('legacy open round without hint timestamp resumes using creation time',async()=>{
 const h=harness();await startRound(h);h.oldRound();h.advance(180000);
 await h.tick();assert.equal(h.edits.length,1);assert.ok(h.state().round.nextHintAt);
});

test('countdown edits one post, cycles 15/20/30/45 seconds, ignores guesses, then starts hint clock',async()=>{
 const h=harness();await h.command('on');const id=h.posts[0].message_id;
 const initial=h.posts[0].text;
 assert.equal(initial,questions.formatCountdown(3,1,0));
 assert.ok(!initial.includes('TOOLKIT'));assert.equal(h.state().phase,'countdown');
 await h.comment('toolkit',21,201);assert.equal(h.state().phase,'countdown');
 for(const [step,delay] of [[2,15000],[1,20000],[0,30000]]){
  const n=h.edits.length;
  h.advance(delay-1);await h.tick();assert.equal(h.edits.length,n);
  h.advance(1);await h.tick();await h.tick();assert.equal(h.edits.length,n+1);
  assert.equal(h.edits.at(-1).messageId,id);assert.equal(h.posts.length,1);
  assert.equal(h.posts[0].text,step?questions.formatCountdown(step,1,0):questions.formatQuestion(questions.BANK[0],1));
 }
 assert.equal(h.state().phase,'open');
 assert.equal(new Date(h.state().round.nextHintAt).getTime(),h.now()+180000);
 await h.comment('toolkit',21,202,false,initial,Math.floor(h.now()/1000)-1);assert.equal(h.state().phase,'open');
 await h.comment('toolkit',22,203,false,initial,Math.floor(h.now()/1000));assert.equal(h.state().phase,'candidate');
 h.advance(2001);await h.tick();assert.equal(h.ledger().length,1);assert.equal(h.users()[0].userId,22);
 h.advance(180000);await h.tick();assert.equal(h.posts.length,2);
 assert.equal(new Date(h.state().round.countdown.nextAt).getTime()-h.now(),45000);
 assert.deepEqual(Array.from({length:8},(_,i)=>questions.countdownDelay(Math.floor(i/3),3-i%3)),[15000,20000,30000,45000,15000,20000,30000,45000]);
});
test('countdown retries identical step after uncertain edit and OFF refunds without exposing the question',async()=>{
 const h=harness();await h.command('on');h.advance(15000);h.editMode('uncertain');await h.tick();
 const text=h.posts[0].text;assert.equal(h.state().round.countdown.step,3);
 h.editMode('ok');h.advance(29999);await h.tick();assert.equal(h.edits.length,1);
 h.advance(1);await h.tick();assert.equal(h.edits[1].text,text);assert.equal(h.state().round.countdown.step,2);
 await h.command('off');h.advance(180000);await h.tick();
 assert.equal(h.posts.length,1);assert.equal(h.state().phase,'idle');assert.equal(h.treasury().ownerBalance,10000000);
 assert.ok(!h.posts[0].text.includes('Reward:'));assert.equal(h.ledger().length,0);
});
test('authentic question reply recovers final countdown edit when Telegram response is lost',async()=>{
 const h=harness();await h.command('on');h.advance(15000);await h.tick();h.advance(20000);await h.tick();
 h.editMode('uncertain');h.advance(30000);await h.tick();assert.equal(h.state().phase,'countdown');
 assert.equal(h.posts[0].text,questions.formatQuestion(questions.BANK[0],1));
 await h.comment('toolkit',21,201,false,undefined,Math.floor(h.now()/1000));assert.equal(h.state().phase,'candidate');
 h.editMode('ok');h.advance(2001);await h.tick();assert.equal(h.ledger().length,1);assert.equal(h.users()[0].balance,200000);
});
