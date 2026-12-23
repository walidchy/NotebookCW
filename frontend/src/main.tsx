import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/mona-sans/wdth.css';
import '@fontsource-variable/literata/wght.css';
import './styles/base.css';
import './styles/app.css';
import App from './App';
import { Crash } from './components/Crash';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash><App /></Crash>
  </StrictMode>,
);
