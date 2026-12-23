export interface Source {
  id: string;
  fileName: string;
  pages: number;
  opening: string;
}

/** A source as an answer knew it. The number in a citation is its place in this list. */
export type CitedSource = Pick<Source, 'id' | 'fileName'>;

export interface Reading {
  sources: CitedSource[];
  /** How many pages of the notebook the model read for this reply. */
  read: { pages: number; of: number };
}

export interface Answer extends Reading {
  answer: string;
}

export interface BriefingText {
  title: string;
  summary: string;
  points: { title: string; text: string }[];
  terms: { term: string; meaning: string }[];
}

export interface Briefing extends Reading {
  briefing: BriefingText;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correct: number;
  why: string;
  source?: number;
  page?: number;
}

export interface QuizPaper extends Reading {
  quiz: QuizQuestion[];
}

export interface Turn {
  question: string;
  answer: string;
}

/** Everything that can be asked about a notebook. The API and the sample notebook both offer it. */
export interface Study {
  ask(question: string, history: Turn[]): Promise<Answer>;
  brief(): Promise<Briefing>;
  quiz(count: number): Promise<QuizPaper>;
}

/** A place in a source. The claim is the sentence that cites it. */
export interface Place {
  sourceId: string;
  page: number;
  claim?: string;
}
