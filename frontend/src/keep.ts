import { useEffect, useState } from 'react';
import { session } from './api';

const prefix = 'notebookcw.kept.';
const names = ['questions', 'briefing', 'quiz'] as const;

/** State that survives a reload of the tab. Closing the tab clears it, as it clears the notebook. */
export function useKept<Value>(name: (typeof names)[number], initial: Value, tidy: (kept: Value) => Value = (kept) => kept) {
  const [value, setValue] = useState<Value>(() => {
    try { return tidy((JSON.parse(session.read(prefix + name)) as Value) ?? initial); } catch { return initial; }
  });
  useEffect(() => session.write(prefix + name, JSON.stringify(value)), [name, value]);
  return [value, setValue] as const;
}

/** Answers belong to one notebook and go with it. */
export function forgetKept() {
  for (const name of names) session.write(prefix + name, '');
}
