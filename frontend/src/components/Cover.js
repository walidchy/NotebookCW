import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { session } from '../api';
import { maximumSources } from '../useSources';

const subjectKey = 'notebookcw.subject';

function Subject() {
  const [subject, setSubject] = useState(() => session.read(subjectKey));

  return (
    <label className="subject">
      <span>Subject</span>
      <input
        className="hand"
        type="text"
        value={subject}
        maxLength={40}
        placeholder="Name this notebook"
        autoComplete="off"
        onChange={(event) => {
          setSubject(event.target.value);
          session.write(subjectKey, event.target.value);
        }}
      />
    </label>
  );
}

const countPages = (pages) => `${pages} ${pages === 1 ? 'page' : 'pages'}`;

// The outside of the notebook: its label and the PDFs tucked inside.
function Cover({ notebook, busy, onChoose }) {
  const { sources, restoring, adding, remove } = notebook;

  let action = 'Add PDFs';
  if (restoring) action = 'Opening your notebook…';
  else if (adding) action = adding.total > 1 ? `Adding ${adding.index} of ${adding.total}…` : 'Adding your PDF…';

  return (
    <aside className="cover" aria-label="Notebook">
      <div className="label">
        <h1>NotebookCW</h1>
        <Subject />
      </div>

      <section className="sources" aria-labelledby="sources-title">
        <h2 id="sources-title">
          Sources <span>{sources.length} of {maximumSources}</span>
        </h2>
        {sources.length > 0 && (
          <ul>
            {sources.map((source) => (
              <li className="sheet" key={source.id}>
                <strong dir="auto" title={source.fileName}>{source.fileName.replace(/\.pdf$/i, '')}</strong>
                <span className="sheet-pages">{countPages(source.pages)}</span>
                <p dir="auto">{source.opening}</p>
                <button type="button" className="icon-button" disabled={busy} aria-label={`Remove ${source.fileName}`} onClick={() => remove(source)}>
                  <X aria-hidden="true" size={17} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="add" disabled={busy || sources.length >= maximumSources} onClick={onChoose}>
          <Plus aria-hidden="true" size={20} />
          {action}
        </button>
      </section>
    </aside>
  );
}

export default Cover;
