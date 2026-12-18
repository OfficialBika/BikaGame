'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {BANK,PRIZES,mask,matches,formatQuestion,origin,inRound,eligible}=require('../src/services/giveawayQuestions');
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
 assert.equal(mask('toolkit'),'T _ O _ K _ T');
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
