// Fetches student progress. Results are saved by the server when it grades
// a case (see js/case/case-session.js).
async function getUserProgress() {
  const user = getCurrentUser();

  if (!user) {
    console.warn('No user logged in');
    return null;
  }

  try {
    const response = await fetch(`/api/progress/${user.id}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error('Failed to fetch progress');
    }

    return data;
  } catch (error) {
    console.error('Error fetching progress:', error);
  }
}

async function getCaseProgress(caseId) {
  const user = getCurrentUser();

  if (!user) {
    console.warn('No user logged in');
    return null;
  }

  try {
    const response = await fetch(`/api/progress/${user.id}/${caseId}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error('Progress not found');
    }

    return data;
  } catch (error) {
    console.error('Error fetching case progress:', error);
  }
}

async function getUserSkills() {
  const user = getCurrentUser();

  if (!user) {
    console.warn('No user logged in');
    return null;
  }

  try {
    const response = await fetch(`/api/skills/${user.id}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error('Failed to fetch skill mastery');
    }

    return data;
  } catch (error) {
    console.error('Error fetching skill mastery:', error);
  }
}

async function getUserStats() {
  const user = getCurrentUser();

  if (!user) {
    console.warn('No user logged in');
    return null;
  }

  try {
    const response = await fetch(`/api/stats/${user.id}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error('Failed to fetch stats');
    }

    return data;
  } catch (error) {
    console.error('Error fetching stats:', error);
  }
}
