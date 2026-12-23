import React, { useCallback, useRef, useState } from 'react';
import { BookOpenText, Image, ListChecks, PenLine, X } from 'lucide-react';
import Cover from './components/Cover';
import Questions from './components/Questions';
import Briefing from './components/Briefing';
import Quiz from './components/Quiz';
import Pictures from './components/Pictures';
import { useSources } from './useSources';

const sections = [
  { id: 'questions', label: 'Questions', Icon: PenLine, Page: Questions },
  { id: 'briefing', label: 'Briefing', Icon: BookOpenText, Page: Briefing },
  { id: 'quiz', label: 'Quiz', Icon: ListChecks, Page: Quiz },
  { id: 'pictures', label: 'Pictures', Icon: Image, Page: Pictures },
];

const carriesFiles = (event) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

function App() {
  const [section, setSection] = useState('questions');
  const [error, setError] = useState('');
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const picker = useRef(null);
  const tabs = useRef({});
  const notebook = useSources(setError);
  const { sources, restoring, adding, news, add, forget } = notebook;
  const busy = restoring || Boolean(adding);

  // Panels report every failure here. A 410 means the server has let the notebook go.
  const report = useCallback((failure) => {
    if (failure?.status === 410) forget();
    setError(failure ? failure.message : '');
  }, [forget]);

  const open = (id) => {
    setSection(id);
    setError('');
  };

  const moveBetweenTabs = (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = sections.findIndex(({ id }) => id === section);
    const next = sections[(index + step + sections.length) % sections.length].id;
    open(next);
    tabs.current[next].focus();
  };

  const drop = (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    if (!busy) add(Array.from(event.dataTransfer.files));
  };

  const followDrag = (step) => (event) => {
    if (!carriesFiles(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current + step);
    setDragging(dragDepth.current > 0);
  };

  const choose = () => picker.current.click();

  return (
    <div
      className="desk"
      onDragEnter={followDrag(1)}
      onDragLeave={followDrag(-1)}
      onDragOver={(event) => carriesFiles(event) && event.preventDefault()}
      onDrop={drop}
    >
      <input
        ref={picker}
        type="file"
        accept=".pdf,application/pdf"
        multiple
        hidden
        data-testid="picker"
        onChange={(event) => {
          const files = Array.from(event.target.files);
          event.target.value = '';
          if (files.length) add(files);
        }}
      />

      <Cover notebook={notebook} busy={busy} onChoose={choose} />

      <main className="book">
        <div className="tabs" role="tablist" aria-label="Notebook sections" onKeyDown={moveBetweenTabs}>
          {sections.map(({ id, label, Icon }) => (
            <button
              key={id}
              ref={(element) => { tabs.current[id] = element; }}
              className={`tab tab-${id}`}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-controls={`page-${id}`}
              aria-selected={section === id}
              tabIndex={section === id ? 0 : -1}
              onClick={() => open(id)}
            >
              <Icon aria-hidden="true" size={19} />
              {label}
            </button>
          ))}
        </div>

        <div className="paper">
          {error && (
            <div className="notice" role="alert">
              <p>{error}</p>
              <button type="button" className="icon-button" aria-label="Dismiss" onClick={() => setError('')}>
                <X aria-hidden="true" size={18} />
              </button>
            </div>
          )}
          {sections.map(({ id, Page }) => (
            <section
              key={id}
              className={`page page-${id}`}
              role="tabpanel"
              id={`page-${id}`}
              aria-labelledby={`tab-${id}`}
              hidden={section !== id}
            >
              <Page sources={sources} busy={busy} shown={section === id} onChoose={choose} onReport={report} />
            </section>
          ))}
          {dragging && <p className="drop-hint hand">Drop your PDFs here</p>}
        </div>
      </main>

      <p className="unseen" role="status">{news}</p>
    </div>
  );
}

export default App;
