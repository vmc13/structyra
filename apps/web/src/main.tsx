import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app.js';
import { loadSnapshot } from './load-snapshot.js';
import { messages } from './messages.js';
import './styles.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Missing #root');

const loading = loadSnapshot();
createRoot(root).render(
  <StrictMode>
    <Suspense
      fallback={<p className="grid h-full place-items-center text-muted">{messages.loading}</p>}
    >
      <App loading={loading} />
    </Suspense>
  </StrictMode>,
);
