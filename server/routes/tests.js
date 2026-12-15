// Unit test API routes. Test results are recorded by the server when a
// unit test case session finishes (see services/case-sessions.js).
const express = require('express');
const {UNIT_CATEGORIES} = require('../config');
const {getUnitTestStatus, getUnlockedUnits} = require('../services/units');
const {selectCaseForSkill} = require('../services/case-selection');

const router = express.Router();

router.get('/:unit', async (req, res) => {
  const unit = Number(req.params.unit);
  const category = UNIT_CATEGORIES[unit];

  if (!category) {
    return res.status(400).json({error: 'Invalid unit'});
  }

  try {
    const selection = selectCaseForSkill(category, req.query.userId);

    if (!selection) {
      return res.status(404).json({error: 'No test case is available for this unit'});
    }

    res.json({...selection, unit, skill: category});
  } catch (err) {
    console.error('Error selecting unit test case:', err);
    res.status(500).json({error: 'Failed to select unit test case'});
  }
});

router.get('/status/:userId', async (req, res) => {
  const studentId = String(req.params.userId).padStart(5, '0');

  try {
    const testStatus = getUnitTestStatus(studentId);
    const unlockedUnits = new Set(getUnlockedUnits(studentId));

    const status = Object.entries(UNIT_CATEGORIES).map(([unit, skill]) => ({
      unit: Number(unit),
      skill,
      passed: Boolean(testStatus[unit]),
      unlocked: unlockedUnits.has(Number(unit))
    }));

    res.json(status);
  } catch (err) {
    console.error('Error fetching unit test status:', err);
    res.status(500).json({error: 'Failed to fetch unit test status'});
  }
});

module.exports = router;
