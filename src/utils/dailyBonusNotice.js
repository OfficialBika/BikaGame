'use strict';

const COPY = {
  my: ['လက်ကျန်ငွေမလုံလောက်ပါ။','App ထဲမှာ နေ့စဉ်လက်ဆောင်ရယူပါ။','Ads ကြည့်ပြီး တစ်ရက် 300K Bal အထိ ရနိုင်ပါတယ်။','🎁 Daily Bonus'],
  en: ['Insufficient balance.','Claim your daily gift in the app.','Watch ads to earn up to 300K Bal per day.','🎁 Daily Bonus'],
  cn: ['余额不足。','在应用中领取每日奖励。','观看广告每天最多可获得 300K Bal。','🎁 每日奖励'],
  jp: ['残高が不足しています。','アプリで毎日のギフトを受け取れます。','広告視聴で1日最大300K Balを獲得できます。','🎁 デイリーボーナス'],
  kr: ['잔액이 부족합니다.','앱에서 일일 선물을 받으세요.','광고를 시청하여 하루 최대 300K Bal을 받을 수 있습니다.','🎁 일일 보너스'],
  fr: ['Solde insuffisant.','Récupérez votre cadeau quotidien dans l’application.','Regardez des publicités pour obtenir jusqu’à 300K Bal par jour.','🎁 Bonus quotidien'],
  ru: ['Недостаточно средств.','Получите ежедневный подарок в приложении.','Смотрите рекламу и получайте до 300K Bal в день.','🎁 Ежедневный бонус'],
  hi: ['बैलेंस अपर्याप्त है।','ऐप में दैनिक उपहार प्राप्त करें।','विज्ञापन देखकर प्रतिदिन 300K Bal तक प्राप्त करें।','🎁 दैनिक बोनस'],
  ar: ['الرصيد غير كافٍ.','احصل على هديتك اليومية في التطبيق.','شاهد الإعلانات لتحصل على ما يصل إلى 300K Bal يوميًا.','🎁 المكافأة اليومية']
};
function isInsufficientNotice(html) {
  const plain=String(html||'').replace(/<[^>]*>/g,'').trim();
  return /^(?:[❌⚠️💳\s]+)?(?:Insufficient balance[.!]?|Balance\s*မလုံလောက်ပါ(?:ဘူး)?[။.]?|လက်ကျန်ငွေ\s*မလုံလောက်ပါ(?:ဘူး)?[။.]?)(?:\s*$|\s*\n)/i.test(plain);
}
function dailyBonusUrl(username) {
  const name=String(username||'').replace(/^@/,'');
  return /^[A-Za-z0-9_]{5,32}$/.test(name)?'https://t.me/'+name+'?startapp=daily':'';
}
function buildNotice(language, username, extra={}) {
  const [first,second,third,label]=COPY[language]||COPY.en;
  const url=dailyBonusUrl(username);
  const opts={...extra};
  // Keep reply routing but do not retain stale game/checkout buttons on a rejected action.
  delete opts.reply_markup;
  if(url)opts.reply_markup={inline_keyboard:[[{text:label,url}]]};
  return {html:'❌ <b>'+first+'</b>\n'+second+'\n'+third,extra:opts};
}
async function noticeFor(userId, username, extra) {
  const {getPreferredLanguage}=require('../services/i18nService');
  return buildNotice(await getPreferredLanguage(userId),username||require('../config/bot').getBotInfo()?.username||process.env.BOT_USERNAME,extra);
}
module.exports={isInsufficientNotice,dailyBonusUrl,buildNotice,noticeFor};
