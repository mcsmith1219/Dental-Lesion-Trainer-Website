// AI tutor chat API route.
const express = require('express');
const {CHAT_MESSAGE_MAX_LENGTH} = require('../config');
const {getChatReply, getCaseFeedback, ChatError} = require('../services/chat');

const router = express.Router();

function cleanHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history
    .filter(entry =>
      entry &&
      (entry.role === 'user' || entry.role === 'assistant') &&
      typeof entry.content === 'string' &&
      entry.content.trim()
    )
    .map(entry => ({role: entry.role, content: entry.content.slice(0, CHAT_MESSAGE_MAX_LENGTH)}));
}

// The tutor works from the student's case session: the server decides what
// it may reveal from its own record of the case, not from anything the
// browser claims (see services/tutor-policy.js).
router.post('/', async (req, res) => {
  const {sessionId, message, history} = req.body || {};
  const text = typeof message === 'string' ? message.trim() : '';

  if (!sessionId || !text) {
    return res.status(400).json({error: 'Missing sessionId or message'});
  }

  if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
    return res.status(400).json({error: `Messages must be ${CHAT_MESSAGE_MAX_LENGTH} characters or fewer`});
  }

  try {
    const {reply, stage} = await getChatReply({
      sessionId: String(sessionId),
      message: text,
      history: cleanHistory(history)
    });

    res.json({reply, stage});
  } catch (err) {
    sendChatError(res, err);
  }
});

// The tutor's opening feedback once the case is finished (409 before then).
router.post('/feedback', async (req, res) => {
  const {sessionId} = req.body || {};
  if (!sessionId) {
    return res.status(400).json({error: 'Missing sessionId'});
  }

  try {
    res.json(await getCaseFeedback({sessionId: String(sessionId)}));
  } catch (err) {
    sendChatError(res, err);
  }
});

function sendChatError(res, err) {
  if (err instanceof ChatError) {
    return res.status(err.status).json({error: err.message});
  }
  console.error('Chat error:', err);
  res.status(500).json({error: 'Failed to get a reply from the AI assistant'});
}

module.exports = router;
