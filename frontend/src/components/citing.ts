import { createContext, useContext } from 'react';
import type { Place } from '../types';

interface Citing {
  tones: Record<string, number>;
  /** The number that each source has in the list on the left. */
  numbers: Record<string, number>;
  open(place: Place): void;
}

export const CitingContext = createContext<Citing>({ tones: {}, numbers: {}, open: () => undefined });
export const useCiting = () => useContext(CitingContext);

/** Every colour in the app stands for one source. */
export const toneClass = (tone: number | undefined) => (tone === undefined ? 'tone-gone' : `tone-${tone + 1}`);
