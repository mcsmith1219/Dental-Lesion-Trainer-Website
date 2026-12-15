// Grades case answers on the server, so correct answers and answer regions
// never have to be sent to the browser.
const {REGION_OVERLAP_THRESHOLD} = require('../config');

const CHOICE_FIELDS = {A: 'choice_a', B: 'choice_b', C: 'choice_c', D: 'choice_d'};

// The answer region is stored as JSON percentages: {x, y, width, height}.
function parseRegion(localization) {
  try {
    const region = JSON.parse(localization);
    if (['x', 'y', 'width', 'height'].every(key => Number.isFinite(region[key]))) {
      return region;
    }
  } catch (err) {
  }
  return null;
}

// A student's box: four finite numbers within the image, with some area.
function cleanSelection(selection) {
  if (!selection || typeof selection !== 'object') {
    return null;
  }
  const box = {};
  for (const key of ['x', 'y', 'width', 'height']) {
    const value = Number(selection[key]);
    if (!Number.isFinite(value)) {
      return null;
    }
    box[key] = Math.round(Math.min(100, Math.max(0, value)) * 100) / 100;
  }
  return box.width > 0 && box.height > 0 ? box : null;
}

// Share of the answer region covered by the student's box (0-1).
function regionOverlap(selection, region) {
  const overlapX = Math.max(0, Math.min(selection.x + selection.width, region.x + region.width) - Math.max(selection.x, region.x));
  const overlapY = Math.max(0, Math.min(selection.y + selection.height, region.y + region.height) - Math.max(selection.y, region.y));
  const regionArea = region.width * region.height;
  return regionArea > 0 ? (overlapX * overlapY) / regionArea : 0;
}

function gradeRegion(selection, region) {
  const overlap = regionOverlap(selection, region);
  return {correct: overlap >= REGION_OVERLAP_THRESHOLD, overlap: Math.round(overlap * 1000) / 1000};
}

// The correct answer text for a case's first question.
function correctAnswerFor(question) {
  if (!question) {
    return null;
  }
  const field = CHOICE_FIELDS[String(question.correct_answer).trim().toUpperCase()];
  return field ? question[field] || null : null;
}

function choicesFor(question) {
  return question ? Object.values(CHOICE_FIELDS).map(field => question[field]).filter(Boolean) : [];
}

module.exports = {parseRegion, cleanSelection, regionOverlap, gradeRegion, correctAnswerFor, choicesFor};
