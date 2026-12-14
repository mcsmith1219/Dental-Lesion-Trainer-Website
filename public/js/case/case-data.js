// Loads cases and questions from the API. The API doesn't include answer
// regions or correct answers: the server grades attempts and returns them
// once a part is finished (see case-session.js).
let cases = [];

function severityToDifficulty(severity) {
  const level = Number(severity);
  if (level >= 3) return "Difficult";
  if (level === 2) return "Intermediate";
  return "Beginner";
}

function buildCaseFromApiData(caseRow, questionRows) {
  const primaryQuestion = questionRows[0] || null;

  const choices = primaryQuestion
    ? [primaryQuestion.choice_a, primaryQuestion.choice_b, primaryQuestion.choice_c, primaryQuestion.choice_d].filter(Boolean)
    : [];

  return {
    caseId: caseRow.case_id,
    name: caseRow.case_id,
    category: caseRow.category,
    questionNumber: null,
    difficulty: severityToDifficulty(caseRow.severity),
    imageUrl: caseRow.image_path,
    choices: choices,
    // Millimetres per image pixel, so the ruler can measure in mm (null = unknown).
    mmPerPixel: Number(caseRow.mm_per_pixel) > 0 ? Number(caseRow.mm_per_pixel) : null
  };
}

async function loadCasesFromApi() {
  try {
    const response = await fetch("/api/cases");
    const caseRows = await response.json();

    if (!response.ok || !Array.isArray(caseRows)) {
      throw new Error("Failed to load cases");
    }

    const loadedCases = [];
    for (const caseRow of caseRows) {
      const questionsResponse = await fetch(`/api/questions/${caseRow.case_id}`);
      const questionRows = questionsResponse.ok ? await questionsResponse.json() : [];
      if (questionRows.length > 0) {
        loadedCases.push(buildCaseFromApiData(caseRow, questionRows));
      }
    }

    const countByCategory = {};
    loadedCases.forEach(function (caseItem) {
      countByCategory[caseItem.category] = (countByCategory[caseItem.category] || 0) + 1;
      caseItem.questionNumber = countByCategory[caseItem.category];
    });

    return loadedCases;
  } catch (error) {
    console.error("Error loading cases from API:", error);
    return [];
  }
}

async function loadSingleCaseFromApi(caseId) {
  try {
    const caseResponse = await fetch(`/api/cases/${encodeURIComponent(caseId)}`);
    if (!caseResponse.ok) return null;
    const caseRow = await caseResponse.json();

    const questionsResponse = await fetch(`/api/questions/${encodeURIComponent(caseId)}`);
    const questionRows = questionsResponse.ok ? await questionsResponse.json() : [];
    if (questionRows.length === 0) return null;

    return buildCaseFromApiData(caseRow, questionRows);
  } catch (error) {
    console.error("Error loading case from API:", error);
    return null;
  }
}
