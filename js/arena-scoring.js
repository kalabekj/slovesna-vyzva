(() => {
  'use strict';

  const TIE_TOLERANCE_MS = 35;

  function calculate(attempts, mode = 'speed') {
    if (!Array.isArray(attempts) || attempts.length !== 2) {
      throw new Error('Bodování Arény očekává právě dva hráče.');
    }

    const deltas = attempts.map((attempt) => {
      if (!attempt || !attempt.answered) return 0;
      return attempt.correct ? 0 : -5;
    });

    const correctIndexes = attempts
      .map((attempt, index) => ({ attempt, index }))
      .filter(({ attempt }) => attempt && attempt.answered && attempt.correct)
      .map(({ index }) => index);

    if (mode === 'classic') {
      correctIndexes.forEach((index) => {
        deltas[index] = 10;
      });
      return deltas;
    }

    if (correctIndexes.length === 1) {
      deltas[correctIndexes[0]] = 15;
      return deltas;
    }

    if (correctIndexes.length === 2) {
      const firstTime = Number(attempts[0].responseTime);
      const secondTime = Number(attempts[1].responseTime);
      if (Math.abs(firstTime - secondTime) <= TIE_TOLERANCE_MS) {
        deltas[0] = 15;
        deltas[1] = 15;
      } else if (firstTime < secondTime) {
        deltas[0] = 15;
        deltas[1] = 10;
      } else {
        deltas[0] = 10;
        deltas[1] = 15;
      }
    }

    return deltas;
  }

  window.ArenaScoring = Object.freeze({ calculate, TIE_TOLERANCE_MS });
})();
