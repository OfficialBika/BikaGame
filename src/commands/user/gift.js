'use strict';

// Legacy reply-based transfers are intentionally disabled. Keep the command
// handlers so old instructions and previously sent confirmation buttons cannot
// initiate a transfer; the authenticated Mini App wallet remains unchanged.
const { replyHTML } = require('../../utils/telegram');
const { getPreferredLanguage, t } = require('../../services/i18nService');

async function disabledMessage(ctx) {
  return t(await getPreferredLanguage(ctx.from?.id), 'gift_disabled');
}

async function rejectGift(ctx) {
  const messageId = ctx.message?.message_id;
  return replyHTML(ctx, await disabledMessage(ctx), messageId
    ? { reply_to_message_id: messageId, allow_sending_without_reply: true }
    : {});
}

module.exports = (bot) => {
  bot.command('gift', rejectGift);
  bot.hears(/^\.gift(?:\s|$)/i, rejectGift);

  bot.on('callback_query', async (ctx, next) => {
    const data = String(ctx.callbackQuery?.data || '');
    if (!data.startsWith('GIFT:')) return next();
    // Never execute a legacy confirmation, including buttons sent before deploy.
    const html = await disabledMessage(ctx);
    try {
      await ctx.answerCbQuery(html.replace(/<[^>]+>/g, ''), { show_alert: true });
    } catch (_) {
      return replyHTML(ctx, html);
    }
  });
};
