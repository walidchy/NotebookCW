import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { ApiError, hasNotebook, liveStudy, rememberNotebook, requestApi, session } from './api';
import { dropAllFiles, dropFile, getFile, keepFile } from './files';
import { demo } from './demo';
import { forgetKept } from './keep';
import { drawCover } from './pdf/document';
import { sampleName, sampleSources, sampleStudy } from './sample/study';
import type { Source } from './types';

export const maximumSources = 8;
const maximumBytes = 10 * 1024 * 1024;
const nameKey = 'notebookcw.subject';
const sampleKey = 'notebookcw.sample';

function problemWith(file: File) {
  if (!file.name.toLowerCase().endsWith('.pdf')) return `${file.name} is not a PDF.`;
  if (file.size > maximumBytes) return `${file.name} is larger than 10 MB.`;
  return '';
}

interface Shelf { sources: Source[]; tones: Record<string, number> }

// A source keeps its colour for as long as it is in the notebook, whatever happens to the others.
function arrange({ tones }: Shelf, sources: Source[]): Shelf {
  const kept: Record<string, number> = {};
  for (const { id } of sources) if (id in tones) kept[id] = tones[id];
  for (const { id } of sources) {
    if (id in kept) continue;
    const used = new Set(Object.values(kept));
    kept[id] = [0, 1, 2, 3, 4, 5, 6, 7].find((tone) => !used.has(tone)) ?? 0;
  }
  return { sources, tones: kept };
}

const startsWithSample = () => demo || session.read(sampleKey) === '1';
const emptyShelf: Shelf = { sources: [], tones: {} };

export interface Adding { index: number; total: number; name: string }

/** Keeps the open notebook in step with the server, or holds the sample notebook. */
export function useNotebook(report: (error: Error | null) => void) {
  const [shelf, setSources] = useReducer(arrange, emptyShelf, (shelf) => (startsWithSample() ? arrange(shelf, sampleSources) : shelf));
  const [sample, setSample] = useState(startsWithSample);
  const [name, setName] = useState(() => session.read(nameKey) || (demo ? sampleName : ''));
  const [restoring, setRestoring] = useState(() => !startsWithSample() && hasNotebook());
  const [adding, setAdding] = useState<Adding | null>(null);
  const [covers, setCovers] = useState<Record<string, string>>({});
  const [news, setNews] = useState('');
  const drawn = useRef(new Set<string>());
  const { sources, tones } = shelf;

  useEffect(() => {
    if (startsWithSample() || !hasNotebook()) return undefined;
    const controller = new AbortController();
    requestApi<{ sources: Source[] }>('/sources', { signal: controller.signal })
      .then((data) => {
        if (!Array.isArray(data.sources)) throw new Error('Invalid source list');
        setSources(data.sources);
        if (!data.sources.length) {
          rememberNotebook('');
          void dropAllFiles();
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) report(new Error('Could not restore your sources. Reload to try again, or add a PDF.'));
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, [report]);

  // Covers are drawn one after another, so that the page stays quick while PDFs are added.
  useEffect(() => {
    const next = sources.find(({ id }) => !drawn.current.has(id));
    if (!next) return;
    drawn.current.add(next.id);
    getFile(next.id)
      .then((file) => (file ? drawCover(file) : ''))
      .catch(() => '')
      .then((picture) => setCovers((all) => ({ ...all, [next.id]: picture })));
  }, [sources, covers]);

  const rename = useCallback((value: string) => {
    setName(value);
    session.write(nameKey, value);
  }, []);

  const leaveSample = useCallback(() => {
    session.write(sampleKey, '');
    forgetKept();
    setSample(false);
    setSources([]);
    rename('');
  }, [rename]);

  const openSample = useCallback(() => {
    session.write(sampleKey, '1');
    setSample(true);
    setSources(sampleSources);
    rename(sampleName);
    report(null);
  }, [rename, report]);

  const forget = useCallback(() => {
    rememberNotebook('');
    forgetKept();
    setSources([]);
    void dropAllFiles();
  }, []);

  const add = useCallback(async (files: File[]) => {
    const held = sample ? 0 : sources.length;
    const problems = files.map(problemWith).filter(Boolean);
    let accepted = files.filter((file) => !problemWith(file));
    if (accepted.length > maximumSources - held) {
      accepted = accepted.slice(0, maximumSources - held);
      problems.push(`A notebook holds ${maximumSources} PDFs. Remove one to add another.`);
    }
    if (sample && accepted.length) leaveSample();

    const added: string[] = [];
    for (const [index, file] of accepted.entries()) {
      setAdding({ index: index + 1, total: accepted.length, name: file.name });
      const body = new FormData();
      body.append('pdf', file);
      try {
        const data = await requestApi<{ notebookId: string; added: string; sources: Source[] }>('/upload', { method: 'POST', body });
        if (!data.notebookId || !Array.isArray(data.sources)) {
          throw new Error('The server did not return a notebook. Use matching versions of the API and the app.');
        }
        rememberNotebook(data.notebookId);
        void keepFile(data.added, file);
        setSources(data.sources);
        added.push(file.name);
      } catch (error) {
        problems.push(accepted.length > 1 ? `${file.name}: ${(error as Error).message}` : (error as Error).message);
      }
    }
    setAdding(null);
    if (added.length) setNews(`${added.join(', ')} added`);
    report(problems.length ? new Error(problems.join(' ')) : null);
  }, [sample, sources.length, leaveSample, report]);

  const remove = useCallback(async ({ id, fileName }: Source) => {
    if (sample) return;
    try {
      const data = await requestApi<{ sources: Source[] }>(`/sources/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setSources(data.sources);
      void dropFile(id);
      setNews(`${fileName} removed`);
      report(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 410) forget();
      report(error as Error);
    }
  }, [sample, forget, report]);

  return {
    sources, tones, covers, name, rename, restoring, adding, news, sample,
    study: sample ? sampleStudy : liveStudy,
    add, remove, forget, openSample, leaveSample,
  };
}

export type Notebook = ReturnType<typeof useNotebook>;
