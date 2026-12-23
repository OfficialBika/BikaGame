'use strict';

const { pingMs } = require('../../config/database');
const userModel = require('../../models/userModel');
const groupModel = require('../../models/groupModel');
const { ensureTreasury, isOwner } = require('../../services/treasuryService');
const { activeDice, activeShan } = require('../../services/gameService');
const { replyHTML, editHTML } = require('../../utils/telegram');
const { fmt, uptime, formatYangon, escHtml } = require('../../utils/format');

const requests = require('../../services/groupRequests');
const PAGE_SIZE = 8;

function replyOptions(ctx) {
  const messageId = ctx.message?.message_id;
  return messageId ? { reply_to_message_id: messageId } : {};
}

function cbButton(text, data, style) {
  return style
    ? { text, callback_data: data, style }
    : { text, callback_data: data };
}

function adminKeyboard() {
  return {
    inline_keyboard: [
      [
        cbButton('👥 User List', 'ADMIN:USERS:0', 'primary'),
        cbButton('👥 Group List', 'ADMIN:GROUPS:0', 'primary'),
      ],
      [
        cbButton('📝 Requests', 'ADMIN:REQUESTS:0', 'primary'),
        cbButton('🏦 Bank Tools', 'ADMIN:BANK', 'success'),
      ],
      [
        cbButton('📊 Status', 'ADMIN:STATUS', 'primary'),
        cbButton('🏓 Ping', 'ADMIN:PING', 'primary'),
      ],
    ],
  };
}

function backKeyboard() {
  return {
    inline_keyboard: [[cbButton('⬅️ Back Admin', 'ADMIN:HOME', 'primary')]],
  };
}

function listNavKeyboard(type, page, total, extraRows = []) {
  const maxPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1);
  const rows = [];

  if (extraRows.length) rows.push(...extraRows);

  const nav = [];
  if (page > 0) nav.push(cbButton('⬅️ Back', `ADMIN:${type}:${page - 1}`, 'primary'));
  nav.push(cbButton(`Page ${page + 1}/${maxPage + 1}`, `ADMIN:${type}:${page}`, 'primary'));
  if (page < maxPage) nav.push(cbButton('Next ➡️', `ADMIN:${type}:${page + 1}`, 'primary'));

  rows.push(nav);
  rows.push([cbButton('🏠 Admin Home', 'ADMIN:HOME', 'primary')]);

  return { inline_keyboard: rows };
}

function userName(user) {
  const full = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  return full || user?.username || `User ${user?.userId || user?._id || 'unknown'}`;
}

function userLink(user) { return require('../../utils/helpers').userDocLabelHtml(user); }

function groupLink(group) {
  const title = escHtml(group?.title || `Group ${group?.groupId || 'unknown'}`);
  const username = String(group?.username || '').replace(/^@/, '').trim();

  if (username) {
    return `<a href="https://t.me/${escHtml(username)}">${title}</a>`;
  }

  return title;
}

async function ownerOrReply(ctx, treasury = null, edit = false) {
  const t = treasury || await ensureTreasury();

  if (isOwner(ctx, t)) return t;

  const text =
    `⛔ <b>Owner only.</b>\n` +
    `━━━━━━━━━━━━\n` +
    `Your ID: <code>${ctx.from?.id || 'unknown'}</code>\n` +
    `Owner ID: <code>${t?.ownerUserId || 'not_set'}</code>`;

  if (edit) await editHTML(ctx, text);
  else await replyHTML(ctx, text, replyOptions(ctx));

  return null;
}

async function statusText() {
  const t = await ensureTreasury();

  const [db, userCount, groupCount, vipCount] = await Promise.all([
    pingMs(),
    userModel.collection().countDocuments(),
    groupModel.collection().countDocuments(),
    userModel.collection().countDocuments({ isVip: true }),
  ]);

  const mem = process.memoryUsage();

  return (
    `📊 <b>BIKA Bot Status</b>\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `🗄 DB: <b>${db == null ? 'N/A' : `${db} ms`}</b>\n` +
    `⏱ Uptime: <b>${uptime(process.uptime())}</b>\n` +
    `💾 Memory: <b>${Math.round(mem.rss / 1024 / 1024)} MB</b> RSS\n` +
    `🕒 Yangon: <b>${formatYangon(new Date())}</b>\n` +
    `━━━━━━━━━━━━━━━━\n` +
    `👥 Users: <b>${fmt(userCount)}</b>\n` +
    `👥 Groups: <b>${fmt(groupCount)}</b>\n` +
    `🌟 VIP: <b>${fmt(vipCount)}</b>\n` +
    `🎲 Open Dice: <b>${fmt(activeDice.size)}</b>\n` +
    `🃏 Open Shan: <b>${fmt(activeShan.size)}</b>\n` +
    `🛠 Maintenance: <b>${t.maintenanceMode ? 'ON' : 'OFF'}</b>\n` +
    `🏦 Bot Bank: <b>${fmt(t.ownerBalance)}</b>`
  );
}

async function pingText() {
  const started = Date.now();
  const db = await pingMs();
  const botPing = Date.now() - started;

  return (
    `🏓 <b>Bot Ping</b>\n` +
    `━━━━━━━━━━━━\n` +
    `🤖 Bot Ping: <b>${fmt(botPing)} ms</b>\n` +
    `🗄 DB Ping: <b>${db == null ? 'N/A' : `${db} ms`}</b>`
  );
}

async function adminText() {
  const t = await ensureTreasury();

  const [userCount, groupCount, pendingCount, approvedCount, rejectedCount] = await Promise.all([
    userModel.collection().countDocuments(),
    groupModel.collection().countDocuments(),
    groupModel.collection().countDocuments(requests.pending),
    groupModel.collection().countDocuments({ approvalStatus: 'approved' }),
    groupModel.collection().countDocuments({ approvalStatus: 'rejected' }),
  ]);

  return (
    `🛠 <b>Admin Dashboard</b>\n` +
    `━━━━━━━━━━━━\n` +
    `👥 Users: <b>${fmt(userCount)}</b>\n` +
    `👥 Groups: <b>${fmt(groupCount)}</b>\n` +
    `📝 Pending Requests: <b>${fmt(pendingCount)}</b>\n` +
    `✅ Approved Groups: <b>${fmt(approvedCount)}</b>\n` +
    `❌ Rejected Groups: <b>${fmt(rejectedCount)}</b>\n` +
    `🏦 Bot Bank: <b>${fmt(t.ownerBalance)}</b>\n` +
    `🛠 Maintenance: <b>${t.maintenanceMode ? 'ON' : 'OFF'}</b>\n` +
    `━━━━━━━━━━━━\n` +
    `Choose an admin option below.`
  );
}

async function usersText(page) {
  const total = await userModel.collection().countDocuments();
  const users = await userModel.collection()
    .find({})
    .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .toArray();

  const lines = users.map((user, index) => {
    const n = page * PAGE_SIZE + index + 1;
    const vip = user?.isVip ? ' 🌟' : '';
    return `${n}. ${userLink(user)}${vip}\n   ID: <code>${user?.userId || 'unknown'}</code> | Bal: <b>${fmt(user?.balance)}</b>`;
  });

  return (
    `👥 <b>User List</b>\n` +
    `━━━━━━━━━━━━\n` +
    `Total: <b>${fmt(total)}</b>\n\n` +
    `${lines.length ? lines.join('\n') : 'No users found.'}`
  );
}

async function groupsText(page, filter = {}) {
  const total = await groupModel.collection().countDocuments(filter);
  const groups = await groupModel.collection()
    .find(filter)
    .sort({ updatedAt: -1, createdAt: -1, _id: -1 })
    .skip(page * PAGE_SIZE)
    .limit(PAGE_SIZE)
    .toArray();

  const lines = groups.map((group, index) => {
    const n = page * PAGE_SIZE + index + 1;
    const status = String(group?.approvalStatus || 'pending').toUpperCase();
    const admin = group?.botIsAdmin ? 'YES' : 'NO';

    return (
      `${n}. ${groupLink(group)}\n` +
      `   ID: <code>${group?.groupId || 'unknown'}</code>\n` +
      `   Status: <b>${escHtml(status)}</b> | Bot Admin: <b>${admin}</b>`
    );
  });

  return (
    `👥 <b>Group List</b>\n` +
    `━━━━━━━━━━━━\n` +
    `Total: <b>${fmt(total)}</b>\n\n` +
    `${lines.length ? lines.join('\n') : 'No groups found.'}`
  );
}

async function requestsText(page) {
  const total = await groupModel.collection().countDocuments(requests.pending);
  page = Math.min(page, Math.max(0, Math.ceil(total / PAGE_SIZE) - 1));
  const groups = await groupModel.collection().find(requests.pending)
    .sort({ requestedAt: -1, createdAt: -1, _id: -1 })
    .skip(page * PAGE_SIZE).limit(PAGE_SIZE).toArray();
  const rows = groups.map(group => [
    cbButton(`👥 ${group.title || group.groupId}`, `ADMIN:VIEW:${group.groupId}:${group.requestKey || 'old'}:${page}`, 'primary'),
  ]);
  return {
    page, total, rows,
    text: `📝 <b>Group Approval Requests (${total})</b>\n\n` +
      (total ? 'Select a group to review its details and who added the bot.' : 'No pending requests.'),
  };
}

function bankText() {
  return (
    `🏦 <b>Bank Tools</b>\n` +
    `━━━━━━━━━━━━\n` +
    `Use these owner commands:\n\n` +
    `➕ Add balance:\n` +
    `<code>/addbal USER_ID AMOUNT</code>\n` +
    `or reply user + <code>/addbal AMOUNT</code>\n\n` +
    `➖ Remove balance:\n` +
    `<code>/rmbal USER_ID AMOUNT</code>\n` +
    `or reply user + <code>/rmbal AMOUNT</code>\n\n` +
    `💰 Treasury:\n` +
    `<code>/treasury</code>`
  );
}

async function renderHome(ctx, edit = false) {
  const text = await adminText();
  const extra = { reply_markup: adminKeyboard() };

  return edit ? editHTML(ctx, text, extra) : replyHTML(ctx, text, extra);
}

async function renderUsers(ctx, page) {
  const total = await userModel.collection().countDocuments();
  return editHTML(ctx, await usersText(page), {
    reply_markup: listNavKeyboard('USERS', page, total),
  });
}

async function renderGroups(ctx, page) {
  const total = await groupModel.collection().countDocuments();
  return editHTML(ctx, await groupsText(page), {
    reply_markup: listNavKeyboard('GROUPS', page, total),
  });
}

async function renderRequests(ctx, page) {
  const data = await requestsText(page);
  return editHTML(ctx, data.text, {
    reply_markup: listNavKeyboard('REQUESTS', data.page, data.total, data.rows),
  });
}

module.exports = (bot) => {
  bot.command('ping', async (ctx) => {
    return replyHTML(ctx, await pingText(), replyOptions(ctx));
  });

  bot.command('status', async (ctx) => {
    const t = await ownerOrReply(ctx);
    if (!t) return;

    return replyHTML(ctx, await statusText(), replyOptions(ctx));
  });

  bot.command('admin', async (ctx) => {
    const t = await ownerOrReply(ctx);
    if (!t) return;

    return renderHome(ctx, false);
  });

  bot.on('callback_query', async (ctx, next) => {
    const data = String(ctx.callbackQuery?.data || '');

    if (!data.startsWith('ADMIN:')) return next();

    const treasury = await ensureTreasury();
    if (!isOwner(ctx, treasury)) {
      try {
        await ctx.answerCbQuery('Owner only.', { show_alert: true });
      } catch (_) {}
      return;
    }

    const parts = data.split(':');
    const action = parts[1];

    if (['REQUESTS', 'VIEW', 'YES', 'NO', 'APPROVE', 'REJECT'].includes(action)) {
      const alert = message => ctx.answerCbQuery(message, { show_alert: true }).catch(() => {});
      if (ctx.chat?.type !== 'private') return alert('Open /admin in the bot DM to review requests.');
      const [, , rawId, key, source] = parts;
      const groupId = Number(rawId);
      const page = Math.max(0, parseInt(action === 'REQUESTS' ? rawId : source, 10) || 0);
      if (action === 'VIEW') {
        const group = await groupModel.collection().findOne({
          ...requests.pending, groupId, requestKey: key === 'old' ? null : key,
        });
        if (group) {
          await ctx.answerCbQuery().catch(() => {});
          const { text, options } = await requests.reviewCard(ctx, group, page);
          return ctx.editMessageText(text, options);
        }
        await alert('Request already handled or expired.');
      } else if (action === 'YES' || action === 'NO') {
        if (!Number.isSafeInteger(groupId) || !key) return alert('Invalid request.');
        const error = await requests.decide(ctx, groupId, key, action === 'YES');
        if (error) {
          await alert(error);
          if (source === 'dm' || !error.includes('expired')) return;
        } else {
          await ctx.answerCbQuery(action === 'YES' ? 'Group approved.' : 'Request cancelled.').catch(() => {});
          if (source === 'dm') return;
        }
      } else {
        // Legacy buttons lack a request key. Refresh instead of acting on a newer join.
        await ctx.answerCbQuery().catch(() => {});
      }
      return renderRequests(ctx, page);
    }


    try {
      await ctx.answerCbQuery();
    } catch (_) {}

    if (action === 'HOME') return renderHome(ctx, true);

    if (action === 'PING') {
      return editHTML(ctx, await pingText(), { reply_markup: backKeyboard() });
    }

    if (action === 'STATUS') {
      return editHTML(ctx, await statusText(), { reply_markup: backKeyboard() });
    }

    if (action === 'BANK') {
      return editHTML(ctx, bankText(), { reply_markup: backKeyboard() });
    }

    if (action === 'USERS') {
      const page = Math.max(0, Number(parts[2]) || 0);
      return renderUsers(ctx, page);
    }

    if (action === 'GROUPS') {
      const page = Math.max(0, Number(parts[2]) || 0);
      return renderGroups(ctx, page);
    }

    return next();
  });
};
