import type { QuizQuestion } from './types';

export type Picks = Record<number, number>;

export function gradeQuiz(questions: QuizQuestion[], picks: Picks) {
  const right = questions.filter(({ correct }, index) => picks[index] === correct).length;
  // School marks are out of 20, to the nearest half point.
  const grade = questions.length ? Math.round((right / questions.length) * 40) / 2 : 0;
  return { right, total: questions.length, grade };
}

export function remark(grade: number) {
  if (grade === 20) return 'Everything right. Come back to these questions in a few days.';
  if (grade >= 16) return 'Very good. Check what is left in the source.';
  if (grade >= 12) return 'Good. The wrong answers show you what to read next.';
  if (grade >= 10) return 'Passed. Read the marked pages, then try again.';
  return 'Read the marked pages first, then try again.';
}
