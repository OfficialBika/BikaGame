'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
process.env.BOT_TOKEN='test-only';process.env.OWNER_ID='1';process.env.MONGO_URI='mongodb://localhost/unused';
const {state,settings,secretMatches,FREE,ADS}=require('../src/services/miniDailyBonusService');
test('Yangon reset, daily ranges, shared bot claim and limits',()=>{
 const now=new Date('2026-12-07T17:29:59Z'),next=new Date('2026-12-07T17:30:00Z');
 const s=state({},now);assert.equal(s.freeAvailable,true);assert.equal(s.adRemaining,3);
 const user={lastDailyClaimAt:now,miniDailyAds:{day:s.dayKey,count:3,pending:{expiresAt:next},cooldownUntil:next}};
 assert.equal(state(user,now).freeAvailable,false);assert.equal(state(user,now).adRemaining,0);
 assert.equal(state(user,now).pending,true);assert.equal(state(user,next).adRemaining,3);assert.equal(state(user,next).freeAvailable,true);
 assert.equal(state(user,next).pending,false);assert.equal(Math.min(...FREE),5000);assert.equal(Math.max(...FREE),30000);assert.equal(Math.min(...ADS),20000);assert.equal(Math.max(...ADS),100000);
});
test('configuration requires valid ad IDs and secret, constant time comparison',t=>{
 const keys=['ADSGRAM_ENTRY_BLOCK_ID','ADSGRAM_REWARD_BLOCK_ID','ADSGRAM_REWARD_SECRET'],old=keys.map(k=>process.env[k]);t.after(()=>keys.forEach((k,i)=>old[i]===undefined?delete process.env[k]:process.env[k]=old[i]));
 process.env.ADSGRAM_ENTRY_BLOCK_ID='int-123';process.env.ADSGRAM_REWARD_BLOCK_ID='456';process.env.ADSGRAM_REWARD_SECRET='short';
 assert.equal(settings().entryBlock,'int-123');assert.equal(settings().rewardBlock,null);
 process.env.ADSGRAM_REWARD_SECRET='a'.repeat(40);assert.equal(settings().rewardBlock,'456');assert(secretMatches('a'.repeat(40),settings().secret));assert(!secretMatches('b'.repeat(40),settings().secret));assert(!secretMatches('é'.repeat(40),settings().secret));
});

test('daily status returns exact server countdowns without changing the three-claim limit',()=>{
 const now=new Date('2026-12-14T10:00:00Z'), dayKey=state({},now).dayKey;
 const user={lastDailyClaimAt:now,miniDailyAds:{day:dayKey,count:1,cooldownUntil:new Date(now.getTime()+120000),pending:{expiresAt:new Date(now.getTime()+600000)}}};
 const initial=state(user,now);assert.equal(initial.cooldownRemainingMs,120000);assert.equal(initial.pendingRemainingMs,600000);assert.equal(initial.adRemaining,2);
 const later=state(user,new Date(now.getTime()+120000));assert.equal(later.cooldown,false);assert.equal(later.cooldownRemainingMs,0);assert.equal(later.pendingRemainingMs,480000);assert.equal(later.adRemaining,2);
 const expired=state(user,new Date(now.getTime()+600000));assert.equal(expired.pending,false);assert.equal(expired.pendingRemainingMs,0);
});
