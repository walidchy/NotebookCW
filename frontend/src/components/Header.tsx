import { Moon, PanelLeft, Sun } from 'lucide-react';
import type { Notebook } from '../useNotebook';
import { useTheme } from '../theme';
import { Mark } from './Mark';
import { sections, type SectionId } from './sections';

export function ThemeButton() {
  const { theme, toggle } = useTheme();
  const label = theme === 'dark' ? 'Use the light theme' : 'Use the dark theme';
  return (
    <button type="button" className="icon-button" aria-label={label} title={label} onClick={toggle}>
      {theme === 'dark' ? <Sun aria-hidden="true" size={19} /> : <Moon aria-hidden="true" size={19} />}
    </button>
  );
}

interface Props { notebook: Notebook; section: SectionId; railOpen: boolean; onSection(id: SectionId): void; onRail(): void }

export function Header({ notebook, section, railOpen, onSection, onRail }: Props) {
  const move = (event: React.KeyboardEvent<HTMLElement>) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const index = sections.findIndex(({ id }) => id === section);
    const next = sections[(index + step + sections.length) % sections.length].id;
    onSection(next);
    event.currentTarget.querySelector<HTMLElement>(`#tab-${next}`)?.focus();
  };

  return (
    <header className="bar">
      <div className="bar-title">
        <button type="button" className="icon-button rail-button" aria-label="Sources" aria-expanded={railOpen} aria-controls="sources" onClick={onRail}>
          <PanelLeft aria-hidden="true" size={19} />
        </button>
        <h1><Mark /><span>NotebookCW</span></h1>
        <label className="notebook-name">
          <span className="unseen">Name of this notebook</span>
          <input
            type="text"
            value={notebook.name}
            maxLength={60}
            placeholder="Untitled notebook"
            autoComplete="off"
            onChange={(event) => notebook.rename(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
        </label>
      </div>
      <div className="tabs" role="tablist" aria-label="Notebook sections" onKeyDown={move}>
        {sections.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-controls={`page-${id}`}
            aria-selected={section === id}
            tabIndex={section === id ? 0 : -1}
            onClick={() => onSection(id)}
          >
            <Icon aria-hidden="true" size={18} />
            {label}
          </button>
        ))}
      </div>
      <div className="bar-actions"><ThemeButton /></div>
    </header>
  );
}
