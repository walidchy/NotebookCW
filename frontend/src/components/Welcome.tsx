import { FileUp } from 'lucide-react';
import type { Notebook } from '../useNotebook';
import { ThemeButton } from './Header';
import { Mark } from './Mark';
import sheet from '../sample/sheet.webp';
import behind from '../sample/behind.webp';

// Where the cited sentence stands on the page in the picture, in percent.
const passage = [[84.7, 40.4, 3.3], [51.9, 42.2, 37.7], [51.9, 44.1, 35.1], [51.9, 46, 18.4]];

/** The first screen. The picture beside the text is a page of the sample notebook. */
export function Welcome({ notebook, busy, onChoose }: { notebook: Notebook; busy: boolean; onChoose(): void }) {
  const { adding, openSample } = notebook;
  return (
    <div className="welcome">
      <header>
        <p className="brand"><Mark size={32} />NotebookCW</p>
        <ThemeButton />
      </header>
      <main>
        <div className="welcome-text">
          <h1><span>Ask your PDFs.</span> <span>Check every answer.</span></h1>
          <p>Add your lessons and ask about them, get a one-page briefing or take a quiz. Each statement opens the page it comes from, with the passage marked.</p>
          <button type="button" className="dropzone" disabled={busy} onClick={onChoose}>
            <FileUp aria-hidden="true" size={26} />
            <strong>{adding ? `Reading ${adding.name}` : 'Add PDFs'}</strong>
            <span>{adding ? `${adding.index} of ${adding.total}` : 'Or drop them on this page. Up to eight, 10 MB each.'}</span>
          </button>
          <p className="welcome-sample">No PDF at hand? <button type="button" className="link" disabled={busy} onClick={openSample}>Open the sample notebook</button></p>
        </div>
        <div className="welcome-picture" aria-hidden="true">
          <img className="behind" src={behind} width="880" height="1245" alt="" />
          <div className="front tone-1">
            <img src={sheet} width="880" height="1245" alt="" />
            {passage.map(([left, top, width]) => <mark key={top} style={{ left: `${left}%`, top: `${top}%`, width: `${width}%` }} />)}
            <i className="thread" />
            <div className="excerpt">
              <p>The group with three tests kept <strong>61 percent</strong> of the ideas after one week. <span className="cite"><b>1</b>p. 2</span></p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
