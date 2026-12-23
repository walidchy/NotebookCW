import { useCallback, useState } from 'react';

const key = 'notebookcw.theme';
type Theme = 'light' | 'dark';

const current = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light') as Theme;

/** index.html sets the theme before the first paint. This hook only changes it. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(current);
  const toggle = useCallback(() => {
    const next: Theme = current() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(key, next); } catch { /* The choice lasts until the page is reloaded. */ }
    setTheme(next);
  }, []);
  return { theme, toggle };
}
