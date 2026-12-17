// Brightness and contrast for the x-ray: the sliders in the markup column,
// between Ruler and Undo.
//
// Only the x-ray <img> is filtered (through two CSS variables used in
// case.css), so marks, the answer outline and the ruler keep their colors.
// The markup column moves into the enlarged view with the x-ray, so the
// same sliders work there. Settings carry over to the next case, and stay
// usable in Part 2 since they don't change the answer.
const brightnessSlider = document.getElementById("brightnessSlider");
const contrastSlider = document.getElementById("contrastSlider");
const brightnessValue = document.getElementById("brightnessValue");
const contrastValue = document.getElementById("contrastValue");
const adjustResetBtn = document.getElementById("adjustResetBtn");

const DEFAULT_BRIGHTNESS = 100;  // percent
const DEFAULT_CONTRAST = 100;    // percent: the radiograph as exported

function applyImageAdjust() {
  image.style.setProperty("--xray-brightness", String(brightnessSlider.value / 100));
  image.style.setProperty("--xray-contrast", String(contrastSlider.value / 100));
  brightnessValue.textContent = `${brightnessSlider.value}%`;
  contrastValue.textContent = `${contrastSlider.value}%`;
}

function resetImageAdjust() {
  brightnessSlider.value = DEFAULT_BRIGHTNESS;
  contrastSlider.value = DEFAULT_CONTRAST;
  applyImageAdjust();
}

brightnessSlider.addEventListener("input", applyImageAdjust);
contrastSlider.addEventListener("input", applyImageAdjust);
adjustResetBtn.addEventListener("click", resetImageAdjust);
