const logger = require('./logger');
const { isInsufficientNotice, noticeFor } = require('./dailyBonusNotice');
async function prepareNotice(userId,username,html,extra){if(isInsufficientNotice(html))return noticeFor(userId,username,extra);return {html:await localize({from:{id:userId}},html),extra};}
function getRetryAfterSec(err){ const retry=err?.response?.parameters?.retry_after; const m=String(err?.message||err); const match=m.match(/retry after (\d+)/i); return typeof retry==='number'?retry:(match?Number(match[1])||0:0); }
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
async function safeTelegram(fn,{maxRetries=2,maxRetryAfterSec=5}={}){ let last; for(let i=0;i<maxRetries;i++){ try{return await fn();}catch(e){ last=e; const retry=getRetryAfterSec(e); if(String(e?.message||e).includes('429')||retry>0){ const capped=Math.min(Math.max(1,retry||2),Math.max(1,Number(maxRetryAfterSec)||5)); await sleep(capped*1000+Math.floor(Math.random()*250)); continue;} break; }} throw last; }
async function localize(ctx, html){ try{ const { localizeForUser } = require('../services/i18nService'); return await localizeForUser(ctx?.from?.id, html); }catch(_){ return html; } }
function mentionOnlyHtml(html) {
  return String(html ?? '').split(/(<a href="tg:\/\/user\?id=[1-9]\d{0,15}">[^<]*<\/a>)/gi)
    .map((part, index) => index % 2 ? part : part.replace(/<[^>]+>/g, '')
      .replace(/&(?!amp;|lt;|gt;|quot;|#\d+;|#x[0-9a-f]+;)/gi, '&amp;')
      .replace(/</g, '&lt;').replace(/>/g, '&gt;')).join('');
}
async function replyHTML(ctx, html, extra={}){ const prepared=await prepareNotice(ctx?.from?.id,ctx?.botInfo?.username,html,extra);const localized=prepared.html;extra=prepared.extra; try{return await safeTelegram(()=>ctx.reply(localized,{parse_mode:'HTML',disable_web_page_preview:true,...extra}));}catch(e){ logger.warn('replyHTML fallback', e.message); try{return await ctx.reply(mentionOnlyHtml(localized), {...extra,parse_mode:'HTML',disable_web_page_preview:true});}catch(_){return null;} } }
async function editHTML(ctx, html, extra={}){ const localized=await localize(ctx,html); try{return await safeTelegram(()=>ctx.editMessageText(localized,{parse_mode:'HTML',disable_web_page_preview:true,...extra}));}catch(e){ const m=String(e?.message||e); if(!m.includes('message is not modified')) logger.warn('editHTML', m); return null; } }
async function editByIds(bot, chatId, messageId, html, extra={}, localeUserId=null){ const prepared=isInsufficientNotice(html)?await noticeFor(localeUserId,bot?.botInfo?.username,extra):{html:localeUserId==null?html:await localize({from:{id:localeUserId}},html),extra};const localized=prepared.html;extra=prepared.extra; try{return await safeTelegram(()=>bot.telegram.editMessageText(chatId,messageId,undefined,localized,{parse_mode:'HTML',disable_web_page_preview:true,...extra}));}catch(e){ const m=String(e?.message||e); if(!m.includes('message is not modified')) logger.warn('editByIds', m); return null;} }
module.exports = { mentionOnlyHtml, safeTelegram, replyHTML, editHTML, editByIds, getRetryAfterSec };
