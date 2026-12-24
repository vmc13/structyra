import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { CITIES, snapshotOf } from './cities.js';
import { language } from './language.js';
import { loadSnapshot } from './load-snapshot.js';
import { messages } from './messages.js';
import { requestOfPath } from './browser-analysis/index.js';
import { AnalysisPage } from './pages/analysis-page.js';
import { BrowserPage } from './pages/browser-page.js';
import { ImportPage } from './pages/import-page.js';
import { LocalPage } from './pages/local-page.js';
import { ShowcasePage } from './pages/showcase-page.js';
import './styles.css';

const root = document.getElementById('root');
if (root === null) throw new Error('Missing #root');

document.documentElement.lang = language;

// Few pages and full page loads between them do not need a router.
const analysisId = /^\/a\/([\da-f-]{36})$/.exec(location.pathname)?.[1];
const city = CITIES.find(({ id }) => location.pathname === `/city/${id}`);
const request = requestOfPath(location.pathname, location.search);
const page =
  city !== undefined ? (
    <LocalPage loading={loadSnapshot(snapshotOf(city.id))} isShared />
  ) : import.meta.env.MODE === 'showcase' ? (
    request === undefined ? (
      <ShowcasePage />
    ) : (
      <BrowserPage request={request} />
    )
  ) : analysisId !== undefined ? (
    <AnalysisPage id={analysisId} />
  ) : location.pathname === '/local' ? (
    <LocalPage loading={loadSnapshot()} />
  ) : (
    <ImportPage />
  );

createRoot(root).render(
  <StrictMode>
    <Suspense
      fallback={<p className="grid h-full place-items-center text-muted">{messages.loading}</p>}
    >
      {page}
    </Suspense>
  </StrictMode>,
);
