import './zodConfig'; // must stay first: see the file
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { preloadPage } from './router/lazyPages';
import { startUpdateCheck } from './lib/updateCheck';

// Easter Egg E — for the curious developer 🧙
console.log(
  '%c🧙 One does not simply inspect the source code…',
  'color: #d4a017; font-size: 18px; font-weight: bold;',
);
console.log(
  '%c…but I see you\'re curious. Well met, traveler.',
  'color: #a07840; font-size: 13px; font-style: italic;',
);
console.log(
  '%cBuilt with React  •  Hono  •  Cloudflare Workers',
  'color: #6b7280; font-size: 11px;',
);

// After a deploy, a tab opened earlier still points at the old build's
// script files, which no longer exist, so navigating to a lazy page failed.
// Vite reports that here: reload once to pick up the new build. The
// timestamp stops a reload loop if the file is missing for another reason.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('reloaded-for-deploy') ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem('reloaded-for-deploy', String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

// Load the current page's code first (content pages are lazy), so the
// pre-rendered HTML stays on screen until the app can render the same page
preloadPage(window.location.pathname)
  .catch(() => {})
  .then(() => {
    createRoot(document.getElementById('root')!).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    if (import.meta.env.PROD) startUpdateCheck();
  });
