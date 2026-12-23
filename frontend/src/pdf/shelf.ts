import type { PDFDocumentProxy } from 'pdfjs-dist';
import { requestApi } from '../api';
import { getFile } from '../files';
import type { Place } from '../types';
import { openPdf, readPage, type PageText } from './document';
import { findPassage } from './passage';

/** PDFs that are open for reading. The three most recent stay open, because citations jump between them. */
const open = new Map<string, Promise<PDFDocumentProxy | null>>();
const texts = new Map<string, Promise<PageText>>();
const fromServer = new Map<string, Promise<string[]>>();

/** The PDF, or null when this browser no longer has the file. */
export function pdfOf(id: string) {
  let pdf = open.get(id);
  if (pdf) open.delete(id);
  else {
    pdf = getFile(id).then((file) => (file ? openPdf(file) : null));
    pdf.catch(() => open.delete(id));
  }
  open.set(id, pdf);
  if (open.size > 3) {
    const [oldest, closing] = open.entries().next().value!;
    open.delete(oldest);
    void closing.then((document) => document?.loadingTask.destroy()).catch(() => undefined);
  }
  return pdf;
}

/** The text that the server read. It stands in when the PDF itself is gone. */
export function serverPages(id: string) {
  let pages = fromServer.get(id);
  if (!pages) {
    pages = requestApi<{ pages: string[] }>(`/sources/${encodeURIComponent(id)}`).then((data) => data.pages);
    pages.catch(() => fromServer.delete(id));
    fromServer.set(id, pages);
  }
  return pages;
}

export function pageText(id: string, page: number) {
  const key = `${id}/${page}`;
  let text = texts.get(key);
  if (!text) {
    text = pdfOf(id).then(async (pdf) => {
      if (pdf) return readPage(await pdf.getPage(page));
      return { text: (await serverPages(id))[page - 1] ?? '', pieces: [] };
    });
    text.catch(() => texts.delete(key));
    texts.set(key, text);
  }
  return text;
}

/** The words of the source behind a citation, or null when no sentence on the page is close. */
export async function quoteFor({ sourceId, page, claim }: Place) {
  const { text } = await pageText(sourceId, page);
  const range = claim ? findPassage(text, claim) : null;
  return range && text.slice(range.start, range.end).replace(/\s+/g, ' ');
}
