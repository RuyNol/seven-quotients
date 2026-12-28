export const YIN_DIMENSION_IDS = Object.freeze(['speed', 'flirt', 'explore', 'care']);
export const YIN_MIN_ANSWERS = 4;

function shuffled(list, random) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createYinQuiz(dimensions, random = Math.random) {
  if (dimensions.length !== YIN_DIMENSION_IDS.length) throw new TypeError('Expected four quiz dimensions');
  const questions = YIN_DIMENSION_IDS.flatMap((dimensionId) => {
    const dimension = dimensions.find(({ id }) => id === dimensionId);
    if (dimension?.items.length !== 6) throw new TypeError(`Expected six items for ${dimensionId}`);
    return dimension.items.map(({ text, choices, points }, index) => {
      if (choices.length !== 4 || points.length !== 4 ||
          !points.every((score) => Number.isInteger(score) && score >= 0 && score <= 3)) {
        throw new TypeError(`Invalid choices for ${dimensionId} ${index + 1}`);
      }
      return {
        id: `${dimensionId}-${index + 1}`,
        dimensionId,
        text,
        choices: shuffled(choices.map((choice, i) => ({ text: choice, points: points[i] })), random),
      };
    });
  });
  return shuffled(questions, random);
}

// Answers map question IDs to the displayed choice index, or to null when explicitly skipped.
export function scoreYinQuiz(questions, answers) {
  const dimensions = YIN_DIMENSION_IDS.map((id) => {
    let answered = 0;
    let skipped = 0;
    let sum = 0;
    let hasZero = false;
    for (const question of questions) {
      if (question.dimensionId !== id) continue;
      const selection = answers.get(question.id);
      if (selection === null) {
        skipped += 1;
      } else if (Number.isInteger(selection) && question.choices[selection]) {
        const { points } = question.choices[selection];
        sum += points;
        answered += 1;
        hasZero ||= points === 0;
      }
    }
    const score = answered >= YIN_MIN_ANSWERS ? sum / (3 * answered) : null;
    return { id, answered, skipped, score, hasZero };
  });
  const styles = dimensions.slice(0, 3);
  const overall = styles.every(({ score }) => score !== null)
    ? styles.reduce((sum, { score }) => sum + score, 0) / styles.length
    : null;
  const answered = dimensions.reduce((sum, dimension) => sum + dimension.answered, 0);
  const skipped = dimensions.reduce((sum, dimension) => sum + dimension.skipped, 0);
  return { answered, skipped, unanswered: questions.length - answered - skipped, overall, dimensions };
}
