import { expect, test } from 'vitest';
import { gradeQuiz, remark } from './quiz';

test('a quiz is marked out of 20, to the nearest half point', () => {
  const questions = Array.from({ length: 3 }, (_, index) => ({ question: `${index}?`, options: ['a', 'b'], correct: 0, why: '' }));
  expect(gradeQuiz(questions, { 0: 0, 1: 1 })).toEqual({ right: 1, total: 3, grade: 6.5 });
  expect(gradeQuiz(questions, { 0: 0, 1: 0, 2: 0 }).grade).toBe(20);
  expect(gradeQuiz(questions, {}).grade).toBe(0);
  expect(new Set([20, 16, 12, 10, 4].map(remark)).size).toBe(5);
});
