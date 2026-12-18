import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.css';
import './styles/global.css';
import { App } from './App';
import { trackViewport } from './viewport';
import { showDebugOverlay } from './debugOverlay';

trackViewport();
showDebugOverlay();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element in index.html');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
