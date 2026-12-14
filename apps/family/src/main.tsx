import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '@rijal/core';
import { App } from './App';
import { appResources } from './i18n';
import { captureInstallPrompt } from '@rijal/ui';
import './styles.css';

initI18n(appResources);
// C-15: keep Chrome's install event for our own "Install the app" button.
captureInstallPrompt();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
