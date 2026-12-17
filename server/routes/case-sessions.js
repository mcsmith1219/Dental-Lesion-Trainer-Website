// Case session API: start a case, then submit boxes and answers for the
// server to grade.
//
//   POST /api/case-sessions                    {caseId, userId?, practiceUnit?, testUnit?} -> {sessionId}
//   GET  /api/case-sessions/:sessionId         -> state the browser may see
//   POST /api/case-sessions/:sessionId/region  {selection: {x, y, width, height}} -> Part 1 result
//   POST /api/case-sessions/:sessionId/reveal  -> answer region (Part 1 then counts as not correct)
//   POST /api/case-sessions/:sessionId/answer  {answer, responseMs?, changes?} -> Part 2 result
const express = require('express');
const {
  CaseSessionError,
  startSession,
  submitRegion,
  revealRegion,
  submitAnswer,
  publicState
} = require('../services/case-sessions');

const router = express.Router();

function handle(res, work) {
  try {
    res.json(work());
  } catch (err) {
    if (err instanceof CaseSessionError) {
      return res.status(err.status).json({error: err.message});
    }
    console.error('Case session error:', err);
    res.status(500).json({error: 'Case session request failed'});
  }
}

router.post('/', (req, res) => {
  const {caseId, userId, practiceUnit, testUnit} = req.body || {};
  if (!caseId) {
    return res.status(400).json({error: 'Missing caseId'});
  }
  handle(res, () => {
    const session = startSession({caseId: String(caseId), userId, practiceUnit, testUnit});
    return {sessionId: session.id};
  });
});

router.get('/:sessionId', (req, res) => {
  handle(res, () => publicState(req.params.sessionId));
});

router.post('/:sessionId/region', (req, res) => {
  handle(res, () => submitRegion(req.params.sessionId, (req.body || {}).selection));
});

router.post('/:sessionId/reveal', (req, res) => {
  handle(res, () => revealRegion(req.params.sessionId));
});

router.post('/:sessionId/answer', (req, res) => {
  const {answer, responseMs, changes} = req.body || {};
  handle(res, () => submitAnswer(req.params.sessionId, answer, {responseMs, changes}));
});

module.exports = router;
