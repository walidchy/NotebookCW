import React, { useState } from 'react';
import { postJson } from '../api';
import { Title, Waiting } from './Sheet';

function Pictures({ onReport }) {
  const [prompt, setPrompt] = useState('');
  const [pictures, setPictures] = useState([]);
  const [waiting, setWaiting] = useState(false);

  const make = async (event) => {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || waiting) return;
    onReport(null);
    setWaiting(true);
    try {
      const { imageUrl } = await postJson('/generate-image', { prompt: text });
      if (!imageUrl) throw new Error('No picture came back. Try again.');
      setPictures((all) => [{ url: imageUrl, prompt: text }, ...all]);
      setPrompt('');
    } catch (error) {
      onReport(error);
    } finally {
      setWaiting(false);
    }
  };

  return (
    <div className="lined scroll" tabIndex={-1}>
      <Title>Pictures</Title>
      <form className="picture-form print" onSubmit={make}>
        <label htmlFor="picture-prompt">Describe an illustration for your notes.</label>
        <textarea
          id="picture-prompt"
          className="hand"
          rows={3}
          dir="auto"
          placeholder="A plant cell with every part labelled"
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
        />
        <button type="submit" className="primary" disabled={waiting || !prompt.trim()}>Make the picture</button>
      </form>
      {waiting && <Waiting>Drawing. This can take a minute</Waiting>}
      <div className="pictures">
        {pictures.map(({ url, prompt: caption }) => (
          <figure className="photo" key={url}>
            <a href={url} target="_blank" rel="noreferrer" aria-label={`Open full size: ${caption}`}>
              <img src={url} alt={caption} onError={() => onReport(new Error('The picture could not be loaded. Make it again.'))} />
            </a>
            <figcaption className="hand" dir="auto">{caption}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}

export default Pictures;
