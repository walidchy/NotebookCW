const apiBase = (process.env.REACT_APP_API_URL || '').replace(/\/+$/, '');
const storageKey = 'notebookcw.activeNotebook';

// Session storage can be blocked. The notebook then lasts until the page is reloaded.
export const session = {
  read(key) {
    try { return sessionStorage.getItem(key) || ''; } catch { return ''; }
  },
  write(key, value) {
    try {
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch { /* The value stays in memory. */ }
  },
};

let notebookId = session.read(storageKey);

export const hasNotebook = () => Boolean(notebookId);

export function rememberNotebook(id) {
  notebookId = id;
  session.write(storageKey, id);
}

export async function requestApi(path, options = {}) {
  const headers = new Headers(options.headers);
  if (notebookId && path !== '/generate-image') headers.set('X-Notebook-ID', notebookId);
  const response = await fetch(`${apiBase}${path}`, { ...options, headers });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error(data?.error || 'The server could not complete the request. Please try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const postJson = (path, body) => requestApi(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});
