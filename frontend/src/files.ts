import { isSample } from './sample/study';

/** The PDFs themselves stay in this browser. The server only receives them to read their text. */
const opened = new Map<string, Blob>();
const database = 'notebookcw';
const store = 'pdfs';

function withStore<Result>(mode: IDBTransactionMode, work: (files: IDBObjectStore) => IDBRequest<Result>): Promise<Result | undefined> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(database, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(store);
      request.onerror = () => resolve(undefined);
      request.onsuccess = () => {
        const connection = request.result;
        const result = work(connection.transaction(store, mode).objectStore(store));
        result.onsuccess = () => { resolve(result.result); connection.close(); };
        result.onerror = () => { resolve(undefined); connection.close(); };
      };
    } catch {
      resolve(undefined); // Private windows can refuse storage. The PDF is then kept until the tab closes.
    }
  });
}

export async function keepFile(id: string, file: Blob) {
  opened.set(id, file);
  await withStore('readwrite', (files) => files.put(file, id));
}

export async function dropFile(id: string) {
  opened.delete(id);
  await withStore('readwrite', (files) => files.delete(id));
}

export async function dropAllFiles() {
  opened.clear();
  await withStore('readwrite', (files) => files.clear());
}

export async function getFile(id: string): Promise<Blob | null> {
  const known = opened.get(id);
  if (known) return known;
  const file = isSample(id)
    ? await import('./sample').then(({ sampleFiles }) => fetch(sampleFiles[id])).then((response) => response.blob())
    : await withStore<Blob>('readonly', (files) => files.get(id));
  if (file) opened.set(id, file);
  return file ?? null;
}
