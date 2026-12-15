// Decides what the AI tutor may see and do, from the server's own case
// session state (never from flags the browser sends). The tutor can't reveal
// what it never receives, so each stage only passes the facts that are safe
// to discuss at that point in the case.
//
// Stages:
//   disabled  - unit tests: the tutor is off.
//   locate    - Part 1 in progress: no answer region, no diagnosis.
//   identify  - Part 2 in progress: the region is known, the diagnosis is
//               not; wrong answers already tried may be discussed.
//   complete  - case finished: everything, including the diagnosis.

function tutorPolicy(session) {
  if (session.testUnit) {
    return {
      stage: 'disabled',
      allowed: false,
      reason: 'The AI tutor is turned off during unit tests.'
    };
  }

  const partOneDone = session.partOne.complete;
  const partTwoDone = session.partTwo.complete;
  const stage = partTwoDone ? 'complete' : partOneDone ? 'identify' : 'locate';

  return {
    stage,
    allowed: true,
    canSeeRegion: partOneDone,
    canSeeDiagnosis: partTwoDone,
    wrongAnswers: session.partTwo.answers.filter(entry => !entry.correct).map(entry => entry.answer)
  };
}

module.exports = {tutorPolicy};
