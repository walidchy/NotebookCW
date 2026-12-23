import { ChevronLeft, ChevronRight, ExternalLink, X } from 'lucide-react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useEffect, useRef, useState } from 'react';
import { getFile } from '../files';
import { boxesFor, drawPage, type Box } from '../pdf/document';
import { findPassage } from '../pdf/passage';
import { pageText, pdfOf, serverPages } from '../pdf/shelf';
import { titleOf } from '../text/citations';
import type { Place, Source } from '../types';
import { toneClass } from './citing';

function useWidth(element: React.RefObject<HTMLElement | null>) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    if (!element.current) return undefined;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [element]);
  return width;
}

type Highlight = Box[] | 'none' | null;

/** One page of the PDF with the cited passage marked in the colour of its source. */
function Sheet({ pdf, place }: { pdf: PDFDocumentProxy; place: Place }) {
  const { sourceId, page: number, claim } = place;
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef<HTMLElement>(null);
  const [shape, setShape] = useState(Math.SQRT2);
  const [drawn, setDrawn] = useState(false);
  const [highlight, setHighlight] = useState<Highlight>(null);
  const width = useWidth(frame);

  useEffect(() => {
    if (!width || !canvas.current) return undefined;
    const controller = new AbortController();
    const target = canvas.current;
    void (async () => {
      const page = await pdf.getPage(number);
      const { width: w, height: h } = page.getViewport({ scale: 1 });
      if (controller.signal.aborted) return;
      setShape(h / w);
      await drawPage(page, target, width, controller.signal);
      if (!controller.signal.aborted) setDrawn(true);
    })().catch(() => undefined); // A page turned before it was drawn is cancelled.
    return () => controller.abort();
  }, [pdf, number, width]);

  useEffect(() => {
    if (!claim) return undefined;
    let left = false;
    pageText(sourceId, number)
      .then((page) => {
        const range = findPassage(page.text, claim);
        if (!left) setHighlight(range ? boxesFor(page, range) : 'none');
      })
      .catch(() => { if (!left) setHighlight('none'); });
    return () => { left = true; };
  }, [sourceId, number, claim]);

  useEffect(() => {
    if (drawn && Array.isArray(highlight)) first.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [drawn, highlight]);

  return (
    <>
      {highlight === 'none' && <p className="reader-note">No sentence on this page is close to the statement. Check it before you rely on it.</p>}
      <div className={`sheet${drawn ? ' is-drawn' : ''}`} ref={frame} style={{ aspectRatio: `1 / ${shape}` }}>
        <canvas ref={canvas} role="img" aria-label={`Page ${number}`} />
        {drawn && Array.isArray(highlight) && highlight.map((box, index) => (
          <mark
            key={index}
            ref={index ? undefined : first}
            style={{ left: `${box.left * 100}%`, top: `${box.top * 100}%`, width: `${box.width * 100}%`, height: `${box.height * 100}%`, '--line': index } as React.CSSProperties}
          />
        ))}
      </div>
    </>
  );
}

/** Shown when the PDF is no longer in this browser: the text that the server read from it. */
function PlainPage({ text, claim }: { text: string; claim?: string }) {
  const range = claim ? findPassage(text, claim) : null;
  return (
    <>
      <p className="reader-note">This browser no longer has the PDF, so you see its text.</p>
      <div className="sheet plain" dir="auto">
        {range ? <>{text.slice(0, range.start)}<mark>{text.slice(range.start, range.end)}</mark>{text.slice(range.end)}</> : text || 'This page has no text.'}
      </div>
    </>
  );
}

interface Props { place: Place; source: Source; number: number; tone: number; onTurn(page: number): void; onClose(): void }

export function Reader({ place, source, number, tone, onTurn, onClose }: Props) {
  const [content, setContent] = useState<{ pdf: PDFDocumentProxy } | { pages: string[] } | null>(null);
  const [failure, setFailure] = useState('');
  const title = titleOf(source.fileName);
  const { page } = place;

  useEffect(() => {
    let left = false;
    pdfOf(source.id)
      .then(async (pdf) => (pdf ? { pdf } : { pages: await serverPages(source.id) }))
      .then((loaded) => { if (!left) setContent(loaded); })
      .catch((error: Error) => { if (!left) setFailure(error.message || 'This PDF could not be opened.'); });
    return () => { left = true; };
  }, [source.id]);

  const openFile = async () => {
    const file = await getFile(source.id);
    if (!file) return;
    const address = URL.createObjectURL(new Blob([file], { type: 'application/pdf' }));
    window.open(`${address}#page=${page}`, '_blank', 'noopener');
    window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
  };

  return (
    <aside className={`reader ${toneClass(tone)}`} aria-label={`Reader: ${title}`}>
      <header>
        <b className="number">{number}</b>
        <h2 dir="auto" title={title}>{title}</h2>
        {content && 'pdf' in content && (
          <button type="button" className="icon-button" aria-label="Open the PDF in a new tab" title="Open the PDF" onClick={openFile}><ExternalLink aria-hidden="true" size={17} /></button>
        )}
        <button type="button" className="icon-button" aria-label="Close the reader" title="Close" onClick={onClose}><X aria-hidden="true" size={19} /></button>
      </header>
      <div className="reader-body" tabIndex={0} role="group" aria-label={`${title}, page ${page}`}>
        {failure && <p className="reader-note" role="alert">{failure}</p>}
        {!content && !failure && <div className="sheet is-waiting" role="status"><span className="unseen">Opening the PDF</span></div>}
        {content && 'pdf' in content && <Sheet key={`${page}-${place.claim}`} pdf={content.pdf} place={place} />}
        {content && 'pages' in content && <PlainPage text={content.pages[page - 1] ?? ''} claim={place.claim} />}
      </div>
      <nav aria-label="Pages">
        <button type="button" className="icon-button" aria-label="Previous page" disabled={page <= 1} onClick={() => onTurn(page - 1)}><ChevronLeft aria-hidden="true" size={19} /></button>
        <span aria-live="polite">Page {page} of {source.pages}</span>
        <button type="button" className="icon-button" aria-label="Next page" disabled={page >= source.pages} onClick={() => onTurn(page + 1)}><ChevronRight aria-hidden="true" size={19} /></button>
      </nav>
    </aside>
  );
}
