import type { Answer, Briefing, QuizPaper, Study } from './types';

const apiBase = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');
const storageKey = 'notebookcw.activeNotebook';

/** Session storage can be blocked. The notebook then lasts until the page is reloaded. */
export const session = {
  read(key: string) {
    try { return sessionStorage.getItem(key) ?? ''; } catch { return ''; }
  },
  write(key: string, value: string) {
    try {
      if (value) sessionStorage.setItem(key, value);
      else sessionStorage.removeItem(key);
    } catch { /* The value stays in memory. */ }
  },
};

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let notebookId = session.read(storageKey);

export const hasNotebook = () => Boolean(notebookId);

export function rememberNotebook(id: string) {
  notebookId = id;
  session.write(storageKey, id);
}

export async function requestApi<Reply>(path: string, options: RequestInit = {}): Promise<Reply> {
  const headers = new Headers(options.headers);
  if (notebookId && path !== '/generate-image') headers.set('X-Notebook-ID', notebookId);
  let response: Response;
  try {
    response = await fetch(apiBase + path, { ...options, headers });
  } catch (error) {
    if ((error as Error).name === 'AbortError') throw error;
    throw new ApiError('The NotebookCW API cannot be reached. Start it and try again.', 0);
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    throw new ApiError(data?.error ?? 'The server could not complete the request. Please try again.', response.status);
  }
  return data as Reply;
}

export const postJson = <Reply>(path: string, body: unknown = {}) => requestApi<Reply>(path, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const liveStudy: Study = {
  ask: (message, history) => postJson<Answer>('/chat', { message, history }),
  brief: () => postJson<Briefing>('/briefing'),
  quiz: (numQuestions) => postJson<QuizPaper>('/quiz', { numQuestions }),
};
