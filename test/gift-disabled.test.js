'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {LANGUAGES,t,rememberLanguage}=require('../src/services/i18nService');
const {isBotCommandText}=require('../src/utils/helpers');
const register=require('../src/commands/user/gift');
function handlers(){
  const h={};register({
    command(name,fn){assert.equal(name,'gift');h.command=fn;},
    hears(pattern,fn){h.pattern=pattern;h.dot=fn;},
    on(event,fn){assert.equal(event,'callback_query');h.callback=fn;}
  });return h;
}
test('all nine locales explain disabled gifts and recipient Pay Bal route',async()=>{
  const h=handlers();assert.equal(LANGUAGES.length,9);
  const messages=new Set();
  for(const [i,{code}] of LANGUAGES.entries()){
    const id=900+i;rememberLanguage(id,code);
    const expected=t(code,'gift_disabled');messages.add(expected);
    assert.match(expected,/<code>\.bal<\/code>/);assert.match(expected,/<b>Pay Bal<\/b>/);
    assert(!t(code,'user_help').includes('/gift —'));assert.match(t(code,'user_help'),/Pay Bal/);
    let replies=[];
    const ctx={from:{id},message:{message_id:12,text:'/gift 500',reply_to_message:{from:{id:99}}},reply:async(text,opts)=>{replies.push({text,opts});}};
    await h.command(ctx);await h.dot(ctx);
    assert.equal(replies.length,2);
    for(const r of replies){assert.match(r.text,/\.bal/);assert.match(r.text,/Pay Bal/);assert.equal(r.opts.reply_to_message_id,12);assert.equal(r.opts.parse_mode,'HTML');}
    let answer;await h.callback({...ctx,callbackQuery:{data:'GIFT:C:old'},answerCbQuery:async(text,opts)=>{answer={text,opts};}},()=>assert.fail('legacy callback leaked'));
    assert.equal(answer.text,expected.replace(/<[^>]+>/g,''));assert.equal(answer.opts.show_alert,true);
    assert(answer.text.length<=200);
  }
  assert.equal(messages.size,9);
});
test('legacy dot commands and callbacks are consumed without capturing unrelated actions',async()=>{
  const h=handlers();
  for(const value of ['.gift','.gift 100','.GIFT invalid','.gift   -1'])assert(h.pattern.test(value));
  assert(!h.pattern.test('.giftshop'));assert(isBotCommandText('.gift 100'));assert(isBotCommandText('/gift 100'));
  rememberLanguage(999,'en');let count=0,next=0;
  const ctx={from:{id:999},callbackQuery:{data:'GIFT:X:old'},answerCbQuery:async()=>{count++;}};
  await h.callback(ctx,()=>{next++;});assert.equal(count,1);assert.equal(next,0);
  await h.callback({...ctx,callbackQuery:{data:'bal:buy:999'}},()=>{next++;});assert.equal(next,1);
});
