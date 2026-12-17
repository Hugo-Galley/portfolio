import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { HelmetProvider } from 'react-helmet-async';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import { shouldHydrate } from './hydration';

const rootElement = document.getElementById('root');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js').catch(() => {});
  });
}

const appContent = (
  <StrictMode>
    <HelmetProvider>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </HelmetProvider>
  </StrictMode>
);

// Pre-rendered HTML (scripts/prerender.mjs) is hydrated only on the page it was made for.
if (shouldHydrate(rootElement, window.location.pathname)) {
  hydrateRoot(rootElement, appContent);
} else {
  rootElement.replaceChildren();
  createRoot(rootElement).render(appContent);
}
