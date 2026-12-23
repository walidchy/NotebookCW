import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Markdown, { type Components } from 'react-markdown';
import gfm from 'remark-gfm';
import { quoteFor } from '../pdf/shelf';
import { countEvidence, readCitations, titleOf, type Citation as CitationData } from '../text/citations';
import type { CitedSource } from '../types';
import { toneClass, useCiting } from './citing';

type Quote = { state: 'loading' | 'none' } | { state: 'found'; text: string };

function Citation({ source, page, claim }: { source: CitedSource; page: number; claim: string }) {
  const { tones, numbers, open } = useCiting();
  const [quote, setQuote] = useState<Quote>({ state: 'loading' });
  const [spot, setSpot] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const chip = useRef<HTMLButtonElement>(null);
  const timer = useRef(0);
  const card = useId();
  const gone = !(source.id in tones);
  const title = titleOf(source.fileName);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const show = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const box = chip.current?.getBoundingClientRect();
      if (!box) return;
      const above = box.top > window.innerHeight * 0.45;
      setSpot({ left: Math.max(12, Math.min(window.innerWidth - 352, box.left - 24)), top: above ? box.top - 10 : box.bottom + 10, above });
      if (gone || quote.state === 'found') return;
      quoteFor({ sourceId: source.id, page, claim })
        .then((text) => setQuote(text ? { state: 'found', text } : { state: 'none' }))
        .catch(() => setQuote({ state: 'none' }));
    }, 140);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setSpot(null);
  };

  return (
    <>
      <button
        ref={chip}
        type="button"
        className={`cite ${toneClass(tones[source.id])}`}
        aria-label={gone ? `${title}, page ${page}. This source was removed.` : `Open ${title}, page ${page}`}
        aria-describedby={spot ? card : undefined}
        aria-disabled={gone}
        onPointerEnter={(event) => event.pointerType === 'mouse' && show()}
        onPointerLeave={hide}
        onFocus={(event) => event.currentTarget.matches(':focus-visible') && show()}
        onBlur={hide}
        onKeyDown={(event) => event.key === 'Escape' && hide()}
        onClick={() => {
          hide();
          if (!gone) open({ sourceId: source.id, page, claim });
        }}
      >
        <b>{numbers[source.id] ?? '–'}</b>p. {page}
      </button>
      {spot && createPortal(
        <div id={card} role="tooltip" className={`quote-card ${toneClass(tones[source.id])}${spot.above ? ' is-above' : ''}`} style={{ left: spot.left, top: spot.top }}>
          <p className="quote-source"><b>{numbers[source.id] ?? '–'}</b>{title}, page {page}</p>
          {gone && <p>This source is no longer in the notebook.</p>}
          {!gone && quote.state === 'loading' && <p className="quote-wait"><i /><i /></p>}
          {quote.state === 'found' && <blockquote>{quote.text}</blockquote>}
          {!gone && quote.state === 'none' && <p>No sentence on this page is close to this statement. Check it before you rely on it.</p>}
        </div>,
        document.body,
      )}
    </>
  );
}

function useParts(text: string, sources: CitedSource[], inline: boolean) {
  return useMemo(() => {
    const { markdown, citations } = readCitations(text);
    const components: Components = {
      a: ({ href, children }) => {
        const index = /^#cite-(\d+)$/.exec(href ?? '')?.[1];
        const citation = index === undefined ? undefined : citations[Number(index)];
        const source = citation && sources[citation.source - 1];
        if (citation) return source ? <Citation source={source} page={citation.page} claim={citation.claim} /> : null;
        return <a href={href} target="_blank" rel="noreferrer">{children}</a>;
      },
      table: ({ children }) => <div className="table-scroll" tabIndex={0} role="group" aria-label="Table"><table>{children}</table></div>,
      ...(inline && { p: ({ children }) => <Fragment>{children}</Fragment> }),
    };
    return { markdown, citations, components };
  }, [text, sources, inline]);
}

/** Markdown whose citations open the page they name. */
export function Cited({ text, sources, inline = false }: { text: string; sources: CitedSource[]; inline?: boolean }) {
  const { markdown, components } = useParts(text, sources, inline);
  const body = <Markdown remarkPlugins={[gfm]} components={components}>{markdown}</Markdown>;
  return inline ? body : <div className="prose" dir="auto">{body}</div>;
}

/** The pages an answer rests on, one row of page numbers for each source. */
export function Evidence({ citations, sources }: { citations: CitationData[]; sources: CitedSource[] }) {
  const { tones, numbers, open } = useCiting();
  const used = countEvidence(citations).filter(({ source }) => sources[source - 1]);
  if (!used.length) return <p className="evidence is-missing">This answer names no page. Check it in your sources.</p>;
  return (
    <ul className="evidence" aria-label="Pages this answer rests on">
      {used.map(({ source, pages }) => {
        const { id, fileName } = sources[source - 1];
        return (
          <li key={id} className={toneClass(tones[id])}>
            <b>{numbers[id] ?? '–'}</b>
            <span>{titleOf(fileName)}</span>
            {pages.map((page) => (
              <button key={page} type="button" disabled={!(id in tones)} aria-label={`Open ${titleOf(fileName)}, page ${page}`} onClick={() => open({ sourceId: id, page })}>{page}</button>
            ))}
          </li>
        );
      })}
    </ul>
  );
}
