/** The public demo has no API. `npm run build:demo` builds it, and it holds only the sample notebook. */
export const demo = import.meta.env.MODE === 'demo';
export const setupGuide = 'https://github.com/walidchy/NotebookCW#run-locally';
