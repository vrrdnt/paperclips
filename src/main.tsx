import React from 'react';
import ReactDOM from 'react-dom/client';
import { Analytics } from '@vercel/analytics/react';
import App from './App';
import { registerServiceWorker } from './pwa';
import { initializeLocale } from './i18n';
import { initializeDensity } from './browser/density';
import './styles/index.css';
import './styles/themes.css';
import { initializeTheme } from './browser/theme';

initializeLocale();
initializeDensity();
initializeTheme();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
    {import.meta.env.PROD && <Analytics />}
  </React.StrictMode>
);

registerServiceWorker();
