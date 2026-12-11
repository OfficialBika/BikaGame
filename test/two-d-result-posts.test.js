'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildResultPosts } = require('../src/utils/twoDResultPosts');
const event = { winningNumber: '04' };
const date = '11/12/2026 12:01 PM';
test('result post contains every winner, clickable ID and correct supplied payout', () => {
  const rows = [
    { userId: 123, name: 'မြန်မာ & 🎮', amount: 5000, payout: 425000 },
    { userId: '456', name: '<Player>', amount: 2000, payout: 170000 },
  ];
  const posts = buildResultPosts(event, rows, 595000, 85, date);
  assert.equal(posts.length, 1);
  assert.match(posts[0], /ပေါက်ဂဏန်း - <b>04<\/b>/);
  assert.match(posts[0], /595,000/);
  assert.match(posts[0], /tg:\/\/user\?id=123">မြန်မာ &amp; 🎮<\/a>/);
  assert.match(posts[0], /tg:\/\/user\?id=456">&lt;Player&gt;<\/a>/);
  assert.match(posts[0], /5,000 × 85 = 425,000/);
  assert.doesNotMatch(posts[0], /Comment/i);
});
test('zero winners still produces a valid result post', () => {
  const posts = buildResultPosts(event, [], 0, 85, date);
  assert.equal(posts.length, 1);
  assert.match(posts[0], /ကံထူးရှင် မရှိပါဘူး/);
  assert.match(posts[0], /0 ယောက်/);
});
test('only the top 10 winners appear, followed by the exact remaining count', () => {
  for (const count of [1, 9, 10, 11, 14, 250]) {
    const rows = Array.from({ length: count }, (_, i) => ({
      userId: String(100000 + i), name: 'Player ' + i, amount: 1000, payout: 85000,
    }));
    const posts = buildResultPosts(event, rows, count * 85000, 85, date);
    assert.equal(posts.length, 1);
    assert.equal((posts[0].match(/tg:\/\/user\?id=/g) || []).length, Math.min(count, 10));
    assert.ok(posts[0].includes(count + ' ယောက်'));
    for (const [i, row] of rows.entries()) {
      const present = posts[0].includes('tg://user?id=' + row.userId + '"');
      assert.equal(present, i < 10);
    }
    if (count > 10) assert.ok(posts[0].includes('<b>+' + (count - 10) + ' And more....</b>'));
    else assert.doesNotMatch(posts[0], /And more/);
    assert.doesNotMatch(posts[0], /Page \d/);
  }
});
test('publishing sends all result pages to channel without discussion reply', () => {
  const source = fs.readFileSync(path.join(__dirname, '../src/services/twoDService.js'), 'utf8');
  const publish = source.slice(source.indexOf('async function publishResult('), source.indexOf('async function setManual('));
  assert.match(publish, /await settle\(e, number\)/);
  assert.match(publish, /buildResultPosts\(updated, settled.rows, settled.total, PAYOUT/);
  assert.match(publish, /sendMessage\(env.TWO_D_CHANNEL_ID, text/);
  assert.doesNotMatch(publish, /sendDiscussionReply|waitForDiscussionRoot/);
});
