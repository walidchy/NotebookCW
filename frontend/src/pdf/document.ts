import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist';
import type { Range } from './passage';

/** A run of text on the page. Positions are shares of the page, so they hold at every size. */
interface Piece extends Range { words: string; family: string; left: number; top: number; width: number; height: number }
export interface PageText { text: string; pieces: Piece[] }
export interface Box { left: number; top: number; width: number; height: number }

let library: Promise<typeof import('pdfjs-dist')> | undefined;

// The build for older browsers. It is large, so it waits until a PDF is opened.
function loadLibrary() {
  library ??= Promise.all([
    import('pdfjs-dist/legacy/build/pdf.mjs'),
    import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url'),
  ]).then(([pdfjs, worker]) => {
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  });
  library.catch(() => { library = undefined; });
  return library;
}

export async function openPdf(file: Blob): Promise<PDFDocumentProxy> {
  const pdfjs = await loadLibrary();
  return pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
}

export async function drawPage(page: PDFPageProxy, canvas: HTMLCanvasElement, width: number, signal?: AbortSignal) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2.5);
  const viewport = page.getViewport({ scale: (width * ratio) / page.getViewport({ scale: 1 }).width });
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  const task = page.render({ canvas, viewport });
  signal?.addEventListener('abort', () => task.cancel(), { once: true });
  await task.promise;
}

/** A small picture of the first page. */
export async function drawCover(file: Blob, width = 132) {
  const pdf = await openPdf(file);
  try {
    const canvas = document.createElement('canvas');
    const page = await pdf.getPage(1);
    const viewport = page.getViewport({ scale: (width * 2) / page.getViewport({ scale: 1 }).width });
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return canvas.toDataURL('image/webp', 0.86);
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** Reads the text of a page and where every run of it stands. */
export async function readPage(page: PDFPageProxy): Promise<PageText> {
  const viewport = page.getViewport({ scale: 1 });
  const { items, styles } = await page.getTextContent();
  const pieces: Piece[] = [];
  let text = '';
  let last: { bottom: number; height: number } | null = null;
  for (const item of items) {
    if (!('str' in item) || !item.str) continue;
    const height = Math.hypot(item.transform[2], item.transform[3]) || item.height;
    const [x, y] = viewport.convertToViewportPoint(item.transform[4], item.transform[5]);
    if (last && Math.abs(y - last.bottom) > last.height * 0.4) {
      // A heading, a new block or a new column starts a new line. Text that runs on is joined.
      const runsOn = Math.abs(height - last.height) < last.height * 0.08 && y > last.bottom && y - last.bottom < last.height * 1.9;
      if (runsOn && /\p{L}[-\u2010]$/u.test(text) && /^\p{Ll}/u.test(item.str)) {
        text = text.slice(0, -1);
        pieces.at(-1)!.end -= 1;
      } else if (text && !/\s$/.test(text)) text += runsOn ? ' ' : '\n';
    }
    if (item.str.trim()) {
      pieces.push({
        start: text.length, end: text.length + item.str.length, words: item.str, family: styles[item.fontName]?.fontFamily ?? 'serif',
        left: x / viewport.width, top: (y - height * 0.86) / viewport.height,
        width: item.width / viewport.width, height: (height * 1.18) / viewport.height,
      });
    }
    text += item.str;
    last = { bottom: y, height };
  }
  return { text, pieces };
}

let ruler: CanvasRenderingContext2D | null | undefined;

// How far into a run of text a letter stands. Letters differ in width, so they are measured where a canvas exists.
function shareUpTo({ words, family }: Piece, letters: number) {
  if (letters <= 0) return 0;
  if (letters >= words.length) return 1;
  ruler ??= typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
  if (!ruler) return letters / words.length;
  ruler.font = `100px ${family}`;
  return ruler.measureText(words.slice(0, letters)).width / ruler.measureText(words).width;
}

/** One box for every line that a passage touches. */
export function boxesFor({ pieces }: PageText, { start, end }: Range): Box[] {
  const lines: Box[] = [];
  for (const piece of pieces) {
    const from = Math.max(start, piece.start);
    const to = Math.min(end, piece.end);
    if (to <= from) continue;
    const left = piece.left + piece.width * shareUpTo(piece, from - piece.start);
    const right = piece.left + piece.width * (to === piece.end ? 1 : shareUpTo(piece, to - piece.start));
    const line = lines.at(-1);
    if (line && Math.abs(line.top - piece.top) < piece.height * 0.5 && left > line.left) line.width = Math.max(line.left + line.width, right) - line.left;
    else lines.push({ left, top: piece.top, width: right - left, height: piece.height });
  }
  return lines;
}
