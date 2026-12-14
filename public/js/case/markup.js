// Markup column beside the x-ray: drawing tools, ruler, undo/redo and colors.
//
// Free Hand draws a closed freehand shape, Box a rectangle and Circle an
// ellipse (see xray-tools.js). Each mark stays on the x-ray, one per line
// color: a used color is greyed out and the next free one is picked. The
// latest mark's bounding box is what gets graded. Undo and Redo step back
// and forward through marks, ruler points and Clear All.
const DEFAULT_MARK_COLOR = "#FEC923";   // yellow
let activeTool = "box";       // "freehand" | "box" | "circle"
let markColor = DEFAULT_MARK_COLOR;     // null once every color has a mark

function selectTool(tool) {
  activeTool = tool;
  if (rulerActive) {
    setRulerActive(false);    // also refreshes the buttons
  } else {
    updateMarkupControls();
  }
  updateZoomCaption();
}

function isMarkColorUsed(color) {
  return markHistory.some(function (mark) { return mark.color === color; });
}

function selectColor(color) {
  if (isMarkColorUsed(color)) {
    return;
  }
  markColor = color;
  updateMarkupControls();
  updateZoomCaption();
}

// After a mark is drawn: picks the next free color in the column's order
// (wrapping around), or none if all six are used.
function selectNextUnusedColor() {
  const colors = markupColorButtons.map(function (button) { return button.dataset.markupColor; });
  const start = Math.max(0, colors.indexOf(markColor));
  markColor = null;
  for (let step = 1; step <= colors.length; step += 1) {
    const color = colors[(start + step) % colors.length];
    if (!isMarkColorUsed(color)) {
      markColor = color;
      break;
    }
  }
  updateMarkupControls();
  updateZoomCaption();
}

// Clear All and a new case free every color. The selected color stays, or
// goes back to yellow if every color had been used.
function resetMarkColors() {
  markColor = markColor || DEFAULT_MARK_COLOR;
  updateMarkupControls();
  updateZoomCaption();
}

// Shows the current tool, color and ruler state on the markup buttons.
// Drawing is locked once Part 1 is answered; the ruler stays usable.
function updateMarkupControls() {
  const locked = questionUnlocked;

  markupToolButtons.forEach(function (button) {
    const pressed = !rulerActive && button.dataset.markupTool === activeTool;
    button.classList.toggle("is-active", pressed);
    button.setAttribute("aria-pressed", String(pressed));
    button.disabled = locked;
  });

  markupColorButtons.forEach(function (button) {
    const selected = button.dataset.markupColor === markColor;
    const used = isMarkColorUsed(button.dataset.markupColor);
    const name = button.getAttribute("aria-label");
    button.classList.toggle("is-selected", selected);
    button.classList.toggle("is-used", used);
    button.setAttribute("aria-pressed", String(selected));
    button.title = used ? `${name} (used)` : name;
    button.disabled = locked || used;
  });

  rulerBtn.classList.toggle("is-active", rulerActive);
  rulerBtn.setAttribute("aria-pressed", String(rulerActive));
}

// Clear All removes every mark (freeing their colors) and the ruler
// measurement. Once Part 1 is answered the marks stay (clearSelection does
// nothing then), so only the ruler is cleared. Undo brings it all back.
function clearAll() {
  const marksCanClear = !questionUnlocked && markHistory.length > 0;
  if (marksCanClear || rulerPoints.length > 0) {
    recordUndoPoint();
  }
  clearMarkings();
}

// ---- Undo and Redo ----
// Each action (a finished mark, a ruler point, Clear All) saves the state
// before it: the marks, the ruler points and the selected color. Undo puts
// the last saved state back; Redo re-applies what was undone. Grading isn't
// undone: once Part 1 is finished the history starts over (see
// unlockQuestionPanel), and a new case clears it.
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
const UNDO_LIMIT = 100;
let undoStack = [];
let redoStack = [];

function captureMarkupState() {
  return {
    marks: markHistory.map(function (mark) {
      return {tool: mark.tool, color: mark.color, points: mark.points.slice(), region: {...mark.region}};
    }),
    ruler: rulerPoints.map(function (point) { return {...point}; }),
    color: markColor
  };
}

function applyMarkupState(state) {
  markHistory.forEach(function (mark) {
    mark.element.remove();
  });
  markHistory = state.marks.map(function (saved) {
    const mark = {tool: saved.tool, color: saved.color, points: saved.points.slice(), region: {...saved.region}};
    mark.element = createMarkElement(mark);
    viewerContent.appendChild(mark.element);
    return mark;
  });
  const latest = markHistory[markHistory.length - 1] || null;
  selectionMark = latest;
  selectionRegion = latest ? {...latest.region} : null;

  clearRuler();
  state.ruler.forEach(function (point) {
    addRulerPoint(point.x, point.y);
  });

  markColor = state.color;
  updateMarkupControls();
  updateZoomCaption();
}

// Saves the state before an action (now, unless given) and drops any redo.
function recordUndoPoint(state) {
  undoStack.push(state || captureMarkupState());
  if (undoStack.length > UNDO_LIMIT) {
    undoStack.shift();
  }
  redoStack = [];
  updateUndoButtons();
}

function resetUndoHistory() {
  undoStack = [];
  redoStack = [];
  updateUndoButtons();
}

function canStepHistory() {
  return !isDraggingSelection && !gradingInProgress &&
    !(typeof isResultPopupOpen === "function" && isResultPopupOpen());
}

function undoMarkup() {
  if (undoStack.length === 0 || !canStepHistory()) {
    return;
  }
  redoStack.push(captureMarkupState());
  applyMarkupState(undoStack.pop());
  updateUndoButtons();
}

function redoMarkup() {
  if (redoStack.length === 0 || !canStepHistory()) {
    return;
  }
  undoStack.push(captureMarkupState());
  applyMarkupState(redoStack.pop());
  updateUndoButtons();
}

function updateUndoButtons() {
  undoBtn.disabled = undoStack.length === 0;
  redoBtn.disabled = redoStack.length === 0;
}

undoBtn.addEventListener("click", undoMarkup);
redoBtn.addEventListener("click", redoMarkup);

// Ctrl+Z undoes; Ctrl+Y or Ctrl+Shift+Z redoes (Cmd on a Mac). Ignored while
// typing, e.g. in the tutor chat.
document.addEventListener("keydown", function (event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) {
    return;
  }
  const target = event.target;
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
    return;
  }
  const key = event.key.toLowerCase();
  if (key === "z" && !event.shiftKey) {
    event.preventDefault();
    undoMarkup();
  } else if (key === "y" || (key === "z" && event.shiftKey)) {
    event.preventDefault();
    redoMarkup();
  }
});

markupToolButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    selectTool(button.dataset.markupTool);
  });
});
markupColorButtons.forEach(function (button) {
  button.addEventListener("click", function () {
    selectColor(button.dataset.markupColor);
  });
});
rulerBtn.addEventListener("click", toggleRuler);
