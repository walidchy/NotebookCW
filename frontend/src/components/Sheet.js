import React from 'react';
import ReactMarkdown from 'react-markdown';
import { Check, Copy } from 'lucide-react';

const today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });

// Every page opens the way a school notebook does: the date, then a title underlined in red.
export function Title({ children }) {
  const now = new Date();
  return (
    <header className="title">
      <time className="hand" dateTime={now.toISOString().slice(0, 10)}>{today.format(now)}</time>
      <h2 className="hand">{children}</h2>
    </header>
  );
}

export function Written({ children }) {
  return <div className="print written" dir="auto"><ReactMarkdown>{children}</ReactMarkdown></div>;
}

export function CopyButton({ text, label }) {
  const [copied, setCopied] = React.useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* Copying needs a secure page. The text can still be selected. */ }
  };

  return (
    <button type="button" className="icon-button copy" aria-label={copied ? 'Copied' : label} title={copied ? 'Copied' : label} onClick={copy}>
      {copied ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />}
    </button>
  );
}

// A pen keeps writing while the server works.
export function Waiting({ children }) {
  return (
    <div className="waiting" role="status">
      <svg viewBox="0 0 220 32" aria-hidden="true">
        <path d="M3 24c7-2 12-14 9-18s-8 8-3 15 11-1 15-6-1 10 5 9 6-11 10-10-3 10 3 10 7-13 11-12-5 12 2 12 9-8 13-9-3 9 4 9 5-19 9-19-9 20 0 20 7-10 12-11-2 11 5 11 7-11 11-10-4 11 3 10 8-12 12-10-3 10 4 10 10-7 15-9 9 3 17 3 14-4 26-4" pathLength="1" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

export function NeedSources({ children, busy, onChoose }) {
  return (
    <div className="print need">
      <p>{children}</p>
      <button type="button" className="primary" disabled={busy} onClick={onChoose}>Choose PDFs</button>
    </div>
  );
}
