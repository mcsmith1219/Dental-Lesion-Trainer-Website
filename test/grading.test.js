const test = require('node:test');
const assert = require('node:assert/strict');
const {parseRegion, cleanSelection, regionOverlap, gradeRegion, correctAnswerFor, choicesFor} = require('../server/services/grading');
const {REGION} = require('./helpers');

test('regionOverlap: full, partial and no overlap', () => {
  assert.equal(regionOverlap(REGION, REGION), 1);
  assert.equal(regionOverlap({x: 0, y: 0, width: 10, height: 10}, REGION), 0);
  // Left half of the region.
  assert.equal(regionOverlap({x: 35, y: 35, width: 15, height: 30}, REGION), 0.5);
  // A huge box still covers the whole region.
  assert.equal(regionOverlap({x: 0, y: 0, width: 100, height: 100}, REGION), 1);
});

test('gradeRegion: 40% threshold accepts and rejects', () => {
  assert.equal(gradeRegion({x: 35, y: 35, width: 12, height: 30}, REGION).correct, true);   // exactly 40%
  assert.equal(gradeRegion({x: 35, y: 35, width: 11.9, height: 30}, REGION).correct, false); // just under
  assert.deepEqual(gradeRegion(REGION, REGION), {correct: true, overlap: 1});
});

test('cleanSelection: rejects bad boxes and clamps to the image', () => {
  assert.equal(cleanSelection(null), null);
  assert.equal(cleanSelection({x: 1, y: 1, width: 0, height: 5}), null);
  assert.equal(cleanSelection({x: 'a', y: 1, width: 5, height: 5}), null);
  assert.equal(cleanSelection({x: 1, y: 1, width: 5}), null);
  assert.deepEqual(cleanSelection({x: -5, y: 10, width: 150, height: '20'}), {x: 0, y: 10, width: 100, height: 20});
});

test('parseRegion: reads the stored JSON and rejects bad values', () => {
  assert.deepEqual(parseRegion('{"x":35,"y":35,"width":30,"height":30}'), REGION);
  assert.equal(parseRegion('not json'), null);
  assert.equal(parseRegion('{"x":1}'), null);
});

test('correctAnswerFor and choicesFor', () => {
  const question = {correct_answer: 'b', choice_a: 'Carious Lesion', choice_b: 'Periapical Lesion', choice_c: 'Periodontal Lesion', choice_d: ''};
  assert.equal(correctAnswerFor(question), 'Periapical Lesion');
  assert.deepEqual(choicesFor(question), ['Carious Lesion', 'Periapical Lesion', 'Periodontal Lesion']);
  assert.equal(correctAnswerFor({correct_answer: 'Z'}), null);
  assert.equal(correctAnswerFor(null), null);
});
