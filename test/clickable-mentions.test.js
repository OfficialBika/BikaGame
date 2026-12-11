'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { mentionHtml, userDocLabelHtml } = require('../src/utils/helpers');
const { LANGUAGES, translateText } = require('../src/services/i18nService');
const { mentionOnlyHtml } = require('../src/utils/telegram');

test('username-less Telegram and database users both get ID-based name links', () => {
  const expected = '<a href="tg://user?id=123456789">မြန်မာ User &amp; 🎮</a>';
  assert.equal(mentionHtml({ id: 123456789, first_name: 'မြန်မာ User', last_name: '& 🎮' }), expected);
  assert.equal(userDocLabelHtml({ userId: '123456789', firstName: 'မြန်မာ User', lastName: '& 🎮' }), expected);
  assert.equal(mentionHtml({ id: 123456789, first_name: 'မြန်မာ User', last_name: '& 🎮', username: 'old_name' }), expected);
  assert.equal(mentionHtml({ tgId: '123456789', name: 'မြန်မာ User & 🎮' }), expected);
});

test('large safe IDs, missing names and malformed ID inputs', () => {
  assert.equal(mentionHtml({ id: 4503599627370495, first_name: '<Name>' }), '<a href="tg://user?id=4503599627370495">&lt;Name&gt;</a>');
  assert.equal(mentionHtml({ userId: '42' }), '<a href="tg://user?id=42">User</a>');
  assert.equal(mentionHtml({ id: 42, username: 'example' }), '<a href="tg://user?id=42">example</a>');
  for (const id of ['0', '-100123', '1" onclick="x', '1e5', '9999999999999999', null]) {
    assert.equal(mentionHtml({ id, first_name: 'A & B' }), '<b>A &amp; B</b>');
  }
});

test('translation preserves the exact name and ID in all supported languages', () => {
  const link = mentionHtml({ id: 123, first_name: 'Winner: Player Balance & <Admin> 🎮' });
  for (const { code } of LANGUAGES) {
    assert.ok(translateText(code, 'Winner: ' + link + ' Result:').includes(link), code);
  }
});

test('format fallback preserves clickable names and safely strips unsupported formatting', () => {
  const link = mentionHtml({ id: 123, first_name: '<Admin> & 🎮' });
  assert.equal(mentionOnlyHtml('<h2>Result</h2>\n<b>' + link + '</b>\nA & B'), 'Result\n' + link + '\nA &amp; B');
});
