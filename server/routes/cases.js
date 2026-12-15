// Case and question API routes. Only what the browser needs to show a case
// is sent: answer regions, diagnoses, features, treatments, correct answers
// and hints stay on the server, which grades attempts itself (see
// routes/case-sessions.js).
const express = require('express');
const {readCases, readQuestions, findQuestionsForCase} = require('../store/cases');

const casesRouter = express.Router();
const questionsRouter = express.Router();

const PUBLIC_CASE_FIELDS = ['case_id', 'category', 'image_path', 'severity', 'mm_per_pixel'];
const PUBLIC_QUESTION_FIELDS = ['question_id', 'case_id', 'type', 'choice_a', 'choice_b', 'choice_c', 'choice_d', 'difficulty'];

function pick(row, fields) {
  return fields.reduce((result, field) => {
    if (row[field] !== undefined) {
      result[field] = row[field];
    }
    return result;
  }, {});
}

casesRouter.get('/', async (req, res) => {
  try {
    const questionCaseIds = new Set(readQuestions().map(question => question.case_id));
    const availableCases = readCases()
      .filter(caseRow => questionCaseIds.has(caseRow.case_id))
      .sort((left, right) => left.case_id.localeCompare(right.case_id))
      .map(caseRow => pick(caseRow, PUBLIC_CASE_FIELDS));
    res.json(availableCases);
  } catch (err) {
    console.error('Error fetching cases:', err);
    res.status(500).json({error: 'Failed to fetch cases'});
  }
});

casesRouter.get('/:caseId', async (req, res) => {
  const {caseId} = req.params;

  try {
    const caseRow = readCases().find(row => row.case_id === caseId);

    if (!caseRow) {
      return res.status(404).json({error: 'Case not found'});
    }

    res.json(pick(caseRow, PUBLIC_CASE_FIELDS));
  } catch (err) {
    console.error('Error fetching case:', err);
    res.status(500).json({error: 'Failed to fetch case'});
  }
});

questionsRouter.get('/:caseId', async (req, res) => {
  const {caseId} = req.params;

  try {
    res.json(findQuestionsForCase(caseId).map(question => pick(question, PUBLIC_QUESTION_FIELDS)));
  } catch (err) {
    console.error('Error fetching questions:', err);
    res.status(500).json({error: 'Failed to fetch questions'});
  }
});

module.exports = {casesRouter, questionsRouter};
