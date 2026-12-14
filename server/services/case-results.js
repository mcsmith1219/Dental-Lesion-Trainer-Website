// Records a finished case: the interaction row and, for unit tests, the test
// result. Called by the server when a case session completes, so results
// always come from server-side grading. Mastery isn't updated here: case
// sessions update it from the first try on each part.
const {UNIT_CATEGORIES} = require('../config');
const {appendUserInteraction} = require('../store/interactions');
const {appendUnitTestResult} = require('../store/unit-tests');
const {readBktMastery} = require('../store/mastery');

function padUserId(userId) {
  return String(userId).padStart(5, '0');
}

function recordCaseResult({userId, sessionId, caseId, skill, partOneCorrect, partTwoCorrect, partTwoAttempts, timeSec, answerChanges}) {
  const timestamp = new Date().toISOString();

  appendUserInteraction({
    user_id: padUserId(userId),
    session_id: sessionId,
    sequence: Date.now(),
    case_id: caseId,
    question_id: caseId,
    kc_id: skill,
    student_response: partTwoCorrect ? 'correct' : 'incorrect',
    correct: partTwoCorrect,
    time_sec: Number.isFinite(timeSec) ? timeSec : '',
    hint_used: false,
    time_before_first_hint: '',
    attempts: partTwoAttempts,
    answer_change_count: Number.isFinite(answerChanges) ? answerChanges : 0,
    iou_score: '',
    timestamp
  });

  const studentId = padUserId(userId);
  const mastery = readBktMastery().find(row => row.student_id === studentId && row.skill === skill) || null;

  return {
    progress: {
      user_id: Number(userId),
      case_id: caseId,
      part_one_correct: Boolean(partOneCorrect),
      part_two_correct: partTwoCorrect,
      completed_at: timestamp
    },
    skill: mastery
  };
}

function recordUnitTestResult({userId, unit, caseId, passed}) {
  const unitNumber = Number(unit);
  const skill = UNIT_CATEGORIES[unitNumber];
  if (!skill) {
    return null;
  }
  appendUnitTestResult({
    student_id: padUserId(userId),
    unit: unitNumber,
    skill,
    case_id: caseId,
    passed,
    completed_at: new Date().toISOString()
  });
  return {unit: unitNumber, skill, passed};
}

module.exports = {recordCaseResult, recordUnitTestResult};
