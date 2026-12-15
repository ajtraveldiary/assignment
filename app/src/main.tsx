import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../../design-system/project/tokens.css';
import '../../design-system/project/components/bundle.css';
import './app.css';
import { App } from './App';
import { initInstall } from './lib/install';
import { initTheme } from './lib/theme';

initTheme();
initInstall();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
