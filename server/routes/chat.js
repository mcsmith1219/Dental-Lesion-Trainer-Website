// AI tutor chat API routes.
//
// The tutor works from the student's case session: the server decides what
// it may reveal from its own record of the case, not from anything the
// browser claims (see services/tutor-policy.js).
//
// With {stream: true} in the request body, the reply is streamed as
// newline-delimited JSON: {"delta": "..."} lines as the model writes, then
// {"done": true, "reply": "...", "stage": "..."} (or {"error": "..."} if
// the model fails partway). Without it, the response is a single JSON
// object, as before.
const express = require('express');
const {CHAT_MESSAGE_MAX_LENGTH} = require('../config');
const {getChatReply, getCaseFeedback, ChatError} = require('../services/chat');

const router = express.Router();
const MAX_HISTORY_ENTRIES = 50;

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
    .slice(-MAX_HISTORY_ENTRIES)
    .map(entry => ({role: entry.role, content: entry.content.slice(0, CHAT_MESSAGE_MAX_LENGTH)}));
}

function sendChatError(res, err) {
  if (err instanceof ChatError) {
    return res.status(err.status).json({error: err.message});
  }
  console.error('Chat error:', err);
  res.status(500).json({error: 'Failed to get a reply from the AI assistant'});
}

// Runs a tutor call, streaming it if the client asked for that. The stream
// only starts with the first piece of text, so errors before then (expired
// session, tutor off, model not running) still return a normal status code.
async function respond(req, res, call) {
  if ((req.body || {}).stream !== true) {
    try {
      return res.json(await call());
    } catch (err) {
      return sendChatError(res, err);
    }
  }

  let started = false;
  const write = payload => res.write(`${JSON.stringify(payload)}\n`);
  const onDelta = text => {
    if (!started) {
      started = true;
      res.status(200);
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('X-Accel-Buffering', 'no');
    }
    write({delta: text});
  };

  try {
    const result = await call(onDelta);
    if (!started) {
      return res.json(result);
    }
    write({done: true, ...result});
    res.end();
  } catch (err) {
    if (!started) {
      return sendChatError(res, err);
    }
    write({error: err instanceof ChatError ? err.message : 'The AI assistant stopped partway through.'});
    res.end();
  }
}

router.post('/', async (req, res) => {
  const {sessionId, message, history} = req.body || {};
  const text = typeof message === 'string' ? message.trim() : '';

  if (!sessionId || !text) {
    return res.status(400).json({error: 'Missing sessionId or message'});
  }

  if (text.length > CHAT_MESSAGE_MAX_LENGTH) {
    return res.status(400).json({error: `Messages must be ${CHAT_MESSAGE_MAX_LENGTH} characters or fewer`});
  }

  await respond(req, res, onDelta => getChatReply({
    sessionId: String(sessionId),
    message: text,
    history: cleanHistory(history),
    onDelta
  }));
});

// The tutor's opening feedback once the case is finished (409 before then).
router.post('/feedback', async (req, res) => {
  const {sessionId} = req.body || {};
  if (!sessionId) {
    return res.status(400).json({error: 'Missing sessionId'});
  }

  await respond(req, res, onDelta => getCaseFeedback({sessionId: String(sessionId), onDelta}));
});

module.exports = router;
