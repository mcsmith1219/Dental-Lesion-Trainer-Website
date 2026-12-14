// Magnifier (Issue #12): a round lens that follows the pointer over the
// x-ray and shows that spot enlarged, so fine detail can be inspected
// without opening the enlarged view. Scroll the mouse wheel, or press + and
// -, to change how much it enlarges.
//
// The lens shows a copy of the x-ray and everything on it (marks, the
// lesion outline, ruler) with the current brightness and contrast. It's a
// viewing tool: while it's on, presses on the x-ray don't draw or place
// ruler points. Picking a drawing tool or the Ruler turns it off. It stays
// usable in Part 2, and works in the enlarged view because the lens lives
// inside the x-ray viewer, which moves there.
const magnifierBtn = document.getElementById("magnifierBtn");

const MAGNIFIER_LEVELS = [1.5, 2, 2.5, 3, 4, 5, 6];
const MAGNIFIER_DEFAULT_LEVEL = 2;  // index into MAGNIFIER_LEVELS (2.5x)

let magnifierActive = false;
let magnifierLevelIndex = MAGNIFIER_DEFAULT_LEVEL;
let magnifierPointer = null;        // last pointer spot, in px inside the x-ray
let magnifierImageCopy = null;

const magnifierLens = document.createElement("div");
magnifierLens.className = "magnifier-lens";
magnifierLens.setAttribute("aria-hidden", "true");
magnifierLens.hidden = true;
const magnifierContent = document.createElement("div");
magnifierContent.className = "magnifier-content";
const magnifierLevelLabel = document.createElement("span");
magnifierLevelLabel.className = "magnifier-level";
magnifierLens.append(magnifierContent, magnifierLevelLabel);
xrayViewer.appendChild(magnifierLens);

function magnifierLevel() {
  return MAGNIFIER_LEVELS[magnifierLevelIndex];
}

// Copies the x-ray and its overlays into the lens. Done each time the
// pointer enters the x-ray, so the copy matches the current case and marks.
function refreshMagnifierContent() {
  const copies = [];
  Array.from(xrayViewer.children).forEach(function (child) {
    if (child === magnifierLens || child === viewerControls || child.classList.contains("viewer-zoom-level")) {
      return;
    }
    const copy = child.cloneNode(true);
    copy.removeAttribute("id");
    copy.querySelectorAll("[id]").forEach(function (el) {
      el.removeAttribute("id");
    });
    copies.push(copy);
  });
  magnifierContent.replaceChildren(...copies);
  magnifierImageCopy = magnifierContent.querySelector("img");
}

function hideMagnifierLens() {
  magnifierLens.hidden = true;
}

function updateMagnifierLens() {
  if (!magnifierActive || !magnifierPointer ||
      (typeof isResultPopupOpen === "function" && isResultPopupOpen())) {
    hideMagnifierLens();
    return;
  }

  const width = xrayViewer.clientWidth;
  const height = xrayViewer.clientHeight;
  const zoom = magnifierLevel();
  const lensSize = magnifierLens.offsetWidth || 170;
  const half = lensSize / 2;
  const {x, y} = magnifierPointer;

  magnifierLens.hidden = false;
  magnifierLens.style.left = `${x - half}px`;
  magnifierLens.style.top = `${y - half}px`;
  magnifierContent.style.width = `${width}px`;
  magnifierContent.style.height = `${height}px`;
  magnifierContent.style.transform = `translate(${half - x * zoom}px, ${half - y * zoom}px) scale(${zoom})`;
  if (magnifierImageCopy) {
    // Same look as the x-ray, including the brightness/contrast sliders.
    magnifierImageCopy.style.filter = window.getComputedStyle(image).filter;
  }
  magnifierLevelLabel.textContent = `${zoom}\u00d7`;
}

const MAGNIFIER_CAPTION = "Magnifier on: move over the x-ray to look closer. Scroll, or press + and -, to zoom.";

function setMagnifierActive(active) {
  magnifierActive = active;
  magnifierBtn.classList.toggle("is-active", active);
  magnifierBtn.setAttribute("aria-pressed", String(active));
  xrayViewer.classList.toggle("is-magnifying", active);

  if (active) {
    if (rulerActive) {
      setRulerActive(false);
    }
    // While magnifying, no drawing tool is in use, so none is shown as picked.
    markupToolButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
    zoomCaption.textContent = MAGNIFIER_CAPTION;
    refreshMagnifierContent();
  } else {
    magnifierPointer = null;
    hideMagnifierLens();
    updateMarkupControlsWithoutMagnifier();
    updateZoomCaption();
  }
}

function changeMagnifierLevel(step) {
  magnifierLevelIndex = Math.min(MAGNIFIER_LEVELS.length - 1, Math.max(0, magnifierLevelIndex + step));
  updateMagnifierLens();
}

// The enlarged view rewrites its caption for the drawing tools (for example
// when it opens); keep the magnifier's caption while the magnifier is on.
new MutationObserver(function () {
  if (magnifierActive && zoomCaption.textContent !== MAGNIFIER_CAPTION) {
    zoomCaption.textContent = MAGNIFIER_CAPTION;
  }
}).observe(zoomCaption, {childList: true, characterData: true, subtree: true});

// Other code refreshes the markup buttons (for example when a color is
// picked); while magnifying, keep the drawing tools shown as not in use.
const updateMarkupControlsWithoutMagnifier = updateMarkupControls;
updateMarkupControls = function () {
  updateMarkupControlsWithoutMagnifier();
  if (magnifierActive) {
    markupToolButtons.forEach(function (button) {
      button.classList.remove("is-active");
    });
  }
};

magnifierBtn.addEventListener("click", function () {
  setMagnifierActive(!magnifierActive);
});

// Picking a drawing tool or the Ruler means the student wants to mark the
// x-ray again, so the magnifier turns off.
markupToolButtons.concat([rulerBtn, zoomRulerBtn]).forEach(function (button) {
  button.addEventListener("click", function () {
    if (magnifierActive) {
      setMagnifierActive(false);
    }
  });
});

xrayViewer.addEventListener("pointerenter", function () {
  if (magnifierActive) {
    refreshMagnifierContent();
  }
});

xrayViewer.addEventListener("pointermove", function (event) {
  if (!magnifierActive) {
    return;
  }
  if (viewerControls.contains(event.target)) {
    magnifierPointer = null;
    hideMagnifierLens();
    return;
  }
  const rect = xrayViewer.getBoundingClientRect();
  magnifierPointer = {
    x: event.clientX - rect.left - xrayViewer.clientLeft,
    y: event.clientY - rect.top - xrayViewer.clientTop
  };
  updateMagnifierLens();
});

xrayViewer.addEventListener("pointerleave", function () {
  magnifierPointer = null;
  hideMagnifierLens();
});

xrayViewer.addEventListener("wheel", function (event) {
  if (!magnifierActive || viewerControls.contains(event.target)) {
    return;
  }
  event.preventDefault();
  changeMagnifierLevel(event.deltaY < 0 ? 1 : -1);
}, {passive: false});

// While magnifying, presses on the x-ray don't reach the drawing and ruler
// code (they listen on the x-ray itself, after this capture listener).
// The buttons on the x-ray still work.
["pointerdown", "mousedown", "click"].forEach(function (eventName) {
  document.addEventListener(eventName, function (event) {
    if (magnifierActive && xrayViewer.contains(event.target) && !viewerControls.contains(event.target)) {
      event.stopPropagation();
    }
  }, true);
});

// + and - zoom in and out while the magnifier is on (not while typing).
document.addEventListener("keydown", function (event) {
  if (!magnifierActive || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const target = event.target;
  if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) {
    return;
  }
  if (event.key === "+" || event.key === "=") {
    event.preventDefault();
    changeMagnifierLevel(1);
  } else if (event.key === "-" || event.key === "_") {
    event.preventDefault();
    changeMagnifierLevel(-1);
  }
});
