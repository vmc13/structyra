import type { Dependency, FileAnalysis, RepositoryPath } from '@structyra/core';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { messages } from '../messages.js';
import { useView } from '../store.js';
import { rawUrl, sourceUrl, splitPath, type World } from '../world.js';
import type { Mark } from './code-view.js';

const CodeView = lazy(() => import('./code-view.js'));

type Loaded = { readonly text: string } | { readonly problem: 'missing' | 'unreachable' };

async function load(url: string, signal: AbortSignal): Promise<Loaded> {
  try {
    const options = { signal, credentials: 'omit', referrerPolicy: 'no-referrer' } as const;
    const response = await fetch(url, options);
    if (response.ok) return { text: await response.text() };
    return { problem: response.status === 404 ? 'missing' : 'unreachable' };
  } catch {
    return { problem: 'unreachable' };
  }
}

/** One mark for each line, naming every module used there. */
function createMarks(dependencies: readonly Dependency[]): Mark[] {
  return [...Map.groupBy(dependencies, ({ line }) => line)].map(([line, group]) => ({
    line,
    isCertain: group.every(({ status }) => status === 'verified' || status === 'external'),
    label: group
      .map(({ specifier, status, targets }) =>
        [`${specifier}: ${messages.status[status]}`, ...targets].join('\n'),
      )
      .join('\n\n'),
  }));
}

export function SourceViewer({ world }: { world: World }) {
  const source = useView((view) => view.source);
  const file = source && world.files.get(source.path);
  if (source === undefined || file === undefined) return null;
  return <Viewer key={source.path} world={world} file={file} line={source.line} />;
}

interface ViewerProps {
  world: World;
  file: FileAnalysis;
  line: number | undefined;
}

function Viewer({ world, file, line }: ViewerProps) {
  const closeSource = useView((view) => view.closeSource);
  const path: RepositoryPath = file.path;
  const { name, directory } = splitPath(path);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>();
  const marks = useMemo(() => createMarks(world.dependencies.outgoing(path)), [world, path]);

  useEffect(() => {
    const controller = new AbortController();
    void load(rawUrl(world, path), controller.signal).then((result) => {
      if (!controller.signal.aborted) setLoaded(result);
    });
    return () => {
      controller.abort();
    };
  }, [world, path, attempt]);

  // Whoever opened the viewer with the keyboard continues from the same place.
  useEffect(() => {
    const opener = document.activeElement;
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <section
      aria-label={messages.sourceOf(name)}
      className="absolute top-32 right-88 bottom-4 left-4 z-20 flex flex-col rounded-xs bg-surface max-lg:top-4 max-lg:right-4"
    >
      <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-2">
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{name}</h2>
          <p className="truncate text-xs text-muted">
            {directory === '' ? messages.repositoryRoot : directory}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          <a
            className="text-flow hover:underline"
            href={sourceUrl(world, path, line)}
            target="_blank"
            rel="noreferrer"
          >
            {messages.openSource}
          </a>
          <button
            type="button"
            aria-label={messages.closeSource}
            className="size-8 rounded-xs text-lg text-muted hover:bg-line hover:text-text"
            onClick={closeSource}
          >
            ×
          </button>
        </div>
      </header>
      {loaded === undefined && <p className="p-4 text-muted">{messages.loadingSource}</p>}
      {loaded && 'problem' in loaded && (
        <div role="alert" className="grid justify-items-start gap-3 p-4">
          <p>{messages.sourceProblems[loaded.problem]}</p>
          <button
            type="button"
            className="rounded-xs border border-line px-3 py-1.5 hover:bg-line"
            onClick={() => {
              setLoaded(undefined);
              setAttempt(attempt + 1);
            }}
          >
            {messages.tryAgain}
          </button>
        </div>
      )}
      {loaded && 'text' in loaded && (
        <Suspense fallback={<p className="p-4 text-muted">{messages.loadingSource}</p>}>
          <CodeView
            label={messages.sourceOf(name)}
            text={loaded.text}
            language={file.language}
            marks={marks}
            line={line}
          />
        </Suspense>
      )}
      {marks.length > 0 && (
        <p className="border-t border-line px-4 py-1.5 text-xs text-muted">
          {messages.markedLines}
        </p>
      )}
    </section>
  );
}
