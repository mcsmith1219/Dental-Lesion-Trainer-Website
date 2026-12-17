// Drawing (Box, Circle, Free Hand) and ruler tools on the x-ray.
//
// Each mark the student draws stays on the x-ray (markHistory), one per
// line color. The box around the most recent mark (selectionRegion) is what
// gets sent to the server for grading.
["mousedown", "click"].forEach(function (eventName) {
  viewerControls.addEventListener(eventName, function (event) {
    event.stopPropagation();
  });
});

xrayViewer.addEventListener("click", function (event) {
  if (!rulerActive) {
    return;
  }

  const rect = viewerContent.getBoundingClientRect();
  const xPercent = ((event.clientX - rect.left) / rect.width) * 100;
  const yPercent = ((event.clientY - rect.top) / rect.height) * 100;

  recordUndoPoint();   // each ruler click can be undone

  // A click after a finished measurement only clears it; the next click
  // starts a new one.
  if (rulerPoints.length >= 2) {
    clearRuler();
    return;
  }
  addRulerPoint(xPercent, yPercent);
});

xrayViewer.addEventListener("mousedown", function (event) {
  if (rulerActive || questionUnlocked) {
    return;
  }

  event.preventDefault();

  // Every color has a mark already: Clear All frees them up again.
  if (!markColor) {
    updateZoomCaption();
    if (typeof flashZoomCaption === "function") {
      flashZoomCaption();
    }
    return;
  }

  const rect = viewerContent.getBoundingClientRect();
  const xPercent = clampPercent(((event.clientX - rect.left) / rect.width) * 100);
  const yPercent = clampPercent(((event.clientY - rect.top) / rect.height) * 100);

  stateBeforeMark = captureMarkupState();   // saved for Undo if the mark is kept
  isDraggingSelection = true;
  dragStartPoint = {x: xPercent, y: yPercent};
  selectionMark = {tool: activeTool, color: markColor, points: [dragStartPoint]};

  selectionBoxElement = createMarkElement(selectionMark, true);
  viewerContent.appendChild(selectionBoxElement);

  updateSelectionBox(xPercent, yPercent);
});

document.addEventListener("mousemove", function (event) {
  if (!isDraggingSelection) {
    return;
  }

  const rect = viewerContent.getBoundingClientRect();
  const xPercent = clampPercent(((event.clientX - rect.left) / rect.width) * 100);
  const yPercent = clampPercent(((event.clientY - rect.top) / rect.height) * 100);

  updateSelectionBox(xPercent, yPercent);
});

document.addEventListener("mouseup", function () {
  if (!isDraggingSelection) {
    return;
  }

  isDraggingSelection = false;

  if (!selectionRegion || selectionRegion.width < 1.5 || selectionRegion.height < 1.5) {
    // Too small to count: drop it and go back to the previous mark.
    selectionBoxElement.remove();
    const previous = markHistory[markHistory.length - 1] || null;
    selectionMark = previous;
    selectionRegion = previous ? {...previous.region} : null;
  } else {
    selectionMark.region = {...selectionRegion};
    if (selectionMark.tool === "freehand") {
      // Released: swap the open line for the closed, filled shape.
      const closedShape = createMarkSvg(selectionMark);
      selectionBoxElement.replaceWith(closedShape);
      selectionBoxElement = closedShape;
    }
    selectionMark.element = selectionBoxElement;
    markHistory.push(selectionMark);
    recordUndoPoint(stateBeforeMark);
    selectNextUnusedColor();
  }
  selectionBoxElement = null;
});

// The element for a mark: a box is a div, Free Hand and Circle are SVGs.
// A box without a region yet (just started) is positioned as it is dragged.
function createMarkElement(mark, inProgress) {
  if (mark.tool !== "box") {
    return createMarkSvg(mark, inProgress);
  }
  const box = document.createElement("div");
  box.className = "selection-box";
  box.style.borderColor = mark.color;
  box.style.backgroundColor = markFill(mark.color);
  if (mark.region) {
    box.style.left = `${mark.region.x}%`;
    box.style.top = `${mark.region.y}%`;
    box.style.width = `${mark.region.width}%`;
    box.style.height = `${mark.region.height}%`;
  }
  return box;
}

function clampPercent(value) {
  return Math.min(100, Math.max(0, value));
}

// The light fill under a mark: its line color at 14% opacity.
function markFill(color) {
  const hex = String(color).replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, 0.14)`;
}

// The smallest box around a set of points; this is what gets graded.
function boundingRegion(points) {
  const xs = points.map(function (point) { return point.x; });
  const ys = points.map(function (point) { return point.y; });
  const x = Math.min.apply(null, xs);
  const y = Math.min.apply(null, ys);
  return {x: x, y: y, width: Math.max.apply(null, xs) - x, height: Math.max.apply(null, ys) - y};
}

// Builds the SVG for a Free Hand or Circle mark. Coordinates are percentages
// of the x-ray, so the mark stays in place at any zoom. Also used by the
// result pop-up to show the student's mark. While a Free Hand line is still
// being drawn (inProgress), it is an open line with no fill, so nothing
// joins the cursor back to the start until the mouse is released.
function createMarkSvg(mark, inProgress) {
  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "selection-mark");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");

  // A finished Free Hand mark is a polygon, so the end of the line snaps
  // back to its start.
  const openLine = mark.tool === "freehand" && inProgress;
  const tag = mark.tool === "circle" ? "ellipse" : (openLine ? "polyline" : "polygon");
  const shape = document.createElementNS(svgNS, tag);
  shape.setAttribute("vector-effect", "non-scaling-stroke");
  shape.setAttribute("stroke", mark.color);
  shape.setAttribute("fill", openLine ? "none" : markFill(mark.color));
  svg.appendChild(shape);

  drawMarkShape(svg, mark);
  return svg;
}

// Sizes a mark's SVG shape from its points: the ellipse fits inside the
// first and last points (like the box), the free hand shape joins them all
// and closes back to the first.
function drawMarkShape(svg, mark) {
  const shape = svg.firstChild;
  const points = mark.points;

  if (mark.tool === "circle") {
    const region = boundingRegion([points[0], points[points.length - 1]]);
    shape.setAttribute("cx", region.x + region.width / 2);
    shape.setAttribute("cy", region.y + region.height / 2);
    shape.setAttribute("rx", region.width / 2);
    shape.setAttribute("ry", region.height / 2);
  } else {
    shape.setAttribute("points", points.map(function (point) {
      return `${point.x},${point.y}`;
    }).join(" "));
  }
}

function updateSelectionBox(currentX, currentY) {
  const tool = selectionMark ? selectionMark.tool : "box";

  if (tool === "freehand") {
    const points = selectionMark.points;
    const last = points[points.length - 1];
    if (Math.abs(currentX - last.x) + Math.abs(currentY - last.y) >= 0.2) {
      points.push({x: currentX, y: currentY});
    }
    selectionRegion = boundingRegion(points);
    drawMarkShape(selectionBoxElement, selectionMark);
    return;
  }

  const x = Math.min(dragStartPoint.x, currentX);
  const y = Math.min(dragStartPoint.y, currentY);
  const width = Math.abs(currentX - dragStartPoint.x);
  const height = Math.abs(currentY - dragStartPoint.y);

  selectionRegion = {x: x, y: y, width: width, height: height};

  if (tool === "circle") {
    selectionMark.points = [dragStartPoint, {x: currentX, y: currentY}];
    drawMarkShape(selectionBoxElement, selectionMark);
    return;
  }

  selectionBoxElement.style.left = `${x}%`;
  selectionBoxElement.style.top = `${y}%`;
  selectionBoxElement.style.width = `${width}%`;
  selectionBoxElement.style.height = `${height}%`;
}

function setRulerActive(active) {
  rulerActive = active;
  zoomRulerBtn.classList.toggle("active", rulerActive);
  zoomRulerBtn.setAttribute("aria-pressed", String(rulerActive));
  updateMarkupControls();
  updateZoomCaption();
}

function toggleRuler() {
  setRulerActive(!rulerActive);
}

function clearRuler() {
  rulerElements.forEach(function (el) {
    el.remove();
  });
  rulerElements = [];
  rulerPoints = [];
}

function addRulerPoint(xPercent, yPercent) {
  if (rulerPoints.length >= 2) {
    clearRuler();
  }

  const point = {x: xPercent, y: yPercent};
  rulerPoints.push(point);

  const dot = document.createElement("div");
  dot.className = "ruler-point";
  dot.style.left = `${xPercent}%`;
  dot.style.top = `${yPercent}%`;
  viewerContent.appendChild(dot);
  rulerElements.push(dot);

  if (rulerPoints.length === 2) {
    drawRulerLine();
  }
}

function drawRulerLine() {
  const [p1, p2] = rulerPoints;
  const svgNS = "http://www.w3.org/2000/svg";

  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("class", "ruler-svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");

  const line = document.createElementNS(svgNS, "line");
  line.setAttribute("x1", p1.x);
  line.setAttribute("y1", p1.y);
  line.setAttribute("x2", p2.x);
  line.setAttribute("y2", p2.y);
  line.setAttribute("vector-effect", "non-scaling-stroke");
  svg.appendChild(line);

  viewerContent.appendChild(svg);
  rulerElements.push(svg);

  const imageWidth = image.naturalWidth || xrayViewer.clientWidth;
  const imageHeight = image.naturalHeight || xrayViewer.clientHeight;
  const dx = ((p2.x - p1.x) / 100) * imageWidth;
  const dy = ((p2.y - p1.y) / 100) * imageHeight;
  const distancePx = Math.sqrt(dx * dx + dy * dy);

  const label = document.createElement("div");
  label.className = "ruler-label";
  label.style.left = `${(p1.x + p2.x) / 2}%`;
  label.style.top = `${(p1.y + p2.y) / 2}%`;
  // Calibrated cases show millimetres; anything without a scale falls back to pixels.
  const currentCase = typeof cases !== "undefined" ? cases[currentCaseIndex] : null;
  const mmPerPixel = currentCase && currentCase.mmPerPixel;
  label.textContent = mmPerPixel
    ? `${(distancePx * mmPerPixel).toFixed(1)} mm`
    : `${Math.round(distancePx)} px`;
  viewerContent.appendChild(label);
  rulerElements.push(label);
}

function clearMarkings() {
  clearSelection();
  clearRuler();
}
