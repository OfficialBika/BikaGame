'use strict';

const { escHtml } = require('./format');

function parseBetWin(text) {
  const match = String(text || '').trim().match(/^\.betwin\s+([a-z0-9_-]+)(?:\s+(\d{1,6})\s*-\s*(\d{1,6}))?$/i);
  if (!match) return null;
  return {
    alias: match[1].toLowerCase(),
    score: match[2] === undefined ? null : [Number(match[2]), Number(match[3])],
  };
}

function resultQuote(event, winner, score) {
  const winnerName = winner.alias === 'draw' ? 'Draw (သရေ)' : winner.name;
  const result = score ? score.join(' - ') : 'Not provided';
  return '<blockquote><b>' + escHtml(event.title) + '\n\n' +
    'Result  : ' + escHtml(result) + '\n\n' +
    'Winner - ' + escHtml(winnerName) + '</b></blockquote>';
}

module.exports = { parseBetWin, resultQuote };
