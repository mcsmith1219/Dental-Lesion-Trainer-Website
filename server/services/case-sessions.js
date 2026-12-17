// Case sessions: one per case a student opens. The server keeps the
// session's state (tries, boxes, answers, what has been revealed), grades
// every attempt, logs each event to data/case-events.csv, updates mastery
// from the first try on each part and, when the case is finished, records
// the result.
//
// Sessions live in memory, so they are lost if the server restarts; the
// event log on disk keeps the full history.
const crypto = require('crypto');
const {MAX_TRIES_PER_PART, CASE_SESSION_TTL_MS, UNIT_CATEGORIES} = require('../config');
const {readCases, findQuestionsForCase} = require('../store/cases');
const {appendCaseEvent} = require('../store/case-events');
const {parseRegion, cleanSelection, gradeRegion, correctAnswerFor, choicesFor} = require('./grading');
const {recordCaseResult, recordUnitTestResult} = require('./case-results');
const {updateBktMasteryCsv} = require('./mastery');

const sessions = new Map();

class CaseSessionError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function pruneSessions(now) {
  for (const [id, session] of sessions) {
    if (now - session.lastActiveAt > CASE_SESSION_TTL_MS) {
      sessions.delete(id);
    }
  }
}

function logEvent(session, event, fields = {}) {
  appendCaseEvent({
    session_id: session.id,
    user_id: session.userId || '',
    case_id: session.caseId,
    event,
    part: fields.part || '',
    attempt: fields.attempt || '',
    correct: fields.correct === undefined ? '' : fields.correct,
    detail: fields.detail || null,
    timestamp: new Date().toISOString()
  });
}

// Mastery is updated once per case part, from the student's first try on
// it, so retries don't inflate the estimate. Later tries are still graded
// and logged, but don't change mastery. Guests aren't tracked.
function updateMasteryFromFirstTry(session, partNumber, firstTryCorrect) {
  if (!session.userId) {
    return null;
  }
  const mastery = updateBktMasteryCsv(session.userId, session.skill, firstTryCorrect);
  logEvent(session, 'mastery_updated', {
    part: partNumber,
    attempt: 1,
    correct: firstTryCorrect,
    detail: {skill: session.skill, mastery: mastery.mastery_probability}
  });
  return mastery;
}

function getSession(sessionId) {
  const session = sessions.get(String(sessionId));
  if (!session) {
    throw new CaseSessionError(404, 'Case session not found or expired');
  }
  session.lastActiveAt = Date.now();
  return session;
}

function startSession({caseId, userId, practiceUnit, testUnit}) {
  const now = Date.now();
  pruneSessions(now);

  const caseRow = readCases().find(row => row.case_id === caseId);
  const question = findQuestionsForCase(caseId)[0];
  const region = caseRow ? parseRegion(caseRow.localization) : null;
  if (!caseRow || !question || !region) {
    throw new CaseSessionError(404, 'Case not found');
  }

  const unit = Number(testUnit);
  const session = {
    id: crypto.randomUUID(),
    caseId,
    userId: userId ? String(userId) : null,
    skill: caseRow.category,
    practiceUnit: Number(practiceUnit) || null,
    testUnit: UNIT_CATEGORIES[unit] ? unit : null,
    region,
    correctAnswer: correctAnswerFor(question),
    choices: choicesFor(question),
    startedAt: now,
    lastActiveAt: now,
    partOne: {tries: 0, selections: [], correct: null, firstTryCorrect: null, complete: false, revealedEarly: false},
    // openedAt: when Part 2 became available (server clock), the fallback
    // start time for answer timing.
    partTwo: {tries: 0, answers: [], correct: null, firstTryCorrect: null, complete: false, openedAt: null}
  };
  sessions.set(session.id, session);
  logEvent(session, 'session_started', {detail: {practiceUnit: session.practiceUnit, testUnit: session.testUnit}});
  return session;
}

// Part 1: grade a box. The answer region is returned only once Part 1 is
// finished (correct, or out of tries).
function submitRegion(sessionId, selection) {
  const session = getSession(sessionId);
  const part = session.partOne;
  if (part.complete) {
    throw new CaseSessionError(409, 'Part 1 is already complete');
  }

  const box = cleanSelection(selection);
  if (!box) {
    throw new CaseSessionError(400, 'A box with x, y, width and height (in percent) is required');
  }

  part.tries += 1;
  const {correct, overlap} = gradeRegion(box, session.region);
  part.selections.push({...box, overlap, correct});
  logEvent(session, 'region_submitted', {part: 1, attempt: part.tries, correct, detail: {selection: box, overlap}});

  if (part.tries === 1) {
    // Seeing the region before the first box means it wasn't the student's own answer.
    part.firstTryCorrect = correct && !part.revealedEarly;
    updateMasteryFromFirstTry(session, 1, part.firstTryCorrect);
  }

  if (correct || part.tries >= MAX_TRIES_PER_PART) {
    part.complete = true;
    // Seeing the region before a correct box means the student was shown the answer.
    part.correct = correct && !part.revealedEarly;
    session.partTwo.openedAt = Date.now();
    logEvent(session, 'part_completed', {part: 1, attempt: part.tries, correct: part.correct});
  }

  return {
    correct,
    triesLeft: Math.max(0, MAX_TRIES_PER_PART - part.tries),
    partComplete: part.complete,
    region: part.complete ? session.region : null
  };
}

// "Show Correct Region" before finishing Part 1. The student can still
// mark the lesion, but Part 1 then counts as not correct.
function revealRegion(sessionId) {
  const session = getSession(sessionId);
  if (!session.partOne.complete && !session.partOne.revealedEarly) {
    session.partOne.revealedEarly = true;
    logEvent(session, 'region_revealed', {part: 1, attempt: session.partOne.tries});
  }
  return {region: session.region};
}

const MAX_RESPONSE_MS = 60 * 60 * 1000;
const MAX_CHANGES = 1000;

// Seconds the student spent on one answer, to 0.1 s. The page measures it
// from when it could start (question shown, or the last "try again" pop-up
// closed) to the submit, so pop-up reading time isn't counted. Without a
// usable value from the page, falls back to the server's clock since Part 2
// opened or the previous answer.
function responseSeconds(part, responseMs, now) {
  if (Number.isFinite(responseMs) && responseMs >= 0 && responseMs <= MAX_RESPONSE_MS) {
    return Math.round(responseMs / 100) / 10;
  }
  const previous = part.answers[part.answers.length - 1];
  const since = previous ? previous.at : part.openedAt;
  return since ? Math.round((now - since) / 100) / 10 : null;
}

function answerChanges(changes) {
  return Number.isInteger(changes) && changes >= 0 ? Math.min(changes, MAX_CHANGES) : 0;
}

// Part 2: grade a diagnosis. The correct answer is returned only once Part 2
// is finished; finishing records the result and updates mastery.
function submitAnswer(sessionId, answer, details = {}) {
  const session = getSession(sessionId);
  const part = session.partTwo;
  if (!session.partOne.complete) {
    throw new CaseSessionError(409, 'Finish Part 1 first');
  }
  if (part.complete) {
    throw new CaseSessionError(409, 'Part 2 is already complete');
  }

  const choice = typeof answer === 'string' ? answer.trim() : '';
  if (!session.choices.includes(choice)) {
    throw new CaseSessionError(400, 'Answer must be one of the case choices');
  }
  if (part.answers.some(previous => previous.answer === choice)) {
    throw new CaseSessionError(409, 'That answer was already tried');
  }

  const now = Date.now();
  const sec = responseSeconds(part, details.responseMs, now);
  const changes = answerChanges(details.changes);

  part.tries += 1;
  const correct = choice === session.correctAnswer;
  part.answers.push({answer: choice, correct, sec, changes, at: now});
  logEvent(session, 'answer_submitted', {
    part: 2,
    attempt: part.tries,
    correct,
    detail: {answer: choice, responseSec: sec, answerChanges: changes}
  });

  if (part.tries === 1) {
    part.firstTryCorrect = correct;
    updateMasteryFromFirstTry(session, 2, correct);
  }

  let result = null;
  if (correct || part.tries >= MAX_TRIES_PER_PART) {
    part.complete = true;
    part.correct = correct;   // final result, for progress and unit tests; mastery uses the first try
    logEvent(session, 'part_completed', {part: 2, attempt: part.tries, correct});
    result = finishSession(session, correct);
  }

  return {
    correct,
    triesLeft: Math.max(0, MAX_TRIES_PER_PART - part.tries),
    partComplete: part.complete,
    correctAnswer: part.complete ? session.correctAnswer : null,
    saved: Boolean(result)
  };
}

function finishSession(session, partTwoCorrect) {
  session.completedAt = Date.now();
  if (!session.userId) {
    return null;   // guests aren't tracked
  }

  const saved = recordCaseResult({
    userId: session.userId,
    sessionId: session.id,
    caseId: session.caseId,
    skill: session.skill,
    partOneCorrect: session.partOne.correct,
    partTwoCorrect,
    partTwoAnswers: session.partTwo.answers
  });

  if (session.testUnit) {
    saved.unitTest = recordUnitTestResult({
      userId: session.userId,
      unit: session.testUnit,
      caseId: session.caseId,
      passed: partTwoCorrect
    });
  }
  return saved;
}

// What the browser may know about a session. Answers appear only after the
// part they belong to is finished.
function publicState(sessionId) {
  const session = getSession(sessionId);
  return {
    sessionId: session.id,
    caseId: session.caseId,
    partOne: {
      tries: session.partOne.tries,
      complete: session.partOne.complete,
      correct: session.partOne.complete ? session.partOne.correct : null,
      region: session.partOne.complete || session.partOne.revealedEarly ? session.region : null
    },
    partTwo: {
      tries: session.partTwo.tries,
      answers: session.partTwo.answers.map(entry => entry.answer),
      complete: session.partTwo.complete,
      correct: session.partTwo.complete ? session.partTwo.correct : null,
      correctAnswer: session.partTwo.complete ? session.correctAnswer : null
    }
  };
}

// Full server-side state, for other server features (such as the AI tutor).
function getSessionState(sessionId) {
  return getSession(sessionId);
}

module.exports = {CaseSessionError, startSession, submitRegion, revealRegion, submitAnswer, publicState, getSessionState};
