import { FileText, Plus, Trash2 } from 'lucide-react';
import { demo, setupGuide } from '../demo';
import { titleOf } from '../text/citations';
import type { Place } from '../types';
import { maximumSources, type Notebook } from '../useNotebook';
import { toneClass } from './citing';

const countPages = (pages: number) => `${pages} ${pages === 1 ? 'page' : 'pages'}`;

interface Props { notebook: Notebook; busy: boolean; reading: Place | null; onOpen(place: Place): void; onChoose(): void }

/** The PDFs of the notebook. Each one has a number and a colour that every citation repeats. */
export function Sources({ notebook, busy, reading, onOpen, onChoose }: Props) {
  const { sources, tones, covers, adding, restoring, sample, remove } = notebook;

  return (
    <aside className="rail" id="sources" aria-labelledby="sources-title">
      <h2 id="sources-title">Sources <span>{sources.length} of {maximumSources}</span></h2>
      <ol>
        {sources.map((source, index) => (
          <li key={source.id} className={toneClass(tones[source.id])}>
            <button
              type="button"
              className="source"
              aria-current={reading?.sourceId === source.id || undefined}
              aria-label={`Read ${titleOf(source.fileName)}, ${countPages(source.pages)}`}
              onClick={() => onOpen({ sourceId: source.id, page: 1 })}
            >
              <span className="cover">
                {covers[source.id] ? <img src={covers[source.id]} alt="" /> : <FileText aria-hidden="true" size={20} />}
                <b>{index + 1}</b>
              </span>
              <span className="source-text">
                <strong dir="auto">{titleOf(source.fileName)}</strong>
                <small>{countPages(source.pages)}</small>
              </span>
            </button>
            {!sample && (
              <button type="button" className="icon-button remove" disabled={busy} aria-label={`Remove ${source.fileName}`} title="Remove" onClick={() => remove(source)}>
                <Trash2 aria-hidden="true" size={16} />
              </button>
            )}
          </li>
        ))}
        {adding && (
          <li className="is-adding" role="status">
            <span className="source">
              <span className="cover"><FileText aria-hidden="true" size={20} /></span>
              <span className="source-text">
                <strong dir="auto">{titleOf(adding.name)}</strong>
                <small>{adding.total > 1 ? `Reading ${adding.index} of ${adding.total}` : 'Reading the PDF'}</small>
              </span>
            </span>
          </li>
        )}
      </ol>
      {restoring && <p className="rail-note" role="status">Opening your notebook…</p>}
      {demo ? <a className="outlined" href={setupGuide}><Plus aria-hidden="true" size={18} />Use your own PDFs</a> : (
        <button type="button" className="outlined" disabled={busy || (!sample && sources.length >= maximumSources)} onClick={onChoose}>
          <Plus aria-hidden="true" size={18} />
          {sample ? 'Add your own PDFs' : 'Add PDFs'}
        </button>
      )}
      {!sample && <p className="rail-note">Your PDFs stay in this browser. The server keeps their text for one hour.</p>}
    </aside>
  );
}
