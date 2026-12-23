import { useCallback, useEffect, useState } from 'react';
import { hasNotebook, rememberNotebook, requestApi } from './api';

export const maximumSources = 8;
const maximumBytes = 10 * 1024 * 1024;

function problemWith(file) {
  if (!file.name.toLowerCase().endsWith('.pdf')) return `${file.name} is not a PDF.`;
  if (file.size > maximumBytes) return `${file.name} is larger than 10 MB.`;
  return '';
}

// Keeps the PDFs of the open notebook in step with the server.
export function useSources(onError) {
  const [sources, setSources] = useState([]);
  const [restoring, setRestoring] = useState(hasNotebook);
  const [adding, setAdding] = useState(null); // { index, total } while PDFs upload
  const [news, setNews] = useState('');

  useEffect(() => {
    if (!hasNotebook()) return undefined;
    const controller = new AbortController();
    requestApi('/sources', { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (!Array.isArray(data.sources)) throw new Error('Invalid source list');
        setSources(data.sources);
        if (!data.sources.length) rememberNotebook('');
      })
      .catch(() => {
        if (!controller.signal.aborted) onError('Could not restore your sources. Reload to try again or add a PDF.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, [onError]);

  const add = useCallback(async (files) => {
    const problems = files.map(problemWith).filter(Boolean);
    let accepted = files.filter((file) => !problemWith(file));
    const room = maximumSources - sources.length;
    if (accepted.length > room) {
      accepted = accepted.slice(0, room);
      problems.push(`A notebook holds ${maximumSources} PDFs. Remove one to add another.`);
    }

    const added = [];
    for (const [index, file] of accepted.entries()) {
      setAdding({ index: index + 1, total: accepted.length });
      const body = new FormData();
      body.append('pdf', file);
      try {
        const data = await requestApi('/upload', { method: 'POST', body });
        if (!data.notebookId || !Array.isArray(data.sources)) {
          throw new Error('The server did not return an active notebook. Use matching backend and frontend versions.');
        }
        rememberNotebook(data.notebookId);
        setSources(data.sources);
        added.push(file.name);
      } catch (error) {
        problems.push(`${file.name}: ${error.message}`);
      }
    }
    setAdding(null);
    if (added.length) setNews(`${added.join(', ')} added`);
    onError(problems.join(' '));
  }, [sources.length, onError]);

  const forget = useCallback(() => {
    rememberNotebook('');
    setSources([]);
  }, []);

  const remove = useCallback(async ({ id, fileName }) => {
    try {
      const data = await requestApi(`/sources/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setSources(data.sources);
      setNews(`${fileName} removed`);
      onError('');
    } catch (error) {
      if (error.status === 410) forget();
      onError(error.message);
    }
  }, [forget, onError]);

  return { sources, restoring, adding, news, add, remove, forget };
}
