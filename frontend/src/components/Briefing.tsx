import { Download, Printer, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useKept } from '../keep';
import { titleOf, withWrittenCitations } from '../text/citations';
import type { Briefing as BriefingReply } from '../types';
import { Cited } from './Cited';
import { toneClass, useCiting } from './citing';
import type { PanelProps } from './panel';
import { CopyButton, Reading } from './Parts';

const signature = (sources: { id: string }[]) => sources.map(({ id }) => id).join();

function asMarkdown({ briefing, sources }: BriefingReply) {
  const cite = (text: string) => withWrittenCitations(text, sources);
  return [
    `# ${briefing.title}`, cite(briefing.summary),
    '## Key points', ...briefing.points.map(({ title, text }) => `**${title}.** ${cite(text)}`),
    ...(briefing.terms.length ? ['## Key terms', briefing.terms.map(({ term, meaning }) => `- **${term}:** ${cite(meaning)}`).join('\n')] : []),
    '## Sources', sources.map(({ fileName }) => `- ${titleOf(fileName)}`).join('\n'),
  ].join('\n\n') + '\n';
}

function Paper({ reply }: { reply: BriefingReply }) {
  const { tones, numbers } = useCiting();
  const { briefing, sources } = reply;
  const markdown = asMarkdown(reply);

  const download = () => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown' }));
    link.download = `${briefing.title.replace(/[^\p{L}\p{N} -]+/gu, '').trim() || 'Briefing'}.md`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  };

  return (
    <article className="paper">
      <h2 dir="auto">{briefing.title}</h2>
      <ul className="paper-sources" aria-label="Sources of this briefing">
        {sources.map(({ id, fileName }) => <li key={id} className={toneClass(tones[id])}><b>{numbers[id] ?? '–'}</b>{titleOf(fileName)}</li>)}
      </ul>
      <p className="summary" dir="auto"><Cited inline text={briefing.summary} sources={sources} /></p>
      <section aria-labelledby="points-title">
        <h3 id="points-title">Key points</h3>
        <dl className="points">
          {briefing.points.map(({ title, text }) => (
            <div key={title}><dt dir="auto">{title}</dt><dd dir="auto"><Cited inline text={text} sources={sources} /></dd></div>
          ))}
        </dl>
      </section>
      {briefing.terms.length > 0 && (
        <section aria-labelledby="terms-title">
          <h3 id="terms-title">Key terms</h3>
          <dl className="terms">
            {briefing.terms.map(({ term, meaning }) => (
              <div key={term}><dt dir="auto">{term}</dt><dd dir="auto"><Cited inline text={meaning} sources={sources} /></dd></div>
            ))}
          </dl>
        </section>
      )}
      <footer className="paper-actions">
        <CopyButton text={markdown} label="Copy" />
        <button type="button" className="quiet" onClick={download}><Download aria-hidden="true" size={16} />Download</button>
        <button type="button" className="quiet" onClick={() => window.print()}><Printer aria-hidden="true" size={16} />Print</button>
      </footer>
    </article>
  );
}

export function Briefing({ notebook, busy, onReport }: PanelProps) {
  const { sources, study } = notebook;
  const [reply, setReply] = useKept<(BriefingReply & { from: string }) | null>('briefing', null);
  const [waiting, setWaiting] = useState(false);
  const outdated = reply !== null && sources.length > 0 && reply.from !== signature(sources);

  const write = async () => {
    onReport(null);
    setWaiting(true);
    try {
      setReply({ ...(await study.brief()), from: signature(sources) });
    } catch (error) {
      onReport(error as Error);
    } finally {
      setWaiting(false);
    }
  };

  if (waiting) return <div className="scroll"><div className="column centered"><Reading>Writing your briefing</Reading></div></div>;

  if (!reply) {
    return (
      <div className="scroll">
        <div className="column opening">
          <h2>One page on {sources.length === 1 ? 'your PDF' : `your ${sources.length} PDFs`}</h2>
          <p>A briefing gives you the main argument, the points to remember and the key terms. Each of them names its page.</p>
          <button type="button" className="primary" disabled={busy || !sources.length} onClick={write}>Write the briefing</button>
        </div>
      </div>
    );
  }

  return (
    <div className="scroll">
      {outdated && (
        <div className="stale" role="status">
          <p>Your sources changed after this briefing was written.</p>
          <button type="button" className="quiet" disabled={busy} onClick={write}><RefreshCw aria-hidden="true" size={16} />Write it again</button>
        </div>
      )}
      <Paper reply={reply} />
    </div>
  );
}
