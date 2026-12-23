export interface Citation {
  source: number;
  page: number;
  /** The sentence that the citation supports, without Markdown. */
  claim: string;
}

const marker = /\s*\[(\d{1,2}):(\d{1,4})\]/g;
const plain = (text: string) => text.replace(marker, '').replace(/[*_`#>|]/g, ' ').replace(/^[\s,;:]*(?:[-+]|\d+[.)])?\s+/, '').replace(/\s+/g, ' ').trim().replace(/\s*[.,;:!?]+$/, '');

// The words that a marker supports: back to the last full stop, table cell or line break,
// or to the citation before it when a sentence carries several.
function claimBefore(text: string, end: number) {
  let start = Math.max(text.lastIndexOf('\n', end - 1), text.lastIndexOf('|', end - 1)) + 1;
  const line = text.slice(start, end).replace(marker, (match) => '\u2060'.repeat(match.length)).replace(/[.!?\s]+$/, '');
  const stops = [...line.matchAll(/[.!?]["”’)*_\u2060]*\s+(?=[\p{Lu}\p{N}"“(*_])/gu)];
  const stop = stops.at(-1);
  if (stop) start += stop.index + stop[0].length;
  const sentence = text.slice(start, end);
  const earlier = [...sentence.matchAll(marker)].at(-1);
  const rest = earlier ? sentence.slice(earlier.index + earlier[0].length) : '';
  return plain((rest.match(/[\p{L}\p{N}]+/gu) ?? []).length > 3 ? rest : sentence);
}

/** Turns [2:4] into a link that Markdown keeps in place, and lists what each link cites. */
export function readCitations(reply: string) {
  const citations: Citation[] = [];
  // The full stop goes before the page number, so that it never starts a line of its own.
  const text = reply.replace(/((?:\s*\[\d{1,2}:\d{1,4}\])+)([.,;:!?]+)/g, '$2$1');
  const markdown = text.replace(marker, (_match, source: string, page: string, offset: number) => {
    citations.push({ source: Number(source), page: Number(page), claim: claimBefore(text, offset) });
    return `\u2060[${source}:${page}](#cite-${citations.length - 1})`;
  });
  return { markdown, citations };
}

/** The pages that a text cites, grouped by source and in reading order. */
export function countEvidence(citations: Citation[]) {
  const pages = new Map<number, Set<number>>();
  for (const { source, page } of citations) pages.set(source, (pages.get(source) ?? new Set()).add(page));
  return [...pages].sort(([a], [b]) => a - b).map(([source, set]) => ({ source, pages: [...set].sort((a, b) => a - b) }));
}

/** The text as someone would paste it: page numbers in words instead of markers. */
export function withWrittenCitations(text: string, sources: { fileName: string }[]) {
  return text.replace(/(?:\s*\[\d{1,2}:\d{1,4}\])+/g, (group) => {
    const places = [...group.matchAll(/\[(\d+):(\d+)\]/g)]
      .map(([, source, page]) => `${titleOf(sources[Number(source) - 1]?.fileName ?? 'source')}, p. ${page}`);
    return ` (${places.join('; ')})`;
  });
}

export const titleOf = (fileName: string) => fileName.replace(/\.pdf$/i, '');
