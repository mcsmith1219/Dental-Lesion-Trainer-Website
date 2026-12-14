const test = require('node:test');
const assert = require('node:assert/strict');
const bkt = require('../server/services/bkt');

test('mastery rises after a correct answer and falls after a wrong one', () => {
  const start = 0.5;
  assert.ok(bkt.updateKnowledge(start, true) > start);
  assert.ok(bkt.updateKnowledge(start, false) < start);
});

test('first attempt starts from pInit (0.3)', () => {
  assert.equal(bkt.recordAttempt('Carious Lesion', null, true), bkt.updateKnowledge(0.3, true));
});

test('known values for the default parameters', () => {
  // Correct from 0.3: posterior 0.27 / (0.27 + 0.14) = 0.6585, then learning.
  assert.ok(Math.abs(bkt.updateKnowledge(0.3, true) - 0.6927) < 0.001);
  // Wrong from 0.3: posterior 0.03 / (0.03 + 0.56) = 0.0508, then learning.
  assert.ok(Math.abs(bkt.updateKnowledge(0.3, false) - 0.1458) < 0.001);
});

test('values stay between 0 and 1 over long runs', () => {
  let p = 0.3;
  for (let i = 0; i < 200; i += 1) {
    p = bkt.updateKnowledge(p, i % 3 !== 0);
    assert.ok(p >= 0 && p <= 1);
  }
  assert.throws(() => bkt.updateKnowledge(1.5, true), RangeError);
});

test('difficulty helpers', () => {
  assert.equal(bkt.targetDifficulty(0.2), 'Beginner');
  assert.equal(bkt.targetDifficulty(0.6), 'Intermediate');
  assert.equal(bkt.targetDifficulty(0.9), 'Difficult');
  assert.equal(bkt.severityToDifficulty(1), 'Beginner');
  assert.equal(bkt.severityToDifficulty(9), 'Difficult');
  assert.equal(bkt.difficultyToSeverity('Intermediate'), 2);
});
