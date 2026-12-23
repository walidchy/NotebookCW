const common = new Set(('a about after again all also an and any are as at be because been before but by can did do does for from had has have how if in into is it its itself just more most no not of on one only or other out over same so than that the their them then there these they this those to too up very was were what when where which while who why will with would you your').split(' '));

// Six letters are enough to match "recall" with "recalled" and "recalling".
const stems = (text: string) => (text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').match(/[\p{L}\p{N}]+/gu) ?? [])
  .filter((word) => !common.has(word))
  .map((word) => (/^\d/.test(word) ? word : word.slice(0, 6)));

export interface Range { start: number; end: number }

const segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'sentence' }) : null;

function sentencesOf(text: string): Range[] {
  const pieces = segmenter
    ? [...segmenter.segment(text)].map(({ segment, index }) => ({ segment, index }))
    : [...text.matchAll(/[^.!?\n]+[.!?]*\s*/g)].map((match) => ({ segment: match[0], index: match.index }));
  return pieces
    .map(({ segment, index }) => {
      const start = index + (segment.length - segment.trimStart().length);
      return { start, end: start + segment.trim().length };
    })
    .filter(({ start, end }) => end > start);
}

/** Finds the sentence on a page that comes closest to a claim, or nothing when no sentence is close. */
export function findPassage(text: string, claim: string): Range | null {
  const claimed = new Set(stems(claim));
  const sentences = sentencesOf(text).map((range) => ({ ...range, stems: new Set(stems(text.slice(range.start, range.end))) }));
  if (!claimed.size || !sentences.length) return null;

  // A word that stands in one sentence says more than a word that stands in all of them. Numbers say most.
  const weight = new Map([...claimed].map((stem) => {
    const holding = sentences.filter((sentence) => sentence.stems.has(stem)).length;
    return [stem, holding ? (/^\d/.test(stem) ? 1.6 : 1) / Math.sqrt(holding) : 0];
  }));
  const shared = (found: Set<string>) => [...claimed].filter((stem) => found.has(stem));
  const value = (list: string[]) => list.reduce((sum, stem) => sum + (weight.get(stem) ?? 0), 0);
  const scored = sentences.map((sentence) => {
    const matches = shared(sentence.stems);
    return { ...sentence, matches, score: value(matches) - 0.05 * (sentence.stems.size - matches.length) };
  });
  const best = scored.reduce((a, b) => (b.score > a.score ? b : a));
  if (best.matches.length < 2) return null;

  // The next sentence belongs to the passage when it adds much of what is still missing.
  const index = scored.indexOf(best);
  const adds = (other?: (typeof scored)[number]) => (other ? value(other.matches.filter((stem) => !best.matches.includes(stem))) : 0);
  const [before, after] = [adds(scored[index - 1]), adds(scored[index + 1])];
  const enough = Math.max(1.1, value(best.matches) * 0.45);
  if (after >= enough && after >= before) return { start: best.start, end: scored[index + 1].end };
  if (before >= enough) return { start: scored[index - 1].start, end: best.end };
  return { start: best.start, end: best.end };
}
