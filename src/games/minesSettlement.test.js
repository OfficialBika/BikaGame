'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { claimMinesSettlement } = require('./minesSettlement');

test('cashout settlement accepts the processing lock already claimed by callback', () => {
  const game = { processing: true };
  assert.equal(claimMinesSettlement(game, true), true);
  assert.equal(game.processing, true);
});

test('settlement claims an idle round for timeout auto-cashout', () => {
  const game = { processing: false };
  assert.equal(claimMinesSettlement(game), true);
  assert.equal(game.processing, true);
});

test('settlement rejects duplicate claims while a round is processing', () => {
  const game = { processing: true };
  assert.equal(claimMinesSettlement(game), false);
  assert.equal(game.processing, true);
});

test('already-claimed settlement requires a real existing lock', () => {
  assert.equal(claimMinesSettlement({ processing: false }, true), false);
});
