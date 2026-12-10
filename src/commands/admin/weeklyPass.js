'use strict';

const { ownerOnly } = require('../../middlewares/auth');
const { ensureUser } = require('../../services/economyService');
const { grant } = require('../../services/weeklyPassService');
const { mentionHtml } = require('../../utils/helpers');
const { replyHTML } = require('../../utils/telegram');

module.exports = bot => {
  bot.command('addwp', ownerOnly, async ctx => {
    const message = ctx.message;
    const reply = message.reply_to_message;
    const target = reply?.from;
    if (message.text.trim().split(/\s+/).slice(1).join(' ') !== '1' ||
        !target?.id || target.is_bot || reply.sender_chat) {
      return ctx.reply('လက်ခံမယ့်သူရဲ့ message ကို reply လုပ်ပြီး /addwp 1 ပို့ပါ။');
    }
    await ensureUser(target);
    const added = await grant(target.id, ctx.from.id, ctx.chat.id, message.message_id);
    if (!added) return ctx.reply('ဒီ command အတွက် Weekly Bal Pass ပေးပြီးပါပြီ။');
    return replyHTML(ctx, '🎟️ ' + mentionHtml(target) + ' ကို Weekly Bal Pass ၇ ရက် ပေးလိုက်ပါပြီ။\nMini App ရဲ့ Home မှာ တစ်ရက် 600,000 Bal ဝင်ယူနိုင်ပါတယ်။');
  });
};
