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

// One row per finished case, about its Part 2 question (Issue #11):
//   student_response    every choice submitted, in order, joined with " | "
//   time_sec            seconds spent answering, summed over the tries
//                       (each from when the student could start it to its
//                       submit), to 0.1 s; blank if no try was timed
//   attempts            how many answers were submitted
//   answer_change_count how many times the student switched their selected
//                       choice before submitting, over all tries
// Each answer's own time and changes are in case-events.csv
// (answer_submitted events).
function recordCaseResult({userId, sessionId, caseId, skill, partOneCorrect, partTwoCorrect, partTwoAnswers}) {
  const timestamp = new Date().toISOString();
  const answers = Array.isArray(partTwoAnswers) ? partTwoAnswers : [];
  const timed = answers.filter(entry => Number.isFinite(entry.sec));
  const timeSec = timed.length
    ? Math.round(timed.reduce((sum, entry) => sum + entry.sec, 0) * 10) / 10
    : '';
  const changes = answers.reduce((sum, entry) => sum + (Number.isInteger(entry.changes) ? entry.changes : 0), 0);

  appendUserInteraction({
    user_id: padUserId(userId),
    session_id: sessionId,
    sequence: Date.now(),
    case_id: caseId,
    question_id: caseId,
    kc_id: skill,
    student_response: answers.map(entry => entry.answer).join(' | '),
    correct: partTwoCorrect,
    time_sec: timeSec,
    hint_used: false,
    time_before_first_hint: '',
    attempts: answers.length,
    answer_change_count: changes,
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
