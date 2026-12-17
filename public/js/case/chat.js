// AI assistant chat panel. It stays hidden until the case is finished,
// then opens with feedback on the student's attempt (startTutorFeedback).
const CHAT_WELCOME = "Hi, I'm your AI Dental assistant! If you have any questions about this case, feel free to ask!";
const CHAT_FEEDBACK_PENDING = "Looking over your attempt...";

let chatHistory = [];
let chatPending = false;

function appendChatMessage(text, sender) {
  const message = document.createElement("div");
  message.className = `chat-message ${sender}`;
  message.textContent = text;
  chatMessages.appendChild(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return message;
}

// The server also refuses tutor requests during unit tests; this just
// shows why the chat is unavailable.
const CHAT_TEST_MODE_NOTICE = "The AI tutor is turned off during unit tests.";

function resetChat() {
  chatHistory = [];
  chatMessages.innerHTML = "";
  if (activeTestUnit) {
    appendChatMessage(CHAT_TEST_MODE_NOTICE, "ai");
    setChatPending(true);
    return;
  }
  appendChatMessage(CHAT_WELCOME, "ai");
  setChatPending(false);
}

function setChatPending(pending) {
  chatPending = pending;
  chatInput.disabled = pending;
  chatSendBtn.disabled = pending;
}

// Posts to a tutor endpoint and streams the reply into `bubble` as it is
// written. Returns the full reply, or throws with the server's message.
// isCurrent() lets the caller stop updating if the student moves on.
async function streamTutorReply(url, body, bubble, isCurrent) {
  const response = await fetch(url, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({...body, stream: true})
  });

  const type = response.headers.get("Content-Type") || "";
  if (!type.includes("ndjson")) {
    // Errors (and any non-streamed reply) come back as one JSON object.
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.error || "The AI assistant couldn't answer right now. Please try again.");
    }
    if (isCurrent()) bubble.textContent = data.reply;
    return data.reply;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffered = "";
  let reply = "";
  let started = false;

  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    buffered += decoder.decode(value, {stream: true});
    let newline;
    while ((newline = buffered.indexOf("\n")) >= 0) {
      const line = buffered.slice(0, newline).trim();
      buffered = buffered.slice(newline + 1);
      if (!line) continue;
      const part = JSON.parse(line);
      if (part.error) {
        throw new Error(part.error);
      }
      if (part.delta && isCurrent()) {
        if (!started) {
          started = true;
          bubble.textContent = "";
          bubble.classList.remove("is-pending");
        }
        reply += part.delta;
        bubble.textContent = reply;
        chatMessages.scrollTop = chatMessages.scrollHeight;
      }
      if (part.done) {
        reply = part.reply || reply.trim();
        if (isCurrent()) bubble.textContent = reply;
      }
    }
  }
  return reply.trim();
}

// Called when the case is finished: replaces the welcome with the tutor's
// feedback on this attempt, which also becomes the start of the
// conversation so follow-up questions build on it.
async function startTutorFeedback() {
  if (activeTestUnit) {
    return;
  }

  const sessionId = caseSessionId || await caseSessionPromise.catch(() => null);
  if (!sessionId) {
    return;
  }

  chatHistory = [];
  chatMessages.innerHTML = "";
  const bubble = appendChatMessage(CHAT_FEEDBACK_PENDING, "ai");
  bubble.classList.add("is-pending");
  setChatPending(true);

  // Stop updating if the student moves on to another case.
  const isCurrent = () => caseSessionId === sessionId && bubble.isConnected;

  try {
    const reply = await streamTutorReply("/api/chat/feedback", {sessionId}, bubble, isCurrent);
    if (!isCurrent()) {
      return;
    }
    chatHistory.push({role: "assistant", content: reply});
  } catch (error) {
    if (!isCurrent()) {
      return;
    }
    bubble.textContent = `${error.message} ${CHAT_WELCOME}`;
    bubble.classList.add("is-error");
  } finally {
    if (caseSessionId === sessionId) {
      bubble.classList.remove("is-pending");
      setChatPending(false);
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }
}

async function sendChatMessage() {
  const text = chatInput.value.trim();
  const currentCase = cases[currentCaseIndex];

  if (!text || chatPending || !currentCase || activeTestUnit) {
    return;
  }

  appendChatMessage(text, "user");
  chatInput.value = "";
  const replyBubble = appendChatMessage("Thinking...", "ai");
  replyBubble.classList.add("is-pending");
  setChatPending(true);

  try {
    // The tutor works from this case's server session (see case-session.js).
    const sessionId = caseSessionId || await caseSessionPromise;
    const reply = await streamTutorReply("/api/chat", {
      sessionId,
      message: text,
      history: chatHistory
    }, replyBubble, () => replyBubble.isConnected);

    if (replyBubble.isConnected) {
      chatHistory.push({role: "user", content: text}, {role: "assistant", content: reply});
    }
  } catch (error) {
    replyBubble.textContent = error.message;
    replyBubble.classList.add("is-error");
  } finally {
    replyBubble.classList.remove("is-pending");
    setChatPending(false);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    chatInput.focus();
  }
}

chatSendBtn.addEventListener("click", sendChatMessage);
chatInput.addEventListener("keydown", function (event) {
  if (event.key === "Enter") {
    sendChatMessage();
  }
});

resetChat();
