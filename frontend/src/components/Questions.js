import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { postJson } from '../api';
import { CopyButton, Title, Waiting, Written } from './Sheet';

const starters = ['Summarize this document', 'What are the key findings?', 'Explain the main topic'];
const comparing = ['Compare these sources', 'What do they agree on?', 'Explain the main topic'];

const ruling = 32; // --line in App.css

function Questions({ sources, busy, shown, onChoose, onReport }) {
  const [entries, setEntries] = useState([]);
  const [draft, setDraft] = useState('');
  const [waiting, setWaiting] = useState(false);
  const newest = useRef(null);
  const field = useRef(null);
  const ready = sources.length > 0;

  // The question stays in view while its answer is written below it.
  useEffect(() => {
    if (entries.length) newest.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
  }, [entries]);

  // The answer line grows by whole ruled lines.
  useEffect(() => {
    const element = field.current;
    if (!element || !shown) return;
    element.style.height = 'auto';
    element.style.height = `${Math.max(1, Math.floor(element.scrollHeight / ruling)) * ruling}px`;
  }, [draft, shown]);

  const ask = async (text) => {
    const question = text.trim();
    if (!question || !ready || waiting || busy) return;
    onReport(null);
    setDraft('');
    setEntries((all) => [...all, { question }]);
    setWaiting(true);
    try {
      const { answer } = await postJson('/chat', { message: question });
      setEntries((all) => [...all.slice(0, -1), { question, answer }]);
    } catch (error) {
      setEntries((all) => all.slice(0, -1));
      setDraft((current) => current || question);
      onReport(error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <>
      <div className="lined scroll" tabIndex={-1}>
        <Title>Questions</Title>

        {!ready && entries.length === 0 && (
          <div className="welcome">
            <p className="hand welcome-line">What are you studying today?</p>
            <div className="print">
              <p>Add your lessons as PDFs. Then ask about them, get a briefing or take a quiz marked out of 20.</p>
              <button type="button" className="primary" disabled={busy} onClick={onChoose}>Choose PDFs</button>
              <p className="aside">Or drop them on this page. Up to eight, 10 MB each, with text you can select.</p>
            </div>
          </div>
        )}

        {ready && entries.length === 0 && (
          <div className="starters">
            <p className="print">Write a question below, or start with one of these.</p>
            <ul>
              {(sources.length > 1 ? comparing : starters).map((starter) => (
                <li key={starter}>
                  <button type="button" className="note hand" disabled={busy || waiting} onClick={() => ask(starter)}>{starter}</button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div aria-live="polite">
          {entries.map(({ question, answer }, index) => (
            <article className="entry" key={index} ref={index === entries.length - 1 ? newest : null}>
              <h3 className="hand asked" dir="auto"><span className="unseen">You asked: </span>{question}</h3>
              {answer === undefined
                ? <Waiting>Reading your sources</Waiting>
                : (
                  <div className="with-margin">
                    <CopyButton text={answer} label="Copy this answer" />
                    <Written>{answer}</Written>
                  </div>
                )}
            </article>
          ))}
        </div>
      </div>

      <form className="composer lined" onSubmit={(event) => { event.preventDefault(); ask(draft); }}>
        <textarea
          ref={field}
          className="hand"
          rows={1}
          dir="auto"
          aria-label="Question about your PDFs"
          placeholder={ready ? 'Write your question' : 'Add a PDF to ask about it'}
          value={draft}
          disabled={!ready}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            ask(draft);
          }}
        />
        <button type="submit" className="primary round" aria-label="Send question" disabled={!ready || !draft.trim() || waiting || busy}>
          <ArrowUp aria-hidden="true" size={22} />
        </button>
      </form>
    </>
  );
}

export default Questions;
