// Reads data/teaching-notes.json, the faculty-editable notes the AI tutor
// uses to ground its explanations. Re-read when the file changes, so edits
// take effect without restarting the server.
const fs = require('fs');
const {TEACHING_NOTES_PATH} = require('../config');

let cache = {mtimeMs: -1, notes: {}};

function readTeachingNotes() {
  try {
    const {mtimeMs} = fs.statSync(TEACHING_NOTES_PATH);
    if (mtimeMs !== cache.mtimeMs) {
      const parsed = JSON.parse(fs.readFileSync(TEACHING_NOTES_PATH, 'utf8'));
      delete parsed._about;
      cache = {mtimeMs, notes: parsed};
    }
  } catch (err) {
    console.error('Could not read teaching notes:', err.message);
    cache = {mtimeMs: -1, notes: {}};
  }
  return cache.notes;
}

module.exports = {readTeachingNotes};
