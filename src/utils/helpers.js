function isGroupChat(ctx){ const t=ctx.chat?.type; return t==='group'||t==='supergroup'; }
function telegramUserId(user) {
  for (const value of [user?.userId, user?.id, user?.tgId]) {
    const id = String(value ?? '').trim();
    if (/^[1-9]\d{0,15}$/.test(id) && Number.isSafeInteger(Number(id))) return id;
  }
  return null;
}
function fullNameFromTg(user) {
  const name = [user?.first_name || user?.firstName, user?.last_name || user?.lastName]
    .map(value => String(value ?? '').trim()).filter(Boolean).join(' ');
  return name || String(user?.name || user?.username || '').trim() || 'User';
}
function mentionHtml(user) {
  const { escHtml } = require('./format');
  const id = telegramUserId(user);
  const name = escHtml(fullNameFromTg(user));
  return id ? '<a href="tg://user?id=' + id + '">' + name + '</a>' : '<b>' + name + '</b>';
}
function userDocLabelHtml(user) { return mentionHtml(user); }
function parseAmount(text){ const parts=String(text||'').trim().split(/\s+/); for(let i=1;i<parts.length;i++){ const t=parts[i].replace(/,/g,''); if(/^\d+(\.\d+)?$/.test(t)) return Number(t); } return null; }
function parseMentionUsername(text){ const p=String(text||'').split(/\s+/).find(x=>x.startsWith('@')&&x.length>1); return p?p.slice(1).toLowerCase():null; }
function randInt(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
function startOfDayYangon(d){ const offset=6.5*3600*1000; const local=new Date(d.getTime()+offset); local.setUTCHours(0,0,0,0); return new Date(local.getTime()-offset); }
function isCommandLikeText(text=''){ return /^([/.])\S+/.test(String(text||'').trim()); }

const BOT_SLASH_COMMANDS = new Set([
  'start','bal','balance','daily','dailyclaim','gift','top10','wallet','sell','webapp',
  'daily_tournament','dailytournament','approve','reject','groupstatus',
  'treasury','setvipwr','vipwr','setrtp','rtp','promortp','setbjrtp','bjrtp',
  'addwp','broadcast','broadcastend','maintenance','on','off','status','ping',
  'auction','bid','bidhistory','shop','buy','mines','crash','dice','shan',
  'two_d','twod','sports','sport'
]);

const BOT_DOT_COMMANDS = new Set([
  'slot','blackjack','bj','mines','crash','dice','shan','rps','2d','twod','sports','gift'
]);

function commandToken(text='') {
  const token = String(text || '').trim().split(/\s+/)[0] || '';
  return token.replace(/^[/\.]/, '').split('@')[0].toLowerCase();
}

function isBotCommandText(text='') {
  if (!isCommandLikeText(text)) return false;
  const raw = String(text || '').trim();
  const prefix = raw[0];
  const token = commandToken(raw);
  return prefix === '/' ? BOT_SLASH_COMMANDS.has(token) : BOT_DOT_COMMANDS.has(token);
}

module.exports = {
  isGroupChat,
  fullNameFromTg,
  mentionHtml,
  userDocLabelHtml,
  parseAmount,
  parseMentionUsername,
  randInt,
  sleep,
  startOfDayYangon,
  isCommandLikeText,
  isBotCommandText,
};
