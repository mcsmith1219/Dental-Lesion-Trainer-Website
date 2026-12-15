// Appends case-session events (every graded attempt) to data/case-events.csv.
const fs = require('fs');
const {CASE_EVENTS_CSV_PATH} = require('../config');
const {readCsvFile, appendCsvRow} = require('./csv');

const HEADERS = ['session_id', 'user_id', 'case_id', 'event', 'part', 'attempt', 'correct', 'detail', 'timestamp'];

function ensureFile() {
  if (!fs.existsSync(CASE_EVENTS_CSV_PATH)) {
    fs.writeFileSync(CASE_EVENTS_CSV_PATH, HEADERS.join(','));
  }
}

function appendCaseEvent(event) {
  ensureFile();
  appendCsvRow(CASE_EVENTS_CSV_PATH, [
    event.session_id,
    event.user_id,
    event.case_id,
    event.event,
    event.part,
    event.attempt,
    event.correct,
    event.detail ? JSON.stringify(event.detail) : '',
    event.timestamp
  ]);
}

function readCaseEvents() {
  ensureFile();
  return readCsvFile(CASE_EVENTS_CSV_PATH);
}

module.exports = {appendCaseEvent, readCaseEvents};
