import React, { useEffect, useRef, useState } from 'react';
import { postJson } from '../api';
import { gradeQuiz, readQuiz, remark } from '../quiz';
import { NeedSources, Title, Waiting } from './Sheet';

const lengths = [5, 10, 15, 20];

function Mark({ right, order }) {
  return (
    <svg className="mark" viewBox="0 0 32 32" aria-hidden="true" style={{ '--order': order }}>
      <path pathLength="1" d={right ? 'M5 18c3 2 5 6 6 9C14 18 20 9 29 4' : 'M6 6c6 6 12 13 20 20M26 5C19 11 12 18 5 27'} />
    </svg>
  );
}

function Question({ item, index, pick, corrected, onPick }) {
  const { question, options, correct } = item;
  const marked = corrected && correct >= 0;

  return (
    <fieldset className="question print" disabled={corrected}>
      <legend dir="auto">
        <span className="question-number hand">{index + 1}</span>
        {question}
        {marked && <Mark right={pick === correct} order={index} />}
        {marked && <span className="unseen">{pick === correct ? ' Right.' : ' Wrong.'}</span>}
      </legend>
      {options.map((option, choice) => {
        const state = !marked ? '' : choice === correct ? 'is-answer' : choice === pick ? 'is-wrong' : '';
        return (
          <label className={`option ${state}`} key={choice}>
            <input type="radio" name={`question-${index}`} checked={pick === choice} onChange={() => onPick(choice)} />
            <span dir="auto">{option}</span>
            {state === 'is-answer' && <span className="unseen"> Correct answer</span>}
          </label>
        );
      })}
      {corrected && correct < 0 && <p className="unmarked">Not marked. The answer given was “{String(item.answer ?? 'missing')}”.</p>}
    </fieldset>
  );
}

function Quiz({ sources, busy, onChoose, onReport }) {
  const [length, setLength] = useState(10);
  const [questions, setQuestions] = useState([]);
  const [picks, setPicks] = useState({});
  const [corrected, setCorrected] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const result = useRef(null);
  const ready = sources.length > 0;
  const answered = Object.keys(picks).length;
  const { right, total, unmarked, grade } = gradeQuiz(questions, picks);

  useEffect(() => {
    if (!corrected) return;
    result.current?.focus({ preventScroll: true });
    result.current?.closest('.scroll')?.scrollTo?.({ top: 0, behavior: 'smooth' });
  }, [corrected]);

  const start = (list) => {
    setQuestions(list);
    setPicks({});
    setCorrected(false);
  };

  const make = async (event) => {
    event.preventDefault();
    onReport(null);
    setWaiting(true);
    try {
      const list = readQuiz((await postJson('/quiz', { numQuestions: length })).quiz);
      if (!list.length) throw new Error('No usable questions came back. Try again.');
      start(list);
    } catch (error) {
      onReport(error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="lined scroll" tabIndex={-1}>
      <Title>Quiz</Title>
      {!ready && !questions.length && <NeedSources busy={busy} onChoose={onChoose}>Add a PDF and test yourself on it. Your quiz is marked out of 20.</NeedSources>}
      {waiting && <Waiting>Preparing {length} questions</Waiting>}

      {!waiting && ready && !questions.length && (
        <form className="print need" onSubmit={make}>
          <fieldset className="lengths">
            <legend>How many questions?</legend>
            {lengths.map((value) => (
              <label key={value}>
                <input type="radio" name="length" checked={length === value} onChange={() => setLength(value)} />
                <span>{value}</span>
              </label>
            ))}
          </fieldset>
          <button type="submit" className="primary" disabled={busy}>Make the quiz</button>
        </form>
      )}

      {!waiting && questions.length > 0 && (
        <form onSubmit={(event) => { event.preventDefault(); setCorrected(true); }}>
          {corrected && (
            <div className="result" ref={result} tabIndex={-1}>
              {grade !== null && (
                <p className="grade hand">
                  <svg viewBox="0 0 200 120" aria-hidden="true"><path pathLength="1" d="M150 14C104-2 34 8 14 46s34 66 92 64 88-40 76-70S116 4 70 14" /></svg>
                  {grade}/20
                </p>
              )}
              <p className="print">
                {right} right out of {total}. {grade !== null && remark(grade)}
                {unmarked > 0 && ` ${unmarked} could not be marked.`}
              </p>
            </div>
          )}
          {questions.map((item, index) => (
            <Question
              key={`${index}-${item.question}`}
              item={item}
              index={index}
              pick={picks[index]}
              corrected={corrected}
              onPick={(choice) => setPicks((all) => ({ ...all, [index]: choice }))}
            />
          ))}
          <div className="hand-in print">
            {corrected ? (
              <>
                <button type="button" className="primary" onClick={() => start(questions)}>Try again</button>
                <button type="button" className="secondary" onClick={() => start([])}>New quiz</button>
              </>
            ) : (
              <>
                <button type="submit" className="primary" disabled={!answered}>Hand in</button>
                <span>{answered} of {questions.length} answered</span>
              </>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export default Quiz;
