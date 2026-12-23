import { Check, Copy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      timer.current = window.setTimeout(() => setCopied(false), 1800);
    } catch { /* Copying needs a secure page. The text can still be selected. */ }
  };

  return (
    <button type="button" className="quiet" onClick={copy}>
      {copied ? <Check aria-hidden="true" size={16} /> : <Copy aria-hidden="true" size={16} />}
      <span aria-live="polite">{copied ? 'Copied' : label}</span>
    </button>
  );
}

/** Lines of text that a highlighter passes over while the model reads. */
export function Reading({ children }: { children: string }) {
  return (
    <div className="reading" role="status">
      <span className="reading-lines" aria-hidden="true"><i /><i /><i /></span>
      {children}
    </div>
  );
}
