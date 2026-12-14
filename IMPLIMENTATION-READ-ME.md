# Implementation Read-Me: Markup Tools

This document explains:

1. [How the two versions of the project differ](#1-the-two-repos): your current repo (IDentiFind) and the repo built in the Claude chat (Dental Lesion Trainer).
2. [What the latest update changed, and how](#2-what-the-latest-update-changed-and-how): the markup column's look was brought into your repo, without the drawing logic.
3. [How to finish the markup tools](#3-finishing-the-markup-tools): step-by-step edits that add the drawing logic, using your repo's file structure.

Every code block in section 3 was applied to a copy of this repo and tested before this document was written. In that test, all three tools drew their shapes, Undo/Redo, grading, the pop-up, Part 2, the enlarged view, Practice, Practice All, Unit Tests and touch drawing all worked, with no errors.

---

## 1. The two repos

| | Chat repo | Your repo |
| --- | --- | --- |
| Folder | `Dental-Lesion-Trainer-Website-Private` | `Dental-Lesion-Trainer-Website-Private-main` |
| Site name | Dental Lesion Trainer | IDentiFind |
| Structure | One script per page, one stylesheet for the whole site | Split into modules (see below) |
| Markup tools | Fully working | Look only (see section 2) |

### 1.1 Where things live

| What | Chat repo | Your repo |
| --- | --- | --- |
| Case page | `public/index.html` | `public/case.html` |
| Case list | `public/cases.html` | `public/dashboard.html` (nav item "Dashboard") |
| Home page | `public/home.html` | `public/index.html` |
| Case page script | `public/js/script.js` | `public/js/case/`: `case-data.js`, `case-state.js`, `xray-tools.js`, `markup.js`, `zoom.js`, `case-flow.js`, `chat.js`, `main.js` |
| Case list script | `public/js/cases.js` | `public/js/dashboard.js` |
| Shared scripts | `public/js/auth.js`, `progress.js`, `result-popup.js`, `markup-shapes.js` | `public/js/shared/`: `auth.js`, `progress.js`, `result-popup.js`, `tooltip.js` (plus `markup-shapes.js` after [step 1](#step-1-add-the-shape-module)) |
| Styles | `public/css/styles.css` | `public/css/`: `base.css`, `components.css`, `case.css`, `dashboard.css`, `home.css`, `auth.css`, `resources.css`, `tutorial.css` |
| Icons | `assets/` (e.g. `bounding-box-square-icon.png`) | `public/images/icons/` (e.g. `bounding-box-square.png`) |
| Server | `server/server.js`, `server/bkt.js` | `server/server.js`, `config.js`, `routes/`, `services/`, `store/` |

The case page in your repo is plain scripts sharing global variables, loaded in the order set at the bottom of `case.html`. Functions can call functions from files loaded later, because those calls happen after every script has loaded. Code that runs **while a file loads** (for example, creating an element) can only use files loaded before it.

### 1.2 Feature comparison

| Feature | Your repo, as sent | Chat repo | Your repo, after this update |
| --- | --- | --- | --- |
| Markup column beside the x-ray | No | Yes | Yes |
| Free Hand and Circle | No | Draw real shapes | Buttons only; they draw the box |
| Undo / Redo | No | Yes, plus Ctrl+Z / Ctrl+Shift+Z | Shown, disabled |
| Colors (RGBCMY) | No | Set the color of new marks | Highlight the chosen swatch only |
| Clear button | "Clear Highlight" (box only) | "Clear All" (marks and ruler, undoable) | "Clear All" (box and ruler) |
| Ruler button | Bottom button row | Markup column | Markup column |
| Hints | Hints section | Removed | Removed |
| Revealed lesion | Green box | White dashed outline with a "Lesion" tag | Same as chat |
| Student's mark | Yellow dashed box | Solid line in the chosen color | Solid yellow line |
| Enlarged view | X-ray with Check / Clear / Ruler | Also moves the markup column beside it | Same as chat |
| Part 1 grading | Box covers at least 40% of the lesion | Any shape covers at least 40% of the lesion **and** is at most 4x its area | Unchanged (box, 40%) |
| Touch drawing | No | Yes | No |
| Pop-up legend | "Your box" | "Your mark", in the mark's color | "Your mark" |
| Enlarged-view caption | Box instructions | Describes the selected tool | Box instructions |

Already the same in both before this update: the right/wrong result pop-up, enlarge/shrink, the ruler keeping its measurement, "Question N" / "Practice Question N" titles, the dashboard's check/cross badges, hover effects, the centered Practice All button, and the home slideshow.

---

## 2. What the latest update changed, and how

The goal was to make the case page **look** like the chat repo's final design, without adding the drawing logic. The homepage was not touched.

### Files changed

- **`public/case.html`**
  - Wrapped the header, x-ray and button row in `<div class="xray-main">`, and added `<aside class="markup-col" id="markupColumn">` after it.
  - The column has a button for each tool (`data-markup-tool="freehand" | "box" | "circle"`), the Ruler button, Undo and Redo, and six swatches (`data-markup-color="#FF3B30"` and so on).
  - The Ruler button kept its `id="rulerBtn"`, so the existing ruler code still finds it.
  - "Clear Highlight" became "Clear All" (`onclick="clearAll()"`), and the Hints section was deleted.
  - Added `<div class="zoom-row" id="zoomRow">` inside the enlarged view.
  - Loads the new `js/case/markup.js` after `xray-tools.js`.
  - The instruction now reads "Draw around the area on the x-ray where you think the lesion is located".
- **`public/js/case/markup.js`** (new): the column's state, UI only.
  - `activeTool` and `markColor` hold the current choices; `selectTool()` and `selectColor()` change them.
  - `updateMarkupControls()` shows which tool and color are selected, and locks them in Part 2.
  - `clearAll()` reuses the existing `clearMarkings()`.
  - Picking a tool switches the ruler off, as in the chat repo.
- **`public/js/case/case-state.js`**: removed the hint variables and element lookups. Added `markupColumn`, `markupToolButtons`, `markupColorButtons` and `zoomRow`, and the new instruction text.
- **`public/js/case/xray-tools.js`**: `setRulerActive()` now calls `updateMarkupControls()`, so the Ruler button in the column shows its state.
- **`public/js/case/zoom.js`**
  - `enlargeXray()` leaves a same-sized placeholder where the column was, copying its computed margin and divider line, so the blurred page behind doesn't shift.
  - It then moves the x-ray and the column into `#zoomRow`; `shrinkXray()` puts both back.
  - The enlarged view's Clear button calls `clearAll()`.
- **`public/js/case/case-flow.js`**
  - Removed `renderHints()`, `updateHintCounter()` and `revealHint()`, and their calls.
  - `unlockQuestionPanel()` calls `updateMarkupControls()` to lock the tools and colors in Part 2.
  - Clear All stays enabled in Part 2. It only clears the ruler there, because `clearSelection()` does nothing once Part 1 is answered.
  - The progress API still has a `hints_used` field, so it's sent as `0`.
- **`public/js/case/case-data.js`**: stopped collecting hint text.
- **`public/js/shared/result-popup.js`**: draws the lesion first and the student's box on top, and the legend says "Your mark".
- **`public/css/components.css`**
  - `.selection-box` is a solid yellow line drawn above the lesion outline (`z-index: 3`).
  - `.correct-box` is the white dashed outline with a dark edge and a "Lesion" tag (a `::after` label).
  - Updated the pop-up legend swatches to match.
- **`public/css/case.css`**
  - Wider case-page layout: the x-ray card is 799px wide, so the x-ray stays 576px next to the column. These rules are inside `@media (min-width: 981px)`, because `.app-shell` in `base.css` is shared with the home, login and signup pages, and below 981px `base.css`'s single-column layout must take over.
  - `.xray-card` is a flex row, and the Part 1 card ends after the buttons (`min-height: 0`).
  - Added the enlarged view's `.zoom-row` and its white panel.
  - The markup column's styles are at the **end** of the file, so their narrow-screen rules (`max-width: 760px`) override the earlier ones.
  - Removed the hint styles and the old `#rulerBtn.active`.
- **`public/js/tutorial-lesson.js`**: the Tools lesson description no longer mentions hints.
- **`README.md`**: features and file structure updated.

### Decisions

- **No new drawing logic** (as requested): all three tools draw the existing box. Undo and Redo are shown greyed out.
- **Colors are highlight-only** (approved): picking a swatch selects it, but the box stays yellow.
- **Icons:** the icons are white PNGs. On the grey buttons they're darkened with `filter: brightness(0)`; on the active teal button they stay white. If you ever switch to dark icons, delete that `filter` line under `.markup-tool img` in `case.css`.
- **Lesion outline:** the revealed lesion is white rather than green, so it can't be confused with a student's mark once marks can be green.

---

## 3. Finishing the markup tools

### How the finished version works

- **Marks are data.** Each mark is `{type, color, ...}` in percent of the image (0–100), the same units as the lesion regions in `data/cases.csv`.
  - A box or circle stores `x, y, width, height`; a circle is the ellipse that fits that box.
  - A free-hand mark stores a list of `points`.
  - Because everything is in percent, marks stay in place when the x-ray is enlarged or shown in the pop-up.
- **Drawing:** `pointerdown` starts a draft mark, `pointermove` grows it, and `pointerup` keeps it.
  - `setPointerCapture()` keeps the drag on the x-ray even if the pointer leaves it, so a drag that ends outside doesn't close the enlarged view.
  - Free-hand points closer than 0.35% apart are skipped.
  - On release, the free-hand outline is drawn as a closed shape, with a straight line back to where it began.
  - Marks smaller than 1.5% across count as accidental clicks and are discarded.
- **Rendering:** all marks go into one `<svg viewBox="0 0 100 100" preserveAspectRatio="none">` layer over the x-ray. Lines use `vector-effect: non-scaling-stroke`, so they stay the same thickness at any size.
- **Grading:** Check grades the **most recent** mark; earlier ones stay on screen as notes.
  - `gradeMark()` tests a 40x40 grid of points across the lesion region and counts how many fall inside the mark.
  - It passes if at least 40% are inside and the mark's area is at most 4x the lesion's.
  - Tune both in `markup-shapes.js` (`COVERAGE_TO_PASS`, `MAX_AREA_RATIO`).
- **Undo / Redo:** two stacks of actions, `{type: "add", mark}` and `{type: "clear", marks}`.
  - A new mark empties the redo stack.
  - Clear All is an action too, so Undo brings the marks back.
  - Both stacks reset on the next case. They're locked in Part 2, along with drawing; the ruler stays usable.

### Applying the steps

Make each edit in order. "Find" text must match exactly (copy it from here). After step 8, reload the case page and run the [testing checklist](#testing-checklist).

### Step 1: Add the shape module

`markup-shapes.js` holds everything about the shapes themselves: their area, whether a point is inside one, the grading rule, and drawing them as SVG. It has no page-specific code, so the case page and the result pop-up can both use it. It goes in `js/shared/` for that reason.

**`public/js/shared/markup-shapes.js`** (new file): copy the code in [Appendix A](#appendix-a-markup-shapesjs).

**`public/case.html`**: Load it before the pop-up and the case scripts, which both use it.

Find:

```html
    <script src="js/shared/result-popup.js"></script>
```

Replace with:

```html
    <script src="js/shared/markup-shapes.js"></script>
    <script src="js/shared/result-popup.js"></script>
```

### Step 2: Replace the single box with a list of marks

The case page currently tracks one box (`selectionRegion` and its `<div>`). The finished version tracks a list of marks plus the undo/redo history.

**`public/js/case/case-state.js`**: Replace the single selection box's variables with a list of marks and the undo/redo history.

Find:

```js
let selectionRegion = null;
let selectionBoxElement = null;
let isDraggingSelection = false;
let dragStartPoint = null;
```

Replace with:

```js
// Marks drawn on the x-ray (box, ellipse or free hand), oldest first.
// Check grades the most recent one.
let marks = [];
let draftMark = null;      // the mark being drawn right now
let draftOrigin = null;    // where a box/circle drag started
let drawPointerId = null;
let undoStack = [];        // {type: "add", mark} | {type: "clear", marks}
let redoStack = [];
```

**`public/js/case/case-state.js`**: Look up the Undo and Redo buttons.

Find:

```js
const markupColorButtons = Array.from(document.querySelectorAll("[data-markup-color]"));
```

Replace with:

```js
const markupColorButtons = Array.from(document.querySelectorAll("[data-markup-color]"));
const undoBtn = document.getElementById("undoBtn");
const redoBtn = document.getElementById("redoBtn");
```

### Step 3: Draw marks with pointer events

This is the core change. Marks are drawn with pointer events instead of mouse events, which is what makes touch and stylus drawing work. Each mark is drawn into one SVG layer over the x-ray.

**`public/js/case/xray-tools.js`**: The buttons on top of the x-ray must also stop pointer presses, or pressing one would start a mark.

Find:

```js
["mousedown", "click"].forEach(function (eventName) {
```

Replace with:

```js
["pointerdown", "mousedown", "click"].forEach(function (eventName) {
```

**`public/js/case/xray-tools.js`**: Replace everything from the `mousedown` listener through the end of `updateSelectionBox()` (the mouse listeners, `clampPercent()` and `updateSelectionBox()`) with the pointer-based drawing code.

Select from this line:

```js
xrayViewer.addEventListener("mousedown", function (event) {
```

down to and including the end of `updateSelectionBox()`:

```js
  selectionBoxElement.style.height = `${height}%`;
}
```

and replace the whole selection with:

```js
// ---------- Marks: free hand, box and circle ----------
//
// Marks are kept in a list (oldest first, see case-state.js) and drawn into
// one SVG layer over the x-ray. Pointer events make drawing work with a mouse,
// touch or a stylus. The active tool and color come from markup.js.
const MARK_TYPES = {freehand: "freehand", box: "box", circle: "ellipse"};
const MIN_MARK_SIZE = 1.5;       // percent; smaller drags are treated as accidental
const FREEHAND_MIN_STEP = 0.35;  // percent between recorded free-hand points

const markupLayer = MarkupShapes.createLayer("markup-layer");
xrayViewer.appendChild(markupLayer);

function clampPercent(value) {
  return Math.min(100, Math.max(0, value));
}

function pointerToPercent(event) {
  const rect = xrayViewer.getBoundingClientRect();
  return {
    x: clampPercent(((event.clientX - rect.left) / rect.width) * 100),
    y: clampPercent(((event.clientY - rect.top) / rect.height) * 100)
  };
}

// Drawing is locked once Part 1 is answered and while a result pop-up is open.
function canDraw() {
  return !questionUnlocked && !(typeof isResultPopupOpen === "function" && isResultPopupOpen());
}

function renderMarks() {
  const shapes = marks.map(function (mark) {
    return MarkupShapes.createShape(mark);
  });
  if (draftMark) {
    // While drawing, a free-hand mark is an open line; it closes on release.
    shapes.push(MarkupShapes.createShape(draftMark, {open: draftMark.type === "freehand"}));
  }
  markupLayer.replaceChildren(...shapes);
}

xrayViewer.addEventListener("pointerdown", function (event) {
  if (event.button !== 0 || rulerActive || draftMark || !canDraw()) {
    return;
  }

  event.preventDefault();
  const start = pointerToPercent(event);
  drawPointerId = event.pointerId;
  xrayViewer.setPointerCapture(event.pointerId);

  const type = MARK_TYPES[activeTool];
  if (type === "freehand") {
    draftMark = {type: type, color: markColor, points: [start]};
  } else {
    draftOrigin = start;
    draftMark = {type: type, color: markColor, x: start.x, y: start.y, width: 0, height: 0};
  }
  renderMarks();
});

xrayViewer.addEventListener("pointermove", function (event) {
  if (!draftMark || event.pointerId !== drawPointerId) {
    return;
  }

  const point = pointerToPercent(event);
  if (draftMark.type === "freehand") {
    const last = draftMark.points[draftMark.points.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < FREEHAND_MIN_STEP) {
      return;
    }
    draftMark.points.push(point);
  } else {
    draftMark.x = Math.min(draftOrigin.x, point.x);
    draftMark.y = Math.min(draftOrigin.y, point.y);
    draftMark.width = Math.abs(point.x - draftOrigin.x);
    draftMark.height = Math.abs(point.y - draftOrigin.y);
  }
  renderMarks();
});

// Letting go closes a free-hand outline: it's drawn as a closed shape, with a
// straight line back to where the drawing began.
function endDrawing(event, keep) {
  if (!draftMark || event.pointerId !== drawPointerId) {
    return;
  }

  const mark = draftMark;
  draftMark = null;
  draftOrigin = null;
  drawPointerId = null;
  if (xrayViewer.hasPointerCapture(event.pointerId)) {
    xrayViewer.releasePointerCapture(event.pointerId);
  }

  if (keep && isMarkBigEnough(mark)) {
    addMark(mark);
  } else {
    renderMarks();
  }
}

xrayViewer.addEventListener("pointerup", function (event) {
  endDrawing(event, true);
});
xrayViewer.addEventListener("pointercancel", function (event) {
  endDrawing(event, false);
});

function isMarkBigEnough(mark) {
  if (mark.type !== "freehand") {
    return mark.width >= MIN_MARK_SIZE && mark.height >= MIN_MARK_SIZE;
  }
  if (mark.points.length < 3) {
    return false;
  }
  const xs = mark.points.map(p => p.x);
  const ys = mark.points.map(p => p.y);
  return Math.max(...xs) - Math.min(...xs) >= MIN_MARK_SIZE &&
    Math.max(...ys) - Math.min(...ys) >= MIN_MARK_SIZE;
}

function addMark(mark) {
  marks.push(mark);
  undoStack.push({type: "add", mark: mark});
  redoStack = [];
  renderMarks();
  updateMarkupControls();
}

// Check grades the most recent mark; earlier ones stay on screen as notes.
function getGradedMark() {
  return marks.length > 0 ? marks[marks.length - 1] : null;
}

function resetMarkup() {
  marks = [];
  draftMark = null;
  draftOrigin = null;
  drawPointerId = null;
  undoStack = [];
  redoStack = [];
  renderMarks();
}
```

**`public/js/case/xray-tools.js`**: Delete `clearMarkings()`; `clearAll()` in markup.js replaces it in step 5.

Delete:

```js
function clearMarkings() {
  clearSelection();
  clearRuler();
}
```

### Step 4: Grade the most recent mark

`checkRegion()` grades the most recent mark with `MarkupShapes.gradeMark()`, which works for every shape and also rejects marks more than 4x the lesion's size.

**`public/js/case/case-flow.js`**: In `loadCase()`, drop the old selection reset...

Find:

```js
  selectedAnswer = null;
  selectionRegion = null;
```

Replace with:

```js
  selectedAnswer = null;
```

**`public/js/case/case-flow.js`**: ...and clear the marks and their undo history instead.

Find:

```js
  clearSelection();
  setRulerActive(false);
```

Replace with:

```js
  resetMarkup();
  setRulerActive(false);
```

**`public/js/case/case-flow.js`**: Delete `clearSelection()` and `isSelectionOverlappingRegion()`; grading moves to `MarkupShapes.gradeMark()`.

Delete everything from this line:

```js
function clearSelection() {
```

up to, but not including:

```js
function checkRegion() {
```

**`public/js/case/case-flow.js`**: In `checkRegion()`, grade the most recent mark of any shape, and send a copy of it to the pop-up.

Find:

```js
  if (!selectionRegion) {
    partOneSubtext.textContent = PART_ONE_INSTRUCTIONS;
    flashZoomCaption();
    return false;
  }

  const currentCase = cases[currentCaseIndex];
  const xrayAnswer = {
    src: image.src,
    region: currentCase.correctRegion,
    selection: {...selectionRegion}
  };

  if (isSelectionOverlappingRegion()) {
```

Replace with:

```js
  const mark = getGradedMark();
  if (!mark) {
    partOneSubtext.textContent = PART_ONE_INSTRUCTIONS;
    flashZoomCaption();
    return false;
  }

  const currentCase = cases[currentCaseIndex];
  const xrayAnswer = {
    src: image.src,
    region: currentCase.correctRegion,
    mark: JSON.parse(JSON.stringify(mark))
  };

  if (MarkupShapes.gradeMark(mark, currentCase.correctRegion).passed) {
```

### Step 5: Turn on Undo, Redo and an undoable Clear All

`markup.js` gains Undo, Redo and an undoable Clear All. Tool and color selection work as they do now, except that new marks are now drawn in the selected color (see [Keeping colors highlight-only](#keeping-colors-highlight-only) to keep the current behavior).

**`public/js/case/markup.js`**: Replace the whole file: Undo/Redo, an undoable Clear All, and keyboard shortcuts are added; tool and color selection work as before.

```js
// Markup column beside the x-ray: drawing tools, ruler, undo/redo and colors.
// The marks themselves are drawn in xray-tools.js.
let activeTool = "box";       // "freehand" | "box" | "circle"
let markColor = "#FEC923";    // yellow, the original highlight color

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

// Shows the current tool, color, ruler and undo/redo state on the markup
// buttons. Drawing is locked once Part 1 is answered; the ruler stays usable.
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
  undoBtn.disabled = locked || undoStack.length === 0;
  redoBtn.disabled = locked || redoStack.length === 0;
  updateZoomCaption();
}

function undo() {
  if (!canDraw() || draftMark || undoStack.length === 0) {
    return;
  }
  const action = undoStack.pop();
  if (action.type === "add") {
    marks.splice(marks.lastIndexOf(action.mark), 1);
  } else {
    marks = action.marks.slice();
  }
  redoStack.push(action);
  renderMarks();
  updateMarkupControls();
}

function redo() {
  if (!canDraw() || draftMark || redoStack.length === 0) {
    return;
  }
  const action = redoStack.pop();
  if (action.type === "add") {
    marks.push(action.mark);
  } else {
    marks = [];
  }
  undoStack.push(action);
  renderMarks();
  updateMarkupControls();
}

// Clear All removes every mark and the ruler measurement; Undo brings the
// marks back. Once Part 1 is answered the marks are the graded answer and
// stay, so only the ruler is cleared.
function clearAll() {
  if (!questionUnlocked && marks.length > 0) {
    undoStack.push({type: "clear", marks: marks.slice()});
    redoStack = [];
    marks = [];
    renderMarks();
  }
  clearRuler();
  updateMarkupControls();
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
undoBtn.addEventListener("click", undo);
redoBtn.addEventListener("click", redo);

// Ctrl+Z / Ctrl+Shift+Z (Cmd on Mac), and Ctrl+Y, outside text fields.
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
    undo();
  } else if ((key === "z" && event.shiftKey) || key === "y") {
    event.preventDefault();
    redo();
  }
});
```

**`public/case.html`**: Optional: mention the shortcuts in the button tooltips.

Find:

```html
<button class="markup-tool" id="undoBtn" type="button" title="Undo" disabled>
```

Replace with:

```html
<button class="markup-tool" id="undoBtn" type="button" title="Undo (Ctrl+Z)" disabled>
```

Find:

```html
<button class="markup-tool" id="redoBtn" type="button" title="Redo" disabled>
```

Replace with:

```html
<button class="markup-tool" id="redoBtn" type="button" title="Redo (Ctrl+Shift+Z)" disabled>
```

### Step 6: Show the student's shape in the result pop-up

The pop-up's thumbnail draws the mark with the same SVG code as the case page, so the student sees the exact shape they drew.

**`public/js/shared/result-popup.js`**: Draw the student's actual shape (in their color) on the pop-up's x-ray, and color the legend to match.

Find:

```js
    if (xray.selection) {
      placeBox(frame, "selection-box", xray.selection);
    }

    legend.innerHTML = '<span class="legend-item"><span class="legend-swatch is-correct"></span>Lesion location</span>';
    if (xray.selection) {
      legend.innerHTML += '<span class="legend-item"><span class="legend-swatch is-selection"></span>Your mark</span>';
    }
```

Replace with:

```js
    if (xray.mark && window.MarkupShapes) {
      const layer = MarkupShapes.createLayer("markup-layer");
      layer.appendChild(MarkupShapes.createShape(xray.mark));
      frame.appendChild(layer);
    }

    legend.innerHTML = '<span class="legend-item"><span class="legend-swatch is-correct"></span>Lesion location</span>';
    if (xray.mark) {
      legend.innerHTML += '<span class="legend-item"><span class="legend-swatch is-mark"></span>Your mark</span>';
      legend.querySelector(".is-mark").style.setProperty("--mark-color", xray.mark.color);
    }
```

### Step 7: Make the enlarged view's caption follow the tool

**`public/js/case/zoom.js`**: Make the enlarged view's caption describe the selected tool.

Find:

```js
    zoomCaption.textContent = "Drag to draw a box around the most likely lesion, then press Check.";
```

Replace with:

```js
    zoomCaption.textContent = {
      freehand: "Free hand: hold the mouse button and draw around the lesion; let go to close the shape, then press Check.",
      box: "Drag to draw a box around the lesion, then press Check.",
      circle: "Drag to draw a circle around the lesion, then press Check."
    }[activeTool];
```

### Step 8: Update the styles

The `.selection-box` div is no longer used, and the viewer needs `touch-action: none` so a finger drag draws instead of scrolling the page.

**`public/css/components.css`**: The single `.selection-box` div is replaced by the SVG layer.

Find:

```css
/* The student's mark: a solid line in the markup color with a light fill,
   drawn above the lesion outline. */
.selection-box {
  position: absolute;
  border: 2.6px solid #fec923;
  background: rgba(254, 201, 35, 0.14);
  pointer-events: none;
  z-index: 3;
}
```

Replace with:

```css
/* Marks (box, circle, free hand) are drawn into this SVG layer, above the
   lesion outline. */
.markup-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
  z-index: 3;
}
```

**`public/css/components.css`**: The pop-up legend's swatch takes the mark's color.

Find:

```css
.legend-swatch.is-selection {
  border: 2px solid #fec923;
  background: rgba(254, 201, 35, 0.15);
}
```

Replace with:

```css
.legend-swatch.is-mark {
  border: 2px solid var(--mark-color);
  background: color-mix(in srgb, var(--mark-color) 15%, transparent);
}
```

**`public/css/case.css`**: In `.viewer`: stop touch drags on the x-ray from scrolling the page, so they draw instead.

Find:

```css
  cursor: crosshair;
  user-select: none;
}
```

Replace with:

```css
  cursor: crosshair;
  user-select: none;
  touch-action: none;
}
```

### Keeping colors highlight-only

With the steps above, new marks are drawn in the selected color. To keep this repo's current behavior (the swatch highlights but marks stay yellow), change the two `color: markColor` entries in the `pointerdown` listener in `xray-tools.js` to `color: "#FEC923"`.

### Testing checklist

1. Draw with each tool. A free-hand outline closes itself with a straight line when you let go.
2. A quick click on the x-ray doesn't leave a mark.
3. Undo and Redo work from the buttons, Ctrl+Z and Ctrl+Shift+Z. Clear All, then Undo, brings the marks back.
4. With the Ruler on, dragging doesn't draw. Picking a tool turns the Ruler off and keeps the measurement.
5. Check: a free-hand outline around the lesion passes, and a box around the whole x-ray fails.
6. The pop-up shows the student's shape in its color, with a matching legend swatch.
7. Part 2: the tools, colors and Undo/Redo are locked, the Ruler still works, and Clear All clears only the ruler.
8. Next case: the marks are cleared, and the selected tool and color are kept.
9. Enlarged view: draw, press Check, and Continue shrinks it with the column back in the card.
10. On a phone, a finger drag draws without scrolling the page.
11. Repeat a few checks in Practice, Practice All and a Unit Test (same page, different URL).

To make sure nothing still uses the old single box, this should print nothing (Git Bash, macOS or Linux):

```bash
grep -rn "selectionRegion\|selectionBoxElement\|clearSelection\|clearMarkings\|isSelectionOverlapping\|selection-box\|is-selection" public/
```

### Gotchas

- **Load order:** `markup-shapes.js` must load before `result-popup.js` and the case scripts. `xray-tools.js` creates the SVG layer while it loads, so it needs `MarkupShapes` to exist already.
- **`.app-shell` is shared:** don't change its widths in `base.css`, or the home, login and signup pages change too. Case-page widths belong in `case.css`.
- **CSS order matters:** narrow-screen rules must come after the rules they override. That's why the markup styles sit at the end of `case.css`.
- **Marks aren't saved:** progress records only whether the answer was right. If instructors want to review students' drawings, the mark would need its own column in `data/user_interactions.csv`.

---

## 4. Still open

- `public/images/icons/brightness-and-contrast-icon.png` is in the repo but not used yet. It wasn't part of the markup design, so it has no button.
- Grading the most recent mark (rather than all of them) is a design choice; it's worth confirming with an instructor.
- The worksheet gaps unrelated to markup (plain-text passwords, the client-side access code) are listed under WIP in `README.md`.

---

## Appendix A: `markup-shapes.js`

Create `public/js/shared/markup-shapes.js` with:

```js
// Shapes a student can draw on an x-ray: a box, a circle (ellipse) and a
// free-hand outline. Shared by the case page (drawing and grading) and the
// result pop-up (showing the student's mark next to the answer).
//
// Every coordinate is a percent of the image (0–100), the same units as the
// lesion regions in data/cases.csv, so marks stay on the right spot at any
// size — normal, enlarged, or the pop-up thumbnail.
//
//   box / ellipse:  { type, color, x, y, width, height }   (ellipse fills that box)
//   freehand:       { type, color, points: [{ x, y }, ...] } (closed polygon)
(function () {
  const SVG_NS = "http://www.w3.org/2000/svg";

  // Grading rules.
  // A mark passes when it covers at least this fraction of the lesion...
  const COVERAGE_TO_PASS = 0.4;
  // ...and is no more than this many times the lesion's area, so circling
  // the whole x-ray doesn't count.
  const MAX_AREA_RATIO = 4;
  // The lesion region is checked on a grid this many points across.
  const COVERAGE_SAMPLES = 40;

  const STROKE_WIDTH = 2.6;
  const FILL_OPACITY = 0.14;

  function polygonArea(points) {
    let twiceArea = 0;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      twiceArea += (points[j].x + points[i].x) * (points[j].y - points[i].y);
    }
    return Math.abs(twiceArea) / 2;
  }

  function markArea(mark) {
    if (mark.type === "box") {
      return mark.width * mark.height;
    }
    if (mark.type === "ellipse") {
      return Math.PI * (mark.width / 2) * (mark.height / 2);
    }
    if (mark.type === "freehand") {
      return polygonArea(mark.points);
    }
    return 0;
  }

  // Standard even-odd ray casting.
  function isPointInPolygon(points, x, y) {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const a = points[i];
      const b = points[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) {
        inside = !inside;
      }
    }
    return inside;
  }

  function isPointInMark(mark, x, y) {
    if (mark.type === "box") {
      return x >= mark.x && x <= mark.x + mark.width && y >= mark.y && y <= mark.y + mark.height;
    }
    if (mark.type === "ellipse") {
      const rx = mark.width / 2;
      const ry = mark.height / 2;
      if (rx <= 0 || ry <= 0) {
        return false;
      }
      const dx = (x - (mark.x + rx)) / rx;
      const dy = (y - (mark.y + ry)) / ry;
      return dx * dx + dy * dy <= 1;
    }
    if (mark.type === "freehand") {
      return mark.points.length >= 3 && isPointInPolygon(mark.points, x, y);
    }
    return false;
  }

  // Fraction (0–1) of the lesion region that falls inside the mark, measured
  // by testing a grid of points across the region. Works the same for every
  // shape, including irregular free-hand outlines.
  function regionCoverage(mark, region) {
    let inside = 0;
    for (let row = 0; row < COVERAGE_SAMPLES; row++) {
      const y = region.y + ((row + 0.5) / COVERAGE_SAMPLES) * region.height;
      for (let col = 0; col < COVERAGE_SAMPLES; col++) {
        const x = region.x + ((col + 0.5) / COVERAGE_SAMPLES) * region.width;
        if (isPointInMark(mark, x, y)) {
          inside += 1;
        }
      }
    }
    return inside / (COVERAGE_SAMPLES * COVERAGE_SAMPLES);
  }

  function gradeMark(mark, region) {
    const regionArea = region.width * region.height;
    if (!mark || regionArea <= 0) {
      return { passed: false, coverage: 0, areaRatio: Infinity };
    }
    const coverage = regionCoverage(mark, region);
    const areaRatio = markArea(mark) / regionArea;
    return {
      passed: coverage >= COVERAGE_TO_PASS && areaRatio <= MAX_AREA_RATIO,
      coverage: coverage,
      areaRatio: areaRatio
    };
  }

  // An SVG layer that spans its positioned parent; draw marks into it.
  function createLayer(className) {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", className);
    svg.setAttribute("viewBox", "0 0 100 100");
    svg.setAttribute("preserveAspectRatio", "none");
    svg.setAttribute("aria-hidden", "true");
    return svg;
  }

  // `open: true` draws a free-hand mark as an open line, used while the
  // student is still drawing. When they let go it's drawn as a closed
  // polygon, which adds the straight line back to where it started.
  function createShape(mark, options) {
    const open = Boolean(options && options.open);
    let shape;

    if (mark.type === "box") {
      shape = document.createElementNS(SVG_NS, "rect");
      shape.setAttribute("x", mark.x);
      shape.setAttribute("y", mark.y);
      shape.setAttribute("width", mark.width);
      shape.setAttribute("height", mark.height);
    } else if (mark.type === "ellipse") {
      shape = document.createElementNS(SVG_NS, "ellipse");
      shape.setAttribute("cx", mark.x + mark.width / 2);
      shape.setAttribute("cy", mark.y + mark.height / 2);
      shape.setAttribute("rx", mark.width / 2);
      shape.setAttribute("ry", mark.height / 2);
    } else {
      shape = document.createElementNS(SVG_NS, open ? "polyline" : "polygon");
      shape.setAttribute("points", mark.points.map(p => `${p.x},${p.y}`).join(" "));
    }

    shape.setAttribute("stroke", mark.color);
    shape.setAttribute("stroke-width", STROKE_WIDTH);
    shape.setAttribute("stroke-linejoin", "round");
    shape.setAttribute("stroke-linecap", "round");
    // Keep the line the same thickness however the image is scaled.
    shape.setAttribute("vector-effect", "non-scaling-stroke");
    shape.setAttribute("fill", open ? "none" : mark.color);
    shape.setAttribute("fill-opacity", open ? 0 : FILL_OPACITY);
    return shape;
  }

  window.MarkupShapes = {
    COVERAGE_TO_PASS: COVERAGE_TO_PASS,
    MAX_AREA_RATIO: MAX_AREA_RATIO,
    markArea: markArea,
    isPointInMark: isPointInMark,
    regionCoverage: regionCoverage,
    gradeMark: gradeMark,
    createLayer: createLayer,
    createShape: createShape
  };
})();
```
