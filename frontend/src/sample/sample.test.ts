// @vitest-environment node
import { readFileSync } from 'node:fs';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { beforeAll, expect, test } from 'vitest';
import { boxesFor, readPage, type PageText } from '../pdf/document';
import { findPassage } from '../pdf/passage';
import { readCitations } from '../text/citations';
import { sampleAnswers, sampleBriefing, sampleQuiz } from './study';

const books: PageText[][] = [];

beforeAll(async () => {
  for (const name of ['testing-effect', 'spacing-and-forgetting']) {
    const data = new Uint8Array(readFileSync(new URL(`./${name}.pdf`, import.meta.url)));
    const pdf = await getDocument({ data, verbosity: 0 }).promise;
    const pages = [];
    for (let number = 1; number <= pdf.numPages; number++) pages.push(await readPage(await pdf.getPage(number)));
    books.push(pages);
    await pdf.loadingTask.destroy();
  }
});

const passageFor = (source: number, page: number, claim: string) => {
  const sheet = books[source - 1][page - 1];
  const range = findPassage(sheet.text, claim);
  return range && { text: sheet.text.slice(range.start, range.end), boxes: boxesFor(sheet, range) };
};

test('every citation in the sample notebook leads to a sentence on its page', () => {
  const texts = [
    ...Object.values(sampleAnswers), sampleBriefing.summary,
    ...sampleBriefing.points.map(({ text }) => text), ...sampleBriefing.terms.map(({ meaning }) => meaning),
  ];
  const citations = texts.flatMap((text) => readCitations(text).citations);
  expect(citations.length).toBeGreaterThan(30);
  for (const { source, page, claim } of citations) {
    const passage = passageFor(source, page, claim);
    expect(passage, `[${source}:${page}] ${claim}`).not.toBeNull();
    expect(passage!.boxes.length).toBeGreaterThan(0);
    for (const box of passage!.boxes) {
      expect(box.left).toBeGreaterThan(0);
      expect(box.left + box.width).toBeLessThanOrEqual(1);
    }
    if (process.env.SHOW_PASSAGES) console.log(`[${source}:${page}] ${claim}\n      → ${passage!.text.replace(/\n/g, ' / ')} (${passage!.boxes.length})`);
  }
});

test('every quiz answer in the sample notebook is supported by its page', () => {
  for (const { question, options, correct, why, source, page } of sampleQuiz) {
    expect(options[correct]).toBeTruthy();
    const passage = passageFor(source!, page!, why);
    expect(passage, question).not.toBeNull();
    if (process.env.SHOW_PASSAGES) console.log(`[${source}:${page}] ${why}\n      → ${passage!.text}`);
  }
});

test('words that a line break divides are joined again', () => {
  expect(books[0][1].text).toContain('asked 180 students to learn short science passages of about 250 words.');
  expect(books[0][2].text).toMatch(/Why rereading feels better\n/);
});
