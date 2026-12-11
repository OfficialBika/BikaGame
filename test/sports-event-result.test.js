'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { parseBetWin, resultQuote } = require('../src/utils/sportsEventResult');

test('betwin accepts winner alias and score in event team order', () => {
  assert.deepEqual(parseBetWin('.betwin real 2-4'), { alias: 'real', score: [2, 4] });
  assert.deepEqual(parseBetWin('.BETWIN ARS 4 - 2'), { alias: 'ars', score: [4, 2] });
  assert.deepEqual(parseBetWin('.betwin draw 0-0'), { alias: 'draw', score: [0, 0] });
  assert.deepEqual(parseBetWin('.betwin real'), { alias: 'real', score: null });
});

test('betwin rejects malformed score before settlement', () => {
  for (const input of ['.betwin', '.betwin real 2', '.betwin real 2:4',
    '.betwin real -2-4', '.betwin real 2-4 extra', '.betwin real 2.5-4']) {
    assert.equal(parseBetWin(input), null, input);
  }
});

test('winner result is a bold quote with full team name and score', () => {
  const event = { title: 'Arsenal FC vs Real Madrid' };
  assert.equal(resultQuote(event, { alias: 'real', name: 'Real Madrid' }, [2, 4]),
    '<blockquote><b>Arsenal FC vs Real Madrid\n\nResult  : 2 - 4\n\nWinner - Real Madrid</b></blockquote>');
  assert.equal(resultQuote(event, { alias: 'ars', name: 'Arsenal FC' }, [4, 2]),
    '<blockquote><b>Arsenal FC vs Real Madrid\n\nResult  : 4 - 2\n\nWinner - Arsenal FC</b></blockquote>');
});

test('draw winner uses the requested bilingual label and preserves zero score', () => {
  assert.equal(resultQuote({ title: 'Arsenal FC vs Real Madrid' },
    { alias: 'draw', name: 'သရေ' }, [0, 0]),
    '<blockquote><b>Arsenal FC vs Real Madrid\n\nResult  : 0 - 0\n\nWinner - Draw (သရေ)</b></blockquote>');
});

test('quote safely escapes stored text and does not invent a legacy result', () => {
  const text = resultQuote({ title: 'A & B vs <C>' }, { alias: 'c', name: '<C>' }, null);
  assert.match(text, /A &amp; B vs &lt;C&gt;/);
  assert.match(text, /Result  : Not provided/);
  assert.match(text, /Winner - &lt;C&gt;/);
});
