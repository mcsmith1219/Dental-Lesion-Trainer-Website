// Talks to the server's case session API. The server keeps each case's
// tries and grades every box and answer, so the page never holds the answer
// region or correct answer until a part is finished.
let caseSessionId = null;
let caseSessionPromise = null;
let caseSessionCaseId = null;

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify(body || {})
  });
  const data = await response.json().catch(() => ({}));
  return {ok: response.ok, status: response.status, data};
}

// Starts a session for the case on screen. Called from loadCase().
function startCaseSession(caseId) {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  caseSessionId = null;
  caseSessionCaseId = caseId;

  caseSessionPromise = postJson("/api/case-sessions", {
    caseId,
    userId: user ? user.id : undefined,
    practiceUnit: activePracticeMode && activePracticeMode !== "all" ? Number(activePracticeMode) : undefined,
    testUnit: activeTestUnit || undefined
  }).then(function (result) {
    if (!result.ok) {
      throw new Error(result.data.error || "The case could not be started.");
    }
    if (caseSessionCaseId === caseId) {
      caseSessionId = result.data.sessionId;
    }
    return result.data.sessionId;
  });

  return caseSessionPromise;
}

async function sessionRequest(action, body) {
  const sessionId = caseSessionId || await caseSessionPromise;
  const result = await postJson(`/api/case-sessions/${encodeURIComponent(sessionId)}/${action}`, body);

  if (result.status === 404) {
    throw new Error("This case's session expired (the server may have restarted). Reload the page to start the case again.");
  }
  if (!result.ok) {
    throw new Error(result.data.error || "The server couldn't grade that attempt.");
  }
  return result.data;
}

function submitRegionToServer(selection) {
  return sessionRequest("region", {selection});
}

function revealRegionFromServer() {
  return sessionRequest("reveal");
}

// details: {responseMs, changes} for the research log; see case-flow.js.
function submitAnswerToServer(answer, details) {
  return sessionRequest("answer", {answer, ...(details || {})});
}
