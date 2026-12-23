import 'bootstrap/dist/css/bootstrap.min.css';
import './shared/theme/theme.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app/App';
import { applyAppearance, readAppearance } from './shared/theme/appearance';

const rootElement = document.getElementById('root');
if (rootElement === null) {
  throw new Error('The element with the id "root" was not found in index.html.');
}

// Before the first render, so a dark page does not start light.
applyAppearance(readAppearance());

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
