'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {BANK,PRIZES,mask,matches,formatQuestion,revealHint,origin,inRound,eligible}=require('../src/services/giveawayQuestions');
test('question bank has unique answers, clues, masks and weighted prizes',()=>{
 assert.equal(BANK.length,1000);
 for(const key of ['answer','meaning']) assert.equal(new Set(BANK.map(q=>q[key])).size,BANK.length);
 assert.equal(new Set(BANK.map(q=>mask(q.answer))).size,BANK.length);
 assert.deepEqual([...new Set(BANK.map(q=>q.reward))].sort((a,b)=>a-b),PRIZES);
 assert.equal(BANK.filter(q=>q.reward<=400000).length,500);
 assert.equal(BANK.filter(q=>q.reward>=500000&&q.reward<=900000).length,300);
 assert.equal(BANK.filter(q=>q.reward===1000000).length,200);
 assert.deepEqual(PRIZES.map(p=>BANK.filter(q=>q.reward===p).length),[170,165,165,100,100,100,200]);
 assert.equal(BANK.reduce((sum,q)=>sum+q.reward,0),559500000);
 for(let i=1;i<BANK.length;i++) assert.notEqual(BANK[i].reward,BANK[i-1].reward);
 for(const q of BANK) { assert.match(q.answer,/^[a-z]+$/); assert.ok(mask(q.answer).includes('_')); }
});
test('case-insensitive exact answer and masked prompt',()=>{
 assert.equal(mask('toolkit'),'T _ _ _ K _ _');
 for(const a of ['Toolkit','TOOLKIT',' toolkit ']) assert.ok(matches(a,'toolkit'));
 for(const a of ['tool kit','toolkit!','toolkits','my toolkit']) assert.ok(!matches(a,'toolkit'));
 assert.ok(!formatQuestion(BANK[0],1).toLowerCase().includes('toolkit'));
});
test('only authentic linked discussion replies can match',()=>{
 const root={chat:{id:-1002},message_id:15,is_automatic_forward:true,forward_origin:{type:'channel',chat:{id:-1001},message_id:8}};
 const r={channelId:'-1001',discussionId:'-1002',channelMessageId:8,rootId:15};
 const m={chat:{id:-1002},message_id:16,from:{id:20},text:'Toolkit',reply_to_message:root};
 assert.equal(origin(root,'-1001'),8); assert.ok(inRound(m,r)); assert.ok(eligible(m));
 assert.ok(!inRound({...m,chat:{id:-999}},r));
 assert.ok(!inRound({...m,reply_to_message:{message_id:12}},r));
 assert.ok(inRound({...m,reply_to_message:{message_id:16},message_thread_id:15},r));
 assert.ok(!eligible({...m,sender_chat:{id:-1002}}));
 assert.ok(!eligible({...m,from:{id:20,is_bot:true}}));
 assert.equal(origin({...root,is_automatic_forward:false},'-1001'),0);
});

test('channel question posts never disclose meaning clues',()=>{
 for(const q of BANK) {
  const post=formatQuestion(q,1);
  assert.ok(!post.includes('Meaning:'));
  assert.equal(post, [
   '🎁 BIKA WORD GIVEAWAY', '━━━━━━━━━━━━━━━━', '🧩 Round 1/5', '',
   mask(q.answer), '', '🏆 Reward: '+q.reward.toLocaleString('en-US')+' Bal', '',
   'အဖြေမှန်ကို Comment မှာ ရေးပေးပါ။', 'ပထမဆုံး မှန်သူတစ်ဦးသာ ဆုရပါမယ်။'
  ].join('\n'));
 }
});

test('harder masks reveal fewer letters, are unique, and identify only one bank answer',()=>{
 const groups=new Map();
 const oldMasks=new Set();
 const oldMask=answer=>[...answer.toUpperCase()].map((letter,i)=>i===0||i===answer.length-1||i%2===0?letter:'_').join(' ');
 for(const q of BANK) {
  if(!groups.has(q.answer.length))groups.set(q.answer.length,[]);
  groups.get(q.answer.length).push(q.answer.toUpperCase());
  oldMasks.add(oldMask(q.answer));
 }
 const histogram={};
 let oldTotal=0,newTotal=0,unchanged=0;
 for(const q of BANK) {
  const pattern=mask(q.answer), letters=pattern.split(' ');
  const shown=letters.filter(c=>c!=='_').length;
  const oldShown=oldMask(q.answer).split(' ').filter(c=>c!=='_').length;
  assert.equal(letters.length,q.answer.length);
  assert.equal(letters[0],q.answer[0].toUpperCase(),'first letter must always be visible');
  assert.ok(shown>=2&&shown<letters.length);
  assert.ok(shown<=oldShown);
  assert.ok(!oldMasks.has(pattern),'mask repeats a previous format: '+q.answer);
  const fits=groups.get(letters.length).filter(word=>letters.every((c,i)=>c==='_'||c===word[i]));
  assert.deepEqual(fits,[q.answer.toUpperCase()]);
  histogram[shown]=(histogram[shown]||0)+1;
  oldTotal+=oldShown;newTotal+=shown;
  if(shown===oldShown)unchanged++;
 }
 assert.deepEqual(histogram,{2:747,3:229,4:24});
 assert.equal(oldTotal,4393);assert.equal(newTotal,2277);
 assert.equal(unchanged,18);
 assert.ok(newTotal<=oldTotal*0.52);
});

test('all bank prompts reveal exactly one additional matching letter per hint, never the whole answer',()=>{
 for(const q of BANK){
  let post=formatQuestion(q,1),letters=post.split('\n')[4].split(' ');
  while(letters.filter(c=>c==='_').length>1){
   const next=revealHint(post,q.answer);
   const after=next.post.split('\n')[4].split(' ');
   assert.equal(after.filter((c,i)=>c!==letters[i]).length,1);
   assert.ok(after.every((c,i)=>c==='_'||c===q.answer[i].toUpperCase()));
   assert.equal(next.last,after.filter(c=>c==='_').length===1);
   assert.deepEqual(next.post.split('\n').filter((_,i)=>i!==4),post.split('\n').filter((_,i)=>i!==4));
   post=next.post;letters=after;
  }
  assert.equal(revealHint(post,q.answer),null);
 }
});
