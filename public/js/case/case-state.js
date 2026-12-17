// Shared case page state and element lookups.
let currentCaseIndex = 0;
let selectedAnswer = null;
let selectionRegion = null;
let selectionBoxElement = null;
// The mark being drawn, or else the latest one: {tool, color, points}.
// selectionRegion is its bounding box.
let selectionMark = null;
// Every finished mark on the x-ray, oldest first, at most one per line color:
// {tool, color, points, region, element}. The last one is the graded mark.
let markHistory = [];
// The marks, ruler and color as they were when the current mark was started.
let stateBeforeMark = null;
let isDraggingSelection = false;
let dragStartPoint = null;
let incorrectRegionGuesses = 0;
let incorrectAnswerGuesses = 0;
// For the research log (Issue #11): when the student could start on the
// current answer (question shown, or the last "try again" pop-up closed),
// and how many times they switched their selected choice since the last
// submit.
let answerTimerStartedAt = null;
let answerChangesSinceSubmit = 0;
let questionUnlocked = false;
let partOneWasCorrect = false;
let partTwoWasCorrect = false;
let partTwoComplete = false;
const activeTestUnit = Number(new URLSearchParams(window.location.search).get("testUnit")) || null;
const activePracticeMode = (function () {
  const value = new URLSearchParams(window.location.search).get("practice");
  return value === "all" || /^[1-5]$/.test(value || "") ? value : null;
})();
let progressSavePromise = null;
// The answer region, once the server has revealed it for this case.
let revealedRegion = null;
// True while a box or answer is being graded, to block double submits.
let gradingInProgress = false;

const appShell = document.getElementById("appShell");
const questionCard = document.getElementById("questionCard");
const xrayViewer = document.getElementById("xrayViewer");
// Holds the x-ray and its marks. Positions on the x-ray are measured
// against this layer, so they stay right when it is zoomed.
const viewerContent = document.getElementById("viewerContent");
const image = document.getElementById("xrayImage");
const correctBox = document.getElementById("correctBox");
const answersContainer = document.getElementById("answers");
const feedbackBox = document.getElementById("feedbackBox");
const caseTitle = document.getElementById("caseTitle");
const partOneSubtext = document.getElementById("partOneSubtext");
const questionTitle = document.getElementById("questionTitle");
const questionPrompt = document.getElementById("questionPrompt");
const difficultyBadge = document.getElementById("difficultyBadge");
const showRegionBtn = document.getElementById("showRegionBtn");
const checkRegionBtn = document.getElementById("checkRegionBtn");
const submitAnswerBtn = document.getElementById("submitAnswerBtn");
const nextCaseBtn = document.getElementById("nextCaseBtn");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const chatSendBtn = document.getElementById("chatSendBtn");
const clearHighlightBtn = document.getElementById("clearHighlightBtn");
const rulerBtn = document.getElementById("rulerBtn");
const markupColumn = document.getElementById("markupColumn");
const markupToolButtons = Array.from(document.querySelectorAll("[data-markup-tool]"));
const markupColorButtons = Array.from(document.querySelectorAll("[data-markup-color]"));
const viewerControls = document.getElementById("viewerControls");
const zoomToggleBtn = document.getElementById("zoomToggleBtn");
const zoomToggleIcon = document.getElementById("zoomToggleIcon");
const zoomCheckBtn = document.getElementById("zoomCheckBtn");
const zoomClearBtn = document.getElementById("zoomClearBtn");
const zoomRulerBtn = document.getElementById("zoomRulerBtn");
const zoomOverlay = document.getElementById("zoomOverlay");
const zoomStage = document.getElementById("zoomStage");
const zoomRow = document.getElementById("zoomRow");
const zoomCaption = document.getElementById("zoomCaption");

const PART_ONE_INSTRUCTIONS = "Draw around the area on the x-ray where you think the lesion is located";

let rulerActive = false;
let rulerPoints = [];
let rulerElements = [];
