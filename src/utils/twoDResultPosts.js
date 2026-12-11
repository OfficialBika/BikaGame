'use strict';

const { fmt, escHtml } = require('./format');
const { userDocLabelHtml } = require('./helpers');

const TOP_LIMIT = 10;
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

  const lines = rows.slice(0, TOP_LIMIT).map((row, index) => {
    // Normal Telegram names fit comfortably; cap oversized legacy names safely.
    const name = Array.from(String(row.name || 'Player')).slice(0, 128).join('');
    const label = userDocLabelHtml({ userId: row.userId, name });
    return (index + 1) + '. ' + label + '\n    <b>' +
      fmt(row.amount) + ' × ' + escHtml(multiplier) + ' = ' + fmt(row.payout) + ' $</b>';
  });
  const remaining = rows.length - TOP_LIMIT;
  if (remaining > 0) lines.push('<b>+' + remaining + ' And more....</b>');
  return [header + '\n\n' + lines.join('\n\n') + footer];
}

module.exports = { buildResultPosts };
