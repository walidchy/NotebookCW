import React, { useState } from 'react';
import { requestApi } from '../api';
import { CopyButton, NeedSources, Title, Waiting, Written } from './Sheet';

const signature = (sources) => sources.map(({ id }) => id).join();

function Briefing({ sources, busy, onChoose, onReport }) {
  const [briefing, setBriefing] = useState(null); // { text, from }
  const [waiting, setWaiting] = useState(false);
  const ready = sources.length > 0;
  const outdated = briefing && ready && briefing.from !== signature(sources);

  const write = async () => {
    onReport(null);
    setWaiting(true);
    try {
      const data = await requestApi('/briefing', { method: 'POST' });
      setBriefing({ text: data.briefing, from: signature(sources) });
    } catch (error) {
      onReport(error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="lined scroll" tabIndex={-1}>
      <Title>Briefing</Title>
      {!ready && !briefing && <NeedSources busy={busy} onChoose={onChoose}>Add a PDF and get its argument, themes and key terms on one page.</NeedSources>}
      {waiting && <Waiting>Writing your briefing</Waiting>}
      {!waiting && ready && (!briefing || outdated) && (
        <div className="print need">
          <p>
            {outdated
              ? 'Your sources changed after this briefing was written.'
              : `One page on ${sources.length === 1 ? 'your PDF' : `your ${sources.length} PDFs`}: the main argument, the key themes and a glossary.`}
          </p>
          <button type="button" className="primary" disabled={busy} onClick={write}>{outdated ? 'Write it again' : 'Write the briefing'}</button>
        </div>
      )}
      {!waiting && briefing && (
        <article className="with-margin">
          <CopyButton text={briefing.text} label="Copy the briefing" />
          <Written>{briefing.text}</Written>
        </article>
      )}
    </div>
  );
}

export default Briefing;
