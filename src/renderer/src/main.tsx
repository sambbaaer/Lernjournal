// Einstiegspunkt der Oberfläche.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { installAccentStylesheet } from './state/accent-color';
import './styles.css';

// Akzentfarben werden aus den Referenztönen berechnet (accent-color.ts)
installAccentStylesheet();

const root = document.getElementById('root');
if (!root) throw new Error('Element #root fehlt in index.html');
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
