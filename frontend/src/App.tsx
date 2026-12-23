import { X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from './api';
import { Ask } from './components/Ask';
import { Briefing } from './components/Briefing';
import { CitingContext } from './components/citing';
import { Header } from './components/Header';
import { Pictures } from './components/Pictures';
import { Quiz } from './components/Quiz';
import { Reader } from './components/Reader';
import { sections, type SectionId } from './components/sections';
import { Sources } from './components/Sources';
import { Welcome } from './components/Welcome';
import { demo, setupGuide } from './demo';
import type { Place } from './types';
import { useNotebook } from './useNotebook';

const panels = { questions: Ask, briefing: Briefing, quiz: Quiz, pictures: Pictures };
const carriesFiles = (event: React.DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files');

export default function App() {
  const [section, setSection] = useState<SectionId>('questions');
  const [error, setError] = useState('');
  const [place, setPlace] = useState<Place | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const picker = useRef<HTMLInputElement>(null);

  const show = useCallback((failure: Error | null) => setError(failure ? failure.message : ''), []);
  const notebook = useNotebook(show);
  const { sources, tones, restoring, adding, news, sample, add, forget, leaveSample } = notebook;
  const busy = restoring || adding !== null;
  const source = place && sources.find(({ id }) => id === place.sourceId);

  // Every panel reports here. A 410 means that the server has let the notebook go.
  const report = useCallback((failure: Error | null) => {
    if (failure instanceof ApiError && failure.status === 410) forget();
    show(failure);
  }, [forget, show]);

  const open = useCallback((next: Place) => {
    setPlace(next);
    setRailOpen(false);
  }, []);

  const citing = useMemo(() => ({
    tones, open, numbers: Object.fromEntries(sources.map(({ id }, index) => [id, index + 1])),
  }), [tones, sources, open]);

  const go = (id: SectionId) => {
    setSection(id);
    setError('');
  };

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (railOpen) setRailOpen(false);
      else setPlace(null);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [railOpen]);

  const addFiles = (files: File[]) => {
    if (busy || demo || !files.length) return;
    if (sample) setPlace(null);
    void add(files);
  };

  const followDrag = (step: number) => (event: React.DragEvent) => {
    if (demo || !carriesFiles(event)) return;
    depth.current = Math.max(0, depth.current + step);
    setDragging(depth.current > 0);
  };

  const choose = () => picker.current?.click();
  const welcome = !sources.length && !restoring;

  return (
    <CitingContext value={citing}>
      <title>{notebook.name && !welcome ? `${notebook.name} · NotebookCW` : 'NotebookCW'}</title>
      <div
        className="drop-area"
        onDragEnter={followDrag(1)}
        onDragLeave={followDrag(-1)}
        onDragOver={(event) => carriesFiles(event) && event.preventDefault()}
        onDrop={(event) => {
          if (!carriesFiles(event)) return;
          event.preventDefault();
          depth.current = 0;
          setDragging(false);
          addFiles(Array.from(event.dataTransfer.files));
        }}
      >
        <input
          ref={picker}
          type="file"
          accept=".pdf,application/pdf"
          multiple
          hidden
          data-testid="picker"
          onChange={(event) => {
            const files = Array.from(event.target.files ?? []);
            event.target.value = '';
            addFiles(files);
          }}
        />

        {error && (
          <div className="notice" role="alert">
            <p>{error}</p>
            <button type="button" className="icon-button" aria-label="Dismiss" onClick={() => setError('')}><X aria-hidden="true" size={18} /></button>
          </div>
        )}

        {welcome ? <Welcome notebook={notebook} busy={busy} onChoose={choose} /> : (
          <div className={`app${source ? ' is-reading' : ''}${railOpen ? ' is-rail-open' : ''}`}>
            <Header notebook={notebook} section={section} railOpen={railOpen} onSection={go} onRail={() => setRailOpen((state) => !state)} />
            <Sources notebook={notebook} busy={busy} reading={place} onOpen={open} onChoose={choose} />
            <button type="button" className="backdrop" tabIndex={-1} aria-label="Close" onClick={() => { setRailOpen(false); setPlace(null); }} />
            <main>
              {sample && (
                <p className="sample-bar">
                  <span>Sample notebook. Its answers were written in advance.</span>
                  {demo
                    ? <a className="link" href={setupGuide}>Run it with your PDFs</a>
                    : <button type="button" className="link" onClick={() => { setPlace(null); leaveSample(); }}>Leave it</button>}
                </p>
              )}
              {sections.map(({ id }) => {
                const Panel = panels[id];
                return (
                  <section key={id} className={`panel panel-${id}`} role="tabpanel" id={`page-${id}`} aria-labelledby={`tab-${id}`} hidden={section !== id}>
                    <Panel notebook={notebook} busy={busy} shown={section === id} onReport={report} />
                  </section>
                );
              })}
            </main>
            {place && source && (
              <Reader
                key={source.id}
                place={place}
                source={source}
                number={sources.indexOf(source) + 1}
                tone={tones[source.id]}
                onTurn={(page) => setPlace({ sourceId: source.id, page })}
                onClose={() => setPlace(null)}
              />
            )}
          </div>
        )}

        {dragging && <p className="drop-hint">Drop your PDFs to add them</p>}
        <p className="unseen" role="status">{news}</p>
      </div>
    </CitingContext>
  );
}
