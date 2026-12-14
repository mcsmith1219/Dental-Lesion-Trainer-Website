// Magnifier (Issue #12): zooms the whole x-ray where the student points, so
// fine detail can be inspected without opening the enlarged view.
//
// With the Magnifier button on, scroll over the x-ray to zoom in and out
// around the pointer (100% to 500%); the level shows in the corner. While
// zoomed in, hold Space and drag, or drag with the middle mouse button, to
// move around. + and - zoom from the keyboard and 0 goes back to 100%.
// Turning the Magnifier off goes back to 100%.
//
// Drawing, the ruler and the brightness/contrast sliders keep working at
// any zoom: marks and ruler points are placed against the zoomed layer
// (viewerContent), so they land under the pointer and grading gets the same
// positions as at 100%. It works in Part 2 and in the enlarged view too.
// Zoom also resets when the x-ray is enlarged or shrunk and when a new case
// loads.
//
// In the enlarged view, scrolling zooms even with the Magnifier off.
const magnifierBtn = document.getElementById("magnifierBtn");

const VIEW_ZOOM_MIN = 1;
const VIEW_ZOOM_MAX = 5;
const VIEW_ZOOM_STEP = 1.2;   // each wheel notch zooms by 20%

let magnifierActive = false;
let viewZoom = 1;
let viewPan = {x: 0, y: 0};   // px, applied before the scale
let viewPanDrag = null;       // {startX, startY, panX, panY, moved} while dragging
let spaceHeld = false;

const viewZoomLevel = document.createElement("span");
viewZoomLevel.className = "viewer-zoom-level";
viewZoomLevel.setAttribute("aria-live", "polite");
viewZoomLevel.hidden = true;
xrayViewer.appendChild(viewZoomLevel);

// Whether scrolling over the x-ray zooms it right now: with the Magnifier
// on, or anytime in the enlarged view.
function isViewZoomEnabled() {
  return magnifierActive || (typeof isZoomed !== "undefined" && isZoomed);
}

function isViewZoomReady() {
  return isViewZoomEnabled() && !(typeof isResultPopupOpen === "function" && isResultPopupOpen());
}

// Keeps the zoomed x-ray covering the whole viewer, so no empty edge shows.
function clampViewPan() {
  const width = xrayViewer.clientWidth;
  const height = xrayViewer.clientHeight;
  viewPan.x = Math.min(0, Math.max(width - width * viewZoom, viewPan.x));
  viewPan.y = Math.min(0, Math.max(height - height * viewZoom, viewPan.y));
}

function applyViewZoom() {
  clampViewPan();
  viewerContent.style.setProperty("--view-zoom", String(viewZoom));
  viewerContent.style.setProperty("--view-x", `${viewPan.x}px`);
  viewerContent.style.setProperty("--view-y", `${viewPan.y}px`);
  xrayViewer.classList.toggle("is-view-zoomed", viewZoom > VIEW_ZOOM_MIN + 0.001);
  viewZoomLevel.hidden = !isViewZoomEnabled();
  viewZoomLevel.textContent = `${Math.round(viewZoom * 100)}%`;
}

// Zooms to `nextZoom`, keeping the spot at (clientX, clientY) under the
// pointer. Without a point, zooms around the middle of the x-ray.
function setViewZoom(nextZoom, clientX, clientY) {
  const zoom = Math.min(VIEW_ZOOM_MAX, Math.max(VIEW_ZOOM_MIN, nextZoom));
  const rect = xrayViewer.getBoundingClientRect();
  const x = (clientX === undefined ? rect.left + rect.width / 2 : clientX) - rect.left - xrayViewer.clientLeft;
  const y = (clientY === undefined ? rect.top + rect.height / 2 : clientY) - rect.top - xrayViewer.clientTop;

  // The spot on the unzoomed x-ray under the pointer now stays under it.
  const contentX = (x - viewPan.x) / viewZoom;
  const contentY = (y - viewPan.y) / viewZoom;
  viewPan.x = x - contentX * zoom;
  viewPan.y = y - contentY * zoom;
  viewZoom = zoom;
  applyViewZoom();
}

function resetViewZoom() {
  viewZoom = VIEW_ZOOM_MIN;
  viewPan = {x: 0, y: 0};
  viewPanDrag = null;
  xrayViewer.classList.remove("is-view-panning");
  applyViewZoom();
}

function setMagnifierActive(active) {
  magnifierActive = active;
  magnifierBtn.classList.toggle("is-active", active);
  magnifierBtn.setAttribute("aria-pressed", String(active));
  if (!active) {
    spaceHeld = false;
    xrayViewer.classList.remove("is-pan-ready");
  }
  resetViewZoom();
}

magnifierBtn.addEventListener("click", function () {
  setMagnifierActive(!magnifierActive);
});

xrayViewer.addEventListener("wheel", function (event) {
  if (!isViewZoomReady() || viewerControls.contains(event.target)) {
    return;
  }
  event.preventDefault();
  const steps = Math.max(-3, Math.min(3, -event.deltaY / 100)) || (event.deltaY < 0 ? 1 : -1);
  setViewZoom(viewZoom * Math.pow(VIEW_ZOOM_STEP, steps), event.clientX, event.clientY);
}, {passive: false});

// Panning: Space + drag, or middle-button drag. This runs before the
// drawing and ruler code, so a pan never draws or places a ruler point.
xrayViewer.addEventListener("mousedown", function (event) {
  if (!isViewZoomReady() || viewZoom <= VIEW_ZOOM_MIN || viewerControls.contains(event.target)) {
    return;
  }
  if (!(event.button === 1 || (spaceHeld && event.button === 0))) {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  viewPanDrag = {startX: event.clientX, startY: event.clientY, panX: viewPan.x, panY: viewPan.y, moved: false};
  xrayViewer.classList.add("is-view-panning");
}, true);

document.addEventListener("mousemove", function (event) {
  if (!viewPanDrag) {
    return;
  }
  const dx = event.clientX - viewPanDrag.startX;
  const dy = event.clientY - viewPanDrag.startY;
  if (Math.abs(dx) + Math.abs(dy) > 2) {
    viewPanDrag.moved = true;
  }
  viewPan.x = viewPanDrag.panX + dx;
  viewPan.y = viewPanDrag.panY + dy;
  applyViewZoom();
});

document.addEventListener("mouseup", function () {
  if (!viewPanDrag) {
    return;
  }
  const moved = viewPanDrag.moved;
  viewPanDrag = null;
  xrayViewer.classList.remove("is-view-panning");
  if (moved) {
    // The click that ends a pan shouldn't also place a ruler point. That
    // click comes right after this mouseup, so the blocker only lasts a moment.
    const blockClick = function (event) {
      event.stopImmediatePropagation();
    };
    xrayViewer.addEventListener("click", blockClick, true);
    setTimeout(function () {
      xrayViewer.removeEventListener("click", blockClick, true);
    }, 0);
  }
});

// Some browsers open an auto-scroll icon on a middle click; not here.
xrayViewer.addEventListener("auxclick", function (event) {
  if (event.button === 1 && isViewZoomEnabled()) {
    event.preventDefault();
  }
});

function isTyping(target) {
  return target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

document.addEventListener("keydown", function (event) {
  if (!isViewZoomReady() || isTyping(event.target) || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  if (event.key === " ") {
    event.preventDefault();   // no page scroll or button press while panning
    if (!spaceHeld && viewZoom > VIEW_ZOOM_MIN) {
      spaceHeld = true;
      xrayViewer.classList.add("is-pan-ready");
    }
  } else if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    setViewZoom(viewZoom * VIEW_ZOOM_STEP);
  } else if (event.key === "-" || event.key === "_") {
    event.preventDefault();
    setViewZoom(viewZoom / VIEW_ZOOM_STEP);
  } else if (event.key === "0") {
    event.preventDefault();
    resetViewZoom();
  }
});

document.addEventListener("keyup", function (event) {
  if (event.key === " ") {
    spaceHeld = false;
    xrayViewer.classList.remove("is-pan-ready");
  }
});

window.addEventListener("blur", function () {
  spaceHeld = false;
  xrayViewer.classList.remove("is-pan-ready");
});

// Back to 100% when the x-ray is enlarged or shrunk (zoom.js toggles
// "is-zoomed", which changes the viewer's size) and when a new case loads.
let wasEnlarged = xrayViewer.classList.contains("is-zoomed");
new MutationObserver(function () {
  const enlarged = xrayViewer.classList.contains("is-zoomed");
  if (enlarged !== wasEnlarged) {
    wasEnlarged = enlarged;
    resetViewZoom();
  }
}).observe(xrayViewer, {attributes: true, attributeFilter: ["class"]});
image.addEventListener("load", resetViewZoom);
window.addEventListener("resize", applyViewZoom);

applyViewZoom();
