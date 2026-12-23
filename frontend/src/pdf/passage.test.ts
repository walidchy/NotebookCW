import { expect, test } from 'vitest';
import { boxesFor } from './document';
import { findPassage } from './passage';

const page = 'Passes\nA pass begins when the satellite rises. Most passes are short. The longest pass lasts 12 minutes at 500 km. Point the antenna early.';
const found = (claim: string) => {
  const range = findPassage(page, claim);
  return range && page.slice(range.start, range.end);
};

test('the closest sentence is found by its rarer words and numbers', () => {
  expect(found('The longest pass takes 12 minutes')).toBe('The longest pass lasts 12 minutes at 500 km.');
  expect(found('You should point the antenna early')).toBe('Point the antenna early.');
});

test('a claim that nothing on the page supports finds nothing', () => {
  expect(found('Solar panels need cleaning')).toBeNull();
  expect(found('The pass')).toBeNull();
  expect(found('')).toBeNull();
});

test('a passage over two lines gives one box for each line', () => {
  const line = (start: number, words: string, top: number) => ({ start, end: start + words.length, words, family: 'serif', left: 0.1, top, width: 0.4, height: 0.02 });
  const sheet = { text: 'one two three four', pieces: [line(0, 'one two', 0.1), line(8, 'three four', 0.13)] };
  const boxes = boxesFor(sheet, { start: 4, end: 13 });
  expect(boxes.map(({ top }) => top)).toEqual([0.1, 0.13]);
  expect(boxes[0].left).toBeGreaterThan(0.1);
  expect(boxes[1].left).toBe(0.1);
  expect(boxes[1].width).toBeLessThan(0.4);
});
