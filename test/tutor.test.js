const {useTempData, GOOD_BOX} = require('./helpers');
useTempData();

const test = require('node:test');
const assert = require('node:assert/strict');
const sessions = require('../server/services/case-sessions');
const {tutorPolicy} = require('../server/services/tutor-policy');
const {buildTutorContext, describeBox} = require('../server/services/tutor-context');
const {condenseHistory} = require('../server/services/chat');

const CASE = 'xray_00021';   // a carious case
const LEFT_BOX = {x: 20, y: 35, width: 30, height: 30};

function contextFor(id) {
  const session = sessions.getSessionState(id);
  const policy = tutorPolicy(session);
  return {policy, context: buildTutorContext(session, policy), session};
}

test('policy stages follow the case', () => {
  const {id} = sessions.startSession({caseId: CASE});
  assert.equal(contextFor(id).policy.stage, 'locate');
  sessions.submitRegion(id, GOOD_BOX);
  assert.equal(contextFor(id).policy.stage, 'identify');
  const {session} = contextFor(id);
  const wrong = session.choices.find(choice => choice !== session.correctAnswer);
  sessions.submitAnswer(id, wrong);
  assert.deepEqual(contextFor(id).policy.wrongAnswers, [wrong]);
  sessions.submitAnswer(id, session.correctAnswer);
  assert.equal(contextFor(id).policy.stage, 'complete');
});

test('tutor is disabled in unit tests', () => {
  const {id} = sessions.startSession({caseId: CASE, testUnit: 1});
  const {policy} = contextFor(id);
  assert.equal(policy.stage, 'disabled');
  assert.equal(policy.allowed, false);
});

test('the diagnosis never reaches the model before the case is finished', () => {
  const {id} = sessions.startSession({caseId: CASE});
  const checks = [];
  const record = () => {
    const {policy, context, session} = contextFor(id);
    const leaked = /Diagnosis:|Key features:|Typical treatment:|Pitfall:|Related lecture/.test(context.text);
    checks.push([policy.stage, leaked]);
    return session;
  };
  record();
  sessions.submitRegion(id, GOOD_BOX);
  const session = record();
  sessions.submitAnswer(id, session.choices.find(choice => choice !== session.correctAnswer));
  record();
  sessions.submitAnswer(id, session.correctAnswer);
  record();
  assert.deepEqual(checks, [['locate', false], ['identify', false], ['identify', false], ['complete', true]]);
});

test('box direction notes only appear after Part 1 is finished', () => {
  const {id} = sessions.startSession({caseId: CASE});
  sessions.submitRegion(id, {x: 0, y: 0, width: 5, height: 5});
  assert.ok(!/too far left|too high/.test(contextFor(id).context.text));
  sessions.submitRegion(id, LEFT_BOX);   // 67% overlap: accepted
  assert.ok(/too far left/.test(contextFor(id).context.text));
});

test('describeBox wording', () => {
  const region = {x: 35, y: 35, width: 30, height: 30};
  assert.equal(describeBox(region, region), 'well placed');
  assert.equal(describeBox({x: 60, y: 60, width: 10, height: 10}, region), 'too far right, too low, smaller than the lesion area');
});

test('teaching notes are the same short notes for every choice before completion', () => {
  const {id} = sessions.startSession({caseId: CASE});
  const text = contextFor(id).context.text;
  const notes = text.split('TEACHING NOTES')[1] || '';
  assert.ok(!notes.includes('  - '));   // no feature, pitfall or lecture lines yet
});

test('the x-ray is sent with the overlay', () => {
  const {id} = sessions.startSession({caseId: CASE});
  sessions.submitRegion(id, GOOD_BOX);
  const {context} = contextFor(id);
  assert.ok(context.image && context.image.length > 1000);
  assert.ok(context.text.includes('red rectangle'));
});

test('earlier mix-ups leave out the current session', () => {
  const first = sessions.startSession({caseId: CASE, userId: '901'});
  sessions.submitRegion(first.id, GOOD_BOX);
  const s1 = sessions.getSessionState(first.id);
  const wrong = s1.choices.find(choice => choice !== s1.correctAnswer);
  sessions.submitAnswer(first.id, wrong);
  assert.ok(!contextFor(first.id).context.text.includes('Earlier mix-ups'));
  const second = sessions.startSession({caseId: CASE, userId: '901'});
  assert.ok(contextFor(second.id).context.text.includes(`chose ${wrong}`));
});

test('conversation memory keeps the last 10 messages and summarizes older ones', () => {
  const history = Array.from({length: 14}, (_, i) => ({role: i % 2 ? 'assistant' : 'user', content: `message ${i}`}));
  const condensed = condenseHistory(history);
  assert.equal(condensed.length, 11);
  assert.equal(condensed[0].role, 'system');
  assert.ok(condensed[0].content.includes('message 0') && condensed[0].content.includes('message 2'));
  assert.equal(condensed[1].content, 'message 4');
  assert.deepEqual(condenseHistory(history.slice(0, 4)), history.slice(0, 4));
});
