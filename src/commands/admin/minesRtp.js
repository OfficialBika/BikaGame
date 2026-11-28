'use strict';

const { replyHTML } = require('../../utils/telegram');
const { isOwner } = require('../../services/treasuryService');
const { getMinesRtp, setMinesRtp, MIN_RTP, MAX_RTP } = require('../../services/minesRtpService');

function isPrivateChat(ctx) {
  return ctx.chat?.type === 'private';
}

function usage() {
  return [
    '💣 <b>Mines RTP Control</b>',
    '━━━━━━━━━━━━━━━━',
    `Set RTP: <code>/setminertp 95</code>`,
    `View RTP: <code>/minertp</code>`,
    `Allowed: <b>${MIN_RTP * 100}%–${MAX_RTP * 100}%</b>`,
  ].join('\n');
}

async function guardOwnerDm(ctx) {
  if (!isPrivateChat(ctx)) {
    await replyHTML(ctx, '🔒 ဒီ command ကို Bot DM မှာပဲ အသုံးပြုနိုင်ပါတယ်။');
    return false;
  }
  if (!isOwner(ctx, await require('../../services/treasuryService').ensureTreasury())) {
    await replyHTML(ctx, '⛔ Owner only command ပါ။');
    return false;
  }
  return true;
}

function parsePercent(text) {
  const parts = String(text || '').trim().split(/\s+/);
  if (parts.length !== 2) return null;
  const raw = parts[1].replace(/%$/, '');
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) return null;
  return Number(raw);
}

module.exports = (bot) => {
  bot.command('setminertp', async (ctx) => {
    if (!(await guardOwnerDm(ctx))) return;
    const percent = parsePercent(ctx.message?.text);
    if (percent == null || percent < 90 || percent > 99) {
      return replyHTML(ctx, `${usage()}\n\n⚠️ RTP ကို 90 မှ 99 ကြား ထည့်ပါ။`);
    }
    try {
      const rtp = await setMinesRtp(percent, ctx.from.id);
      return replyHTML(ctx,
        `✅ <b>Mines RTP Updated</b>\n━━━━━━━━━━━━━━━━\nNew RTP: <b>${(rtp * 100).toFixed(2)}%</b>\nNew rounds မှာသာ သက်ရောက်ပါမယ်။ လက်ရှိကစားနေတဲ့ round တွေ မပြောင်းပါ။`);
    } catch (err) {
      return replyHTML(ctx, `⚠️ RTP update မအောင်မြင်ပါ။\n<code>${String(err?.message || err).replace(/[<>&]/g, '')}</code>`);
    }
  });

  bot.command('minertp', async (ctx) => {
    if (!(await guardOwnerDm(ctx))) return;
    try {
      const rtp = await getMinesRtp();
      return replyHTML(ctx,
        `💣 <b>Mines RTP Setting</b>\n━━━━━━━━━━━━━━━━\nCurrent RTP: <b>${(rtp * 100).toFixed(2)}%</b>\nHouse Edge: <b>${((1 - rtp) * 100).toFixed(2)}%</b>\n\nChange: <code>/setminertp 95</code>`);
    } catch (err) {
      return replyHTML(ctx, `⚠️ RTP setting ဖတ်မရပါ။\n<code>${String(err?.message || err).replace(/[<>&]/g, '')}</code>`);
    }
  });
};
