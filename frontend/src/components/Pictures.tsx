import { ImagePlus } from 'lucide-react';
import { useState } from 'react';
import { postJson } from '../api';
import type { PanelProps } from './panel';
import { Reading } from './Parts';

interface Picture { url: string; prompt: string }

export function Pictures({ onReport }: PanelProps) {
  const [prompt, setPrompt] = useState('');
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [waiting, setWaiting] = useState(false);

  const make = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || waiting) return;
    onReport(null);
    setWaiting(true);
    try {
      const { imageUrl } = await postJson<{ imageUrl: string }>('/generate-image', { prompt: text });
      if (!imageUrl) throw new Error('No picture came back. Try again.');
      setPictures((all) => [{ url: imageUrl, prompt: text }, ...all]);
      setPrompt('');
    } catch (error) {
      onReport(error as Error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="scroll">
      <div className="column">
        <form className="opening" onSubmit={make}>
          <h2>Illustrate your notes</h2>
          <p>Describe a picture. It comes from an image model, not from your PDFs, so check its details before you learn from it.</p>
          <label className="prompt">
            <span className="unseen">Description of the picture</span>
            <textarea rows={3} dir="auto" placeholder="A plant cell in cross-section, with clear colours and no text" value={prompt} onChange={(event) => setPrompt(event.target.value)} />
          </label>
          <button type="submit" className="primary" disabled={waiting || !prompt.trim()}><ImagePlus aria-hidden="true" size={18} />Make the picture</button>
        </form>
        {waiting && <Reading>Drawing. This can take a minute</Reading>}
        <div className="pictures">
          {pictures.map(({ url, prompt: caption }) => (
            <figure key={url}>
              <a href={url} target="_blank" rel="noreferrer" aria-label={`Open full size: ${caption}`}>
                <img src={url} alt={caption} onError={() => onReport(new Error('The picture could not be loaded. Make it again.'))} />
              </a>
              <figcaption dir="auto">{caption}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </div>
  );
}
