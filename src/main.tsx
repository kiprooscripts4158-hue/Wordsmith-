import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';
import './beta-reading-modern.css';
import './writing-studio-modern.css';
import './new-year.css';
import './launch-edition.css';
import './dm-conversation-menu.css';

// Apply the saved appearance before React paints to avoid a light-theme flash.
const initialTheme = (() => {
  try {
    const saved = localStorage.getItem('wordsmith-theme');
    const version = localStorage.getItem('wordsmith-theme-choice-version');
    if (version === '2') return saved === 'light' ? 'light' : 'dark';
    localStorage.setItem('wordsmith-theme-choice-version', '2');
    return 'dark';
  } catch { return 'dark'; }
})();
document.documentElement.dataset.theme = initialTheme;
document.documentElement.style.colorScheme = initialTheme;

if ('serviceWorker' in navigator) {
  let refreshingForWorkerUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshingForWorkerUpdate || !navigator.serviceWorker.controller) return;
    refreshingForWorkerUpdate = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
      .then(registration => registration.update())
      .catch(() => undefined);
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
);
