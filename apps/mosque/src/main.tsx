import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initI18n } from '@rijal/core';
import { App } from './App';
import { appResources } from './i18n';
import './styles.css';

initI18n(appResources);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
