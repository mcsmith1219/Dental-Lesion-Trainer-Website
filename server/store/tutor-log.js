// Logs every AI tutor exchange, with the exact context the model was given,
// to data/tutor-log.jsonl (one JSON object per line). This supports
// research analysis, checking the quality of the tutor's advice, and a
// future instructor view of a student's tutor use.
//
// Entries hold the student's pseudonymous user ID, never names or emails.
// Research use of this log needs an approved protocol and de-identified
// exports.
const fs = require('fs');
const {TUTOR_LOG_PATH} = require('../config');

function appendTutorLog(entry) {
  try {
    fs.appendFileSync(TUTOR_LOG_PATH, `${JSON.stringify(entry)}\n`);
  } catch (err) {
    // A failed log write must never break the student's chat.
    console.error('Could not write the tutor log:', err.message);
  }
}

// Filters: {sessionId, userId, caseId}. Returns entries oldest first.
function readTutorLog(filters = {}) {
  if (!fs.existsSync(TUTOR_LOG_PATH)) {
    return [];
  }
  return fs.readFileSync(TUTOR_LOG_PATH, 'utf8')
    .split('\n')
    .filter(line => line.trim())
    .map(line => {
      try { return JSON.parse(line); } catch (err) { return null; }
    })
    .filter(entry => entry &&
      (!filters.sessionId || entry.session_id === filters.sessionId) &&
      (!filters.userId || entry.user_id === String(filters.userId)) &&
      (!filters.caseId || entry.case_id === filters.caseId));
}

module.exports = {appendTutorLog, readTutorLog};
