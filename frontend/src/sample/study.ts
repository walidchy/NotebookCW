import type { Answer, BriefingText, CitedSource, QuizQuestion, Source, Study } from '../types';

/** Two PDFs with answers that were written in advance, so that the app can be tried without an API key. */
export const sampleSources: Source[] = [
  { id: 'sample-1', fileName: 'The testing effect.pdf', pages: 4, opening: 'Why recalling a lesson keeps it longer than reading it again' },
  { id: 'sample-2', fileName: 'Spacing and forgetting.pdf', pages: 4, opening: 'Most of what we learn in one sitting fades within a day.' },
];
export const sampleName = 'Learning and memory';

export const isSample = (id: string) => id.startsWith('sample-');

const sources: CitedSource[] = sampleSources.map(({ id, fileName }) => ({ id, fileName }));
const reading = { sources, read: { pages: 8, of: 8 } };

export const sampleAnswers: Record<string, string> = {
  'Should I reread my notes or test myself?': `**Test yourself.** In a 2006 experiment, students who read a passage once and then took three tests kept 61 percent of its ideas after one week. The group that only studied it kept 40 percent [1:2].

The advantage takes time to appear:

- After five minutes, rereading looked best, with 83 percent against 71 percent [1:2].
- One week later the order was reversed, although the self-testing group had read the passage only about three times [1:2].

Rereading still has a place. A text that was never understood has to be read and explained first [1:3].`,

  'When should I review for an exam in one week?': `Review for the first time **on the second or third day**. When the test came after one week, the best gap was about 20 to 40 percent of the delay [2:3]. That is 1.4 to 2.8 days [2:3].

The second source turns this into four short sessions:

1. **Monday:** read the lesson once, close it and write down what you remember [2:4].
2. **Wednesday:** answer ten questions without looking, then check the answers [2:4].
3. **Friday:** answer the questions that went wrong on Wednesday [2:4].
4. **Sunday:** answer all the questions again and reread only the parts you missed [2:4].

End every session with recall: spacing decides when you review, and testing decides how you review [2:4].`,

  'Why does rereading feel like it works?': `Because an easy page is **mistaken for a page you know**. A page that you have read many times is easy to read once more, and this ease is called fluency [1:3].

In the experiment, the study-only group gave itself the highest rating of the three groups, 4.8 on a scale from 1 to 7 [1:3]. One week later, it recalled the least [1:3].

Recall gives the opposite impression. It is slow, it shows every gap and it feels like failure while it is working [1:3].`,

  'What do the two sources agree on?': `Both say that **lasting memory comes from effort**, not from repetition.

| | The testing effect | Spacing and forgetting |
| --- | --- | --- |
| Question | How should I study? | When should I study? |
| Answer | Recall an idea without looking at the page [1:1] | Spread the same study time over several days [2:2] |
| Why it works | Recall shows a gap while there is still time to close it [1:3] | Bringing back a lesson that has faded takes effort [2:2] |

They also share a warning: the better method feels worse. Recall is slow and shows every gap [1:3], and spacing feels less productive than one long session [2:2].`,
};

export const sampleBriefing: BriefingText = {
  title: 'How to study so that it lasts',
  summary: 'Lasting memory comes from effort, not from repetition. Recalling a lesson from memory strengthens it [1:1], and the same study time is worth more when it is spread over several days [2:2].',
  points: [
    { title: 'Recall wins after a week', text: 'The group that had tested itself three times kept 61 percent of the ideas. The study-only group kept 40 percent [1:2].' },
    { title: 'Forgetting is fast at first', text: 'After one hour, only 44 percent of the effort was saved [2:1]. Between the second day and the thirty-first, the value fell only from 28 to 21 percent [2:1].' },
    { title: 'Your feeling is a poor guide', text: 'The study-only group expected to remember the most and recalled the least [1:3].' },
    { title: 'The best gap depends on the test', text: 'It was about 20 to 40 percent of the delay for a test after one week [2:3], and about 5 to 10 percent for a test after one year [2:3].' },
    { title: 'Both ideas fit in one week', text: 'A plan with four short sessions ends every one of them with recall [2:4].' },
  ],
  terms: [
    { term: 'Testing effect', meaning: 'Recalling material strengthens memory for it more than studying it again [1:4].' },
    { term: 'Retrieval practice', meaning: 'Bringing an idea back to mind without looking at the page [1:4].' },
    { term: 'Fluency', meaning: 'The ease of reading a familiar page, often mistaken for knowledge [1:4].' },
    { term: 'Savings', meaning: 'The share of the original effort that relearning no longer needs [2:1].' },
    { term: 'Spacing effect', meaning: 'The same study time is worth more when it is spread over several days [2:2].' },
    { term: 'Massed practice', meaning: 'All the study time in one session, often the evening before [2:2].' },
  ],
};

export const sampleQuiz: QuizQuestion[] = [
  {
    question: 'What is retrieval practice?',
    options: ['Reading a page until it feels familiar', 'Bringing an idea back to mind without looking at the page', 'Copying the main points of a lesson', 'Highlighting the sentences that matter'],
    correct: 1, why: 'To retrieve an idea means to bring it back to mind without looking at the page.', source: 1, page: 1,
  },
  {
    question: 'Which group recalled the most after five minutes?',
    options: ['The group with three tests', 'The group with one test', 'The group that only studied', 'All groups recalled the same'],
    correct: 2, why: 'The study-only group recalled 83 percent of the ideas after five minutes.', source: 1, page: 2,
  },
  {
    question: 'How much did the group with three tests keep after one week?',
    options: ['40 percent', '56 percent', '61 percent', '83 percent'],
    correct: 2, why: 'The group that had tested itself three times kept 61 percent of the ideas.', source: 1, page: 2,
  },
  {
    question: 'Why is fluency a poor guide while you study?',
    options: ['It makes reading slower', 'It is quickly mistaken for knowledge', 'It hides the title of the lesson', 'It only appears after one week'],
    correct: 1, why: 'The ease of reading a familiar page is quickly mistaken for knowledge.', source: 1, page: 3,
  },
  {
    question: 'When can rereading be the better choice?',
    options: ['When the exam starts in a few minutes', 'When the exam is one week away', 'When you know the lesson well', 'When you have ten questions ready'],
    correct: 0, why: 'If the exam starts in a few minutes, rereading can win, as the five-minute result shows.', source: 1, page: 3,
  },
  {
    question: 'What did Ebbinghaus call savings?',
    options: ['The time between two sessions', 'The number of syllables in a row', 'The effort that relearning no longer needs', 'The share of a list that was forgotten'],
    correct: 2, why: 'Savings are the share of the original effort that relearning no longer needs.', source: 2, page: 1,
  },
  {
    question: 'When does most of the forgetting happen?',
    options: ['In the first hours', 'After about one week', 'After thirty-one days', 'At the same rate all the time'],
    correct: 0, why: 'The loss comes early: after one hour, only 44 percent of the effort was saved.', source: 2, page: 1,
  },
  {
    question: 'What did the 2006 review of 317 experiments find?',
    options: ['Pauses make no difference', 'The best pause is always one day', 'The best pause grows with the time you need to remember', 'Short sessions work only for syllables'],
    correct: 2, why: 'It found that the best pause between two sessions grows with the time you need to remember.', source: 2, page: 2,
  },
  {
    question: 'The test is one week away. When should the first review be?',
    options: ['After a few minutes', 'On the second or third day', 'On the evening before the test', 'One month later'],
    correct: 1, why: 'For a test one week away, the first review belongs on the second or third day.', source: 2, page: 3,
  },
  {
    question: 'How should each session in the one-week plan end?',
    options: ['With recall', 'With a new lesson', 'With an hour of rereading', 'With a longer pause'],
    correct: 0, why: 'The plan uses four short sessions and ends every one of them with recall.', source: 2, page: 4,
  },
];

const wait = (time: number) => new Promise((resolve) => setTimeout(resolve, import.meta.env.MODE === 'test' ? 0 : time));

export const sampleStudy: Study = {
  async ask(question): Promise<Answer> {
    const answer = sampleAnswers[question];
    if (!answer) throw new Error('The sample notebook answers only the questions below. Add your own PDFs to ask anything.');
    await wait(1100);
    return { answer, ...reading };
  },
  async brief() {
    await wait(900);
    return { briefing: sampleBriefing, ...reading };
  },
  async quiz(count) {
    await wait(600);
    return { quiz: sampleQuiz.slice(0, count), ...reading };
  },
};
