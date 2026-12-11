'use strict';

const { fmt, escHtml } = require('./format');
const { userDocLabelHtml } = require('./helpers');

// Stay below Telegram's 4096-character limit even before HTML is parsed.
const PAGE_LIMIT = 3900;
const RULE = '━━━━━━━━━━━━━━━━━━';

function buildResultPosts(event, rows, total, multiplier, dateLabel) {
  const header = [
    '🏆 <b>BIKA 2D ပေါက်ဂဏန်းထွက်ပါပြီ</b>',
    RULE,
    '📅 <b>' + escHtml(dateLabel) + '</b>',
    '🎯 ပေါက်ဂဏန်း - <b>' + escHtml(event.winningNumber) + '</b>',
    '👥 ကံထူးရှင် - <b>' + fmt(rows.length) + ' ယောက်</b>',
    '💰 စုစုပေါင်းဆုငွေ - <b>' + fmt(total) + ' $</b>',
    RULE,
    '🎉 <b>ကံထူးရှင်များစာရင်း</b>',
  ].join('\n');
  const footer = '\n\n🍀 ကံထူးရှင်အားလုံး ဂုဏ်ယူပါတယ်ရှင့်။';
  if (!rows.length) return [header + '\n\nဒီအကြိမ်မှာ ကံထူးရှင် မရှိပါဘူးရှင့်။'];

  const lines = rows.map((row, index) => {
    // Normal Telegram names fit comfortably; cap oversized legacy names safely.
    const name = Array.from(String(row.name || 'Player')).slice(0, 128).join('');
    const label = userDocLabelHtml({ userId: row.userId, name });
    return (index + 1) + '. ' + label + '\n    <b>' +
      fmt(row.amount) + ' × ' + escHtml(multiplier) + ' = ' + fmt(row.payout) + ' $</b>';
  });
  const groups = [];
  let group = [];
  let length = header.length + footer.length + 80;
  for (const line of lines) {
    if (group.length && length + line.length + 2 > PAGE_LIMIT) {
      groups.push(group);
      group = [];
      length = header.length + footer.length + 80;
    }
    group.push(line);
    length += line.length + 2;
  }
  if (group.length) groups.push(group);
  return groups.map((page, i) => header +
    (groups.length > 1 ? '\n📄 <b>Page ' + (i + 1) + '/' + groups.length + '</b>' : '') +
    '\n\n' + page.join('\n\n') + (i === groups.length - 1 ? footer : ''));
}

module.exports = { buildResultPosts };
