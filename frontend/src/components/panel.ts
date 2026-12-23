import type { Notebook } from '../useNotebook';

export interface PanelProps {
  notebook: Notebook;
  /** PDFs are being added or restored. */
  busy: boolean;
  /** The panel is the one on screen. */
  shown: boolean;
  onReport(error: Error | null): void;
}
