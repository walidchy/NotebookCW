import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useKept } from '../keep';
import { gradeQuiz, remark, type Picks } from '../quiz';
import type { QuizPaper, QuizQuestion } from '../types';
import { Cited } from './Cited';
import type { PanelProps } from './panel';
import { Reading } from './Parts';

const lengths = [5, 10, 15, 20];
const letter = (index: number) => String.fromCharCode(65 + index);

function Steps({ count, at, stateOf, onGo }: { count: number; at?: number; stateOf(index: number): string; onGo(index: number): void }) {
  return (
    <ol className="steps">
      {Array.from({ length: count }, (_, index) => {
        const state = stateOf(index);
        return (
          <li key={index}>
            <button type="button" className={state ? `is-${state}` : undefined} aria-label={`Question ${index + 1}${state ? `, ${state}` : ''}`} aria-current={index === at ? 'step' : undefined} onClick={() => onGo(index)} />
          </li>
        );
      })}
    </ol>
  );
}

interface PlayProps { questions: QuizQuestion[]; picks: Picks; shown: boolean; onPick(question: number, choice: number): void; onFinish(): void }

function Play({ questions, picks, shown, onPick, onFinish }: PlayProps) {
  const [at, setAt] = useState(0);
  const { question, options } = questions[at];
  const last = at === questions.length - 1;
  const answered = Object.keys(picks).length;
  const heading = useRef<HTMLLegendElement>(null);
  const moved = useRef(false);

  const go = (index: number) => {
    moved.current = true;
    setAt(index);
  };

  useEffect(() => {
    if (moved.current) heading.current?.focus({ preventScroll: true });
  }, [at]);

  // A letter or a digit chooses an option, so a quiz can be taken without the mouse.
  useEffect(() => {
    if (!shown) return undefined;
    const choose = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || (event.target as HTMLElement).matches?.('input[type=text], textarea')) return;
      const choice = /^[a-d]$/i.test(event.key) ? event.key.toLowerCase().charCodeAt(0) - 97 : /^[1-4]$/.test(event.key) ? Number(event.key) - 1 : -1;
      if (choice >= 0 && choice < options.length) onPick(at, choice);
    };
    window.addEventListener('keydown', choose);
    return () => window.removeEventListener('keydown', choose);
  }, [shown, at, options.length, onPick]);

  return (
    <form
      className="column quiz"
      onSubmit={(event) => {
        event.preventDefault();
        if (last) onFinish();
        else go(at + 1);
      }}
    >
      <div className="quiz-progress">
        <Steps count={questions.length} at={at} stateOf={(index) => (index in picks ? 'answered' : '')} onGo={go} />
        <span>{at + 1} of {questions.length}</span>
      </div>
      <fieldset key={at}>
        <legend ref={heading} tabIndex={-1} dir="auto">{question}</legend>
        {options.map((option, choice) => (
          <label key={option} className="option">
            <input type="radio" name={`question-${at}`} checked={picks[at] === choice} onChange={() => onPick(at, choice)} />
            <b aria-hidden="true">{letter(choice)}</b>
            <span dir="auto">{option}</span>
          </label>
        ))}
      </fieldset>
      <footer>
        <button type="button" className="outlined" disabled={at === 0} onClick={() => go(at - 1)}><ArrowLeft aria-hidden="true" size={17} />Back</button>
        {last
          ? <button type="submit" className="primary" disabled={!answered}>Hand in</button>
          : <button type="submit" className="primary">{at in picks ? 'Next' : 'Skip'}<ArrowRight aria-hidden="true" size={17} /></button>}
        {last && answered < questions.length && <p>{questions.length - answered} without an answer</p>}
      </footer>
    </form>
  );
}

function Result({ paper, picks, onAgain, onNew }: { paper: QuizPaper; picks: Picks; onAgain(): void; onNew(): void }) {
  const { quiz, sources } = paper;
  const { right, total, grade } = gradeQuiz(quiz, picks);
  const top = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    top.current?.focus({ preventScroll: true });
    top.current?.closest('.scroll')?.scrollTo?.({ top: 0 });
  }, []);

  return (
    <div className="column result">
      <div className="score" ref={top} tabIndex={-1} aria-label={`Your result: ${grade} out of 20`}>
        <p className="grade"><strong>{grade}</strong><span>/20</span></p>
        <div>
          <p><strong>{right} right out of {total}.</strong> {remark(grade)}</p>
          <div className="score-actions">
            <button type="button" className="primary" onClick={onAgain}>Try again</button>
            <button type="button" className="outlined" onClick={onNew}>New quiz</button>
          </div>
        </div>
      </div>
      <Steps count={total} stateOf={(index) => (picks[index] === quiz[index].correct ? 'right' : 'wrong')} onGo={(index) => items.current[index]?.scrollIntoView({ block: 'center', behavior: 'smooth' })} />
      <ol className="review">
        {quiz.map(({ question, options, correct, why, source, page }, index) => {
          const good = picks[index] === correct;
          return (
            <li key={question} ref={(element) => { items.current[index] = element; }} className={good ? 'is-right' : 'is-wrong'}>
              {good ? <Check aria-label="Right" size={18} /> : <X aria-label="Wrong" size={18} />}
              <h3 dir="auto">{question}</h3>
              <dl>
                {!good && <div><dt>Your answer</dt><dd dir="auto">{index in picks ? <s>{options[picks[index]]}</s> : 'None'}</dd></div>}
                <div><dt>{good ? 'Your answer' : 'Right answer'}</dt><dd dir="auto"><strong>{options[correct]}</strong></dd></div>
              </dl>
              {(why || source) && <p dir="auto"><Cited inline text={source && page ? `${why || 'See the source.'} [${source}:${page}]` : why} sources={sources} /></p>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Quiz({ notebook, busy, shown, onReport }: PanelProps) {
  const { sources, study, sample } = notebook;
  const [length, setLength] = useState(10);
  const [{ paper, picks, finished }, setState] = useKept<{ paper: QuizPaper | null; picks: Picks; finished: boolean }>('quiz', { paper: null, picks: {}, finished: false });
  const [round, setRound] = useState(0);
  const [waiting, setWaiting] = useState(false);

  const start = (next: QuizPaper | null) => {
    setState({ paper: next, picks: {}, finished: false });
    setRound((number) => number + 1);
  };

  const make = async (event: React.FormEvent) => {
    event.preventDefault();
    onReport(null);
    setWaiting(true);
    try {
      start(await study.quiz(length));
    } catch (error) {
      onReport(error as Error);
    } finally {
      setWaiting(false);
    }
  };

  const pick = useCallback((question: number, choice: number) => setState((all) => ({ ...all, picks: { ...all.picks, [question]: choice } })), [setState]);

  if (waiting) return <div className="scroll"><div className="column centered"><Reading>{`Writing ${length} questions`}</Reading></div></div>;

  if (!paper) {
    return (
      <div className="scroll">
        <form className="column opening" onSubmit={make}>
          <h2>Test yourself on {sources.length === 1 ? 'your PDF' : `your ${sources.length} PDFs`}</h2>
          <p>You get a mark out of 20. Every answer comes with its reason and the page that gives it.</p>
          <fieldset className="lengths">
            <legend>Number of questions</legend>
            {lengths.map((value) => (
              <label key={value}>
                <input type="radio" name="length" checked={length === value} disabled={sample && value > 10} onChange={() => setLength(value)} />
                <span>{value}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="primary" disabled={busy || !sources.length}>Start the quiz</button>
        </form>
      </div>
    );
  }

  return (
    <div className="scroll">
      {finished
        ? <Result paper={paper} picks={picks} onAgain={() => start(paper)} onNew={() => start(null)} />
        : <Play key={round} questions={paper.quiz} picks={picks} shown={shown} onPick={pick} onFinish={() => setState((all) => ({ ...all, finished: true }))} />}
    </div>
  );
}
