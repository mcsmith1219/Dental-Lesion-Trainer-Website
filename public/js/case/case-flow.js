// Runs a case: locate, identify and next case.
function practiceCountKey() {
  const user = typeof getCurrentUser === "function" ? getCurrentUser() : null;
  return `dentalLesionPracticeCount:${user ? user.id : "guest"}:${activePracticeMode}`;
}

function getCompletedPracticeCount() {
  try {
    return Number(localStorage.getItem(practiceCountKey())) || 0;
  } catch (error) {
    return 0;
  }
}

function recordCompletedPracticeQuestion() {
  try {
    localStorage.setItem(practiceCountKey(), String(getCompletedPracticeCount() + 1));
  } catch (error) {
  }
}

function questionLabel(currentCase) {
  if (activeTestUnit) {
    return `Unit ${activeTestUnit} Test`;
  }
  if (activePracticeMode) {
    return `Practice Question ${getCompletedPracticeCount() + 1}`;
  }
  return currentCase.questionNumber ? `Question ${currentCase.questionNumber}` : "Question";
}

function loadCase() {
  const currentCase = cases[currentCaseIndex];
  const label = questionLabel(currentCase);

  shrinkXray();

  caseTitle.textContent = `${label}, Part 1: Locate Lesion`;
  partOneSubtext.textContent = PART_ONE_INSTRUCTIONS;
  difficultyBadge.textContent = currentCase.difficulty;
  questionTitle.textContent = `${label}, Part 2: Identify the Lesion`;
  questionPrompt.textContent = "Now, identify the lesion.";
  nextCaseBtn.textContent = activeTestUnit ? "Finish Test" : "Next Case";

  image.src = currentCase.imageUrl;
  selectedAnswer = null;
  selectionRegion = null;
  incorrectRegionGuesses = 0;
  incorrectAnswerGuesses = 0;
  answerTimerStartedAt = null;
  answerChangesSinceSubmit = 0;
  questionUnlocked = false;
  partOneWasCorrect = false;
  partTwoWasCorrect = false;
  partTwoComplete = false;
  progressSavePromise = null;
  revealedRegion = null;
  gradingInProgress = false;

  startCaseSession(currentCase.caseId).catch(function (error) {
    console.error("Error starting case session:", error);
    partOneSubtext.textContent = error.message;
  });

  appShell.classList.add("region-step");
  appShell.classList.add("tutor-locked");   // the AI tutor appears once the case is finished
  questionCard.setAttribute("aria-hidden", "true");
  showRegionBtn.classList.remove("is-hidden");
  checkRegionBtn.disabled = false;
  clearHighlightBtn.disabled = false;
  submitAnswerBtn.disabled = false;
  nextCaseBtn.className = "danger next-btn";

  clearSelection();
  setRulerActive(false);   // also refreshes the markup buttons
  clearRuler();
  resetUndoHistory();
  hideCorrectRegion();
  hideFeedback();
  updateZoomTools();
  renderAnswers(currentCase.choices);
  resetChat();
}

function renderAnswers(choices) {
  answersContainer.innerHTML = "";

  choices.forEach(function (choice) {
    const button = document.createElement("button");
    button.className = "answer-btn";
    button.type = "button";
    button.textContent = choice;

    button.addEventListener("click", function () {
      if (partTwoComplete) {
        return;
      }

      // Switching from one picked choice to another before submitting is an
      // answer change. Picking again after a wrong answer is a new try.
      if (selectedAnswer && selectedAnswer !== choice) {
        answerChangesSinceSubmit += 1;
      }
      selectedAnswer = choice;
      document.querySelectorAll(".answer-btn").forEach(function (btn) {
        btn.classList.remove("selected");
      });
      button.classList.add("selected");
    });

    answersContainer.appendChild(button);
  });
}

function clearSelection() {
  if (questionUnlocked) {
    return;
  }

  if (selectionBoxElement) {
    selectionBoxElement.remove();
    selectionBoxElement = null;
  }
  markHistory.forEach(function (mark) {
    mark.element.remove();
  });
  markHistory = [];
  isDraggingSelection = false;
  selectionRegion = null;
  selectionMark = null;
  resetMarkColors();   // every color is free again
}

// Part 1: the server grades the box and returns the answer region once
// Part 1 is finished (correct, or out of tries).
async function checkRegion() {
  if (questionUnlocked || gradingInProgress || (typeof isResultPopupOpen === "function" && isResultPopupOpen())) {
    return false;
  }

  if (cases.length === 0) {
    partOneSubtext.textContent = "Case data is unavailable. Start the server and reload the page before checking a highlight.";
    return false;
  }

  if (!selectionRegion) {
    partOneSubtext.textContent = PART_ONE_INSTRUCTIONS;
    flashZoomCaption();
    return false;
  }

  const selection = {...selectionRegion};
  // Every mark, for the result pop-up; only the latest one's box is graded.
  const marks = markHistory.map(function (mark) {
    return {tool: mark.tool, color: mark.color, points: mark.points, region: mark.region};
  });
  let result;
  gradingInProgress = true;
  checkRegionBtn.disabled = true;

  try {
    result = await submitRegionToServer(selection);
  } catch (error) {
    console.error("Error checking highlight:", error);
    partOneSubtext.textContent = error.message;
    return false;
  } finally {
    gradingInProgress = false;
    checkRegionBtn.disabled = questionUnlocked;
  }

  if (result.correct) {
    incorrectRegionGuesses = 0;
  } else {
    incorrectRegionGuesses += 1;
  }

  if (result.partComplete) {
    revealedRegion = result.region;
    partOneWasCorrect = result.correct;
    showResultPopup({
      correct: result.correct,
      message: "Here's where the lesion is.",
      xray: {src: image.src, region: revealedRegion, selection, marks},
      onContinue: function () {
        shrinkXray();
        unlockQuestionPanel();
      }
    });
    return result.correct;
  }

  const guessesLeft = result.triesLeft;
  showResultPopup({
    correct: false,
    message: `${guessesLeft} ${guessesLeft === 1 ? "try" : "tries"} left before the lesion's location is shown.`,
    onContinue: shrinkXray
  });
  return false;
}

function flashZoomCaption() {
  if (!isZoomed) {
    return;
  }
  updateZoomCaption();
  zoomCaption.classList.remove("is-flashing");
  void zoomCaption.offsetWidth;
  zoomCaption.classList.add("is-flashing");
}

function unlockQuestionPanel() {
  if (questionUnlocked) {
    return;
  }

  questionUnlocked = true;
  // Part 1 is final, so its marks can no longer be undone; ruler use from
  // here on can.
  resetUndoHistory();
  checkRegionBtn.disabled = true;
  showRegionBtn.classList.add("is-hidden");
  updateZoomTools();
  updateMarkupControls();
  updateZoomCaption();

  drawCorrectRegion();
  questionPrompt.textContent = "Now, identify the lesion.";

  appShell.classList.add("transitioning");

  window.setTimeout(function () {
    appShell.classList.remove("region-step");
    questionCard.setAttribute("aria-hidden", "false");
    answerTimerStartedAt = Date.now();   // the question is on screen

    window.setTimeout(function () {
      appShell.classList.remove("transitioning");
      appShell.classList.add("screen-flash");

      window.setTimeout(function () {
        appShell.classList.remove("screen-flash");
      }, 520);
    }, 260);
  }, 160);
}

// Part 2: the server grades the answer, returns the correct answer once
// Part 2 is finished, and records the result and mastery for signed-in
// students.
async function submitAnswer() {
  if (!questionUnlocked || partTwoComplete || gradingInProgress || (typeof isResultPopupOpen === "function" && isResultPopupOpen())) {
    return;
  }

  if (!selectedAnswer) {
    showFeedback("Choose a probable lesion before submitting.");
    return;
  }

  hideFeedback();
  const chosenAnswer = selectedAnswer;   // markAnswer clears a wrong pick
  const details = {
    responseMs: answerTimerStartedAt === null ? null : Date.now() - answerTimerStartedAt,
    changes: answerChangesSinceSubmit
  };
  const request = submitAnswerToServer(chosenAnswer, details);
  progressSavePromise = request.catch(function () {});   // practice waits for the save before picking the next case
  let result;
  gradingInProgress = true;
  submitAnswerBtn.disabled = true;

  try {
    result = await request;
  } catch (error) {
    console.error("Error submitting answer:", error);
    showFeedback(error.message);
    return;
  } finally {
    gradingInProgress = false;
    submitAnswerBtn.disabled = partTwoComplete;
  }

  answerTimerStartedAt = null;   // restarts when the next try can begin
  answerChangesSinceSubmit = 0;
  markAnswer(chosenAnswer, result.correct);
  if (!result.correct) {
    incorrectAnswerGuesses += 1;
  }

  if (result.partComplete) {
    partTwoWasCorrect = result.correct;
    if (!result.correct) {
      markAnswer(result.correctAnswer, true);   // show which one was right
    }
    completePartTwo();
    showResultPopup(result.correct
      ? {correct: true, answer: result.correctAnswer}
      : {correct: false, answer: result.correctAnswer, yourAnswer: chosenAnswer});
    return;
  }

  const guessesLeft = result.triesLeft;
  showResultPopup({
    correct: false,
    message: `${guessesLeft} ${guessesLeft === 1 ? "try" : "tries"} left.`,
    onContinue: function () {
      answerTimerStartedAt = Date.now();
    }
  });
}

// Colors a submitted answer green (right) or red (wrong). A wrong pick is
// also disabled and deselected, so the next try needs a different answer.
function markAnswer(choice, correct) {
  document.querySelectorAll(".answer-btn").forEach(function (btn) {
    if (btn.textContent !== choice) {
      return;
    }

    btn.classList.remove("selected");
    btn.classList.add(correct ? "is-correct" : "is-incorrect");

    if (!correct) {
      btn.disabled = true;
      selectedAnswer = null;
    }
  });
}

function completePartTwo() {
  partTwoComplete = true;
  submitAnswerBtn.disabled = true;
  nextCaseBtn.className = "secondary next-btn";
  drawCorrectRegion();

  if (activePracticeMode && !activeTestUnit) {
    recordCompletedPracticeQuestion();
  }

  // The server already recorded the result, mastery and any unit test result
  // when it graded the final answer.

  document.querySelectorAll(".answer-btn").forEach(function (btn) {
    btn.disabled = true;
  });

  // Reveal the AI tutor with feedback on this attempt (not in unit tests).
  if (!activeTestUnit) {
    appShell.classList.remove("tutor-locked");
    startTutorFeedback();
  }
}

// "Show Correct Region": asks the server for the answer region. Seeing it
// before finishing Part 1 means Part 1 counts as not correct.
async function showCorrectRegion() {
  if (!revealedRegion) {
    try {
      const result = await revealRegionFromServer();
      revealedRegion = result.region;
    } catch (error) {
      console.error("Error revealing the region:", error);
      partOneSubtext.textContent = error.message;
      return;
    }
  }
  drawCorrectRegion();
}

function drawCorrectRegion() {
  const region = revealedRegion;
  if (!region) {
    return;
  }

  correctBox.style.left = `${region.x}%`;
  correctBox.style.top = `${region.y}%`;
  correctBox.style.width = `${region.width}%`;
  correctBox.style.height = `${region.height}%`;
  correctBox.style.display = "block";
}

function hideCorrectRegion() {
  correctBox.style.display = "none";
}

function showFeedback(message) {
  feedbackBox.textContent = message;
  feedbackBox.className = "feedback";
  feedbackBox.style.display = "block";
}

function hideFeedback() {
  feedbackBox.textContent = "";
  feedbackBox.className = "feedback";
  feedbackBox.style.display = "none";
}

function nextCase() {
  if (activePracticeMode && !activeTestUnit) {
    loadNextPracticeCase();
    return;
  }

  if (activeTestUnit || currentCaseIndex >= cases.length - 1) {
    window.location.href = "./dashboard.html";
    return;
  }

  currentCaseIndex = (currentCaseIndex + 1) % cases.length;
  loadCase();
}

async function loadNextPracticeCase() {
  const currentCase = cases[currentCaseIndex];
  nextCaseBtn.disabled = true;

  try {
    if (progressSavePromise) {
      await progressSavePromise;
    }

    const query = new URLSearchParams();
    const user = getCurrentUser();
    if (user) {
      query.set("userId", user.id);
    }
    if (currentCase) {
      query.set("exclude", currentCase.caseId);
    }

    const response = await fetch(`/api/practice/${activePracticeMode}?${query}`);
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "No practice case is available.");
    }

    let nextIndex = cases.findIndex(caseItem => caseItem.caseId === result.caseId);
    if (nextIndex < 0) {
      const resolvedCase = await loadSingleCaseFromApi(result.caseId);
      if (!resolvedCase) {
        throw new Error("The next practice case could not be loaded.");
      }
      cases.push(resolvedCase);
      nextIndex = cases.length - 1;
    }

    currentCaseIndex = nextIndex;
    window.history.replaceState(null, "", `./case.html?caseId=${encodeURIComponent(result.caseId)}&practice=${activePracticeMode}`);
    loadCase();
  } catch (error) {
    console.error("Error loading next practice case:", error);
    showFeedback(error.message);
  } finally {
    nextCaseBtn.disabled = false;
  }
}
