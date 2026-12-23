import { expect, test } from 'vitest';
import { countEvidence, readCitations, withWrittenCitations } from './citations';

const claims = (text: string) => readCitations(text).citations.map(({ source, page, claim }) => [source, page, claim]);

test('a citation becomes a link and remembers the sentence it supports', () => {
  const { markdown, citations } = readCitations('It is **short** [1:2]. It starts late [2:11].');
  expect(markdown).toBe('It is **short**.\u2060[1:2](#cite-0) It starts late.\u2060[2:11](#cite-1)');
  expect(citations).toEqual([
    { source: 1, page: 2, claim: 'It is short' },
    { source: 2, page: 11, claim: 'It starts late' },
  ]);
});

test('lists, tables and neighbouring citations keep their own claims', () => {
  expect(claims('Intro.\n\n1. **Monday:** read once [2:4].')).toEqual([[2, 4, 'Monday: read once']]);
  expect(claims('| Why | Recall shows a gap [1:3] | Effort helps [2:2] |')).toEqual([[1, 3, 'Recall shows a gap'], [2, 2, 'Effort helps']]);
  expect(claims('Both agree on this point [1:1] [2:1].')).toEqual([[1, 1, 'Both agree on this point'], [2, 1, 'Both agree on this point']]);
  expect(claims('Recall strengthens it [1:1], and the same time is worth more [2:2].')).toEqual([[1, 1, 'Recall strengthens it'], [2, 2, 'and the same time is worth more']]);
});

test('evidence is grouped by source and copied text names its pages', () => {
  const { citations } = readCitations('A [2:4]. B [1:3]. C [2:1] [2:4].');
  expect(countEvidence(citations)).toEqual([{ source: 1, pages: [3] }, { source: 2, pages: [1, 4] }]);
  expect(withWrittenCitations('Short [1:2] [1:3].', [{ fileName: 'Orbits.pdf' }])).toBe('Short (Orbits, p. 2; Orbits, p. 3).');
});
