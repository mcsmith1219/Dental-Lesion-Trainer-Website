// Markup column beside the x-ray: drawing tools, ruler, undo/redo and colors.
//
// Free Hand draws a closed freehand shape, Box a rectangle and Circle an
// ellipse (see xray-tools.js). Each mark stays on the x-ray, one per line
// color: a used color is greyed out and the next free one is picked. The
// latest mark's bounding box is what gets graded. Undo and Redo stay
// disabled until their logic is built.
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
