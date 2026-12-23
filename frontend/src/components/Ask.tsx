import { ArrowUp, CornerDownRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useKept } from '../keep';
import { sampleAnswers } from '../sample/study';
import { readCitations, withWrittenCitations } from '../text/citations';
import type { Answer } from '../types';
import type { PanelProps } from './panel';
import { Cited, Evidence } from './Cited';
import { CopyButton, Reading } from './Parts';

interface Entry { question: string; reply?: Answer }

const single = ['Summarize the main argument', 'What are the key findings?', 'Explain the hardest idea in simple words'];
const several = ['What do these sources agree on?', 'Where do they differ?', 'Summarize each source in two sentences'];

function Reply({ reply }: { reply: Answer }) {
  const { citations } = useMemo(() => readCitations(reply.answer), [reply.answer]);
  const { pages, of } = reply.read;
  return (
    <>
      <Cited text={reply.answer} sources={reply.sources} />
      <footer>
        <Evidence citations={citations} sources={reply.sources} />
        <p>
          <span>Read {pages === of ? `all ${of} pages` : `${pages} of ${of} pages`}</span>
          <CopyButton text={withWrittenCitations(reply.answer, reply.sources)} label="Copy" />
        </p>
      </footer>
    </>
  );
}

export function Ask({ notebook, busy, shown, onReport }: PanelProps) {
  const { sources, sample, study } = notebook;
  const [entries, setEntries] = useKept<Entry[]>('questions', [], (kept) => kept.filter(({ reply }) => reply));
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const newest = useRef<HTMLElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const ready = sources.length > 0;

  const asked = new Set(entries.map(({ question }) => question));
  const suggestions = sample ? Object.keys(sampleAnswers).filter((question) => !asked.has(question)) : entries.length ? [] : sources.length > 1 ? several : single;

  // The question stays in view while its answer grows below it.
  useEffect(() => {
    if (entries.length) newest.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [entries.length]);

  useEffect(() => {
    if (shown && ready) field.current?.focus({ preventScroll: true });
  }, [shown, ready]);

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || !ready || waiting || busy) return;
    onReport(null);
    setDraft('');
    setEntries((all) => [...all, { question }]);
    setWaiting(true);
    try {
      const history = entries.flatMap(({ question, reply }) => (reply ? [{ question, answer: reply.answer }] : [])).slice(-3);
      const reply = await study.ask(question, history);
      setEntries((all) => [...all.slice(0, -1), { question, reply }]);
    } catch (error) {
      setEntries((all) => all.slice(0, -1));
      setDraft((current) => current || question);
      onReport(error as Error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="ask">
      <div className="scroll">
        <div className="column">
          {!entries.length && (
            <header className="opening">
              <h2>What do you want to know?</h2>
              <p>Every statement in an answer names the page it comes from. Select a page number to read the passage.</p>
            </header>
          )}
          <div aria-live="polite">
            {entries.map(({ question, reply }, index) => (
              <article className="entry" key={index} ref={index === entries.length - 1 ? newest : null}>
                <h3 dir="auto"><span className="unseen">You asked: </span>{question}</h3>
                {reply ? <Reply reply={reply} /> : <Reading>{`Reading ${sources.length === 1 ? 'your PDF' : `your ${sources.length} PDFs`}`}</Reading>}
              </article>
            ))}
          </div>
          {!waiting && suggestions.length > 0 && (
            <ul className="suggestions" aria-label="Suggested questions">
              {suggestions.map((question) => (
                <li key={question}>
                  <button type="button" disabled={busy} onClick={() => ask(question)}><CornerDownRight aria-hidden="true" size={17} />{question}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <form className="composer" onSubmit={(event) => { event.preventDefault(); void ask(draft); }}>
        <div className="composer-field">
          <textarea
            ref={field}
            rows={1}
            dir="auto"
            aria-label="Question about your PDFs"
            placeholder={sample ? 'Choose a question above' : 'Ask about your PDFs'}
            value={draft}
            disabled={!ready}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
              event.preventDefault();
              void ask(draft);
            }}
          />
          <button type="submit" className="primary send" aria-label="Send question" disabled={!ready || !draft.trim() || waiting || busy}>
            <ArrowUp aria-hidden="true" size={20} />
          </button>
        </div>
      </form>
    </div>
  );
}
