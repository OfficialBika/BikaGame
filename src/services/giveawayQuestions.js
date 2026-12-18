'use strict';

// Append new unique words only. Never reorder or delete existing entries:
// the persisted cursor is the complete non-repetition record.
const rows = [
 ['toolkit',200000,'ကိရိယာအစုံ'],
 ['journey',300000,'ခရီးစဉ်'],
 ['compass',400000,'အရပ်မျက်နှာပြကိရိယာ'],
 ['lantern',200000,'မီးအိမ်'],
 ['harvest',300000,'သီးနှံရိတ်သိမ်းခြင်း'],
 ['resilience',700000,'အခက်အခဲမှ ပြန်လည်နာလန်ထနိုင်စွမ်း'],
 ['blanket',200000,'စောင်'],
 ['whisper',300000,'တိုးတိုးပြောသည်'],
 ['orchard',400000,'သစ်သီးခြံ'],
 ['anchor',200000,'သင်္ဘောကျောက်ဆူး'],
 ['glacier',500000,'တဖြည်းဖြည်းရွေ့လျားနေသော ရေခဲထုကြီး'],
 ['puzzle',200000,'ဉာဏ်စမ်း'],
 ['horizon',300000,'မိုးကုပ်စက်ဝိုင်း'],
 ['shelter',400000,'ခိုလှုံရာ'],
 ['candle',200000,'ဖယောင်းတိုင်'],
 ['nostalgia',900000,'အတိတ်ကို လွမ်းဆွတ်တမ်းတခြင်း'],
 ['pocket',200000,'အိတ်ကပ်'],
 ['thunder',300000,'မိုးခြိမ်းသံ'],
 ['courage',400000,'ရဲရင့်မှု'],
 ['mirror',200000,'ကြေးမုံမှန်'],
 ['crystal',300000,'ပုံဆောင်ခဲ'],
 ['meticulous',1000000,'အသေးစိတ်တိုင်းကို အထူးဂရုစိုက်သော'],
 ['feather',200000,'ငှက်မွေး'],
 ['breeze',300000,'လေပြည်လေညင်း'],
 ['habitat',400000,'သဘာဝနေထိုင်ရာဒေသ'],
 ['bridge',200000,'တံတား'],
 ['patience',300000,'သည်းခံစိတ်'],
 ['silhouette',700000,'အလင်းနောက်ခံပေါ်မှ အနက်ရောင်ကောက်ကြောင်းပုံ'],
 ['garden',200000,'ဥယျာဉ်'],
 ['voyage',300000,'ရေကြောင်းခရီးရှည်'],
 ['archive',400000,'မှတ်တမ်းစုစည်းသိမ်းဆည်းရာ'],
 ['basket',200000,'ခြင်းတောင်း'],
 ['eclipse',500000,'နေ သို့မဟုတ် လ ကြတ်ခြင်း'],
 ['island',200000,'ကျွန်း'],
 ['fortune',300000,'ကံကြမ္မာ သို့မဟုတ် ကြွယ်ဝမှု'],
 ['harmony',400000,'သဟဇာတဖြစ်မှု'],
 ['forest',200000,'သစ်တော'],
 ['ephemeral',900000,'အလွန်ခဏတာသာ တည်ရှိသော'],
 ['hammer',200000,'တူ'],
 ['meadow',300000,'မြက်ခင်းပြင်'],
 ['frontier',400000,'နယ်စပ် သို့မဟုတ် စူးစမ်းမှု၏ ရှေ့ဆုံးနယ်ပယ်'],
 ['bottle',200000,'ပုလင်း'],
 ['cascade',300000,'အဆင့်ဆင့် စီးကျသော ရေတံခွန်'],
 ['serendipity',1000000,'မမျှော်လင့်ဘဲ ကောင်းသောအရာကို တိုက်ဆိုင်စွာတွေ့ရှိခြင်း'],
 ['window',200000,'ပြတင်းပေါက်'],
 ['sincere',300000,'ရိုးသားစစ်မှန်သော'],
 ['legacy',400000,'အမွေအနှစ်'],
 ['ladder',200000,'လှေကား'],
 ['volcano',300000,'မီးတောင်'],
 ['intricate',700000,'အသေးစိတ်များ၍ ရှုပ်ထွေးသော'],
 ['silver',200000,'ငွေသတ္တု'],
 ['venture',300000,'စွန့်စားလုပ်ကိုင်မှု'],
 ['sanctuary',400000,'ဘေးကင်းလုံခြုံရာ သို့မဟုတ် တိရစ္ဆာန်ဘေးမဲ့တော'],
 ['pillow',200000,'ခေါင်းအုံး'],
 ['avalanche',500000,'တောင်ပေါ်မှ နှင်းထုကြီး ပြိုဆင်းခြင်း'],
 ['castle',200000,'ရဲတိုက်'],
 ['wisdom',300000,'ဉာဏ်ပညာ'],
 ['diverse',400000,'အမျိုးမျိုးကွဲပြားသော'],
 ['needle',200000,'အပ်'],
 ['ambiguous',900000,'အဓိပ္ပာယ်တစ်မျိုးထက်ပို၍ ယူဆနိုင်သော'],
 ['market',200000,'ဈေး'],
 ['sunrise',300000,'နေထွက်ချိန်'],
 ['maritime',400000,'ပင်လယ်ရေကြောင်းနှင့် သက်ဆိုင်သော'],
 ['copper',200000,'ကြေးနီ'],
 ['endure',300000,'ခက်ခဲမှုကို ကြံ့ကြံ့ခံသည်'],
 ['perseverance',1000000,'အခက်အခဲကြားမှ ဇွဲမလျှော့ဘဲ ဆက်လက်ကြိုးစားမှု'],
 ['rabbit',200000,'ယုန်'],
 ['tapestry',400000,'အလှဆင်ရန် ပုံဖော်ယက်လုပ်ထားသော အထည်'],
 ['dolphin',200000,'လင်းပိုင်'],
 ['gravity',300000,'ဆွဲငင်အား'],
 ['equilibrium',700000,'ဟန်ချက်ညီမျှနေသော အခြေအနေ'],
 ['flower',200000,'ပန်း'],
 ['liberty',300000,'လွတ်လပ်ခွင့်'],
 ['spectrum',400000,'တစ်ဆက်တည်းသော အမျိုးအစား သို့မဟုတ် လှိုင်းအလျားအပိုင်းအခြား'],
 ['tunnel',200000,'ဥမင်လိုဏ်ခေါင်း'],
 ['zenith',500000,'အမြင့်ဆုံးအမှတ်'],
 ['planet',200000,'ဂြိုဟ်'],
 ['genuine',300000,'အစစ်အမှန်ဖြစ်သော'],
 ['momentum',400000,'ရွေ့လျားနေသောအရာ၏ အရှိန်ပမာဏ'],
 ['button',200000,'ကြယ်သီး'],
 ['eloquence',900000,'ပြေပြစ်ထိမိစွာ ပြောဆိုရေးသားနိုင်စွမ်း'],
 ['bamboo',200000,'ဝါး'],
 ['rainbow',300000,'သက်တံ'],
 ['tangible',400000,'ထိတွေ့ကိုင်တွယ်နိုင်သော'],
 ['carpet',200000,'ကော်ဇော'],
 ['tranquil',300000,'ငြိမ်သက်အေးချမ်းသော'],
 ['ubiquitous',1000000,'နေရာတိုင်းတွင် တွေ့ရှိရသော'],
 ['orange',200000,'လိမ္မော်သီး'],
 ['triumph',300000,'အောင်ပွဲကြီး'],
 ['radiance',400000,'တောက်ပသော အလင်းရောင်'],
 ['wallet',200000,'ပိုက်ဆံအိတ်'],
 ['paradox',700000,'ဆန့်ကျင်နေသကဲ့သို့ ထင်ရသော်လည်း မှန်နိုင်သော အဆို'],
 ['ticket',200000,'လက်မှတ်'],
 ['flourish',300000,'တိုးတက်ရှင်သန်သည်'],
 ['heritage',400000,'မျိုးဆက်အလိုက် ဆက်ခံလာသော အမွေအနှစ်'],
 ['violin',200000,'တယော'],
 ['solstice',500000,'တစ်နှစ်အတွင်း နေ့တာအရှည်ဆုံး သို့မဟုတ် အတိုဆုံးဖြစ်သော အချိန်'],
 ['helmet',200000,'အကာအကွယ်ဦးထုပ်'],
 ['marvel',300000,'အံ့ဖွယ်အရာ'],
 ['benevolent',400000,'ကြင်နာ၍ ကူညီလိုသော']
];
const PRIZES = [200000,300000,400000,500000,700000,900000,1000000];
const BANK = Object.freeze(rows.map(([answer,reward,meaning]) => Object.freeze({answer,reward,meaning})));
function mask(answer) {
  return [...answer.toUpperCase()].map((letter,i) => i === 0 || i === answer.length-1 || i % 2 === 0 ? letter : '_').join(' ');
}
function normalize(value) { return String(value ?? '').trim().toLowerCase(); }
function matches(text, answer) { return typeof text === 'string' && normalize(text) === answer; }
function formatQuestion(q,n) {
  return ['🎁 BIKA WORD GIVEAWAY', '━━━━━━━━━━━━━━━━', '🧩 Round '+n+'/5', '', mask(q.answer), '', '💡 Meaning: '+q.meaning, '🏆 Reward: '+q.reward.toLocaleString('en-US')+' Bal', '', 'အဖြေမှန်ကို Comment မှာ ရေးပေးပါ။', 'ပထမဆုံး မှန်သူတစ်ဦးသာ ဆုရပါမယ်။'].join('\n');
}
function origin(message, channelId) {
  const o=message?.forward_origin;
  if (!message?.is_automatic_forward) return 0;
  if (o?.type==='channel' && String(o.chat?.id)===String(channelId)) return Number(o.message_id)||0;
  if (String(message.forward_from_chat?.id)===String(channelId)) return Number(message.forward_from_message_id)||0;
  return 0;
}
function inRound(message, round) {
  if (String(message?.chat?.id)!==String(round.discussionId)) return false;
  const reply=message.reply_to_message;
  return Boolean((round.rootId && (Number(reply?.message_id)===round.rootId || Number(message.message_thread_id)===round.rootId)) ||
    (round.channelMessageId && origin(reply,round.channelId)===round.channelMessageId));
}
function eligible(message) {
  return Boolean(message?.from?.id && !message.from.is_bot && !message.sender_chat && !message.is_automatic_forward && typeof message.text==='string');
}
module.exports={BANK,PRIZES,mask,matches,formatQuestion,origin,inRound,eligible};
