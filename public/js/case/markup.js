// Markup column beside the x-ray: drawing tools, ruler, undo/redo and colors.
//
// UI only for now. Free Hand, Box and Circle all draw the same selection box
// (see xray-tools.js); picking one just shows it as the active tool. The
// colors show which one is selected but don't change the box yet, and Undo
// and Redo stay disabled until their drawing logic is built.
let activeTool = "box";       // "freehand" | "box" | "circle"
let markColor = "#FEC923";    // yellow, the selection box's color

function selectTool(tool) {
  activeTool = tool;
  if (rulerActive) {
    setRulerActive(false);    // also refreshes the buttons
  } else {
    updateMarkupControls();
  }
}

function selectColor(color) {
  markColor = color;
  updateMarkupControls();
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
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
    button.disabled = locked;
  });

  rulerBtn.classList.toggle("is-active", rulerActive);
  rulerBtn.setAttribute("aria-pressed", String(rulerActive));
}

// Clear All removes the selection box and the ruler measurement. Once Part 1
// is answered the box is the graded answer and stays (clearSelection does
// nothing then), so only the ruler is cleared.
function clearAll() {
  clearMarkings();
}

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
