const tidy = (value) => String(value ?? '').trim().toLowerCase().replace(/[.\s]+$/, '');
const withoutLetter = (value) => tidy(value).replace(/^\(?[a-z][).:]\s+/, '');

// Models return options as a list or as {"A": "…"}. Anything without a real choice is dropped.
export function readQuiz(list) {
  if (!Array.isArray(list)) return [];
  return list
    .map((item) => ({
      question: String(item?.question ?? '').trim(),
      options: (Array.isArray(item?.options) ? item.options : Object.values(item?.options ?? {})).map(String),
      answer: item?.answer,
    }))
    .filter(({ question, options }) => question && options.length > 1)
    .map((item) => ({ ...item, correct: correctOption(item) }));
}

// The answer should repeat an option, but it can also arrive as "B" or "B) Paris".
export function correctOption({ options, answer }) {
  const exact = options.findIndex((option) => tidy(option) === tidy(answer));
  if (exact >= 0) return exact;
  const bare = options.findIndex((option) => withoutLetter(option) === withoutLetter(answer));
  if (bare >= 0) return bare;
  const letter = /^\(?([a-z])[).:]?$/.exec(tidy(answer))?.[1];
  const index = letter ? letter.charCodeAt(0) - 97 : -1;
  return index < options.length ? index : -1;
}

export function gradeQuiz(questions, picks) {
  const marked = questions.filter(({ correct }) => correct >= 0);
  const right = questions.filter(({ correct }, index) => correct >= 0 && picks[index] === correct).length;
  // School marks are out of 20, to the nearest half point.
  const grade = marked.length ? Math.round((right / marked.length) * 40) / 2 : null;
  return { right, total: marked.length, unmarked: questions.length - marked.length, grade };
}

export function remark(grade) {
  if (grade >= 16) return 'Excellent work.';
  if (grade >= 14) return 'Good work.';
  if (grade >= 10) return 'Passed. Look at the red marks once more.';
  return 'Read your sources again, then have another go.';
}
