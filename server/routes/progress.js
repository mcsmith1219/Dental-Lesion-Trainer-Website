// Progress, attempts and stats API routes. Results are recorded by the
// server when a case session finishes (see services/case-sessions.js).
const express = require('express');
const {readUserInteractions} = require('../store/interactions');

const progressRouter = express.Router();
const attemptsRouter = express.Router();
const statsRouter = express.Router();

progressRouter.get('/:userId', async (req, res) => {
  const userId = req.params.userId;

  try {
    const rows = readUserInteractions()
      .filter(row => row.user_id === String(userId).padStart(5, '0'))
      .map(row => ({
        user_id: Number(userId),
        case_id: row.case_id,
        part_two_correct: row.correct === 'true',
        hints_used: row.hint_used === 'true' ? 1 : 0,
        completed_at: row.timestamp
      }));
    res.json(rows);
  } catch (err) {
    console.error('Error fetching progress:', err);
    res.status(500).json({error: 'Failed to fetch progress'});
  }
});

progressRouter.get('/:userId/:caseId', async (req, res) => {
  const {userId, caseId} = req.params;

  try {
    const rows = readUserInteractions().filter(row =>
      row.user_id === String(userId).padStart(5, '0') && row.case_id === caseId
    );

    if (rows.length === 0) {
      return res.status(404).json({error: 'Progress not found'});
    }

    const row = rows[rows.length - 1];
    res.json({
      user_id: Number(userId),
      case_id: row.case_id,
      part_two_correct: row.correct === 'true',
      hints_used: row.hint_used === 'true' ? 1 : 0,
      completed_at: row.timestamp
    });
  } catch (err) {
    console.error('Error fetching progress:', err);
    res.status(500).json({error: 'Failed to fetch progress'});
  }
});

attemptsRouter.get('/:userId', async (req, res) => {
  const userId = req.params.userId;

  try {
    const rows = readUserInteractions()
      .filter(row => row.user_id === String(userId).padStart(5, '0'))
      .reverse();
    res.json(rows);
  } catch (err) {
    console.error('Error fetching attempts:', err);
    res.status(500).json({error: 'Failed to fetch attempts'});
  }
});

statsRouter.get('/:userId', async (req, res) => {
  const userId = req.params.userId;

  try {
    const rows = readUserInteractions()
      .filter(row => row.user_id === String(userId).padStart(5, '0'));
    const correct = rows.filter(row => row.correct === 'true').length;
    const hints = rows.map(row => row.hint_used === 'true' ? 1 : 0);
    res.json({
      total_cases_completed: rows.length,
      part_one_correct: null,
      part_two_correct: correct,
      average_hints_used: hints.length ? hints.reduce((sum, value) => sum + value, 0) / hints.length : 0
    });
  } catch (err) {
    console.error('Error fetching stats:', err);
    res.status(500).json({error: 'Failed to fetch stats'});
  }
});

module.exports = {progressRouter, attemptsRouter, statsRouter};
