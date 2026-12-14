// Markup column beside the x-ray: drawing tools, ruler, undo/redo and colors.
//
// Free Hand draws a line, Box a rectangle and Circle an ellipse (see
// xray-tools.js). New marks use the selected line color. Whatever the shape,
// its bounding box is what gets graded. Undo and Redo stay disabled until
// their logic is built.
let activeTool = "box";       // "freehand" | "box" | "circle"
let markColor = "#FEC923";    // yellow, the default mark color

function selectTool(tool) {
  activeTool = tool;
  if (rulerActive) {
    setRulerActive(false);    // also refreshes the buttons
  } else {
    updateMarkupControls();
  }
  updateZoomCaption();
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

// Clear All removes the mark and the ruler measurement. Once Part 1 is
// answered the mark is the graded answer and stays (clearSelection does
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
