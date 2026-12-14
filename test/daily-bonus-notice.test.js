'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {isInsufficientNotice,dailyBonusUrl,buildNotice}=require('../src/utils/dailyBonusNotice');
test('recognize user insufficient balance, not treasury or unrelated errors',()=>{
 for(const text of ['❌ Insufficient balance.','❌ <b>Balance မလုံလောက်ပါ။</b>\nTry again.','💳 Balance မလုံလောက်ပါဘူး။','လက်ကျန်ငွေမလုံလောက်ပါ။'])assert.equal(isInsufficientNotice(text),true,text);
 for(const text of ['Treasury balance မလုံလောက်ပါ။','Bot Bank balance မလုံလောက်ပါ။','Safe tile မလုံလောက်သေးပါ။','Balance: 0','Order error'])assert.equal(isInsufficientNotice(text),false,text);
});
test('notice uses group-safe daily launch link, reply routing and localized copy',()=>{
 const n=buildNotice('my','@BikaGameBot',{reply_to_message_id:7,reply_markup:{inline_keyboard:[[{text:'old',callback_data:'old'}]]}});
 assert.match(n.html,/လက်ကျန်ငွေမလုံလောက်ပါ/);assert.match(n.html,/300K Bal/);
 assert.equal(n.extra.reply_to_message_id,7);
 assert.deepEqual(n.extra.reply_markup.inline_keyboard,[[{text:'🎁 Daily Bonus',url:'https://t.me/BikaGameBot?startapp=daily'}]]);
 assert.equal(dailyBonusUrl('https://evil.test'),'');
 assert.match(buildNotice('en','BikaGameBot').html,/Insufficient balance/);
});
