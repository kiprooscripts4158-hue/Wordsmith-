import { StrictMode } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

// Apply the saved appearance before React paints to avoid a light-theme flash.
const initialTheme = (() => {
  try { return localStorage.getItem('wordsmith-theme') === 'light' ? 'light' : 'dark'; }
  catch { return 'dark'; }
})();
document.documentElement.dataset.theme = initialTheme;
document.documentElement.style.colorScheme = initialTheme;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode><App /></StrictMode>,
);
