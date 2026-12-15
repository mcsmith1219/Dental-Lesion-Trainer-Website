// Builds everything the AI tutor knows about the student's case, from the
// server's own records. The tutor policy (tutor-policy.js) decides which
// parts are included, so nothing reaches the model before it may be
// discussed. No names or emails are included: the student is only "the
// student".
//
// Layers:
//   case      - the lesion types to choose from, the difficulty, and (once
//               the case is finished) the diagnosis, features and treatment
//   attempt   - this case's boxes and answers so far
//   learner   - the student's mastery per lesion type and recurring mix-ups
//   teaching  - course notes for the lesion types (data/teaching-notes.json)
//   image     - the radiograph with the student's box (yellow) and, once
//               Part 1 is finished, the answer region (red) drawn on it
const fs = require('fs');
const path = require('path');
const {PUBLIC_DIR} = require('../config');
const {readCases, findQuestionsForCase} = require('../store/cases');
const {readBktMastery} = require('../store/mastery');
const {readCaseEvents} = require('../store/case-events');
const {readTeachingNotes} = require('../store/teaching-notes');
const {drawBoxes} = require('./image-overlay');

const STUDENT_BOX_COLOR = [254, 201, 35];   // yellow, like the markup default
const ANSWER_BOX_COLOR = [230, 57, 70];     // red, like the correct-region outline

function percent(value) {
  return `${Math.round(value * 100)}%`;
}

// Where a box sits compared with the answer region, in words.
function describeBox(box, region) {
  const notes = [];
  const dx = (box.x + box.width / 2) - (region.x + region.width / 2);
  const dy = (box.y + box.height / 2) - (region.y + region.height / 2);
  if (Math.abs(dx) > 5) notes.push(dx < 0 ? 'too far left' : 'too far right');
  if (Math.abs(dy) > 5) notes.push(dy < 0 ? 'too high' : 'too low');
  const sizeRatio = (box.width * box.height) / (region.width * region.height);
  if (sizeRatio < 0.5) notes.push('smaller than the lesion area');
  if (sizeRatio > 2) notes.push('much larger than the lesion area');
  return notes.length ? notes.join(', ') : 'well placed';
}

function attemptLines(session, policy) {
  const lines = [];
  const partOne = session.partOne;
  if (partOne.selections.length === 0) {
    lines.push('Part 1 (locate): no box submitted yet.');
  } else {
    partOne.selections.forEach((box, index) => {
      const where = policy.canSeeRegion ? `; ${describeBox(box, session.region)}` : '';
      lines.push(`Part 1 try ${index + 1}: box ${box.correct ? 'accepted' : 'not accepted'}, covering ${percent(box.overlap)} of the lesion area${where}.`);
    });
  }
  if (partOne.revealedEarly) {
    lines.push('The student asked to see the lesion\'s location before finishing Part 1.');
  }
  if (partOne.complete) {
    lines.push(`Part 1 result: ${partOne.correct ? 'located correctly' : 'not located; the location was shown'}.`);
  }

  const partTwo = session.partTwo;
  if (partOne.complete) {
    if (partTwo.answers.length === 0) {
      lines.push('Part 2 (identify): no answer submitted yet.');
    }
    partTwo.answers.forEach((entry, index) => {
      if (entry.correct && !policy.canSeeDiagnosis) return;
      lines.push(`Part 2 try ${index + 1}: chose "${entry.answer}" (${entry.correct ? 'correct' : 'wrong'}).`);
    });
    if (partTwo.complete) {
      lines.push(`Part 2 result: ${partTwo.correct ? 'identified correctly' : 'not identified in 3 tries'}.`);
    }
  }
  return lines;
}

function learnerLines(session) {
  if (!session.userId) {
    return ['Not signed in, so there is no learning history.'];
  }
  const studentId = String(session.userId).padStart(5, '0');
  const lines = [];

  const mastery = readBktMastery()
    .filter(row => row.student_id === studentId)
    .map(row => `${row.skill} ${percent(Number(row.mastery_probability))} (${row.observations} cases)`);
  lines.push(mastery.length ? `Estimated mastery: ${mastery.join('; ')}.` : 'No mastery history yet.');

  // Recurring mix-ups from earlier cases (this session is left out, so its
  // answer isn't hinted at).
  const categoryByCase = new Map(readCases().map(row => [row.case_id, row.category]));
  const confusions = new Map();
  readCaseEvents()
    .filter(event => event.user_id === String(session.userId) && event.session_id !== session.id &&
      event.event === 'answer_submitted' && event.correct === 'false')
    .forEach(event => {
      let answer = '';
      try { answer = JSON.parse(event.detail).answer; } catch (err) { return; }
      const actual = categoryByCase.get(event.case_id);
      if (!answer || !actual) return;
      const key = `chose ${answer} when it was ${actual}`;
      confusions.set(key, (confusions.get(key) || 0) + 1);
    });
  const top = [...confusions.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (top.length) {
    lines.push(`Earlier mix-ups: ${top.map(([key, count]) => `${key} (${count}x)`).join('; ')}.`);
  }
  return lines;
}

function caseLines(session, policy, caseRow) {
  const lines = [
    `Lesion types the student chooses between: ${session.choices.join(', ')}.`,
    `Case difficulty level: ${caseRow.severity || 'unknown'} (1 = beginner).`
  ];
  if (policy.canSeeDiagnosis) {
    lines.push(
      `Diagnosis: ${caseRow.diagnosis}.`,
      `Key features: ${caseRow.features}`,
      `Typical treatment: ${caseRow.treatment}`
    );
  }
  return lines;
}

// Course teaching notes (data/teaching-notes.json). Before the diagnosis
// may be discussed, every answer choice gets the same short notes, so they
// don't point to the right one. Once the case is finished, the diagnosis
// gets its full notes, pitfalls and lecture, and the other choices stay
// short for comparison.
function teachingLines(session, policy, caseRow) {
  const notes = readTeachingNotes();
  const lines = [];
  for (const choice of session.choices) {
    const note = notes[choice];
    if (!note) continue;
    const full = policy.canSeeDiagnosis && choice === caseRow.category;
    lines.push(`${choice}: ${note.summary} ${note.tellApart || ''}`.trim());
    if (full) {
      (note.features || []).forEach(feature => lines.push(`  - Feature: ${feature}`));
      (note.pitfalls || []).forEach(pitfall => lines.push(`  - Pitfall: ${pitfall}`));
      if (note.lecture) lines.push(`  - Related lecture on the Resources page: "${note.lecture}"`);
    }
  }
  return lines;
}

function imageWithOverlay(session, policy, caseRow) {
  const fullPath = caseRow.image_path ? path.resolve(PUBLIC_DIR, caseRow.image_path) : '';
  if (!fullPath.startsWith(PUBLIC_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return {image: null, overlayNote: null};
  }

  const boxes = [];
  const lastBox = session.partOne.selections[session.partOne.selections.length - 1];
  if (lastBox) {
    boxes.push({...lastBox, color: STUDENT_BOX_COLOR});
  }
  if (policy.canSeeRegion) {
    boxes.push({...session.region, color: ANSWER_BOX_COLOR});
  }

  const buffer = fs.readFileSync(fullPath);
  const drawn = path.extname(fullPath).toLowerCase() === '.png' ? drawBoxes(buffer, boxes) : buffer;
  const notes = [];
  if (lastBox && drawn !== buffer) notes.push('the yellow rectangle is the student\'s latest box');
  if (policy.canSeeRegion && drawn !== buffer) notes.push('the red rectangle is the lesion\'s location');
  return {image: drawn.toString('base64'), overlayNote: notes.length ? `On the attached x-ray, ${notes.join(' and ')}.` : null};
}

function buildTutorContext(session, policy) {
  const caseRow = readCases().find(row => row.case_id === session.caseId);
  if (!caseRow) {
    return null;
  }
  const questions = findQuestionsForCase(session.caseId);
  const hints = questions.map(question => question.hint_type).filter(Boolean);
  const {image, overlayNote} = imageWithOverlay(session, policy, caseRow);

  const sections = [
    'CASE',
    ...caseLines(session, policy, caseRow),
    ...(hints.length ? [`Hints the student can be given: ${hints.join(' ')}`] : []),
    '',
    'THIS ATTEMPT',
    `Stage: ${policy.stage}.`,
    ...attemptLines(session, policy),
    '',
    'LEARNER',
    ...learnerLines(session)
  ];
  const teaching = teachingLines(session, policy, caseRow);
  if (teaching.length) {
    sections.push('', 'TEACHING NOTES (from the course; base explanations on these)', ...teaching);
  }
  if (overlayNote) {
    sections.push('', overlayNote);
  }

  return {caseRow, text: sections.join('\n'), image};
}

module.exports = {buildTutorContext, describeBox};
