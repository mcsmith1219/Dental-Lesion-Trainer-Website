const {useTempData, GOOD_BOX, MISS_BOX, REGION} = require('./helpers');
useTempData();

const test = require('node:test');
const assert = require('node:assert/strict');
const sessions = require('../server/services/case-sessions');
const {readUserInteractions} = require('../server/store/interactions');
const {readBktMastery} = require('../server/store/mastery');
const {readUnitTests} = require('../server/store/unit-tests');
const {readCaseEvents} = require('../server/store/case-events');

const CASE = 'xray_00001';             // Periapical Lesion
const RIGHT = 'Periapical Lesion';
const WRONG = ['Carious Lesion', 'Periodontal Lesion'];

function status(fn) {
  try { fn(); } catch (err) { return err.status; }
  return 200;
}

test('unknown case is refused', () => {
  assert.equal(status(() => sessions.startSession({caseId: 'nope'})), 404);
});

test('Part 1: three tries, region withheld until finished', () => {
  const {id} = sessions.startSession({caseId: CASE});
  const first = sessions.submitRegion(id, MISS_BOX);
  assert.deepEqual([first.correct, first.triesLeft, first.partComplete, first.region], [false, 2, false, null]);
  sessions.submitRegion(id, MISS_BOX);
  const third = sessions.submitRegion(id, MISS_BOX);
  assert.equal(third.partComplete, true);
  assert.deepEqual(third.region, REGION);
  assert.equal(sessions.publicState(id).partOne.correct, false);
  assert.equal(status(() => sessions.submitRegion(id, GOOD_BOX)), 409);
});

test('Part 1: an invalid box is refused and does not use a try', () => {
  const {id} = sessions.startSession({caseId: CASE});
  assert.equal(status(() => sessions.submitRegion(id, {x: 1, y: 1, width: 0, height: 0})), 400);
  assert.equal(sessions.publicState(id).partOne.tries, 0);
});

test('revealing the region early makes Part 1 count as not correct', () => {
  const {id} = sessions.startSession({caseId: CASE});
  assert.deepEqual(sessions.revealRegion(id).region, REGION);
  const result = sessions.submitRegion(id, GOOD_BOX);
  assert.equal(result.correct, true);
  assert.equal(sessions.publicState(id).partOne.correct, false);
});

test('Part 2: refused before Part 1, repeated and invalid answers refused', () => {
  const {id} = sessions.startSession({caseId: CASE});
  assert.equal(status(() => sessions.submitAnswer(id, RIGHT)), 409);
  sessions.submitRegion(id, GOOD_BOX);
  assert.equal(status(() => sessions.submitAnswer(id, 'Cyst')), 400);
  const wrong = sessions.submitAnswer(id, WRONG[0]);
  assert.deepEqual([wrong.correct, wrong.correctAnswer], [false, null]);
  assert.equal(status(() => sessions.submitAnswer(id, WRONG[0])), 409);
  const right = sessions.submitAnswer(id, RIGHT);
  assert.deepEqual([right.correct, right.partComplete, right.correctAnswer], [true, true, RIGHT]);
  assert.equal(status(() => sessions.submitAnswer(id, WRONG[1])), 409);
});

test('Part 2: a third try is allowed after two wrong answers', () => {
  const {id} = sessions.startSession({caseId: CASE});
  sessions.submitRegion(id, GOOD_BOX);
  sessions.submitAnswer(id, WRONG[0]);
  const last = sessions.submitAnswer(id, WRONG[1]);
  assert.equal(last.partComplete, false);   // only two wrong choices exist; one try left
  const final = sessions.submitAnswer(id, RIGHT);
  assert.equal(final.correctAnswer, RIGHT);
});

test('publicState never includes the answer before each part is finished', () => {
  const {id} = sessions.startSession({caseId: CASE});
  const state = sessions.publicState(id);
  assert.equal(state.partOne.region, null);
  assert.equal(state.partTwo.correctAnswer, null);
  assert.ok(!JSON.stringify(state).includes(RIGHT));
});

test('finishing as a signed-in student records the result and mastery', () => {
  const before = readUserInteractions().filter(row => row.user_id === '00777').length;
  const {id} = sessions.startSession({caseId: CASE, userId: '777'});
  sessions.submitRegion(id, GOOD_BOX);
  const result = sessions.submitAnswer(id, RIGHT);
  assert.equal(result.saved, true);
  assert.equal(readUserInteractions().filter(row => row.user_id === '00777').length, before + 1);
  const mastery = readBktMastery().find(row => row.student_id === '00777' && row.skill === RIGHT);
  assert.ok(mastery && Number(mastery.mastery_probability) > 0.3);
});

test('unit test sessions save a unit test result', () => {
  const {id} = sessions.startSession({caseId: CASE, userId: '778', testUnit: 2});
  sessions.submitRegion(id, GOOD_BOX);
  sessions.submitAnswer(id, RIGHT);
  const rows = readUnitTests().filter(row => row.student_id === '00778');
  assert.equal(rows.length, 1);
  assert.equal(rows[0].unit, '2');
});

test('guests are not recorded', () => {
  const before = readUserInteractions().length;
  const {id} = sessions.startSession({caseId: CASE});
  sessions.submitRegion(id, GOOD_BOX);
  assert.equal(sessions.submitAnswer(id, RIGHT).saved, false);
  assert.equal(readUserInteractions().length, before);
});

test('every graded attempt is logged', () => {
  const {id} = sessions.startSession({caseId: CASE});
  sessions.submitRegion(id, MISS_BOX);
  sessions.submitRegion(id, GOOD_BOX);
  const events = readCaseEvents().filter(event => event.session_id === id).map(event => event.event);
  assert.deepEqual(events, ['session_started', 'region_submitted', 'region_submitted', 'part_completed']);
});

test('expired or unknown sessions return 404', () => {
  assert.equal(status(() => sessions.publicState('missing')), 404);
});
