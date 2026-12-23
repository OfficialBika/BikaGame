'use strict';

const groupModel = require('../models/groupModel');
const { ensureTreasury } = require('./treasuryService');
const { escHtml } = require('../utils/format');

const pending = { approvalStatus: 'pending', botPresent: { $ne: false } };
const isAdmin = member => ['administrator', 'creator'].includes(member?.status);
const present = member => member?.status === 'restricted'
  ? !!member.is_member : ['member', 'administrator', 'creator'].includes(member?.status);

function details(group) {
  const adder = group.requestAdder;
  const title = escHtml(group.title || 'Untitled Group');
  const name = adder ? `<a href="tg://user?id=${adder.id}">${escHtml(adder.name)}</a>` : 'Unknown';
  return [
    '👥 <b>Group Details</b>',
    group.username ? `<a href="https://t.me/${escHtml(group.username)}">${title}</a>` : title,
    `ID • <code>${group.groupId}</code>`,
    `Username • ${group.username ? '@' + escHtml(group.username) : 'Private'}`,
    `Type • ${escHtml(group.type || 'group')}`,
    `Bot Admin • ${group.botIsAdmin ? 'Yes' : 'No'}`,
    '',
    '👤 <b>Adder Details</b>',
    `Name • ${name}`,
    `ID • <code>${adder?.id || 'Unknown'}</code>`,
    `Username • ${adder?.username ? '@' + escHtml(adder.username) : '—'}`,
  ].join('\n');
}

function card(group, source = 'dm') {
  const key = `${group.groupId}:${group.requestKey || 'old'}:${source}`;
  const rows = [[
    { text: '✅ Confirm', style: 'success', callback_data: `ADMIN:YES:${key}` },
    { text: '❌ Cancel', style: 'danger', callback_data: `ADMIN:NO:${key}` },
  ]];
  if (source !== 'dm') rows.push([{ text: '⬅️ Requests', callback_data: `ADMIN:REQUESTS:${source}` }]);
  return {
    text: `📝 <b>Group Approval Request</b>\n\n${details(group)}`,
    options: { parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: rows } },
  };
}

async function finish(telegram, group) {
  const dm = group?.requestDm;
  if (!dm) return;
  const label = group.botPresent === false ? 'Expired'
    : group.approvalStatus === 'approved' ? '✅ Approved' : '❌ Cancelled';
  await telegram.editMessageText(dm.chat, dm.id, undefined, `<b>${label}</b>\n\n${details(group)}`, {
    parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: { inline_keyboard: [] },
  }).catch(() => {});
}

async function membership(ctx) {
  const { my_chat_member: event, update_id: id } = ctx.update;
  const groupId = event.chat.id;
  const botPresent = present(event.new_chat_member);
  const joined = botPresent && !present(event.old_chat_member);
  const now = new Date();
  const change = { botPresent, botIsAdmin: isAdmin(event.new_chat_member), updatedAt: now };
  const actor = event.from;
  // Compare event time first because Telegram can reset update IDs after inactivity.
  const stamp = `${event.date}:${String(id).padStart(12, '0')}`;
  const filter = { groupId, $or: [{ membershipStamp: { $exists: false } }, { membershipStamp: { $lt: stamp } }] };
  if (joined || !botPresent) change.membershipStamp = stamp;
  if (joined) {
    Object.assign(change, {
      approvalStatus: 'pending', requestedAt: now, requestKey: 'r' + event.date.toString(36) + '-' + id.toString(36), requestDm: null,
      requestAdder: actor ? {
        id: actor.id, username: actor.username || null,
        name: [actor.first_name, actor.last_name].filter(Boolean).join(' ') || 'User',
      } : null,
    });
  }
  const groups = groupModel.collection();
  const previous = await groups.findOneAndUpdate(filter, { $set: change }, { returnDocument: 'before' });
  if (!previous) return;
  if (!botPresent || joined) {
    if (previous.approvalStatus === 'pending') await finish(ctx.telegram, { ...previous, botPresent: false });
  }
  if (!joined) return;
  const owner = (await ensureTreasury()).ownerUserId;
  if (!owner) return;
  const group = { ...previous, ...change };
  const { text, options } = card(group);
  const message = await ctx.telegram.sendMessage(owner, text, options);
  const requestDm = { chat: owner, id: message.message_id };
  const saved = await groups.updateOne({ groupId, requestKey: change.requestKey, ...pending }, { $set: { requestDm } });
  if (!saved.matchedCount) {
    const latest = await groups.findOne({ groupId, requestKey: change.requestKey });
    await finish(ctx.telegram, { ...(latest || { ...group, botPresent: false }), requestDm });
  }
}

async function decide(ctx, groupId, key, confirm) {
  const groups = groupModel.collection();
  const filter = { ...pending, groupId, requestKey: key === 'old' ? null : key };
  const stale = 'Request already handled or expired.';
  if (!await groups.findOne(filter)) return stale;
  if (confirm) {
    try {
      const member = await ctx.telegram.getChatMember(groupId, ctx.botInfo.id);
      if (!isAdmin(member)) return 'Please make the bot a group admin first.';
    } catch {
      return 'Could not verify bot admin status. Please retry.';
    }
  }
  const now = new Date();
  const status = confirm ? 'approved' : 'rejected';
  const change = { approvalStatus: status, updatedAt: now, [status + 'By']: ctx.from.id, [status + 'At']: now };
  if (confirm) change.botIsAdmin = true;
  const group = await groups.findOneAndUpdate(filter, { $set: change }, { returnDocument: 'after' });
  if (!group) return stale;
  await finish(ctx.telegram, group);
  return null;
}

module.exports = { membership, pending, card, decide, finish };
